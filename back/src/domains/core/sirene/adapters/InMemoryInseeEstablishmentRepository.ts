import type { InseeEstablishmentDto, SiretDto } from "shared";
import type {
  InseeEstablishmentRepository,
  InseeEstablishmentWithCheckDate,
} from "../ports/InseeEstablishmentRepository";

export class InMemoryInseeEstablishmentRepository
  implements InseeEstablishmentRepository
{
  public inseeEstablishments: Record<
    SiretDto,
    InseeEstablishmentWithCheckDate
  > = {};

  public siretsWithoutInseeDataPages: SiretDto[][] = [];

  public siretsWithoutInseeDataRequests: {
    afterSiret: SiretDto | null;
    limit: number;
  }[] = [];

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

  public async markAsChecked({
    sirets,
    checkDate,
  }: {
    sirets: SiretDto[];
    checkDate: Date;
  }): Promise<void> {
    for (const siret of sirets) {
      const existing = this.inseeEstablishments[siret];
      if (existing && existing.lastInseeCheckDate < checkDate)
        this.inseeEstablishments[siret] = {
          ...existing,
          lastInseeCheckDate: checkDate,
        };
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

  public async getSiretsOfEstablishmentsAndConventionsWithoutInseeData(params: {
    afterSiret: SiretDto | null;
    limit: number;
  }): Promise<SiretDto[]> {
    this.siretsWithoutInseeDataRequests.push(params);
    return this.siretsWithoutInseeDataPages.shift() ?? [];
  }
}
