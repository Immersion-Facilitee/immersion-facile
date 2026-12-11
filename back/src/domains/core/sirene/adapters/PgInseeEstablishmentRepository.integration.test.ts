import type { Pool } from "pg";
import {
  expectToEqual,
  type InseeEstablishmentDto,
  type SiretDto,
} from "shared";
import {
  type KyselyDb,
  makeKyselyDb,
} from "../../../../config/pg/kysely/kyselyUtils";
import { makeTestPgPool } from "../../../../config/pg/pgPool";
import { PgInseeEstablishmentRepository } from "./PgInseeEstablishmentRepository";

const makeInseeEstablishment = (
  siret: SiretDto,
  overrides: Partial<InseeEstablishmentDto> = {},
): InseeEstablishmentDto => ({
  siret,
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
  nafDto: { code: "7820Z", nomenclature: "NAFRev2" },
  numberEmployeesRange: "10-19",
  ...overrides,
});

describe("PgInseeEstablishmentRepository", () => {
  let pool: Pool;
  let db: KyselyDb;
  let repository: PgInseeEstablishmentRepository;

  const checkDate = new Date("2026-11-30T03:00:00.000Z");

  beforeAll(async () => {
    pool = makeTestPgPool();
    db = makeKyselyDb(pool);
  });

  beforeEach(async () => {
    repository = new PgInseeEstablishmentRepository(db);
    await db.deleteFrom("insee_establishments_data").execute();
  });

  afterAll(async () => {
    await pool.end();
  });

  const getStoredRows = () =>
    db
      .selectFrom("insee_establishments_data")
      .selectAll()
      .orderBy("siret")
      .execute();

  describe("getBySiret", () => {
    it("returns the stored insee establishment with its check date, or undefined", async () => {
      const withoutNaf = makeInseeEstablishment("11111111111111", {
        nafDto: undefined,
        diffusionStatus: "partiallyDiffusible",
        commercialName: "ATOL OPTIQUE",
      });
      await repository.save({ inseeEstablishments: [withoutNaf], checkDate });

      expectToEqual(await repository.getBySiret("11111111111111"), {
        inseeEstablishment: withoutNaf,
        lastInseeCheckDate: checkDate,
      });
      expectToEqual(await repository.getBySiret("22222222222222"), undefined);
    });
  });

  describe("save", () => {
    it("inserts insee establishments with their check date", async () => {
      await repository.save({
        inseeEstablishments: [
          makeInseeEstablishment("11111111111111"),
          makeInseeEstablishment("22222222222222", {
            diffusionStatus: "partiallyDiffusible",
            isOpen: false,
            nafDto: undefined,
          }),
        ],
        checkDate,
      });

      expectToEqual(await getStoredRows(), [
        {
          siret: "11111111111111",
          name: "MA P'TITE BOITE",
          commercial_name: null,
          street_number_and_address: "20 AVENUE DE SEGUR",
          postcode: "75007",
          city: "PARIS 7",
          department_code: "75",
          commune_insee_code: "75107",
          diffusion_status: "diffusible",
          is_open: true,
          naf_code: "7820Z",
          naf_nomenclature: "NAFRev2",
          number_employees: "10-19",
          last_insee_check_date: checkDate,
        },
        {
          siret: "22222222222222",
          name: "MA P'TITE BOITE",
          commercial_name: null,
          street_number_and_address: "20 AVENUE DE SEGUR",
          postcode: "75007",
          city: "PARIS 7",
          department_code: "75",
          commune_insee_code: "75107",
          diffusion_status: "partiallyDiffusible",
          is_open: false,
          naf_code: null,
          naf_nomenclature: null,
          number_employees: "10-19",
          last_insee_check_date: checkDate,
        },
      ]);
    });

    it("updates an already stored insee establishment", async () => {
      await repository.save({
        inseeEstablishments: [
          makeInseeEstablishment("11111111111111", {
            commercialName: "ANCIEN NOM COMMERCIAL",
          }),
        ],
        checkDate: new Date("2026-01-01T00:00:00.000Z"),
      });

      await repository.save({
        inseeEstablishments: [
          makeInseeEstablishment("11111111111111", {
            businessName: "NOUVEAU NOM",
            diffusionStatus: "partiallyDiffusible",
            nafDto: undefined,
            numberEmployeesRange: "20-49",
            address: {
              streetNumberAndAddress: "1 RUE DE LA REPUBLIQUE",
              postcode: "69001",
              city: "LYON 1ER",
              departmentCode: "69",
            },
            communeInseeCode: "69381",
            isOpen: false,
          }),
        ],
        checkDate,
      });

      expectToEqual(await getStoredRows(), [
        {
          siret: "11111111111111",
          name: "NOUVEAU NOM",
          commercial_name: null,
          street_number_and_address: "1 RUE DE LA REPUBLIQUE",
          postcode: "69001",
          city: "LYON 1ER",
          department_code: "69",
          commune_insee_code: "69381",
          diffusion_status: "partiallyDiffusible",
          is_open: false,
          naf_code: null,
          naf_nomenclature: null,
          number_employees: "20-49",
          last_insee_check_date: checkDate,
        },
      ]);
    });

    it("saves nothing when there is no insee establishment", async () => {
      await repository.save({ inseeEstablishments: [], checkDate });

      expectToEqual(await getStoredRows(), []);
    });

    it("keeps a stored insee establishment checked after the one to save", async () => {
      await repository.save({
        inseeEstablishments: [
          makeInseeEstablishment("11111111111111", { isOpen: false }),
        ],
        checkDate,
      });

      await repository.save({
        inseeEstablishments: [makeInseeEstablishment("11111111111111")],
        checkDate: new Date("2026-01-01T00:00:00.000Z"),
      });

      expectToEqual(await repository.getBySiret("11111111111111"), {
        inseeEstablishment: makeInseeEstablishment("11111111111111", {
          isOpen: false,
        }),
        lastInseeCheckDate: checkDate,
      });
    });
  });
});
