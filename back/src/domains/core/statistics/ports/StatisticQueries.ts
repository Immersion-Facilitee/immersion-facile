import type {
  DataWithPagination,
  PaginationQueryParams,
  SiretDto,
} from "shared";
import type { EstablishmentStat } from "../use-cases/GetEstablishmentStats";

export interface StatisticQueries {
  getEstablishmentStats(
    pagination: Required<PaginationQueryParams>,
  ): Promise<DataWithPagination<EstablishmentStat>>;
  getEstablishmentStatBySiret(
    siret: SiretDto,
  ): Promise<EstablishmentStat | undefined>;
}
