import type { Pool } from "pg";
import {
  AgencyDtoBuilder,
  ConnectedUserBuilder,
  ConventionDtoBuilder,
  expectToEqual,
  type InseeEstablishmentDto,
  type SiretDto,
} from "shared";
import {
  type KyselyDb,
  makeKyselyDb,
} from "../../../../config/pg/kysely/kyselyUtils";
import { makeTestPgPool } from "../../../../config/pg/pgPool";
import { toAgencyWithRights } from "../../../../utils/agency";
import { PgAgencyRepository } from "../../../agency/adapters/PgAgencyRepository";
import { PgConventionRepository } from "../../../convention/adapters/PgConventionRepository";
import { PgEstablishmentAggregateRepository } from "../../../establishment/adapters/PgEstablishmentAggregateRepository";
import { EstablishmentAggregateBuilder } from "../../../establishment/helpers/EstablishmentBuilders";
import { PgUserRepository } from "../../authentication/connected-user/adapters/PgUserRepository";
import { UuidV4Generator } from "../../uuid-generator/adapters/UuidGeneratorImplementations";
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
  const uuidGenerator = new UuidV4Generator();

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
        inseeEstablishments: [makeInseeEstablishment("11111111111111")],
        checkDate: new Date("2026-01-01T00:00:00.000Z"),
      });

      await repository.save({
        inseeEstablishments: [
          makeInseeEstablishment("11111111111111", {
            businessName: "NOUVEAU NOM",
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
          diffusion_status: "diffusible",
          is_open: false,
          naf_code: "7820Z",
          naf_nomenclature: "NAFRev2",
          number_employees: "10-19",
          last_insee_check_date: checkDate,
        },
      ]);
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

  describe("markAsChecked", () => {
    it("updates only the check date of the given sirets checked before", async () => {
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

      await repository.markAsChecked({
        sirets: ["11111111111111", "33333333333333", "44444444444444"],
        checkDate,
      });

      expectToEqual(
        (await getStoredRows()).map(({ siret, last_insee_check_date }) => ({
          siret,
          last_insee_check_date,
        })),
        [
          { siret: "11111111111111", last_insee_check_date: checkDate },
          {
            siret: "22222222222222",
            last_insee_check_date: previousCheckDate,
          },
          { siret: "33333333333333", last_insee_check_date: laterCheckDate },
        ],
      );
    });
  });

  describe("getSiretsNotCheckedSince", () => {
    it("returns sirets checked before the date, oldest check first, within the limit", async () => {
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
        ["22222222222222", "33333333333333"],
      );
      expectToEqual(
        await repository.getSiretsNotCheckedSince({
          checkDate: new Date("2026-11-01T00:00:00.000Z"),
          limit: 10,
        }),
        ["22222222222222", "33333333333333", "11111111111111"],
      );
    });
  });

  describe("getSiretsOfEstablishmentsAndConventionsWithoutInseeData", () => {
    const establishmentOnlySiret = "10000000000001";
    const conventionOnlySiret = "10000000000002";
    const establishmentAndConventionSiret = "10000000000003";
    const siretAlreadyInInseeData = "10000000000004";
    const malformedConventionSiret = "1000000000005";

    beforeEach(async () => {
      await db.deleteFrom("users__agencies").execute();
      await db.deleteFrom("users").execute();
      await db.deleteFrom("establishments__users").execute();
      await db.deleteFrom("establishments_location_positions").execute();
      await db.deleteFrom("establishments_location_infos").execute();
      await db.deleteFrom("immersion_offers").execute();
      await db.deleteFrom("establishments").execute();
      await db.deleteFrom("convention_drafts").execute();
      await db.deleteFrom("convention_templates").execute();
      await db.deleteFrom("conventions").execute();
      await db.deleteFrom("agencies").execute();
      await db.deleteFrom("actors").execute();

      const establishmentRepository = new PgEstablishmentAggregateRepository(
        db,
      );
      for (const siret of [
        establishmentOnlySiret,
        establishmentAndConventionSiret,
        siretAlreadyInInseeData,
      ])
        await establishmentRepository.insertEstablishmentAggregate(
          new EstablishmentAggregateBuilder()
            .withEstablishmentSiret(siret)
            .withLocationId(uuidGenerator.new())
            .withUserRights([])
            .build(),
        );

      const validator = new ConnectedUserBuilder()
        .withId(uuidGenerator.new())
        .withEmail("validator@agency.fr")
        .buildUser();
      await new PgUserRepository(db).save(validator);
      const agency = new AgencyDtoBuilder().withId(uuidGenerator.new()).build();
      await new PgAgencyRepository(db).insert(
        toAgencyWithRights(agency, {
          [validator.id]: { isNotifiedByEmail: false, roles: ["validator"] },
        }),
      );

      const conventionRepository = new PgConventionRepository(db);
      for (const siret of [
        conventionOnlySiret,
        establishmentAndConventionSiret,
        conventionOnlySiret,
        malformedConventionSiret,
      ])
        await conventionRepository.save(
          new ConventionDtoBuilder()
            .withId(uuidGenerator.new())
            .withAgencyId(agency.id)
            .withSiret(siret)
            .build(),
        );

      await repository.save({
        inseeEstablishments: [makeInseeEstablishment(siretAlreadyInInseeData)],
        checkDate,
      });
    });

    it("returns distinct well formed sirets of establishments and conventions missing from insee data, ordered by siret", async () => {
      expectToEqual(
        await repository.getSiretsOfEstablishmentsAndConventionsWithoutInseeData(
          { afterSiret: null, limit: 10 },
        ),
        [
          establishmentOnlySiret,
          conventionOnlySiret,
          establishmentAndConventionSiret,
        ],
      );
    });

    it("paginates after the given siret within the limit", async () => {
      expectToEqual(
        await repository.getSiretsOfEstablishmentsAndConventionsWithoutInseeData(
          { afterSiret: null, limit: 2 },
        ),
        [establishmentOnlySiret, conventionOnlySiret],
      );
      expectToEqual(
        await repository.getSiretsOfEstablishmentsAndConventionsWithoutInseeData(
          { afterSiret: conventionOnlySiret, limit: 2 },
        ),
        [establishmentAndConventionSiret],
      );
    });
  });
});
