import type { InseeEstablishmentDto, SiretDto } from "shared";
import type {
  InseeEstablishmentRepository,
  InseeEstablishmentWithCheckDate,
} from "../ports/InseeEstablishmentRepository";

export type InseeEstablishmentToFetch = {
  lastTryDate?: Date;
  lastBatchError?: string;
};

export class InMemoryInseeEstablishmentRepository
  implements InseeEstablishmentRepository
{
  public inseeEstablishments: Record<
    SiretDto,
    InseeEstablishmentWithCheckDate
  > = {};

  public siretsToFetch: Record<SiretDto, InseeEstablishmentToFetch> = {};

  public async getBySiret(
    siret: SiretDto,
  ): Promise<InseeEstablishmentWithCheckDate | undefined> {
    return this.inseeEstablishments[siret];
  }

  public async save({
    inseeEstablishments,
    checkDate,
  }: {
    inseeEstablishments: InseeEstablishmentDto[];
    checkDate: Date;
  }): Promise<void> {
    for (const inseeEstablishment of inseeEstablishments) {
      const existing = this.inseeEstablishments[inseeEstablishment.siret];
      if (!existing || existing.lastInseeCheckDate <= checkDate)
        this.inseeEstablishments[inseeEstablishment.siret] = {
          inseeEstablishment,
          lastInseeCheckDate: checkDate,
        };
    }
  }

  public async deleteCheckedBefore({
    sirets,
    checkDate,
  }: {
    sirets: SiretDto[];
    checkDate: Date;
  }): Promise<void> {
    for (const siret of sirets) {
      const existing = this.inseeEstablishments[siret];
      if (existing && existing.lastInseeCheckDate < checkDate)
        delete this.inseeEstablishments[siret];
    }
  }

  public async getSiretsNotCheckedSince({
    checkDate,
    limit,
  }: {
    checkDate: Date;
    limit: number;
  }): Promise<SiretDto[]> {
    return Object.values(this.inseeEstablishments)
      .filter(({ lastInseeCheckDate }) => lastInseeCheckDate < checkDate)
      .map(({ inseeEstablishment }) => inseeEstablishment.siret)
      .slice(0, limit);
  }

  public async getSiretsToFetchNotTriedSince({
    tryDate,
    limit,
  }: {
    tryDate: Date;
    limit: number;
  }): Promise<SiretDto[]> {
    return Object.entries(this.siretsToFetch)
      .filter(([, { lastTryDate }]) => !lastTryDate || lastTryDate < tryDate)
      .map(([siret]) => siret)
      .slice(0, limit);
  }

  public async deleteSiretsToFetch(sirets: SiretDto[]): Promise<void> {
    for (const siret of sirets) delete this.siretsToFetch[siret];
  }

  public async markSiretsToFetchAsFailed({
    sirets,
    tryDate,
    batchError,
  }: {
    sirets: SiretDto[];
    tryDate: Date;
    batchError: string;
  }): Promise<void> {
    for (const siret of sirets)
      if (this.siretsToFetch[siret])
        this.siretsToFetch[siret] = {
          lastTryDate: tryDate,
          lastBatchError: batchError,
        };
  }
}
