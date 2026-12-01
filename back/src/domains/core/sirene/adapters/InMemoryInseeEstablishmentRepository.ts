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
}
