import { subDays } from "date-fns";
import { splitEvery, uniq } from "ramda";
import {
  filterNotFalsy,
  type SiretDto,
  siretSchema,
  type ZodSchemaWithInputMatchingOutput,
} from "shared";
import { z } from "zod";
import { createLogger } from "../../../../utils/logger";
import type { TimeGateway } from "../../time-gateway/ports/TimeGateway";
import type { UnitOfWorkPerformer } from "../../unit-of-work/ports/UnitOfWorkPerformer";
import { useCaseBuilder } from "../../useCaseBuilder";
import {
  maxSiretsPerInseeEstablishmentsRequest,
  type SiretGateway,
} from "../ports/SiretGateway";

const logger = createLogger(__filename);

export type UpdateInseeEstablishmentsDataInput = {
  sirets?: SiretDto[];
};

export type UpdateInseeEstablishmentsDataReport = {
  requestedSirets: number;
  savedInseeEstablishments: number;
  siretsNotFoundAtInsee: number;
  siretsInError: number;
};

export type UpdateInseeEstablishmentsData = ReturnType<
  typeof makeUpdateInseeEstablishmentsData
>;

const updateInseeEstablishmentsDataInputSchema: ZodSchemaWithInputMatchingOutput<UpdateInseeEstablishmentsDataInput> =
  z.object({ sirets: z.array(siretSchema).optional() });

export const emptyUpdateInseeEstablishmentsDataReport: UpdateInseeEstablishmentsDataReport =
  {
    requestedSirets: 0,
    savedInseeEstablishments: 0,
    siretsNotFoundAtInsee: 0,
    siretsInError: 0,
  };

export const addUpdateInseeEstablishmentsDataReports = (
  a: UpdateInseeEstablishmentsDataReport,
  b: UpdateInseeEstablishmentsDataReport,
): UpdateInseeEstablishmentsDataReport => ({
  requestedSirets: a.requestedSirets + b.requestedSirets,
  savedInseeEstablishments:
    a.savedInseeEstablishments + b.savedInseeEstablishments,
  siretsNotFoundAtInsee: a.siretsNotFoundAtInsee + b.siretsNotFoundAtInsee,
  siretsInError: a.siretsInError + b.siretsInError,
});

type Deps = {
  uowPerformer: UnitOfWorkPerformer;
  siretGateway: SiretGateway;
  timeGateway: TimeGateway;
  numberOfDaysAgoToCheckForInseeUpdates: number;
  maxSiretsToRefreshPerRun: number;
};

export const makeUpdateInseeEstablishmentsData = useCaseBuilder(
  "UpdateInseeEstablishmentsData",
)
  .notTransactional()
  .withInput(updateInseeEstablishmentsDataInputSchema)
  .withOutput<UpdateInseeEstablishmentsDataReport>()
  .withDeps<Deps>()
  .build(async ({ inputParams: { sirets }, deps }) => {
    const checkDate = deps.timeGateway.now();

    if (sirets)
      return updateSiretsBatches(
        deps,
        checkDate,
        splitEvery(maxSiretsPerInseeEstablishmentsRequest, uniq(sirets)),
      );

    return refreshSiretsNotCheckedSince(
      deps,
      checkDate,
      subDays(checkDate, deps.numberOfDaysAgoToCheckForInseeUpdates),
      emptyUpdateInseeEstablishmentsDataReport,
    );
  });

const updateSiretsBatches = async (
  deps: Deps,
  checkDate: Date,
  batches: SiretDto[][],
): Promise<UpdateInseeEstablishmentsDataReport> => {
  const reports: UpdateInseeEstablishmentsDataReport[] = [];
  for (const batch of batches)
    reports.push(await updateSiretsBatch(deps, checkDate, batch));
  return reports.reduce(
    addUpdateInseeEstablishmentsDataReports,
    emptyUpdateInseeEstablishmentsDataReport,
  );
};

const refreshSiretsNotCheckedSince = async (
  deps: Deps,
  checkDate: Date,
  notCheckedSince: Date,
  report: UpdateInseeEstablishmentsDataReport,
): Promise<UpdateInseeEstablishmentsDataReport> => {
  const limit = Math.min(
    maxSiretsPerInseeEstablishmentsRequest,
    deps.maxSiretsToRefreshPerRun - report.requestedSirets,
  );
  if (limit <= 0) return report;

  const sirets = await deps.uowPerformer.perform((uow) =>
    uow.inseeEstablishmentRepository.getSiretsNotCheckedSince({
      checkDate: notCheckedSince,
      limit,
    }),
  );
  if (sirets.length === 0) return report;

  const updatedReport = addUpdateInseeEstablishmentsDataReports(
    report,
    await updateSiretsBatch(deps, checkDate, sirets),
  );

  return sirets.length < limit
    ? updatedReport
    : refreshSiretsNotCheckedSince(
        deps,
        checkDate,
        notCheckedSince,
        updatedReport,
      );
};

const updateSiretsBatch = async (
  deps: Deps,
  checkDate: Date,
  sirets: SiretDto[],
): Promise<UpdateInseeEstablishmentsDataReport> => {
  const inseeEstablishmentsBySiret =
    await deps.siretGateway.getInseeEstablishmentsBySirets(sirets);
  const inseeEstablishments = sirets
    .map((siret) => inseeEstablishmentsBySiret[siret])
    .filter(filterNotFalsy);
  const siretsNotFoundAtInsee = sirets.filter(
    (siret) => !inseeEstablishmentsBySiret[siret],
  );

  await deps.uowPerformer.perform(async (uow) => {
    await uow.inseeEstablishmentRepository.save({
      inseeEstablishments,
      checkDate,
    });
    await uow.inseeEstablishmentRepository.markAsChecked({
      sirets: siretsNotFoundAtInsee,
      checkDate,
    });
  });

  if (siretsNotFoundAtInsee.length > 0)
    logger.warn({
      message: `${siretsNotFoundAtInsee.length} sirets not found at INSEE, for example: ${siretsNotFoundAtInsee.slice(0, 10).join(", ")}`,
    });

  return {
    requestedSirets: sirets.length,
    savedInseeEstablishments: inseeEstablishments.length,
    siretsNotFoundAtInsee: siretsNotFoundAtInsee.length,
    siretsInError: 0,
  };
};
