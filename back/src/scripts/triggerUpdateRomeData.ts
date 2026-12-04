import "./instrumentSentryCron";
import { sql } from "kysely";
import { Pool } from "pg";
import { map, splitEvery } from "ramda";
import {
  type MacroCompetenceCode,
  type MacroCompetenceDto,
  pipeWithValue,
  type RomeCode,
  random,
  removeDiacritics,
  sleep,
} from "shared";
import { createAxiosSharedClient } from "shared-routes/axios";
import { AppConfig } from "../config/bootstrap/appConfig";
import { makeConnectedRedisClient } from "../config/bootstrap/cache";
import { type KyselyDb, makeKyselyDb } from "../config/pg/kysely/kyselyUtils";
import {
  type AppellationWithShortLabel,
  HttpRome4Gateway,
  makeRome4Routes,
} from "../domains/agency/adapters/ft-agencies-referential/HttpRome4Gateway";
import { createFranceTravailRoutes } from "../domains/convention/adapters/france-travail-gateway/FranceTravailRoutes";
import { HttpFranceTravailGateway } from "../domains/convention/adapters/france-travail-gateway/HttpFranceTravailGateway";
import { makeRedisWithCache } from "../domains/core/caching-gateway/adapters/makeRedisWithCache";
import {
  defaultMaxBackoffPeriodMs,
  defaultRetryDeadlineMs,
  ExponentialBackoffRetryStrategy,
} from "../domains/core/retry-strategy/adapters/ExponentialBackoffRetryStrategy";
import { noRetries } from "../domains/core/retry-strategy/ports/RetryStrategy";
import { RealTimeGateway } from "../domains/core/time-gateway/adapters/RealTimeGateway";
import { makeAxiosInstances } from "../utils/axiosUtils";
import { createLogger } from "../utils/logger";
import { handleCRONScript } from "./handleCRONScript";
import { monitoredAsUseCase } from "./utils";

const logger = createLogger(__filename);
const config = AppConfig.createFromEnv();

const removeAccentsAndParenthesis = (str: string) =>
  removeDiacritics(str).replace(/[()[\]]/g, "");

const main = async () => {
  const redisClient = await makeConnectedRedisClient(config);
  const dbUrl = config.pgImmersionDbUrl;
  const pool = new Pool({
    connectionString: dbUrl,
  });
  const db = makeKyselyDb(pool, { skipErrorLog: true });

  const withCache = makeRedisWithCache({
    defaultCacheDurationInHours: 1,
    redisClient,
  });

  const franceTravailRoutes = createFranceTravailRoutes({
    ftApiUrl: config.ftApiUrl,
    ftEnterpriseUrl: config.ftEnterpriseUrl,
  });

  const franceTravailGateway = new HttpFranceTravailGateway(
    createAxiosSharedClient(
      franceTravailRoutes,
      makeAxiosInstances(config.externalAxiosTimeout).axiosWithValidateStatus,
    ),
    withCache,
    config.ftApiUrl,
    config.franceTravailAccessTokenConfig,
    noRetries,
    franceTravailRoutes,
  );

  const retryStrategy = new ExponentialBackoffRetryStrategy(
    defaultMaxBackoffPeriodMs,
    defaultRetryDeadlineMs,
    new RealTimeGateway(),
    sleep,
    random,
  );

  const httpRome4Gateway = new HttpRome4Gateway(
    createAxiosSharedClient(
      makeRome4Routes(config.ftApiUrl),
      makeAxiosInstances(config.externalAxiosTimeout)
        .axiosWithoutValidateStatus,
    ),
    franceTravailGateway,
    config.franceTravailClientId,
    retryStrategy,
  );

  const romes = await httpRome4Gateway.getAllRomes();

  const numberOfRomes = await db.transaction().execute(async (trx) => {
    await trx
      .insertInto("public_romes_data")
      .values(
        romes.map(({ romeCode, romeLabel }) => ({
          code_rome: romeCode,
          libelle_rome: romeLabel,
          libelle_rome_tsvector: sql`to_tsvector('french', ${romeLabel} )`,
        })),
      )
      .onConflict((oc) =>
        oc.column("code_rome").doUpdateSet(({ ref }) => ({
          libelle_rome: ref("excluded.libelle_rome"),
          libelle_rome_tsvector: sql`to_tsvector
              ('french', ${ref("excluded.libelle_rome")})`,
        })),
      )
      .execute();
    return romes.length;
  });

  const numberOfAppellations = await db.transaction().execute(async (trx) => {
    const appellations = await httpRome4Gateway.getAllAppellations();
    await Promise.all(
      pipeWithValue(
        appellations,
        splitEvery(5000),
        map(insertAppellations(trx)),
      ),
    );
    return appellations.length;
  });

  const macroCompetences = await httpRome4Gateway.getAllMacroCompetences();
  const romeCodes = new Set(romes.map(({ romeCode }) => romeCode));

  const romesMacroCompetences: RomeMacroCompetence[] = [];
  for (const { code: macroCompetenceCode } of macroCompetences) {
    const codes =
      await httpRome4Gateway.getRomeCodesOfMacroCompetence(macroCompetenceCode);
    romesMacroCompetences.push(
      ...codes
        .filter((romeCode) => romeCodes.has(romeCode))
        .map((romeCode) => ({ romeCode, macroCompetenceCode })),
    );
  }

  await db.transaction().execute(async (trx) => {
    await upsertMacroCompetences(trx, macroCompetences);
    await deleteObsoleteMacroCompetencesNotUsedByOffers(trx, macroCompetences);
    await trx.deleteFrom("public_romes_macro_competences").execute();
    await Promise.all(
      pipeWithValue(
        romesMacroCompetences,
        splitEvery(10000),
        map(insertRomesMacroCompetences(trx)),
      ),
    );
  });

  await pool.end();
  await redisClient.disconnect();

  return {
    numberOfRomes,
    numberOfAppellations,
    numberOfMacroCompetences: macroCompetences.length,
    numberOfRomesMacroCompetences: romesMacroCompetences.length,
  };
};

type RomeMacroCompetence = {
  romeCode: RomeCode;
  macroCompetenceCode: MacroCompetenceCode;
};

const upsertMacroCompetences = (
  db: KyselyDb,
  macroCompetences: MacroCompetenceDto[],
) =>
  db
    .insertInto("public_macro_competences_data")
    .values(
      macroCompetences.map(({ code, label, type }) => ({
        code,
        libelle: label,
        type,
      })),
    )
    .onConflict((oc) =>
      oc.column("code").doUpdateSet(({ ref }) => ({
        libelle: ref("excluded.libelle"),
        type: ref("excluded.type"),
      })),
    )
    .execute();

const deleteObsoleteMacroCompetencesNotUsedByOffers = (
  db: KyselyDb,
  macroCompetences: MacroCompetenceDto[],
) =>
  db
    .deleteFrom("public_macro_competences_data")
    .where(
      "code",
      "not in",
      macroCompetences.map(({ code }) => code),
    )
    .where(({ exists, not, selectFrom }) =>
      not(
        exists(
          selectFrom("immersion_offers_macro_competences")
            .select("code_macro_competence")
            .whereRef(
              "immersion_offers_macro_competences.code_macro_competence",
              "=",
              "public_macro_competences_data.code",
            ),
        ),
      ),
    )
    .execute();

const insertRomesMacroCompetences =
  (db: KyselyDb) => (romesMacroCompetences: RomeMacroCompetence[]) =>
    db
      .insertInto("public_romes_macro_competences")
      .values(
        romesMacroCompetences.map(({ romeCode, macroCompetenceCode }) => ({
          code_rome: romeCode,
          code_macro_competence: macroCompetenceCode,
        })),
      )
      .execute();

const insertAppellations =
  (db: KyselyDb) => (appellations: AppellationWithShortLabel[]) =>
    db
      .insertInto("public_appellations_data")
      .values(
        appellations.map(
          ({
            appellationCode,
            appellationLabel,
            appellationLabelShort,
            romeCode,
          }) => {
            const labelWithoutSpecialCharacters =
              removeAccentsAndParenthesis(appellationLabel);
            return {
              ogr_appellation: Number.parseInt(appellationCode, 10),
              code_rome: romeCode,
              libelle_appellation_long: appellationLabel,
              libelle_appellation_long_without_special_char:
                labelWithoutSpecialCharacters,
              libelle_appellation_long_tsvector: sql`to_tsvector('french', ${labelWithoutSpecialCharacters} )`,
              libelle_appellation_court: appellationLabelShort,
            };
          },
        ),
      )
      .onConflict((oc) =>
        oc.column("ogr_appellation").doUpdateSet(({ ref }) => ({
          code_rome: ref("excluded.code_rome"),
          libelle_appellation_long: ref("excluded.libelle_appellation_long"),
          libelle_appellation_long_without_special_char: ref(
            "excluded.libelle_appellation_long_without_special_char",
          ),
          libelle_appellation_long_tsvector: ref(
            "excluded.libelle_appellation_long_tsvector",
          ),
          libelle_appellation_court: ref("excluded.libelle_appellation_court"),
        })),
      )
      .execute();

handleCRONScript({
  name: "update-rome-data-from-france-travail-ROME-4-api",
  config,
  script: monitoredAsUseCase({
    name: "UpdateRome4DataFromFtApi",
    cb: main,
  }),
  handleResults: ({
    numberOfAppellations,
    numberOfRomes,
    numberOfMacroCompetences,
    numberOfRomesMacroCompetences,
  }) =>
    [
      "Updated successfully rome, appellations and macro competences data from ROME-4 API",
      `Number of romes: ${numberOfRomes}`,
      `Number of appellations: ${numberOfAppellations}`,
      `Number of macro competences: ${numberOfMacroCompetences}`,
      `Number of romes macro competences links: ${numberOfRomesMacroCompetences}`,
    ].join("\n"),
  logger,
  monitorConfig: {
    schedule: { type: "interval", unit: "month", value: 1 },
    checkinMargin: 2 * 24 * 60,
  },
});
