import type { DataWithPagination, SiretDto } from "shared";
import type { StatisticQueries } from "../ports/StatisticQueries";
import type { EstablishmentStat } from "../use-cases/GetEstablishmentStats";

export const fakeEstablishmentStatsResponse: DataWithPagination<EstablishmentStat> =
  {
    data: [
      {
        siret: "42000000004200",
        name: "My fake establishment",
        numberOfConventions: 3,
        isReferenced: true,
        referencedAt: "2023-01-01T00:00:00.000Z",
        lastConventionSubmittedAt: "2024-03-15T00:00:00.000Z",
        lastMessageSentAt: "2024-04-02T00:00:00.000Z",
      },
    ],
    pagination: {
      totalRecords: 1,
      totalPages: 1,
      numberPerPage: 10,
      currentPage: 1,
    },
  };

export class InMemoryStatisticQueries implements StatisticQueries {
  public establishmentStatBySiret: EstablishmentStat | undefined;

  public getEstablishmentStatBySiretCalls: SiretDto[] = [];

  public async getEstablishmentStats(_paginationParams: {
    page: number;
    perPage: number;
  }): Promise<DataWithPagination<EstablishmentStat>> {
    return fakeEstablishmentStatsResponse;
  }

  public async getEstablishmentStatBySiret(
    siret: SiretDto,
  ): Promise<EstablishmentStat | undefined> {
    this.getEstablishmentStatBySiretCalls.push(siret);
    return this.establishmentStatBySiret;
  }
}
