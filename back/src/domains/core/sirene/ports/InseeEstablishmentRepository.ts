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
  markAsChecked(params: { sirets: SiretDto[]; checkDate: Date }): Promise<void>;
  getSiretsNotCheckedSince(params: {
    checkDate: Date;
    limit: number;
  }): Promise<SiretDto[]>;
  getSiretsOfEstablishmentsAndConventionsWithoutInseeData(params: {
    afterSiret: SiretDto | null;
    limit: number;
  }): Promise<SiretDto[]>;
}
