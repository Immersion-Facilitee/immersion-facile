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
  it("returns the looked up establishment with its insee data", async () => {
    const establishment: InseeApiRawEstablishment = {
      ...validEstablishment,
      statutDiffusionEtablissement: "O",
      adresseEtablissement: {
        ...validEstablishment.adresseEtablissement,
        codeCommuneEtablissement: "75107",
      },
    };
    const httpClient: HttpClient<InseeExternalRoutes> = {
      getAccessToken: async () => ({
        status: 200,
        body: { access_token: "token" },
        headers: {},
      }),
      getEstablishmentBySiret: async () => ({
        status: 200,
        body: {
          header: { statut: 200, message: "OK", total: 1, debut: 0, nombre: 1 },
          etablissements: [establishment],
        },
        headers: {},
      }),
      getEstablishmentUpdatedBetween: async () => ({
        status: 503,
        body: "Service Unavailable",
        headers: {},
      }),
    };
    const gateway = new InseeSiretGateway(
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

    expectToEqual(await gateway.getEstablishmentBySiret("12345678901234"), {
      ...convertSirenRawEstablishmentToSirenEstablishmentDto(establishment),
      inseeEstablishment: {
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
      },
    });
  });

  it("returns the looked up establishment without insee data when they are not usable", async () => {
    const establishment: InseeApiRawEstablishment = {
      ...validEstablishment,
      statutDiffusionEtablissement: undefined,
    };
    const httpClient: HttpClient<InseeExternalRoutes> = {
      getAccessToken: async () => ({
        status: 200,
        body: { access_token: "token" },
        headers: {},
      }),
      getEstablishmentBySiret: async () => ({
        status: 200,
        body: {
          header: { statut: 200, message: "OK", total: 1, debut: 0, nombre: 1 },
          etablissements: [establishment],
        },
        headers: {},
      }),
      getEstablishmentUpdatedBetween: async () => ({
        status: 503,
        body: "Service Unavailable",
        headers: {},
      }),
    };
    const gateway = new InseeSiretGateway(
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

    expectToEqual(
      await gateway.getEstablishmentBySiret("12345678901234"),
      convertSirenRawEstablishmentToSirenEstablishmentDto(establishment),
    );
  });
});
