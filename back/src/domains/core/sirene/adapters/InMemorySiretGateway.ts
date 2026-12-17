import {
  type Builder,
  errors,
  type InseeEstablishmentDto,
  type NafDto,
  type NumberEmployeesRange,
  type SiretDto,
  type SiretEstablishmentDto,
  tooManySirenRequestsSiret,
} from "shared";
import { createLogger } from "../../../../utils/logger";
import type {
  EstablishmentsFromSiretApi,
  InseeEstablishmentsBySiret,
  SiretEstablishmentResponseDto,
  SiretEstablishmentWithInseeDataDto,
  SiretGateway,
} from "../ports/SiretGateway";

const logger = createLogger(__filename);

export const TEST_OPEN_ESTABLISHMENT_1: SiretEstablishmentResponseDto = {
  siret: "12345678901234",
  businessName: "MA P'TITE BOITE",
  businessAddress: "20 AVENUE DE SEGUR 75007 PARIS 7",
  nafDto: {
    code: "7112B",
    nomenclature: "Ref2",
  },
  numberEmployeesRange: "3-5",
  isOpen: true,
};

export const TEST_OPEN_ESTABLISHMENT_2: SiretEstablishmentResponseDto = {
  siret: "77561959600155",
  businessName: "MA P'TITE BOITE 2",
  businessAddress: "20 AVENUE DE SEGUR 75007 PARIS 7",
  nafDto: {
    code: "8559A",
    nomenclature: "Ref2",
  },
  numberEmployeesRange: "3-5",
  isOpen: true,
};

const TEST_OPEN_ESTABLISHMENT_3: SiretEstablishmentResponseDto = {
  siret: "24570135400111",
  businessName: "MA P'TITE BOITE 2",
  businessAddress: "20 AVENUE DE SEGUR 75007 PARIS 7",
  nafDto: {
    code: "8559A",
    nomenclature: "Ref2",
  },
  numberEmployeesRange: "3-5",
  isOpen: true,
};

const TEST_OPEN_ESTABLISHMENT_FRANCE_MERGUEZ: SiretEstablishmentResponseDto = {
  siret: "34493368400021",
  businessName: "FRANCE MERGUEZ DISTRIBUTION",
  businessAddress: "6 RUE RAYMOND BROSSE 93430 VILLETANEUSE",
  nafDto: {
    code: "1013A",
    nomenclature: "Ref2",
  },
  numberEmployeesRange: "3-5",
  isOpen: true,
};

const TEST_CLOSED_ESTABLISHMENT_1: SiretEstablishmentResponseDto = {
  siret: "20006765000016",
  businessName: "MA P'TITE BOITE 2",
  businessAddress: "20 AVENUE DE SEGUR 75007 PARIS 7",
  nafDto: {
    code: "8559A",
    nomenclature: "Ref2",
  },
  numberEmployeesRange: "3-5",
  isOpen: false,
};

const apiSirenUnexpectedError = "apiSirenUnexpectedError";

type EstablishmentBySiret = {
  [siret: string]: SiretEstablishmentWithInseeDataDto;
};

export class InMemorySiretGateway implements SiretGateway {
  public siretEstablishmentsUpdateSince: SiretEstablishmentResponseDto[] = [];

  public establishmentLookups: {
    siret: SiretDto;
    includeClosedEstablishments: boolean;
  }[] = [];

  public inseeEstablishments: InseeEstablishmentDto[] = [];

  public requestedInseeSiretBatches: SiretDto[][] = [];

  #error: any = null;

  readonly #repo: EstablishmentBySiret = {
    [TEST_OPEN_ESTABLISHMENT_1.siret]: TEST_OPEN_ESTABLISHMENT_1,
    [TEST_OPEN_ESTABLISHMENT_2.siret]: TEST_OPEN_ESTABLISHMENT_2,
    [TEST_OPEN_ESTABLISHMENT_3.siret]: TEST_OPEN_ESTABLISHMENT_3,
    [TEST_OPEN_ESTABLISHMENT_FRANCE_MERGUEZ.siret]:
      TEST_OPEN_ESTABLISHMENT_FRANCE_MERGUEZ,
    [TEST_CLOSED_ESTABLISHMENT_1.siret]: TEST_CLOSED_ESTABLISHMENT_1,
    "75198497200016": {
      ...TEST_OPEN_ESTABLISHMENT_1,
      siret: "75198497200016",
      businessName: "AGENCE E2E",
    },
    "34792240300030": {
      ...TEST_OPEN_ESTABLISHMENT_1,
      siret: "34792240300030",
      businessName: "AGENCE DASHBOARD E2E",
    },
  };

  public async getEstablishmentBySiret(
    siret: SiretDto,
    includeClosedEstablishments = false,
  ): Promise<SiretEstablishmentWithInseeDataDto | undefined> {
    this.establishmentLookups.push({ siret, includeClosedEstablishments });
    try {
      if (this.#error) throw this.#error;
      if (siret === apiSirenUnexpectedError)
        throw {
          initialError: {
            message: "Unexpected error",
            status: 666,
            data: "some error",
          },
        };
      if (siret === tooManySirenRequestsSiret)
        throw {
          initialError: {
            message: "Request failed with status code 429",
            status: 429,
            data: "some error",
          },
        };

      logger.info({
        message: `Fetching siret ${siret} with includeClosedEstablishments = ${includeClosedEstablishments}`,
      });
      const establishment = this.#repo[siret];
      if (!establishment) return;
      if (!establishment.isOpen && !includeClosedEstablishments) return;

      return establishment;
    } catch (error: any) {
      const serviceName = "Sirene API";
      logger.error({ error, message: `Error fetching siret ${siret}` });
      if (error?.initialError?.status === 429)
        throw errors.siretApi.tooManyRequests({ serviceName });
      throw errors.siretApi.unavailable({ serviceName });
    }
  }

  public async getEstablishmentUpdatedBetween(
    _fromDate: Date,
    _toDate: Date,
    sirets: SiretDto[],
  ): Promise<EstablishmentsFromSiretApi> {
    return this.siretEstablishmentsUpdateSince
      .filter((siretEstablishmentDto) =>
        sirets.includes(siretEstablishmentDto.siret),
      )
      .reduce(
        (acc, siretEstablishmentDto) => ({
          ...acc,
          [siretEstablishmentDto.siret]: siretEstablishmentDto,
        }),
        {} as Record<SiretDto, SiretEstablishmentDto>,
      );
  }

  public async getInseeEstablishmentsBySirets(
    sirets: SiretDto[],
  ): Promise<InseeEstablishmentsBySiret> {
    this.requestedInseeSiretBatches.push(sirets);
    return this.inseeEstablishments
      .filter((inseeEstablishment) => sirets.includes(inseeEstablishment.siret))
      .reduce<InseeEstablishmentsBySiret>(
        (acc, inseeEstablishment) => ({
          ...acc,
          [inseeEstablishment.siret]: inseeEstablishment,
        }),
        {},
      );
  }

  public setError(error: any) {
    this.#error = error;
  }

  // Visible for testing
  public setSirenEstablishment(
    establishment: SiretEstablishmentWithInseeDataDto,
  ): void {
    this.#repo[establishment.siret] = establishment;
  }
}

const validSiretEstablishmentDto: SiretEstablishmentResponseDto = {
  siret: "20006765000016",
  businessAddress: "20 AVENUE DE SEGUR 75007 PARIS 7",
  businessName: "MA P'TITE BOITE 2",
  nafDto: {
    code: "8559A",
    nomenclature: "Ref2",
  },
  isOpen: true,
  numberEmployeesRange: "3-5",
};

export class SiretEstablishmentDtoBuilder
  implements Builder<SiretEstablishmentResponseDto>
{
  constructor(
    private dto: SiretEstablishmentResponseDto = validSiretEstablishmentDto,
  ) {}

  public build(): SiretEstablishmentResponseDto {
    return this.dto;
  }

  public withBusinessAddress(
    businessAddress: string,
  ): SiretEstablishmentDtoBuilder {
    return new SiretEstablishmentDtoBuilder({
      ...this.dto,
      businessAddress,
    });
  }

  public withBusinessName(businessName: string): SiretEstablishmentDtoBuilder {
    return new SiretEstablishmentDtoBuilder({
      ...this.dto,
      businessName,
    });
  }

  public withIsActive(isActive: boolean): SiretEstablishmentDtoBuilder {
    return new SiretEstablishmentDtoBuilder({
      ...this.dto,
      isOpen: isActive,
    });
  }

  public withNafDto(nafDto: NafDto) {
    return new SiretEstablishmentDtoBuilder({
      ...this.dto,
      nafDto,
    });
  }

  public withNumberEmployeesRange(numberEmployeesRange: NumberEmployeesRange) {
    return new SiretEstablishmentDtoBuilder({
      ...this.dto,
      numberEmployeesRange,
    });
  }

  public withSiret(siret: string): SiretEstablishmentDtoBuilder {
    return new SiretEstablishmentDtoBuilder({
      ...this.dto,
      siret,
    });
  }
}
