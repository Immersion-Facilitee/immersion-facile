import Bottleneck from "bottleneck";
import { format, formatISO } from "date-fns";
import {
  errors,
  filterNotFalsy,
  type InseeEstablishmentDto,
  type NafDto,
  type OmitFromExistingKeys,
  queryParamsAsString,
  type SiretDto,
  type SiretEstablishmentDto,
} from "shared";
import type { HttpClient } from "shared-routes";
import type { InseeAccessTokenConfig } from "../../../../config/bootstrap/appConfig";
import { partnerNames } from "../../../../config/bootstrap/partnerNames";
import { createLogger } from "../../../../utils/logger";
import type { WithCache } from "../../caching-gateway/port/WithCache";
import type { RetryStrategy } from "../../retry-strategy/ports/RetryStrategy";
import type { TimeGateway } from "../../time-gateway/ports/TimeGateway";
import {
  type EstablishmentsFromSiretApi,
  type InseeEstablishmentsBySiret,
  maxSiretsPerInseeEstablishmentsRequest,
  type SiretEstablishmentResponseDto,
  type SiretEstablishmentWithInseeDataDto,
  type SiretGateway,
} from "../ports/SiretGateway";
import {
  type InseeExternalRoutes,
  inseeExternalRoutes,
  inseeNotFoundAnswerSchema,
} from "./InseeSiretGateway.routes";
import {
  getDepartmentCodeFromCommuneInseeCode,
  getDiffusionStatusFromSireneCode,
  getNumberEmployeesRangeByTefenCode,
} from "./SiretGateway.common";

const logger = createLogger(__filename);

const maxLoggedSirets = 100;

const inseeMaxRequestsPerMinute = 500;
const inseeMaxRequestPerInterval = 1;
const rate_ms = 3_000;

const ONE_MINUTE_MS = 60 * 1000;
const makeSiretsQuery = (sirets: SiretDto[]): string =>
  `(${sirets.map((siret) => `siret:${siret}`).join(" OR ")})`;
// The documentation can be found here:
// https://portail-api.insee.fr/catalog/all > Api Sirene Privée > Documentation

export class InseeSiretGateway implements SiretGateway {
  #limiter = new Bottleneck({
    reservoir: inseeMaxRequestsPerMinute,
    reservoirRefreshInterval: ONE_MINUTE_MS,
    reservoirRefreshAmount: inseeMaxRequestsPerMinute,
    minTime: Math.ceil(ONE_MINUTE_MS / inseeMaxRequestsPerMinute),
  });

  // 1 call every 3 seconds
  #tokenLimiter = new Bottleneck({
    maxConcurrent: 1,
    reservoir: inseeMaxRequestPerInterval,
    reservoirRefreshInterval: rate_ms,
    reservoirRefreshAmount: inseeMaxRequestPerInterval,
    minTime: Math.ceil(rate_ms / inseeMaxRequestPerInterval),
  });

  readonly #retryStrategy: RetryStrategy;

  readonly #config: InseeAccessTokenConfig;
  readonly #httpClient: HttpClient<InseeExternalRoutes>;

  readonly #timeGateway: TimeGateway;

  #withCache: WithCache;

  constructor(
    config: InseeAccessTokenConfig,
    httpClient: HttpClient<InseeExternalRoutes>,
    timeGateway: TimeGateway,
    retryStrategy: RetryStrategy,
    withCache: WithCache,
  ) {
    this.#config = config;
    this.#retryStrategy = retryStrategy;
    this.#timeGateway = timeGateway;
    this.#httpClient = httpClient;
    this.#withCache = withCache;
  }

  public async getEstablishmentBySiret(
    siret: SiretDto,
    includeClosedEstablishments = false,
  ): Promise<SiretEstablishmentWithInseeDataDto | undefined> {
    return this.#retryStrategy.apply(async () => {
      const response = await this.#limiter.schedule(async () =>
        this.#httpClient.getEstablishmentBySiret({
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
            Accept: "application/json",
            Authorization: `Bearer ${
              (await this.#getAccessToken()).access_token
            }`,
          },
          queryParams: this.#createSiretQueryParams(
            siret,
            includeClosedEstablishments,
          ),
        }),
      );
      if (response.status === 404) return;
      if (response.status === 200) {
        const establishment = response.body.etablissements.at(0);
        if (!establishment) return;
        const inseeEstablishment =
          convertInseeRawEstablishmentToInseeEstablishmentDto(establishment);
        return {
          ...convertSirenRawEstablishmentToSirenEstablishmentDto(establishment),
          ...(inseeEstablishment ? { inseeEstablishment } : {}),
        };
      }

      if ([429, 503].includes(response.status)) {
        throw errors.siretApi.tooManyRequests({
          serviceName: partnerNames.inseeSiret,
        });
      }

      throw new Error(
        `INSEE API Failed with ${
          response.status
        } - check datadog logs : ${JSON.stringify(response.body, null, 2)}`,
      );
    });
  }

  public async getEstablishmentUpdatedBetween(
    fromDate: Date,
    toDate: Date,
    sirets: SiretDto[],
  ): Promise<EstablishmentsFromSiretApi> {
    const formattedFromDate = format(fromDate, "yyyy-MM-dd");
    const formattedToDate = format(toDate, "yyyy-MM-dd");

    const { establishments } = await this.#searchEstablishments(
      [
        `dateDernierTraitementEtablissement:[${formattedFromDate} TO ${formattedToDate}]`,
        makeSiretsQuery(sirets),
      ].join(" AND "),
    );

    return establishments.reduce(
      (acc, establishment) => ({
        ...acc,
        [establishment.siret]:
          convertSirenRawEstablishmentToSirenEstablishmentDto(establishment),
      }),
      {} satisfies Record<SiretDto, SiretEstablishmentDto>,
    );
  }

  public async getInseeEstablishmentsBySirets(
    sirets: SiretDto[],
  ): Promise<InseeEstablishmentsBySiret> {
    if (sirets.length === 0) return {};
    // The API Sirene returns at most 1000 results per page and accepts at most 1000 operators per parenthesis group:
    // https://www.insee.fr/fr/information/9019311
    if (sirets.length > maxSiretsPerInseeEstablishmentsRequest)
      throw new Error(
        `Cannot request more than ${maxSiretsPerInseeEstablishmentsRequest} sirets to INSEE API at once, received ${sirets.length}.`,
      );

    const { establishments, total } = await this.#searchEstablishments(
      makeSiretsQuery(sirets),
    );
    if (total > establishments.length)
      throw new Error(
        `INSEE API returned ${establishments.length} of the ${total} establishments found for ${sirets.length} sirets.`,
      );

    const inseeEstablishments = establishments
      .map(convertInseeRawEstablishmentToInseeEstablishmentDto)
      .filter(filterNotFalsy);

    const keptSirets = new Set(inseeEstablishments.map(({ siret }) => siret));
    const ignoredSirets = establishments
      .map(({ siret }) => siret)
      .filter((siret) => !keptSirets.has(siret));
    if (ignoredSirets.length > 0)
      logger.warn({
        message: `${ignoredSirets.length} INSEE establishments ignored, missing diffusion status or commune, including: ${ignoredSirets.slice(0, maxLoggedSirets).join(", ")}`,
      });

    return Object.fromEntries(
      inseeEstablishments.map((inseeEstablishment) => [
        inseeEstablishment.siret,
        inseeEstablishment,
      ]),
    );
  }

  async #searchEstablishments(
    q: string,
  ): Promise<{ establishments: InseeApiRawEstablishment[]; total: number }> {
    const requestBody = queryParamsAsString({
      q,
      champs: [
        "siret",
        "statutDiffusionEtablissement",
        "denominationUniteLegale",
        "nomUniteLegale",
        "prenomUsuelUniteLegale",
        "activitePrincipaleUniteLegale",
        "nomenclatureActivitePrincipaleUniteLegale",
        "trancheEffectifsUniteLegale",
        "etatAdministratifUniteLegale",
        "numeroVoieEtablissement",
        "indiceRepetitionEtablissement",
        "typeVoieEtablissement",
        "libelleVoieEtablissement",
        "codePostalEtablissement",
        "libelleCommuneEtablissement",
        "codeCommuneEtablissement",
        "dateDebut",
        "dateFin",
        "etatAdministratifEtablissement",
        "denominationUsuelleEtablissement",
      ].join(","),
      nombre: maxSiretsPerInseeEstablishmentsRequest,
    });

    const accessToken = (await this.#getAccessToken()).access_token;
    const response = await this.#limiter.schedule(() =>
      this.#httpClient.getEstablishmentUpdatedBetween({
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Accept: "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: requestBody,
      }),
    );

    if (
      response.status === 404 &&
      inseeNotFoundAnswerSchema.safeParse(response.body).success
    )
      return { establishments: [], total: 0 };

    if ([429, 503].includes(response.status)) {
      throw errors.siretApi.tooManyRequests({
        serviceName: partnerNames.inseeSiret,
      });
    }

    if (response.status !== 200) {
      logger.error({
        message: `INSEE API Failed with ${response.status} : ${JSON.stringify(
          response.body,
          null,
          2,
        )}`,
      });

      throw new Error(
        `INSEE API Failed with ${response.status}. More logs in datadog.`,
      );
    }

    return {
      establishments: response.body.etablissements,
      total: response.body.header.total,
    };
  }

  async #getAccessToken() {
    return this.#withCache({
      overrideCacheDurationInHours: 5 / 60, //5 minutes
      getCacheKey: () => "insee_access_token",
      logParams: {
        partner: "inseeSiret",
        route: inseeExternalRoutes.getAccessToken,
      },
      cb: () =>
        this.#retryStrategy.apply(() =>
          this.#tokenLimiter.schedule(() =>
            this.#httpClient
              .getAccessToken({
                headers: {
                  "Content-Type": "application/x-www-form-urlencoded",
                },
                body: new URLSearchParams({
                  grant_type: "password",
                  client_id: this.#config.clientId,
                  client_secret: this.#config.clientSecret,
                  username: this.#config.username,
                  password: this.#config.password,
                }).toString(),
              })
              .then((response) => {
                if (response?.status === 200) return response.body;
                throw new Error(
                  `Could not access INSEE SIREN API. Status: ${
                    response?.status
                  }. Body: ${JSON.stringify(response?.body)}`,
                );
              }),
          ),
        ),
    })(this.#config.clientId);
  }

  #createSiretQueryParams(
    siret: SiretDto,
    includeClosedEstablishments = false,
  ): {
    date?: string | undefined;
    q: string;
  } {
    // According to API SIRENE documentation :
    // etatAdministratifEtablissement :
    //   État de l'établissement pendant la période :
    //     A= établissement actif
    //     F= établissement fermé
    return includeClosedEstablishments
      ? { q: `siret:${siret}` }
      : {
          q: `siret:${siret} AND periode(etatAdministratifEtablissement:A)`,
          date: formatISO(this.#timeGateway.now(), {
            representation: "date",
          }),
        };
  }
}

type InseePeriodeEtablissment = Partial<{
  dateFin: string | null;
  dateDebut: string | null;
  etatAdministratifEtablissement: "A" | "F";
  denominationUsuelleEtablissement: string | null;
}>;

type InseePeriodeEtablissmentWithDateFin = OmitFromExistingKeys<
  InseePeriodeEtablissment,
  "dateFin"
> & {
  dateFin: string | null;
};

export type InseeApiRawEstablishment = {
  siret: string;
  statutDiffusionEtablissement?: string;
  uniteLegale: Partial<{
    denominationUniteLegale?: string;
    nomUniteLegale?: string;
    prenomUsuelUniteLegale?: string;
    activitePrincipaleUniteLegale?: string;
    nomenclatureActivitePrincipaleUniteLegale?: string;
    trancheEffectifsUniteLegale?: string;
    etatAdministratifUniteLegale?: string;
  }>;
  adresseEtablissement: Partial<{
    numeroVoieEtablissement?: string;
    indiceRepetitionEtablissement?: string;
    typeVoieEtablissement?: string;
    libelleVoieEtablissement?: string;
    codePostalEtablissement?: string;
    libelleCommuneEtablissement?: string;
    codeCommuneEtablissement?: string;
  }>;
  periodesEtablissement: Array<InseePeriodeEtablissment>;
};

export type SirenGatewayAnswer = {
  header: {
    statut: number;
    message: string;
    total: number;
    debut: number;
    nombre: number;
  };
  etablissements: InseeApiRawEstablishment[];
};

export const convertSirenRawEstablishmentToSirenEstablishmentDto = (
  siretEstablishment: InseeApiRawEstablishment,
): SiretEstablishmentResponseDto => ({
  siret: siretEstablishment.siret,
  businessName: getBusinessName(siretEstablishment),
  businessAddress: getFormattedAddress(siretEstablishment),
  nafDto: getNafAndNomenclature(siretEstablishment),
  numberEmployeesRange: getNumberEmployeesRangeByTefenCode(
    siretEstablishment.uniteLegale.trancheEffectifsUniteLegale,
  ),
  isOpen: getIsActive(siretEstablishment),
});

export const convertInseeRawEstablishmentToInseeEstablishmentDto = (
  inseeEstablishment: InseeApiRawEstablishment,
): InseeEstablishmentDto | undefined => {
  const { adresseEtablissement, uniteLegale } = inseeEstablishment;
  const diffusionStatus = getDiffusionStatusFromSireneCode(
    inseeEstablishment.statutDiffusionEtablissement,
  );
  const postcode =
    getDiffusedValue(adresseEtablissement.codePostalEtablissement) ?? "";
  const city = getDiffusedValue(
    adresseEtablissement.libelleCommuneEtablissement,
  );
  const communeInseeCode = getDiffusedValue(
    adresseEtablissement.codeCommuneEtablissement,
  );
  const businessName = getBusinessName({
    ...inseeEstablishment,
    uniteLegale: {
      ...uniteLegale,
      denominationUniteLegale: getDiffusedValue(
        uniteLegale.denominationUniteLegale,
      ),
      nomUniteLegale: getDiffusedValue(uniteLegale.nomUniteLegale),
      prenomUsuelUniteLegale: getDiffusedValue(
        uniteLegale.prenomUsuelUniteLegale,
      ),
    },
  });
  if (!diffusionStatus || !city || !communeInseeCode) return;

  const commercialName = getDiffusedValue(
    inseeEstablishment.periodesEtablissement.find(
      ({ dateFin }) => dateFin === null,
    )?.denominationUsuelleEtablissement ?? undefined,
  );

  return {
    siret: inseeEstablishment.siret,
    businessName,
    ...(commercialName?.trim() ? { commercialName } : {}),
    address: {
      streetNumberAndAddress: [
        [
          adresseEtablissement.numeroVoieEtablissement,
          adresseEtablissement.indiceRepetitionEtablissement,
        ]
          .map(getDiffusedValue)
          .filter(filterNotFalsy)
          .join(""),
        adresseEtablissement.typeVoieEtablissement,
        adresseEtablissement.libelleVoieEtablissement,
      ]
        .map(getDiffusedValue)
        .filter(filterNotFalsy)
        .join(" "),
      postcode,
      city,
      departmentCode: getDepartmentCodeFromCommuneInseeCode(communeInseeCode),
    },
    communeInseeCode,
    diffusionStatus,
    isOpen: getIsActive(inseeEstablishment),
    nafDto: getNafAndNomenclature(inseeEstablishment),
    numberEmployeesRange: getNumberEmployeesRangeByTefenCode(
      uniteLegale.trancheEffectifsUniteLegale,
    ),
  };
};

// Data of partially diffusible establishments can be replaced by "[ND]": https://www.sirene.fr/static-resources/documentation/v_sommaire_311.htm
const nonDiffusedValue = "[ND]";

const getDiffusedValue = (value: string | undefined): string | undefined =>
  value === nonDiffusedValue ? undefined : value;

const getBusinessName = ({ uniteLegale }: InseeApiRawEstablishment): string => {
  const denomination = uniteLegale.denominationUniteLegale;
  if (denomination) return denomination;

  return [uniteLegale.prenomUsuelUniteLegale, uniteLegale.nomUniteLegale]
    .filter(filterNotFalsy)
    .join(" ");
};

const getNafAndNomenclature = ({
  uniteLegale,
}: InseeApiRawEstablishment): NafDto | undefined => {
  const naf = uniteLegale.activitePrincipaleUniteLegale?.replace(".", "");
  if (!naf || !uniteLegale.nomenclatureActivitePrincipaleUniteLegale) return;

  return {
    code: naf,
    nomenclature: uniteLegale.nomenclatureActivitePrincipaleUniteLegale,
  };
};
const getFormattedAddress = ({
  adresseEtablissement,
}: InseeApiRawEstablishment): string =>
  [
    adresseEtablissement.numeroVoieEtablissement,
    adresseEtablissement.typeVoieEtablissement,
    adresseEtablissement.libelleVoieEtablissement,
    adresseEtablissement.codePostalEtablissement,
    adresseEtablissement.libelleCommuneEtablissement,
  ]
    .filter(filterNotFalsy)
    .join(" ");

const hasDateFin = (
  periode: InseePeriodeEtablissment,
): periode is InseePeriodeEtablissmentWithDateFin =>
  periode.dateFin !== undefined;

const getIsActive = ({
  uniteLegale,
  periodesEtablissement,
}: InseeApiRawEstablishment) => {
  const periodesEtablissementWithDateFin =
    periodesEtablissement.filter(hasDateFin);
  const lastPeriod = periodesEtablissementWithDateFin.find(
    ({ dateFin }) => dateFin === null,
  );
  if (!lastPeriod) return false;

  return (
    uniteLegale.etatAdministratifUniteLegale === "A" &&
    lastPeriod.etatAdministratifEtablissement === "A"
  );
};
