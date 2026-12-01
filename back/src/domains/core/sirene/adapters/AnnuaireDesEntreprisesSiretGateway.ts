import Bottleneck from "bottleneck";
import {
  type InseeEstablishmentDto,
  ONE_SECOND_MS,
  type SiretDto,
  type SiretEstablishmentDto,
} from "shared";
import type { HttpClient } from "shared-routes";
import { createLogger } from "../../../../utils/logger";
import type { WithCache } from "../../caching-gateway/port/WithCache";
import type {
  InseeEstablishmentsBySiret,
  SiretEstablishmentResponseDto,
  SiretEstablishmentWithInseeDataDto,
  SiretGateway,
} from "../ports/SiretGateway";
import type {
  AnnuaireDesEntreprisesSiretEstablishment,
  AnnuaireDesEntreprisesSiretRoutes,
} from "./AnnuaireDesEntreprisesSiretGateway.routes";
import { annuaireDesEntreprisesSiretRoutes } from "./AnnuaireDesEntreprisesSiretGateway.routes";
import {
  getDepartmentCodeFromCommuneInseeCode,
  getDiffusionStatusFromSireneCode,
  getNumberEmployeesRangeByTefenCode,
} from "./SiretGateway.common";

const logger = createLogger(__filename);

const adeMaxQueryPerSeconds = 7;
export const nonDiffusibleEstablishmentName = "NON-DIFFUSIBLE";
export class AnnuaireDesEntreprisesSiretGateway implements SiretGateway {
  #limiter = new Bottleneck({
    reservoir: adeMaxQueryPerSeconds,
    reservoirRefreshInterval: ONE_SECOND_MS,
    reservoirRefreshAmount: adeMaxQueryPerSeconds,
    minTime: Math.ceil(ONE_SECOND_MS / adeMaxQueryPerSeconds),
  });

  #httpClient: HttpClient<AnnuaireDesEntreprisesSiretRoutes>;

  #fallbackGateway: SiretGateway;

  #withCache: WithCache;

  constructor(
    httpClient: HttpClient<AnnuaireDesEntreprisesSiretRoutes>,
    fallbackGateway: SiretGateway,
    withCache: WithCache,
  ) {
    this.#httpClient = httpClient;
    this.#fallbackGateway = fallbackGateway;
    this.#withCache = withCache;
  }

  public async getEstablishmentBySiret(
    siret: SiretDto,
    includeClosedEstablishments = false,
  ): Promise<SiretEstablishmentWithInseeDataDto | undefined> {
    return this.#withCache({
      getCacheKey: (siret) =>
        `ade_siret_${siret}_${includeClosedEstablishments}`,
      cb: (siret) =>
        this.#fetchEstablishmentBySiret(siret, includeClosedEstablishments),
      logParams: {
        partner: "annuaireDesEntreprises",
        route: annuaireDesEntreprisesSiretRoutes.search,
      },
      overrideCacheDurationInHours: 2,
    })(siret);
  }

  async #fetchEstablishmentBySiret(
    siret: SiretDto,
    includeClosedEstablishments: boolean,
  ): Promise<SiretEstablishmentWithInseeDataDto | undefined> {
    // https://api.gouv.fr/les-api/api-recherche-entreprises
    return this.#limiter
      .schedule(async () =>
        this.#httpClient.search({
          queryParams: {
            q: siret,
            mtm_campaign: "immersion-facilitee",
          },
        }),
      )
      .then((response) => {
        if (response.status !== 200)
          return this.#fallbackGateway.getEstablishmentBySiret(
            siret,
            includeClosedEstablishments,
          );

        const result = response.body.results.at(0);
        if (!result) return;

        const formattedResult =
          convertAdeEstablishmentToSirenEstablishmentDto(result);

        if (
          formattedResult.businessName
            .trim()
            .toUpperCase()
            .includes(nonDiffusibleEstablishmentName)
        ) {
          return this.#fallbackGateway.getEstablishmentBySiret(
            siret,
            includeClosedEstablishments,
          );
        }
        if (!includeClosedEstablishments && !formattedResult.isOpen) return;
        const inseeEstablishment =
          convertAdeEstablishmentToInseeEstablishmentDto(
            result,
            formattedResult,
          );
        if (!inseeEstablishment)
          logger.warn({
            siret,
            message:
              "Annuaire des entreprises establishment without usable sirene data",
          });
        return {
          ...formattedResult,
          ...(inseeEstablishment ? { inseeEstablishment } : {}),
        };
      })
      .catch((_) =>
        this.#fallbackGateway.getEstablishmentBySiret(
          siret,
          includeClosedEstablishments,
        ),
      );
  }

  public getEstablishmentUpdatedBetween(): Promise<
    Record<SiretDto, SiretEstablishmentDto>
  > {
    throw new Error("Method not implemented. Use insee version please.");
  }

  public getInseeEstablishmentsBySirets(
    sirets: SiretDto[],
  ): Promise<InseeEstablishmentsBySiret> {
    return this.#fallbackGateway.getInseeEstablishmentsBySirets(sirets);
  }
}

export const convertAdeEstablishmentToSirenEstablishmentDto = (
  adeEstablishment: AnnuaireDesEntreprisesSiretEstablishment,
): SiretEstablishmentResponseDto => ({
  siret: adeEstablishment.matching_etablissements[0].siret,
  businessName:
    adeEstablishment.matching_etablissements[0].nom_commercial &&
    adeEstablishment.matching_etablissements[0].nom_commercial?.trim().length >
      0
      ? adeEstablishment.matching_etablissements[0].nom_commercial
      : adeEstablishment.nom_complet,
  businessAddress: adeEstablishment.matching_etablissements[0].adresse,
  nafDto: {
    code: (
      adeEstablishment.activite_principale ??
      adeEstablishment.siege.activite_principale
    ).replace(".", ""),
    nomenclature: "NAFRev2",
  },
  numberEmployeesRange: getNumberEmployeesRangeByTefenCode(
    adeEstablishment.tranche_effectif_salarie ?? undefined,
  ),
  isOpen:
    adeEstablishment.matching_etablissements[0].etat_administratif === "A",
});

const getStreetNumberAndAddress = (
  address: string,
  postcodeAndCity: string,
): string | undefined => {
  if (address === postcodeAndCity) return "";
  if (address.endsWith(` ${postcodeAndCity}`))
    return address.slice(0, -postcodeAndCity.length - 1);
};

const getDiffusedStreetNumberAndAddress = ({
  address,
  postcode,
  city,
}: {
  address: string;
  postcode: string | null | undefined;
  city: string;
}): string | undefined => {
  if (isNonDiffused(address)) return "";
  if (!postcode) return;
  return getStreetNumberAndAddress(address, `${postcode} ${city}`);
};

const isNonDiffused = (value: string | null | undefined): boolean =>
  value?.toUpperCase().includes(nonDiffusibleEstablishmentName) ?? false;

export const convertAdeEstablishmentToInseeEstablishmentDto = (
  adeEstablishment: AnnuaireDesEntreprisesSiretEstablishment,
  {
    siret,
    isOpen,
    nafDto,
    numberEmployeesRange,
  }: SiretEstablishmentResponseDto,
): InseeEstablishmentDto | undefined => {
  const {
    adresse,
    code_postal: postcode,
    libelle_commune: city,
    commune: communeInseeCode,
    nom_commercial: commercialName,
    statut_diffusion_etablissement,
  } = adeEstablishment.matching_etablissements[0];
  const diffusionStatus = getDiffusionStatusFromSireneCode(
    statut_diffusion_etablissement,
  );
  if (!city || !communeInseeCode || !diffusionStatus) return;
  if (isNonDiffused(city) || isNonDiffused(communeInseeCode)) return;

  const streetNumberAndAddress = getDiffusedStreetNumberAndAddress({
    address: adresse,
    postcode,
    city,
  });
  if (streetNumberAndAddress === undefined) return;

  return {
    siret,
    businessName: isNonDiffused(adeEstablishment.nom_complet)
      ? ""
      : adeEstablishment.nom_complet,
    ...(commercialName?.trim() && !isNonDiffused(commercialName)
      ? { commercialName }
      : {}),
    address: {
      streetNumberAndAddress,
      postcode: postcode && !isNonDiffused(postcode) ? postcode : "",
      city,
      departmentCode: getDepartmentCodeFromCommuneInseeCode(communeInseeCode),
    },
    communeInseeCode,
    diffusionStatus,
    isOpen,
    ...(nafDto ? { nafDto } : {}),
    numberEmployeesRange,
  };
};
