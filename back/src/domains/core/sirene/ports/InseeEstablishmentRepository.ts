import type { InseeEstablishmentDto, SiretDto } from "shared";

export type InseeEstablishmentWithCheckDate = {
  inseeEstablishment: InseeEstablishmentDto;
  lastInseeCheckDate: Date;
};

export interface InseeEstablishmentRepository {
  getBySiret(
    siret: SiretDto,
  ): Promise<InseeEstablishmentWithCheckDate | undefined>;
  save(params: {
    inseeEstablishments: InseeEstablishmentDto[];
    checkDate: Date;
  }): Promise<void>;
}
