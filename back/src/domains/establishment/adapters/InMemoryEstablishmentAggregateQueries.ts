import {
  type AdminEstablishmentListItemDto,
  type AppellationCode,
  calculatePaginationResult,
  type DataWithPagination,
  type LocationId,
  type MacroCompetenceCode,
  type MacroCompetenceLabel,
  type MacroCompetenceType,
  type OfferSkillLabels,
  type SiretDto,
} from "shared";
import type { InMemoryRomeRepository } from "../../core/rome/adapters/InMemoryRomeRepository";
import type {
  EstablishmentAggregateQueries,
  GetEstablishmentsForAdminQueryParams,
} from "../ports/EstablishmentAggregateQueries";
import type { RepositorySearchResultDto } from "../ports/EstablishmentAggregateRepository";
import {
  buildSearchImmersionResultDtoForSiretRomeAndLocation,
  type InMemoryEstablishmentAggregateRepository,
} from "./InMemoryEstablishmentAggregateRepository";

export class InMemoryEstablishmentAggregateQueries
  implements EstablishmentAggregateQueries
{
  constructor(
    private readonly establishmentAggregateRepository: InMemoryEstablishmentAggregateRepository,
    private readonly romeRepository: InMemoryRomeRepository,
  ) {}

  public async getSearchResultBySearchQuery(
    siret: SiretDto,
    appellationCode: AppellationCode,
    locationId?: LocationId,
  ): Promise<RepositorySearchResultDto | undefined> {
    const aggregate =
      this.establishmentAggregateRepository.establishmentAggregates.find(
        (aggregate) => aggregate.establishment.siret === siret,
      );
    if (!aggregate) return;

    const offer = aggregate.offers.find(
      (offer) => offer.appellationCode === appellationCode,
    );
    if (!offer) return;

    const { locations } = aggregate.establishment;

    const resolvedLocationId =
      locations.find((location) => location.id === locationId)?.id ??
      locations[locations.length - 1].id;

    const { nextAvailabilityDate: _, ...searchResult } =
      buildSearchImmersionResultDtoForSiretRomeAndLocation({
        establishmentAgg: aggregate,
        searchedAppellationCode: offer.appellationCode,
        locationId: resolvedLocationId,
        remoteWorkMode: offer.remoteWorkMode,
      });

    return {
      ...searchResult,
      ...this.#toOfferSkillLabels([
        ...(offer.hardSkills ?? []),
        ...(offer.softSkills ?? []),
      ]),
    };
  }

  #toOfferSkillLabels(codes: MacroCompetenceCode[]): OfferSkillLabels {
    const labelsOfType = (type: MacroCompetenceType): MacroCompetenceLabel[] =>
      this.romeRepository.macroCompetencesReferential
        .filter(
          (macroCompetence) =>
            macroCompetence.type === type &&
            codes.includes(macroCompetence.code),
        )
        .map(({ label }) => label)
        .sort();

    const hardSkillLabels = labelsOfType("MACRO-SAVOIR-FAIRE");
    const softSkillLabels = labelsOfType("MACRO-SAVOIR-ETRE-PROFESSIONNEL");

    return {
      ...(hardSkillLabels.length > 0 ? { hardSkillLabels } : {}),
      ...(softSkillLabels.length > 0 ? { softSkillLabels } : {}),
    };
  }

  public establishmentsForAdmin: AdminEstablishmentListItemDto[] = [];

  public getEstablishmentsForAdminCalls: GetEstablishmentsForAdminQueryParams[] =
    [];

  public async getEstablishmentsForAdmin(
    params: GetEstablishmentsForAdminQueryParams,
  ): Promise<DataWithPagination<AdminEstablishmentListItemDto>> {
    this.getEstablishmentsForAdminCalls.push(params);
    return {
      data: this.establishmentsForAdmin,
      pagination: calculatePaginationResult({
        ...params.pagination,
        totalRecords: this.establishmentsForAdmin.length,
      }),
    };
  }
}
