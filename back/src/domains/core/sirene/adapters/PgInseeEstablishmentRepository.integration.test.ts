import { subDays } from "date-fns";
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
    await db.deleteFrom("insee_establishments_to_fetch").execute();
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

  describe("deleteCheckedBefore", () => {
    it("deletes only the given sirets checked before the date", async () => {
      const previousCheckDate = new Date("2026-01-01T00:00:00.000Z");
      const laterCheckDate = new Date("2026-12-01T00:00:00.000Z");
      await repository.save({
        inseeEstablishments: [
          makeInseeEstablishment("11111111111111"),
          makeInseeEstablishment("22222222222222"),
        ],
        checkDate: previousCheckDate,
      });
      await repository.save({
        inseeEstablishments: [makeInseeEstablishment("33333333333333")],
        checkDate: laterCheckDate,
      });

      await repository.deleteCheckedBefore({
        sirets: ["11111111111111", "33333333333333", "44444444444444"],
        checkDate,
      });

      expectToEqual(
        (await getStoredRows()).map(({ siret, last_insee_check_date }) => ({
          siret,
          last_insee_check_date,
        })),
        [
          {
            siret: "22222222222222",
            last_insee_check_date: previousCheckDate,
          },
          { siret: "33333333333333", last_insee_check_date: laterCheckDate },
        ],
      );
    });

    it("deletes nothing without sirets", async () => {
      await repository.save({
        inseeEstablishments: [makeInseeEstablishment("11111111111111")],
        checkDate: new Date("2026-01-01T00:00:00.000Z"),
      });

      await repository.deleteCheckedBefore({ sirets: [], checkDate });

      expectToEqual(
        (await getStoredRows()).map(({ siret }) => siret),
        ["11111111111111"],
      );
    });
  });

  describe("getSiretsNotCheckedSince", () => {
    it("returns sirets checked strictly before the date, oldest check first then by siret, within the limit", async () => {
      await repository.save({
        inseeEstablishments: [makeInseeEstablishment("55555555555555")],
        checkDate: new Date("2026-01-01T00:00:00.000Z"),
      });
      await repository.save({
        inseeEstablishments: [makeInseeEstablishment("66666666666666")],
        checkDate: new Date("2026-11-01T00:00:00.000Z"),
      });
      await repository.save({
        inseeEstablishments: [makeInseeEstablishment("11111111111111")],
        checkDate: new Date("2026-03-01T00:00:00.000Z"),
      });
      await repository.save({
        inseeEstablishments: [makeInseeEstablishment("22222222222222")],
        checkDate: new Date("2026-01-01T00:00:00.000Z"),
      });
      await repository.save({
        inseeEstablishments: [makeInseeEstablishment("33333333333333")],
        checkDate: new Date("2026-02-01T00:00:00.000Z"),
      });
      await repository.save({
        inseeEstablishments: [makeInseeEstablishment("44444444444444")],
        checkDate,
      });

      expectToEqual(
        await repository.getSiretsNotCheckedSince({
          checkDate: new Date("2026-11-01T00:00:00.000Z"),
          limit: 2,
        }),
        ["22222222222222", "55555555555555"],
      );
      expectToEqual(
        await repository.getSiretsNotCheckedSince({
          checkDate: new Date("2026-11-01T00:00:00.000Z"),
          limit: 10,
        }),
        [
          "22222222222222",
          "55555555555555",
          "33333333333333",
          "11111111111111",
        ],
      );
    });
  });

  describe("sirets to fetch", () => {
    const tryDate = new Date("2026-11-30T03:00:00.000Z");
    const yesterday = subDays(tryDate, 1);
    const twoDaysAgo = subDays(tryDate, 2);

    const getStoredSiretsToFetch = () =>
      db
        .selectFrom("insee_establishments_to_fetch")
        .selectAll()
        .orderBy("siret")
        .execute();

    describe("getSiretsToFetchNotTriedSince", () => {
      beforeEach(async () => {
        await db
          .insertInto("insee_establishments_to_fetch")
          .values([
            {
              siret: "10000000000001",
              last_try_date: yesterday,
              last_batch_error: "error",
            },
            {
              siret: "10000000000002",
              last_try_date: null,
              last_batch_error: null,
            },
            {
              siret: "10000000000003",
              last_try_date: tryDate,
              last_batch_error: "error",
            },
            {
              siret: "10000000000004",
              last_try_date: twoDaysAgo,
              last_batch_error: "error",
            },
            {
              siret: "10000000000000",
              last_try_date: null,
              last_batch_error: null,
            },
          ])
          .execute();
      });

      it("returns the sirets never tried first, then the oldest tries, excluding those tried since the given date", async () => {
        expectToEqual(
          await repository.getSiretsToFetchNotTriedSince({
            tryDate: tryDate,
            limit: 10,
          }),
          [
            "10000000000000",
            "10000000000002",
            "10000000000004",
            "10000000000001",
          ],
        );
      });

      it("returns at most the given limit", async () => {
        expectToEqual(
          await repository.getSiretsToFetchNotTriedSince({
            tryDate: tryDate,
            limit: 3,
          }),
          ["10000000000000", "10000000000002", "10000000000004"],
        );
      });
    });

    describe("deleteSiretsToFetch and markSiretsToFetchAsFailed", () => {
      beforeEach(async () => {
        await db
          .insertInto("insee_establishments_to_fetch")
          .values(
            ["10000000000001", "10000000000002", "10000000000003"].map(
              (siret) => ({
                siret,
                last_try_date: null,
                last_batch_error: null,
              }),
            ),
          )
          .execute();
      });

      it("deletes the given sirets only", async () => {
        await repository.deleteSiretsToFetch([
          "10000000000001",
          "10000000000003",
        ]);
        await repository.deleteSiretsToFetch([]);

        expectToEqual(await getStoredSiretsToFetch(), [
          {
            siret: "10000000000002",
            last_try_date: null,
            last_batch_error: null,
          },
        ]);
      });

      it("records the try date and the batch error of the given sirets only", async () => {
        await repository.markSiretsToFetchAsFailed({
          sirets: ["10000000000001", "10000000000002"],
          tryDate: yesterday,
          batchError: "first error",
        });
        await repository.markSiretsToFetchAsFailed({
          sirets: ["10000000000002"],
          tryDate: tryDate,
          batchError: "second error",
        });
        await repository.markSiretsToFetchAsFailed({
          sirets: [],
          tryDate: tryDate,
          batchError: "ignored",
        });

        expectToEqual(await getStoredSiretsToFetch(), [
          {
            siret: "10000000000001",
            last_try_date: yesterday,
            last_batch_error: "first error",
          },
          {
            siret: "10000000000002",
            last_try_date: tryDate,
            last_batch_error: "second error",
          },
          {
            siret: "10000000000003",
            last_try_date: null,
            last_batch_error: null,
          },
        ]);
      });
    });
  });
});
