import {
  errors,
  type GetSiretRequestDto,
  getSiretRequestSchema,
  type SiretEstablishmentDto,
} from "shared";
import type { TimeGateway } from "../../time-gateway/ports/TimeGateway";
import { useCaseBuilder } from "../../useCaseBuilder";
import { getAndSaveSiretEstablishment } from "../helpers/getAndSaveSiretEstablishment";
import type { SiretGateway } from "../ports/SiretGateway";

export type GetSiretEstablishmentDto = ReturnType<
  typeof makeGetSiretEstablishmentDto
>;

export const makeGetSiretEstablishmentDto = useCaseBuilder(
  "GetSiretEstablishmentDto",
)
  .withInput<GetSiretRequestDto>(getSiretRequestSchema)
  .withOutput<SiretEstablishmentDto | null>()
  .withDeps<{ siretGateway: SiretGateway; timeGateway: TimeGateway }>()
  .build(async ({ inputParams, deps, uow }) => {
    const { siret } = inputParams;
    if (
      await uow.bannedEstablishmentRepository.getBannedEstablishmentBySiret(
        siret,
      )
    ) {
      throw errors.establishment.bannedEstablishment({
        siret,
      });
    }
    const siretEstablishment = await getAndSaveSiretEstablishment(inputParams, {
      uow,
      siretGateway: deps.siretGateway,
      timeGateway: deps.timeGateway,
    });

    if (!siretEstablishment) return null;

    const establishmentAggregate =
      await uow.establishmentAggregateRepository.getEstablishmentAggregateBySiret(
        inputParams.siret,
      );

    const isAlreadySaved = !!establishmentAggregate;
    const businessNameCustomized =
      establishmentAggregate?.establishment.customizedName;

    return {
      ...siretEstablishment,
      ...(businessNameCustomized && { businessNameCustomized }),
      isAlreadySaved,
    };
  });
