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
    const { totalRecords } = (await this.#transaction
      .selectFrom("conventions as c")
      .fullJoin("establishments as e", "c.siret", "e.siret")
      .groupBy((qb) => qb.fn.coalesce("c.siret", "e.siret"))
      .select([
        sql<number>`CAST
        (count(coalesce (c.siret, e.siret)) over () AS INTEGER)`.as(
          "totalRecords",
        ),
      ])
      .limit(1)
      .executeTakeFirst()) ?? { totalRecords: 0 };

    const totalPages = Math.ceil(Math.max(totalRecords, 1) / perPage);

    if (page > totalPages) {
      throw errors.establishment.badPagination({ page, totalPages, perPage });
    }

    const establishmentStats = await this.#establishmentStatsQuery()
      .orderBy("siret")
      .limit(perPage)
      .offset((page - 1) * perPage)
      .execute();

    return {
      data: establishmentStats.map(toEstablishmentStat),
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
    const establishmentStat = await this.#establishmentStatsQuery()
      .where((qb) => qb(qb.fn.coalesce("c.siret", "e.siret"), "=", siret))
      .executeTakeFirst();

    return establishmentStat && toEstablishmentStat(establishmentStat);
  }

  #establishmentStatsQuery() {
    return this.#transaction
      .selectFrom("conventions as c")
      .fullJoin("establishments as e", "c.siret", "e.siret")
      .groupBy(["c.siret", "e.siret", "e.name", "e.created_at"])
      .select((qb) => [
        qb.fn.coalesce("c.siret", "e.siret").$castTo<string>().as("siret"),
        qb.fn
          .coalesce("e.name", qb.fn.max("c.business_name"))
          .$castTo<string>()
          .as("name"),
        sql<number>`CAST
            (count(c.siret) AS INTEGER)`.as("numberOfConventions"),
        qb
          .case()
          .when("e.siret", "is", null)
          .then(false)
          .else(true)
          .end()
          .as("isReferenced"),
        sql<string>`CAST(e.created_at AS TEXT)`.as("referencedAt"),
        qb.fn.max("c.date_submission").as("lastConventionSubmittedAt"),
        qb
          .selectFrom("exchanges as ex")
          .innerJoin("discussions as d", "d.id", "ex.discussion_id")
          .where("d.siret", "=", sql<string>`coalesce(c.siret, e.siret)`)
          .select((sub) => sub.fn.max("ex.sent_at").as("lastMessageSentAt"))
          .as("lastMessageSentAt"),
      ]);
  }
}

const toEstablishmentStat = ({
  lastConventionSubmittedAt,
  lastMessageSentAt,
  ...rest
}: {
  siret: string;
  name: string;
  numberOfConventions: number;
  isReferenced: boolean;
  referencedAt: string;
  lastConventionSubmittedAt: Date | null;
  lastMessageSentAt: Date | null;
}): EstablishmentStat => ({
  ...rest,
  lastConventionSubmittedAt: lastConventionSubmittedAt?.toISOString() ?? null,
  lastMessageSentAt: lastMessageSentAt?.toISOString() ?? null,
});
