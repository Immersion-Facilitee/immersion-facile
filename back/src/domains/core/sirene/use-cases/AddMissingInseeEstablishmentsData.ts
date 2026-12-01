import { last } from "ramda";
import type { SiretDto } from "shared";
import { createLogger } from "../../../../utils/logger";
import type { UnitOfWorkPerformer } from "../../unit-of-work/ports/UnitOfWorkPerformer";
import { useCaseBuilder } from "../../useCaseBuilder";
import { maxSiretsPerInseeEstablishmentsRequest } from "../ports/SiretGateway";
import {
  addUpdateInseeEstablishmentsDataReports,
  emptyUpdateInseeEstablishmentsDataReport,
  type UpdateInseeEstablishmentsData,
  type UpdateInseeEstablishmentsDataReport,
} from "./UpdateInseeEstablishmentsData";

const logger = createLogger(__filename);

export type AddMissingInseeEstablishmentsData = ReturnType<
  typeof makeAddMissingInseeEstablishmentsData
>;

type Deps = {
  uowPerformer: UnitOfWorkPerformer;
  updateInseeEstablishmentsData: UpdateInseeEstablishmentsData;
  maxSiretsToAddPerRun: number;
};

export const makeAddMissingInseeEstablishmentsData = useCaseBuilder(
  "AddMissingInseeEstablishmentsData",
)
  .notTransactional()
  .withOutput<UpdateInseeEstablishmentsDataReport>()
  .withDeps<Deps>()
  .build(({ deps }) =>
    addMissingSirets(deps, null, emptyUpdateInseeEstablishmentsDataReport),
  );

const addMissingSirets = async (
  deps: Deps,
  afterSiret: SiretDto | null,
  report: UpdateInseeEstablishmentsDataReport,
): Promise<UpdateInseeEstablishmentsDataReport> => {
  const limit = Math.min(
    maxSiretsPerInseeEstablishmentsRequest,
    deps.maxSiretsToAddPerRun - report.requestedSirets,
  );
  if (limit <= 0) return report;

  const sirets = await deps.uowPerformer.perform((uow) =>
    uow.inseeEstablishmentRepository.getSiretsOfEstablishmentsAndConventionsWithoutInseeData(
      { afterSiret, limit },
    ),
  );
  const lastSiret = last(sirets);
  if (!lastSiret) return report;

  const updatedReport = addUpdateInseeEstablishmentsDataReports(
    report,
    await deps.updateInseeEstablishmentsData
      .execute({ sirets })
      .catch((error): UpdateInseeEstablishmentsDataReport => {
        logger.error({
          message: `Could not add insee data of ${sirets.length} sirets after ${afterSiret}: ${error}`,
        });
        return {
          ...emptyUpdateInseeEstablishmentsDataReport,
          requestedSirets: sirets.length,
          siretsInError: sirets.length,
        };
      }),
  );

  return sirets.length < limit
    ? updatedReport
    : addMissingSirets(deps, lastSiret, updatedReport);
};
