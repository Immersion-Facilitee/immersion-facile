import { addMinutes } from "date-fns";
import { expectToEqual } from "shared";
import type { HttpClient } from "shared-routes";
import { withNoCache } from "../../caching-gateway/adapters/withNoCache";
import { noRetries } from "../../retry-strategy/ports/RetryStrategy";
import { CustomTimeGateway } from "../../time-gateway/adapters/CustomTimeGateway";
import {
  convertInseeRawEstablishmentToInseeEstablishmentDto,
  convertSirenRawEstablishmentToSirenEstablishmentDto,
  type InseeApiRawEstablishment,
  InseeSiretGateway,
  type SirenGatewayAnswer,
} from "./InseeSiretGateway";
import type { InseeExternalRoutes } from "./InseeSiretGateway.routes";

const validEstablishment: InseeApiRawEstablishment = {
  siret: "12345678901234",
  uniteLegale: {
    denominationUniteLegale: "MA P'TITE BOITE",
    activitePrincipaleUniteLegale: "78.3Z",
    nomenclatureActivitePrincipaleUniteLegale: "Ref2",
    etatAdministratifUniteLegale: "A",
  },
  adresseEtablissement: {
    numeroVoieEtablissement: "20",
    typeVoieEtablissement: "AVENUE",
    libelleVoieEtablissement: "DE SEGUR",
    codePostalEtablissement: "75007",
    libelleCommuneEtablissement: "PARIS 7",
  },
  periodesEtablissement: [
    {
      dateFin: null,
      dateDebut: "2022-01-01",
      etatAdministratifEtablissement: "A",
    },
  ],
};

describe("convertSirenRawEstablishmentToSirenEstablishmentDto", () => {
  const closedEstablishment: InseeApiRawEstablishment = {
    ...validEstablishment,
    uniteLegale: {
      ...validEstablishment.uniteLegale,
      etatAdministratifUniteLegale: "F",
    },
  };

  it("marks an open establishment as open, regardless of the period count", async () => {
    const response =
      await convertSirenRawEstablishmentToSirenEstablishmentDto(
        closedEstablishment,
      );

    expectToEqual(response, {
      siret: "12345678901234",
      businessName: "MA P'TITE BOITE",
      businessAddress: "20 AVENUE DE SEGUR 75007 PARIS 7",
      nafDto: { code: "783Z", nomenclature: "Ref2" },
      isOpen: false,
      numberEmployeesRange: "",
    });
  });

  it("returns the parsed info when siret found", async () => {
    const response =
      await convertSirenRawEstablishmentToSirenEstablishmentDto(
        validEstablishment,
      );
    expectToEqual(response, {
      siret: "12345678901234",
      businessName: "MA P'TITE BOITE",
      businessAddress: "20 AVENUE DE SEGUR 75007 PARIS 7",
      nafDto: { code: "783Z", nomenclature: "Ref2" },
      isOpen: true,
      numberEmployeesRange: "",
    });
  });

  it("populates businessName from nom/prenom when denomination not available", async () => {
    const response = await convertSirenRawEstablishmentToSirenEstablishmentDto({
      ...validEstablishment,
      uniteLegale: {
        prenomUsuelUniteLegale: "ALAIN",
        nomUniteLegale: "PROST",
      },
    });
    expect(response.businessName).toBe("ALAIN PROST");
  });

  it("skips missing parts of adresseEtablissment", async () => {
    const response = await convertSirenRawEstablishmentToSirenEstablishmentDto({
      ...validEstablishment,
      adresseEtablissement: {
        // No numeroVoieEtablissement
        typeVoieEtablissement: "L'ESPLANADE",
        // No libelleVoieEtablissement
        codePostalEtablissement: "30430",
        libelleCommuneEtablissement: "BARJAC",
      },
    });
    expect(response.businessAddress).toBe("L'ESPLANADE 30430 BARJAC");
  });

  it("skips naf when not available", async () => {
    const response = await convertSirenRawEstablishmentToSirenEstablishmentDto({
      ...validEstablishment,
      uniteLegale: {
        denominationUniteLegale: "MA P'TITE BOITE",
        // no activitePrincipaleUniteLegale
        // no nomenclatureActivitePrincipaleUniteLegale
      },
    });
    expect(response.nafDto).toBeUndefined();
  });

  it("returns establishment as not Open if it is not at the current period", async () => {
    const response = await convertSirenRawEstablishmentToSirenEstablishmentDto({
      ...validEstablishment,
      periodesEtablissement: [
        {
          dateFin: null,
          dateDebut: "2022-01-01",
          etatAdministratifEtablissement: "F",
        },
      ],
    });
    expect(response).toMatchObject({ isOpen: false });
  });
});

describe("convertInseeRawEstablishmentToInseeEstablishmentDto", () => {
  const diffusibleEstablishment: InseeApiRawEstablishment = {
    ...validEstablishment,
    statutDiffusionEtablissement: "O",
    uniteLegale: {
      ...validEstablishment.uniteLegale,
      trancheEffectifsUniteLegale: "11",
    },
    adresseEtablissement: {
      ...validEstablishment.adresseEtablissement,
      codeCommuneEtablissement: "75107",
    },
  };

  it("maps a diffusible establishment with its structured address and commune insee code", () => {
    expectToEqual(
      convertInseeRawEstablishmentToInseeEstablishmentDto(
        diffusibleEstablishment,
      ),
      {
        siret: "12345678901234",
        businessName: "MA P'TITE BOITE",
        address: {
          streetNumberAndAddress: "20 AVENUE DE SEGUR",
          postcode: "75007",
          city: "PARIS 7",
          departmentCode: "75",
        },
        communeInseeCode: "75107",
        diffusionStatus: "diffusible",
        isOpen: true,
        nafDto: { code: "783Z", nomenclature: "Ref2" },
        numberEmployeesRange: "10-19",
      },
    );
  });

  it("maps an establishment of Corsica", () => {
    expect(
      convertInseeRawEstablishmentToInseeEstablishmentDto({
        ...diffusibleEstablishment,
        adresseEtablissement: {
          libelleVoieEtablissement: "COURS NAPOLEON",
          codePostalEtablissement: "20000",
          libelleCommuneEtablissement: "AJACCIO",
          codeCommuneEtablissement: "2A004",
        },
      }),
    ).toMatchObject({
      address: {
        streetNumberAndAddress: "COURS NAPOLEON",
        postcode: "20000",
        city: "AJACCIO",
        departmentCode: "2A",
      },
      communeInseeCode: "2A004",
    });
  });

  it("drops the non diffused values of a partially diffusible establishment", () => {
    expect(
      convertInseeRawEstablishmentToInseeEstablishmentDto({
        ...diffusibleEstablishment,
        statutDiffusionEtablissement: "P",
        uniteLegale: {
          ...diffusibleEstablishment.uniteLegale,
          denominationUniteLegale: undefined,
          nomUniteLegale: "[ND]",
          prenomUsuelUniteLegale: "[ND]",
        },
        adresseEtablissement: {
          numeroVoieEtablissement: "[ND]",
          typeVoieEtablissement: "[ND]",
          libelleVoieEtablissement: "[ND]",
          codePostalEtablissement: "[ND]",
          libelleCommuneEtablissement: "PARIS 7",
          codeCommuneEtablissement: "75107",
        },
      }),
    ).toMatchObject({
      businessName: "",
      address: {
        streetNumberAndAddress: "",
        postcode: "",
        city: "PARIS 7",
        departmentCode: "75",
      },
      diffusionStatus: "partiallyDiffusible",
    });
  });

  it("ignores an establishment with a non diffused commune", () => {
    expect(
      convertInseeRawEstablishmentToInseeEstablishmentDto({
        ...diffusibleEstablishment,
        statutDiffusionEtablissement: "P",
        adresseEtablissement: {
          ...diffusibleEstablishment.adresseEtablissement,
          codeCommuneEtablissement: "[ND]",
        },
      }),
    ).toBeUndefined();
  });

  it("infers the department from the commune insee code rather than the postcode", () => {
    expect(
      convertInseeRawEstablishmentToInseeEstablishmentDto({
        ...diffusibleEstablishment,
        adresseEtablissement: {
          libelleVoieEtablissement: "RUE DE LA REPUBLIQUE",
          codePostalEtablissement: "97133",
          libelleCommuneEtablissement: "SAINT-BARTHELEMY",
          codeCommuneEtablissement: "97701",
        },
      }),
    ).toMatchObject({
      address: { postcode: "97133", departmentCode: "977" },
      communeInseeCode: "97701",
    });
  });

  it("keeps the usual name of the current period as commercial name", () => {
    expect(
      convertInseeRawEstablishmentToInseeEstablishmentDto({
        ...diffusibleEstablishment,
        periodesEtablissement: [
          {
            dateFin: null,
            dateDebut: "2022-01-01",
            etatAdministratifEtablissement: "A",
            denominationUsuelleEtablissement: "ATOL OPTIQUE",
          },
          {
            dateFin: "2021-12-31",
            dateDebut: "2010-01-01",
            etatAdministratifEtablissement: "A",
            denominationUsuelleEtablissement: "ANCIEN NOM",
          },
        ],
      }),
    ).toMatchObject({
      businessName: "MA P'TITE BOITE",
      commercialName: "ATOL OPTIQUE",
    });
  });

  it("keeps the repetition index of the street number", () => {
    expect(
      convertInseeRawEstablishmentToInseeEstablishmentDto({
        ...diffusibleEstablishment,
        adresseEtablissement: {
          ...diffusibleEstablishment.adresseEtablissement,
          numeroVoieEtablissement: "12",
          indiceRepetitionEtablissement: "B",
        },
      }),
    ).toMatchObject({
      address: { streetNumberAndAddress: "12B AVENUE DE SEGUR" },
    });
  });

  it("ignores an establishment without known diffusion status", () => {
    expect(
      convertInseeRawEstablishmentToInseeEstablishmentDto({
        ...diffusibleEstablishment,
        statutDiffusionEtablissement: undefined,
      }),
    ).toBeUndefined();
  });

  it("ignores an establishment without french address, like a foreign one", () => {
    expect(
      convertInseeRawEstablishmentToInseeEstablishmentDto({
        ...diffusibleEstablishment,
        adresseEtablissement: {
          numeroVoieEtablissement: "20",
          libelleVoieEtablissement: "KRONENSTRASSE",
        },
      }),
    ).toBeUndefined();
  });
});

describe("InseeSiretGateway access token", () => {
  const makeGateway = (accessTokenStatus: 200 | 401) => {
    const accessTokenRequests: unknown[] = [];
    const emptyInseeAnswer: SirenGatewayAnswer = {
      header: { statut: 200, message: "OK", total: 0, debut: 0, nombre: 0 },
      etablissements: [],
    };
    const timeGateway = new CustomTimeGateway();
    const httpClient: HttpClient<InseeExternalRoutes> = {
      getAccessToken: async (request) => {
        accessTokenRequests.push(request);
        return accessTokenStatus === 200
          ? { status: 200, body: { access_token: "token" }, headers: {} }
          : {
              status: 401,
              body: { error: "invalid_grant", error_description: "" },
              headers: {},
            };
      },
      getEstablishmentUpdatedBetween: async () => ({
        status: 200,
        body: emptyInseeAnswer,
        headers: {},
      }),
      getEstablishmentBySiret: async () => ({
        status: 200,
        body: emptyInseeAnswer,
        headers: {},
      }),
    };

    return {
      accessTokenRequests,
      timeGateway,
      gateway: new InseeSiretGateway(
        {
          clientId: "client-id",
          clientSecret: "client-secret",
          username: "username",
          password: "password",
        },
        httpClient,
        timeGateway,
        noRetries,
        withNoCache,
      ),
    };
  };

  it("shares one access token request between concurrent lookups", async () => {
    const { gateway, accessTokenRequests } = makeGateway(200);

    await Promise.all([
      gateway.getInseeEstablishmentsBySirets(["11111111111111"]),
      gateway.getInseeEstablishmentsBySirets(["22222222222222"]),
    ]);

    expectToEqual(accessTokenRequests.length, 1);
  });

  it("fails fast on every lookup without requesting an access token again right after a failure", async () => {
    const { gateway, accessTokenRequests } = makeGateway(401);

    await expect(
      gateway.getInseeEstablishmentsBySirets(["11111111111111"]),
    ).rejects.toThrow();
    await expect(
      gateway.getInseeEstablishmentsBySirets(["22222222222222"]),
    ).rejects.toThrow("INSEE access token unavailable");
    await expect(
      gateway.getEstablishmentBySiret("33333333333333"),
    ).rejects.toThrow("INSEE access token unavailable");

    expectToEqual(accessTokenRequests.length, 1);
  });

  it("requests an access token again once the failure cooldown is over", async () => {
    const { gateway, accessTokenRequests, timeGateway } = makeGateway(401);
    const failureDate = new Date("2026-11-30T10:00:00.000Z");
    timeGateway.defaultDate = failureDate;

    await expect(
      gateway.getInseeEstablishmentsBySirets(["11111111111111"]),
    ).rejects.toThrow();
    timeGateway.defaultDate = addMinutes(failureDate, 2);
    await expect(
      gateway.getInseeEstablishmentsBySirets(["22222222222222"]),
    ).rejects.toThrow("Could not access INSEE SIREN API");

    expectToEqual(accessTokenRequests.length, 2);
  }, 10_000);
});
