import { sql } from "kysely";
import {
  type DataWithPagination,
  errors,
  type PaginationQueryParams,
  type SiretDto,
} from "shared";
import type { KyselyDb } from "../../../../config/pg/kysely/kyselyUtils";
import type { StatisticQueries } from "../ports/StatisticQueries";
import type { EstablishmentStat } from "../use-cases/GetEstablishmentStats";

export class PgStatisticQueries implements StatisticQueries {
  #transaction: KyselyDb;

  constructor(transaction: KyselyDb) {
    this.#transaction = transaction;
  }

  public async getEstablishmentStats({
    page,
    perPage,
  }: Required<PaginationQueryParams>): Promise<
    DataWithPagination<EstablishmentStat>
  > {
    const { totalRecords } = await this.#transaction
      .selectFrom((qb) =>
        qb
          .selectFrom("conventions")
          .select("siret")
          .union(qb.selectFrom("establishments").select("siret"))
          .as("sirets"),
      )
      .select(sql<number>`CAST(count(*) AS INTEGER)`.as("totalRecords"))
      .executeTakeFirstOrThrow();

    const totalPages = Math.ceil(Math.max(totalRecords, 1) / perPage);

    if (page > totalPages) {
      throw errors.establishment.badPagination({ page, totalPages, perPage });
    }

    const establishmentStats = await this.#transaction
      .selectFrom((qb) =>
        qb
          .selectFrom(
            conventionStatsBySiretAndBusinessName(this.#transaction).as("c"),
          )
          .fullJoin("establishments as e", "c.siret", "e.siret")
          .select((qb) => [
            qb.fn.coalesce("c.siret", "e.siret").$castTo<string>().as("siret"),
            qb.fn
              .coalesce("e.name", "c.business_name")
              .$castTo<string>()
              .as("name"),
            qb.fn
              .coalesce("c.numberOfConventions", sql<number>`0`)
              .$castTo<number>()
              .as("numberOfConventions"),
            qb
              .case()
              .when("e.siret", "is", null)
              .then(false)
              .else(true)
              .end()
              .as("isReferenced"),
            sql<string | null>`CAST(e.created_at AS TEXT)`.as("referencedAt"),
            sql<string | null>`CAST(c."lastConventionSubmittedAt" AS TEXT)`.as(
              "lastConventionSubmittedAt",
            ),
          ])
          .orderBy("siret")
          .limit(perPage)
          .offset((page - 1) * perPage)
          .as("p"),
      )
      .selectAll("p")
      .select((qb) => [
        qb
          .selectFrom("exchanges as ex")
          .innerJoin("discussions as d", "d.id", "ex.discussion_id")
          .whereRef("d.siret", "=", "p.siret")
          .select(
            sql<string | null>`CAST(max(ex.sent_at) AS TEXT)`.as(
              "lastMessageSentAt",
            ),
          )
          .as("lastMessageSentAt"),
      ])
      .orderBy("p.siret")
      .execute();

    return {
      data: establishmentStats,
      pagination: {
        totalRecords,
        totalPages,
        numberPerPage: perPage,
        currentPage: page,
      },
    };
  }

  public async getEstablishmentStatBySiret(
    siret: SiretDto,
  ): Promise<EstablishmentStat | undefined> {
    return this.#transaction
      .selectFrom(
        conventionStatsBySiretAndBusinessName(this.#transaction)
          .where("siret", "=", siret)
          .as("c"),
      )
      .fullJoin(
        (qb) =>
          qb
            .selectFrom("establishments")
            .select(["siret", "name", "created_at"])
            .where("siret", "=", siret)
            .as("e"),
        (join) => join.onRef("c.siret", "=", "e.siret"),
      )
      .select((qb) => [
        qb.fn.coalesce("c.siret", "e.siret").$castTo<string>().as("siret"),
        qb.fn
          .coalesce("e.name", "c.business_name")
          .$castTo<string>()
          .as("name"),
        qb.fn
          .coalesce("c.numberOfConventions", sql<number>`0`)
          .$castTo<number>()
          .as("numberOfConventions"),
        qb
          .case()
          .when("e.siret", "is", null)
          .then(false)
          .else(true)
          .end()
          .as("isReferenced"),
        sql<string | null>`CAST(e.created_at AS TEXT)`.as("referencedAt"),
        sql<string | null>`CAST(c."lastConventionSubmittedAt" AS TEXT)`.as(
          "lastConventionSubmittedAt",
        ),
        qb
          .selectFrom("exchanges as ex")
          .innerJoin("discussions as d", "d.id", "ex.discussion_id")
          .where("d.siret", "=", siret)
          .select(
            sql<string | null>`CAST(max(ex.sent_at) AS TEXT)`.as(
              "lastMessageSentAt",
            ),
          )
          .as("lastMessageSentAt"),
      ])
      .executeTakeFirst();
  }
}

const conventionStatsBySiretAndBusinessName = (db: KyselyDb) =>
  db
    .selectFrom("conventions")
    .groupBy(["siret", "business_name"])
    .select((qb) => [
      "siret",
      "business_name",
      sql<number>`CAST(count(*) AS INTEGER)`.as("numberOfConventions"),
      qb.fn.max("date_submission").as("lastConventionSubmittedAt"),
    ]);
