import {
  errors,
  expectPromiseToFailWithError,
  expectToEqual,
  type InseeEstablishmentDto,
} from "shared";
import type { HttpClient } from "shared-routes";
import { partnerNames } from "../../../../config/bootstrap/partnerNames";
import { withNoCache } from "../../caching-gateway/adapters/withNoCache";
import { noRetries } from "../../retry-strategy/ports/RetryStrategy";
import { CustomTimeGateway } from "../../time-gateway/adapters/CustomTimeGateway";
import {
  convertInseeRawEstablishmentToInseeEstablishmentDto,
  convertSirenRawEstablishmentToSirenEstablishmentDto,
  type InseeApiRawEstablishment,
  InseeSiretGateway,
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
            dateFin: "2021-12-31",
            dateDebut: "2010-01-01",
            etatAdministratifEtablissement: "A",
            denominationUsuelleEtablissement: "ANCIEN NOM",
          },
          {
            dateFin: null,
            dateDebut: "2022-01-01",
            etatAdministratifEtablissement: "A",
            denominationUsuelleEtablissement: "ATOL OPTIQUE",
          },
        ],
      }),
    ).toMatchObject({
      businessName: "MA P'TITE BOITE",
      commercialName: "ATOL OPTIQUE",
    });
  });

  it("ignores a blank usual name", () => {
    expect(
      convertInseeRawEstablishmentToInseeEstablishmentDto({
        ...diffusibleEstablishment,
        periodesEtablissement: [
          {
            dateFin: null,
            dateDebut: "2022-01-01",
            etatAdministratifEtablissement: "A",
            denominationUsuelleEtablissement: " ",
          },
        ],
      }),
    ).not.toHaveProperty("commercialName");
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

describe("InseeSiretGateway", () => {
  const diffusibleEstablishment: InseeApiRawEstablishment = {
    ...validEstablishment,
    statutDiffusionEtablissement: "O",
    adresseEtablissement: {
      ...validEstablishment.adresseEtablissement,
      codeCommuneEtablissement: "75107",
    },
  };

  const expectedInseeEstablishment: InseeEstablishmentDto = {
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
    numberEmployeesRange: "",
  };

  const makeHttpClient = (
    routes: Partial<HttpClient<InseeExternalRoutes>>,
  ): HttpClient<InseeExternalRoutes> => ({
    getAccessToken: async () => ({
      status: 200,
      body: { access_token: "token" },
      headers: {},
    }),
    getEstablishmentBySiret: async () => ({
      status: 503,
      body: "Service Unavailable",
      headers: {},
    }),
    getEstablishmentUpdatedBetween: async () => ({
      status: 503,
      body: "Service Unavailable",
      headers: {},
    }),
    ...routes,
  });

  const makeGateway = (
    httpClient: HttpClient<InseeExternalRoutes>,
  ): InseeSiretGateway =>
    new InseeSiretGateway(
      {
        clientId: "client-id",
        clientSecret: "client-secret",
        username: "username",
        password: "password",
      },
      httpClient,
      new CustomTimeGateway(),
      noRetries,
      withNoCache,
    );

  const searchResponse = (
    etablissements: InseeApiRawEstablishment[],
  ): Awaited<
    ReturnType<HttpClient<InseeExternalRoutes>["getEstablishmentBySiret"]>
  > => ({
    status: 200,
    body: {
      header: {
        statut: 200,
        message: "OK",
        total: etablissements.length,
        debut: 0,
        nombre: etablissements.length,
      },
      etablissements,
    },
    headers: {},
  });

  it("returns the looked up establishment with its insee data", async () => {
    const gateway = makeGateway(
      makeHttpClient({
        getEstablishmentBySiret: async () =>
          searchResponse([diffusibleEstablishment]),
      }),
    );

    expectToEqual(await gateway.getEstablishmentBySiret("12345678901234"), {
      ...convertSirenRawEstablishmentToSirenEstablishmentDto(
        diffusibleEstablishment,
      ),
      inseeEstablishment: expectedInseeEstablishment,
    });
  });

  it("returns the looked up establishment without insee data when they are not usable", async () => {
    const establishment: InseeApiRawEstablishment = {
      ...validEstablishment,
      statutDiffusionEtablissement: undefined,
    };
    const gateway = makeGateway(
      makeHttpClient({
        getEstablishmentBySiret: async () => searchResponse([establishment]),
      }),
    );

    expectToEqual(
      await gateway.getEstablishmentBySiret("12345678901234"),
      convertSirenRawEstablishmentToSirenEstablishmentDto(establishment),
    );
  });

  describe("getInseeEstablishmentsBySirets", () => {
    it("searches all the sirets at once and returns the usable insee establishments by siret", async () => {
      const requestBodies: string[] = [];
      const gateway = makeGateway(
        makeHttpClient({
          getEstablishmentUpdatedBetween: async ({ body }) => {
            requestBodies.push(body);
            return searchResponse([
              diffusibleEstablishment,
              {
                ...diffusibleEstablishment,
                siret: "11112222333344",
                statutDiffusionEtablissement: undefined,
              },
            ]);
          },
        }),
      );

      expectToEqual(
        await gateway.getInseeEstablishmentsBySirets([
          "12345678901234",
          "11112222333344",
          "99998888777766",
        ]),
        { "12345678901234": expectedInseeEstablishment },
      );
      expectToEqual(requestBodies.length, 1);
      const searchParams = new URLSearchParams(requestBodies[0]);
      expectToEqual(
        searchParams.get("q"),
        "(siret:12345678901234 OR siret:11112222333344 OR siret:99998888777766)",
      );
      expectToEqual(searchParams.get("nombre"), "1000");
      expect(searchParams.get("champs")?.split(",")).toEqual(
        expect.arrayContaining([
          "statutDiffusionEtablissement",
          "indiceRepetitionEtablissement",
          "codeCommuneEtablissement",
          "denominationUsuelleEtablissement",
        ]),
      );
    });

    it("returns nothing when insee finds none of the sirets", async () => {
      const gateway = makeGateway(
        makeHttpClient({
          getEstablishmentUpdatedBetween: async () => ({
            status: 404,
            body: { header: { statut: 404, message: "Aucun élément trouvé" } },
            headers: {},
          }),
        }),
      );

      expectToEqual(
        await gateway.getInseeEstablishmentsBySirets(["99998888777766"]),
        {},
      );
    });

    it("fails on a not found answer that does not come from insee", async () => {
      const gateway = makeGateway(
        makeHttpClient({
          getEstablishmentUpdatedBetween: async () => ({
            status: 404,
            body: { httpStatus: 404, message: "No context-path matches" },
            headers: {},
          }),
        }),
      );

      await expect(
        gateway.getInseeEstablishmentsBySirets(["99998888777766"]),
      ).rejects.toThrow("INSEE API Failed with 404. More logs in datadog.");
    });

    it("fails with too many requests when insee is overloaded", async () => {
      const gateway = makeGateway(makeHttpClient({}));

      await expectPromiseToFailWithError(
        gateway.getInseeEstablishmentsBySirets(["12345678901234"]),
        errors.siretApi.tooManyRequests({
          serviceName: partnerNames.inseeSiret,
        }),
      );
    });

    it("fails when insee answers with an error", async () => {
      const gateway = makeGateway(
        makeHttpClient({
          getEstablishmentUpdatedBetween: async () => ({
            status: 400,
            body: { header: { statut: 400, message: "Requête invalide" } },
            headers: {},
          }),
        }),
      );

      await expect(
        gateway.getInseeEstablishmentsBySirets(["12345678901234"]),
      ).rejects.toThrow("INSEE API Failed with 400. More logs in datadog.");
    });

    it("fails when insee does not return every establishment found", async () => {
      const truncatedResponse = searchResponse([diffusibleEstablishment]);
      const gateway = makeGateway(
        makeHttpClient({
          getEstablishmentUpdatedBetween: async () => ({
            ...truncatedResponse,
            body: {
              ...truncatedResponse.body,
              header: { ...truncatedResponse.body.header, total: 2 },
            },
          }),
        }),
      );

      await expect(
        gateway.getInseeEstablishmentsBySirets([
          "12345678901234",
          "11112222333344",
        ]),
      ).rejects.toThrow(
        "INSEE API returned 1 of the 2 establishments found for 2 sirets.",
      );
    });

    it("returns nothing without requesting insee when there is no siret", async () => {
      const gateway = makeGateway(
        makeHttpClient({
          getAccessToken: async () => {
            throw new Error("insee should not be requested");
          },
        }),
      );

      expectToEqual(await gateway.getInseeEstablishmentsBySirets([]), {});
    });

    it("refuses more sirets than insee accepts in one search", async () => {
      const gateway = makeGateway(makeHttpClient({}));

      await expect(
        gateway.getInseeEstablishmentsBySirets(
          Array.from({ length: 1001 }, (_, index) =>
            index.toString().padStart(14, "0"),
          ),
        ),
      ).rejects.toThrow(
        "Cannot request more than 1000 sirets to INSEE API at once, received 1001.",
      );
    });
  });
});
