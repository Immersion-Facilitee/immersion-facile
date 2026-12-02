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

// The API Sirene returns at most 1000 results per page and accepts at most 1000 operators per parenthesis group:
// https://www.insee.fr/fr/information/9019311
export const maxSiretsPerInseeEstablishmentsRequest = 1000;

export type InseeEstablishmentsBySiret = Partial<
  Record<SiretDto, InseeEstablishmentDto>
>;

export interface SiretGateway {
  getEstablishmentBySiret(
    siret: SiretDto,
    includeClosedEstablishments?: boolean,
  ): Promise<SiretEstablishmentResponseDto | undefined>;
  getEstablishmentUpdatedBetween(
    fromDate: Date,
    toDate: Date,
    sirets: SiretDto[],
  ): Promise<EstablishmentsFromSiretApi>;
  getInseeEstablishmentsBySirets(
    sirets: SiretDto[],
  ): Promise<InseeEstablishmentsBySiret>;
}
