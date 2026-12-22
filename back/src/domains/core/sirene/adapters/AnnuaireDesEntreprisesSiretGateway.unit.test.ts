import { expectToEqual, type InseeEstablishmentDto } from "shared";
import type { HttpClient } from "shared-routes";
import { withNoCache } from "../../caching-gateway/adapters/withNoCache";
import type { SiretEstablishmentWithInseeDataDto } from "../ports/SiretGateway";
import {
  AnnuaireDesEntreprisesSiretGateway,
  convertAdeEstablishmentToInseeEstablishmentDto,
  convertAdeEstablishmentToSirenEstablishmentDto,
} from "./AnnuaireDesEntreprisesSiretGateway";
import type {
  AnnuaireDesEntreprisesSiretEstablishment,
  AnnuaireDesEntreprisesSiretRoutes,
} from "./AnnuaireDesEntreprisesSiretGateway.routes";
import { InMemorySiretGateway } from "./InMemorySiretGateway";

const validEstablishment: AnnuaireDesEntreprisesSiretEstablishment = {
  activite_principale: "78.3Z",
  nom_complet: "MA P'TITE BOITE - nom complet",
  matching_etablissements: [
    {
      nom_commercial: "MA P'TITE BOITE",
      siret: "12345678901234",
      adresse: "20 AVENUE DE SEGUR 75007 PARIS 7",
      etat_administratif: "A",
    },
  ],
  tranche_effectif_salarie: "01",
  siege: {
    activite_principale: "78.3Z",
  },
};

describe("convertAdeEstablishmentToSirenEstablishmentDto", () => {
  const closedEstablishment: AnnuaireDesEntreprisesSiretEstablishment = {
    ...validEstablishment,
    matching_etablissements: [
      {
        ...validEstablishment.matching_etablissements[0],
        etat_administratif: "F",
      },
    ],
  };

  it("marks an open establishment as open, regardless of the period count", async () => {
    const response =
      await convertAdeEstablishmentToSirenEstablishmentDto(closedEstablishment);
    expectToEqual(response, {
      siret: "12345678901234",
      businessName: "MA P'TITE BOITE",
      businessAddress: "20 AVENUE DE SEGUR 75007 PARIS 7",
      nafDto: { code: "783Z", nomenclature: "NAFRev2" },
      isOpen: false,
      numberEmployeesRange: "1-2",
    });
  });

  it("returns the parsed info when siret found", async () => {
    const response =
      await convertAdeEstablishmentToSirenEstablishmentDto(validEstablishment);
    expectToEqual(response, {
      siret: "12345678901234",
      businessName: "MA P'TITE BOITE",
      businessAddress: "20 AVENUE DE SEGUR 75007 PARIS 7",
      nafDto: { code: "783Z", nomenclature: "NAFRev2" },
      isOpen: true,
      numberEmployeesRange: "1-2",
    });
  });

  it("falls back to nom_complet if response does not contain nom_commercial", async () => {
    const response = await convertAdeEstablishmentToSirenEstablishmentDto({
      ...validEstablishment,
      matching_etablissements: [
        {
          ...validEstablishment.matching_etablissements[0],
          nom_commercial: null,
        },
      ],
    });

    expectToEqual(response, {
      siret: "12345678901234",
      businessName: validEstablishment.nom_complet,
      businessAddress: "20 AVENUE DE SEGUR 75007 PARIS 7",
      nafDto: { code: "783Z", nomenclature: "NAFRev2" },
      isOpen: true,
      numberEmployeesRange: "1-2",
    });
  });

  it("falls back to nom_complet if response contains an empty nom_commercial", async () => {
    const response = await convertAdeEstablishmentToSirenEstablishmentDto({
      ...validEstablishment,
      matching_etablissements: [
        {
          ...validEstablishment.matching_etablissements[0],
          nom_commercial: " ",
        },
      ],
    });

    expectToEqual(response, {
      siret: "12345678901234",
      businessName: validEstablishment.nom_complet,
      businessAddress: "20 AVENUE DE SEGUR 75007 PARIS 7",
      nafDto: { code: "783Z", nomenclature: "NAFRev2" },
      isOpen: true,
      numberEmployeesRange: "1-2",
    });
  });
});

const louvreEstablishment: AnnuaireDesEntreprisesSiretEstablishment = {
  activite_principale: "91.03Z",
  nom_complet: "ETABLISSEMENT PUBLIC DU MUSEE DU LOUVRE",
  matching_etablissements: [
    {
      siret: "18004623700012",
      etat_administratif: "A",
      adresse: "NUM 34 ET 36 34 QUAI FRANCOIS MITTERRAND 75001 PARIS",
      nom_commercial: null,
      commune: "75101",
      code_postal: "75001",
      libelle_commune: "PARIS",
      statut_diffusion_etablissement: "O",
    },
  ],
  tranche_effectif_salarie: "51",
  siege: { activite_principale: "91.03Z" },
};

const louvreInseeEstablishment: InseeEstablishmentDto = {
  siret: "18004623700012",
  businessName: "ETABLISSEMENT PUBLIC DU MUSEE DU LOUVRE",
  address: {
    streetNumberAndAddress: "NUM 34 ET 36 34 QUAI FRANCOIS MITTERRAND",
    postcode: "75001",
    city: "PARIS",
    departmentCode: "75",
  },
  communeInseeCode: "75101",
  diffusionStatus: "diffusible",
  isOpen: true,
  nafDto: { code: "9103Z", nomenclature: "NAFRev2" },
  numberEmployeesRange: "2000-4999",
};

describe("convertAdeEstablishmentToInseeEstablishmentDto", () => {
  const toInseeEstablishment = (
    adeEstablishment: AnnuaireDesEntreprisesSiretEstablishment,
  ) =>
    convertAdeEstablishmentToInseeEstablishmentDto(
      adeEstablishment,
      convertAdeEstablishmentToSirenEstablishmentDto(adeEstablishment),
    );

  it("maps the establishment with its street apart from its postcode and city", () => {
    expectToEqual(
      toInseeEstablishment(louvreEstablishment),
      louvreInseeEstablishment,
    );
  });

  it("keeps the commercial name beside the business name", () => {
    expect(
      toInseeEstablishment({
        ...louvreEstablishment,
        nom_complet: "OPTIQUE TREVOUX",
        matching_etablissements: [
          {
            ...louvreEstablishment.matching_etablissements[0],
            siret: "48881040900042",
            adresse:
              "CENTRE COMMERCIAL CARREFOUR MARKET 324 ROUTE DE LYON 01600 TREVOUX",
            nom_commercial: "ATOL OPTIQUE TREVOUX",
            commune: "01427",
            code_postal: "01600",
            libelle_commune: "TREVOUX",
          },
        ],
      }),
    ).toMatchObject({
      businessName: "OPTIQUE TREVOUX",
      commercialName: "ATOL OPTIQUE TREVOUX",
      address: {
        streetNumberAndAddress:
          "CENTRE COMMERCIAL CARREFOUR MARKET 324 ROUTE DE LYON",
        departmentCode: "01",
      },
    });
  });

  it("ignores a blank commercial name", () => {
    expect(
      toInseeEstablishment({
        ...louvreEstablishment,
        matching_etablissements: [
          {
            ...louvreEstablishment.matching_etablissements[0],
            nom_commercial: " ",
          },
        ],
      }),
    ).not.toHaveProperty("commercialName");
  });

  it("maps an address made only of its postcode and city to an empty street", () => {
    expect(
      toInseeEstablishment({
        ...louvreEstablishment,
        matching_etablissements: [
          {
            ...louvreEstablishment.matching_etablissements[0],
            adresse: "75001 PARIS",
          },
        ],
      }),
    ).toMatchObject({ address: { streetNumberAndAddress: "" } });
  });

  it("maps a partially diffusible establishment", () => {
    expect(
      toInseeEstablishment({
        ...louvreEstablishment,
        matching_etablissements: [
          {
            ...louvreEstablishment.matching_etablissements[0],
            statut_diffusion_etablissement: "P",
          },
        ],
      }),
    ).toMatchObject({ diffusionStatus: "partiallyDiffusible" });
  });

  it.each([
    {
      reason: "an address not ending with its postcode and city",
      overrides: {
        adresse: "34 QUAI FRANCOIS MITTERRAND 75058 PARIS CEDEX 01",
      },
    },
    { reason: "a missing commune", overrides: { commune: null } },
    {
      reason: "a missing postcode beside a diffused address",
      overrides: { code_postal: null },
    },
    {
      reason: "a missing diffusion status",
      overrides: { statut_diffusion_etablissement: undefined },
    },
    {
      reason: "a non diffused commune",
      overrides: { commune: "[NON-DIFFUSIBLE]" },
    },
    {
      reason: "a non diffused city",
      overrides: {
        libelle_commune: "[NON-DIFFUSIBLE]",
        adresse: "34 QUAI FRANCOIS MITTERRAND 75001 [NON-DIFFUSIBLE]",
      },
    },
  ])("returns nothing for $reason", ({ overrides }) => {
    expect(
      toInseeEstablishment({
        ...louvreEstablishment,
        matching_etablissements: [
          { ...louvreEstablishment.matching_etablissements[0], ...overrides },
        ],
      }),
    ).toBeUndefined();
  });

  it("drops the non diffused values of a partially diffusible establishment", () => {
    expectToEqual(
      toInseeEstablishment({
        ...louvreEstablishment,
        matching_etablissements: [
          {
            ...louvreEstablishment.matching_etablissements[0],
            statut_diffusion_etablissement: "P",
            nom_commercial: "[NON-DIFFUSIBLE]",
            adresse: "[NON-DIFFUSIBLE] 75001 PARIS",
            code_postal: "[NON-DIFFUSIBLE]",
          },
        ],
      }),
      {
        ...louvreInseeEstablishment,
        address: {
          ...louvreInseeEstablishment.address,
          streetNumberAndAddress: "",
          postcode: "",
        },
        diffusionStatus: "partiallyDiffusible",
      },
    );
  });

  it("drops a non diffused address without postcode of a partially diffusible establishment", () => {
    expectToEqual(
      toInseeEstablishment({
        ...louvreEstablishment,
        matching_etablissements: [
          {
            ...louvreEstablishment.matching_etablissements[0],
            statut_diffusion_etablissement: "P",
            adresse: "[NON-DIFFUSIBLE]",
            code_postal: null,
          },
        ],
      }),
      {
        ...louvreInseeEstablishment,
        address: {
          ...louvreInseeEstablishment.address,
          streetNumberAndAddress: "",
          postcode: "",
        },
        diffusionStatus: "partiallyDiffusible",
      },
    );
  });

  it("keeps a diffused commercial name beside a non diffused business name", () => {
    expectToEqual(
      toInseeEstablishment({
        ...louvreEstablishment,
        nom_complet: "[NON-DIFFUSIBLE]",
        matching_etablissements: [
          {
            ...louvreEstablishment.matching_etablissements[0],
            statut_diffusion_etablissement: "P",
            nom_commercial: "MUSEE DU LOUVRE",
          },
        ],
      }),
      {
        ...louvreInseeEstablishment,
        businessName: "",
        commercialName: "MUSEE DU LOUVRE",
        diffusionStatus: "partiallyDiffusible",
      },
    );
  });
});

describe("AnnuaireDesEntreprisesSiretGateway", () => {
  const makeGateway = (
    establishment: AnnuaireDesEntreprisesSiretEstablishment,
    fallbackGateway = new InMemorySiretGateway(),
  ): AnnuaireDesEntreprisesSiretGateway => {
    const httpClient: HttpClient<AnnuaireDesEntreprisesSiretRoutes> = {
      search: async () => ({
        status: 200,
        body: {
          results: [establishment],
          total_results: 1,
          page: 1,
          per_page: 10,
          total_pages: 1,
        },
        headers: {},
      }),
    };
    return new AnnuaireDesEntreprisesSiretGateway(
      httpClient,
      fallbackGateway,
      withNoCache,
    );
  };

  it("returns the establishment with its sirene data", async () => {
    expectToEqual(
      await makeGateway(louvreEstablishment).getEstablishmentBySiret(
        "18004623700012",
      ),
      {
        siret: "18004623700012",
        businessName: "ETABLISSEMENT PUBLIC DU MUSEE DU LOUVRE",
        businessAddress: "NUM 34 ET 36 34 QUAI FRANCOIS MITTERRAND 75001 PARIS",
        nafDto: { code: "9103Z", nomenclature: "NAFRev2" },
        numberEmployeesRange: "2000-4999",
        isOpen: true,
        inseeEstablishment: louvreInseeEstablishment,
      },
    );
  });

  it("returns the fallback establishment with its sirene data for a non diffusible establishment, closed ones included when asked", async () => {
    const fallbackGateway = new InMemorySiretGateway();
    const fallbackEstablishment: SiretEstablishmentWithInseeDataDto = {
      siret: "18004623700012",
      businessName: "MUSEE DU LOUVRE",
      businessAddress: "34 QUAI FRANCOIS MITTERRAND 75001 PARIS",
      nafDto: { code: "9103Z", nomenclature: "NAFRev2" },
      numberEmployeesRange: "2000-4999",
      isOpen: true,
      inseeEstablishment: {
        ...louvreInseeEstablishment,
        diffusionStatus: "partiallyDiffusible",
      },
    };
    fallbackGateway.setSirenEstablishment(fallbackEstablishment);

    expectToEqual(
      await makeGateway(
        { ...louvreEstablishment, nom_complet: "NON-DIFFUSIBLE" },
        fallbackGateway,
      ).getEstablishmentBySiret("18004623700012", true),
      fallbackEstablishment,
    );
    expectToEqual(fallbackGateway.establishmentLookups, [
      { siret: "18004623700012", includeClosedEstablishments: true },
    ]);
  });

  it("falls back on the fallback gateway when the annuaire des entreprises fails, closed establishments included when asked", async () => {
    const fallbackGateway = new InMemorySiretGateway();
    const httpClient: HttpClient<AnnuaireDesEntreprisesSiretRoutes> = {
      search: async () => {
        throw new Error("Annuaire des entreprises unavailable");
      },
    };

    await new AnnuaireDesEntreprisesSiretGateway(
      httpClient,
      fallbackGateway,
      withNoCache,
    ).getEstablishmentBySiret("18004623700012", true);

    expectToEqual(fallbackGateway.establishmentLookups, [
      { siret: "18004623700012", includeClosedEstablishments: true },
    ]);
  });

  it("returns the establishment without sirene data when its address cannot be split", async () => {
    const siretEstablishment = await makeGateway({
      ...louvreEstablishment,
      matching_etablissements: [
        {
          ...louvreEstablishment.matching_etablissements[0],
          adresse: "34 QUAI FRANCOIS MITTERRAND 75058 PARIS CEDEX 01",
        },
      ],
    }).getEstablishmentBySiret("18004623700012");

    expectToEqual(siretEstablishment, {
      siret: "18004623700012",
      businessName: "ETABLISSEMENT PUBLIC DU MUSEE DU LOUVRE",
      businessAddress: "34 QUAI FRANCOIS MITTERRAND 75058 PARIS CEDEX 01",
      nafDto: { code: "9103Z", nomenclature: "NAFRev2" },
      numberEmployeesRange: "2000-4999",
      isOpen: true,
    });
  });

  it("returns a closed establishment only when closed establishments are included", async () => {
    const gateway = makeGateway({
      ...louvreEstablishment,
      matching_etablissements: [
        {
          ...louvreEstablishment.matching_etablissements[0],
          etat_administratif: "F",
        },
      ],
    });

    expectToEqual(
      await gateway.getEstablishmentBySiret("18004623700012"),
      undefined,
    );
    expectToEqual(
      (await gateway.getEstablishmentBySiret("18004623700012", true))
        ?.inseeEstablishment?.isOpen,
      false,
    );
  });
});
