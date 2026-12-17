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
  deleteCheckedBefore(params: {
    sirets: SiretDto[];
    checkDate: Date;
  }): Promise<void>;
  getSiretsNotCheckedSince(params: {
    checkDate: Date;
    limit: number;
  }): Promise<SiretDto[]>;

  getSiretsToFetchNotTriedSince(params: {
    tryDate: Date;
    limit: number;
  }): Promise<SiretDto[]>;
  deleteSiretsToFetch(sirets: SiretDto[]): Promise<void>;
  markSiretsToFetchAsFailed(params: {
    sirets: SiretDto[];
    tryDate: Date;
    batchError: string;
  }): Promise<void>;
}
