import type {
  InseeEstablishmentDto,
  SiretDto,
  SiretEstablishmentDto,
} from "shared";

export type EstablishmentsFromSiretApi = Partial<
  Record<SiretDto, SiretEstablishmentResponseDto>
>;

export type SiretEstablishmentResponseDto = Omit<
  SiretEstablishmentDto,
  "isAlreadySaved"
>;

export type SiretEstablishmentWithInseeDataDto =
  SiretEstablishmentResponseDto & {
    inseeEstablishment?: InseeEstablishmentDto;
  };

export interface SiretGateway {
  getEstablishmentBySiret(
    siret: SiretDto,
    includeClosedEstablishments?: boolean,
  ): Promise<SiretEstablishmentWithInseeDataDto | undefined>;
  getEstablishmentUpdatedBetween(
    fromDate: Date,
    toDate: Date,
    sirets: SiretDto[],
  ): Promise<EstablishmentsFromSiretApi>;
}
