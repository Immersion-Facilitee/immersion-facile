import { subDays } from "date-fns";
import {
  filterNotFalsy,
  type InseeEstablishmentDto,
  type SiretDto,
} from "shared";
import { createLogger } from "../../../../utils/logger";
import type { TimeGateway } from "../../time-gateway/ports/TimeGateway";
import type { UnitOfWorkPerformer } from "../../unit-of-work/ports/UnitOfWorkPerformer";
import { useCaseBuilder } from "../../useCaseBuilder";
import {
  type InseeEstablishmentsBySiret,
  maxSiretsPerInseeEstablishmentsRequest,
  type SiretGateway,
} from "../ports/SiretGateway";

const logger = createLogger(__filename);

const maxLoggedSirets = 100;

export const siretWithoutInseeDataError =
  "SIRET introuvable ou sans donnée INSEE exploitable";

export type InseeEstablishmentsDataReport = {
  requestedSirets: number;
  savedInseeEstablishments: number;
  siretsWithoutInseeData: number;
  siretsInError: number;
};

export type UpdateInseeEstablishmentsDataReport = {
  queuedSirets: InseeEstablishmentsDataReport;
  refreshedSirets: InseeEstablishmentsDataReport;
};

export type UpdateInseeEstablishmentsData = ReturnType<
  typeof makeUpdateInseeEstablishmentsData
>;

const emptyReport: InseeEstablishmentsDataReport = {
  requestedSirets: 0,
  savedInseeEstablishments: 0,
  siretsWithoutInseeData: 0,
  siretsInError: 0,
};

const addReports = (
  a: InseeEstablishmentsDataReport,
  b: InseeEstablishmentsDataReport,
): InseeEstablishmentsDataReport => ({
  requestedSirets: a.requestedSirets + b.requestedSirets,
  savedInseeEstablishments:
    a.savedInseeEstablishments + b.savedInseeEstablishments,
  siretsWithoutInseeData: a.siretsWithoutInseeData + b.siretsWithoutInseeData,
  siretsInError: a.siretsInError + b.siretsInError,
});

type Deps = {
  uowPerformer: UnitOfWorkPerformer;
  siretGateway: SiretGateway;
  timeGateway: TimeGateway;
  maxQueuedSiretsToFetchPerRun: number;
  maxSiretsToRefreshPerRun: number;
  numberOfDaysAgoToCheckForInseeUpdates: number;
};

export const makeUpdateInseeEstablishmentsData = useCaseBuilder(
  "UpdateInseeEstablishmentsData",
)
  .notTransactional()
  .withOutput<UpdateInseeEstablishmentsDataReport>()
  .withDeps<Deps>()
  .build(async ({ deps }) => {
    const runStartDate = deps.timeGateway.now();
    return {
      queuedSirets: await fetchQueuedSiretsNotTriedSince(
        deps,
        runStartDate,
        emptyReport,
      ),
      refreshedSirets: await refreshSiretsNotCheckedSince(
        deps,
        subDays(runStartDate, deps.numberOfDaysAgoToCheckForInseeUpdates),
        emptyReport,
      ),
    };
  });

const splitBySiretFound = (
  sirets: SiretDto[],
  inseeEstablishmentsBySiret: InseeEstablishmentsBySiret,
): {
  inseeEstablishments: InseeEstablishmentDto[];
  siretsWithoutInseeData: SiretDto[];
} => ({
  inseeEstablishments: sirets
    .map((siret) => inseeEstablishmentsBySiret[siret])
    .filter(filterNotFalsy),
  siretsWithoutInseeData: sirets.filter(
    (siret) => !inseeEstablishmentsBySiret[siret],
  ),
});

const fetchQueuedSiretsNotTriedSince = async (
  deps: Deps,
  runStartDate: Date,
  report: InseeEstablishmentsDataReport,
): Promise<InseeEstablishmentsDataReport> => {
  const limit = Math.min(
    maxSiretsPerInseeEstablishmentsRequest,
    deps.maxQueuedSiretsToFetchPerRun - report.requestedSirets,
  );
  if (limit <= 0) return report;

  const sirets = await deps.uowPerformer.perform((uow) =>
    uow.inseeEstablishmentRepository.getSiretsToFetchNotTriedSince({
      tryDate: runStartDate,
      limit,
    }),
  );
  if (sirets.length === 0) return report;

  const updatedReport = addReports(
    report,
    await fetchQueuedSirets(deps, sirets),
  );

  return sirets.length < limit
    ? updatedReport
    : fetchQueuedSiretsNotTriedSince(deps, runStartDate, updatedReport);
};

const fetchQueuedSirets = async (
  deps: Deps,
  sirets: SiretDto[],
): Promise<InseeEstablishmentsDataReport> => {
  const fetched = await deps.siretGateway
    .getInseeEstablishmentsBySirets(sirets)
    .then(
      (inseeEstablishmentsBySiret: InseeEstablishmentsBySiret) => ({
        inseeEstablishmentsBySiret,
      }),
      (error: unknown) => ({
        error: error instanceof Error ? error : new Error(String(error)),
      }),
    );
  const tryDate = deps.timeGateway.now();

  if ("error" in fetched) {
    logger.error({
      error: fetched.error,
      message: `Could not fetch the insee data of ${sirets.length} queued sirets`,
    });
    await deps.uowPerformer.perform((uow) =>
      uow.inseeEstablishmentRepository.markSiretsToFetchAsFailed({
        sirets,
        tryDate,
        batchError: fetched.error.message,
      }),
    );
    return {
      ...emptyReport,
      requestedSirets: sirets.length,
      siretsInError: sirets.length,
    };
  }

  const { inseeEstablishments, siretsWithoutInseeData } = splitBySiretFound(
    sirets,
    fetched.inseeEstablishmentsBySiret,
  );

  await deps.uowPerformer.perform(async (uow) => {
    await uow.inseeEstablishmentRepository.save({
      inseeEstablishments,
      checkDate: tryDate,
    });
    await uow.inseeEstablishmentRepository.deleteSiretsToFetch(
      inseeEstablishments.map(({ siret }) => siret),
    );
    await uow.inseeEstablishmentRepository.markSiretsToFetchAsFailed({
      sirets: siretsWithoutInseeData,
      tryDate,
      batchError: siretWithoutInseeDataError,
    });
  });

  if (siretsWithoutInseeData.length > 0)
    logger.warn({
      message: `${siretsWithoutInseeData.length} queued sirets without usable INSEE data, including: ${siretsWithoutInseeData.slice(0, maxLoggedSirets).join(", ")}`,
    });

  return {
    requestedSirets: sirets.length,
    savedInseeEstablishments: inseeEstablishments.length,
    siretsWithoutInseeData: siretsWithoutInseeData.length,
    siretsInError: 0,
  };
};

const refreshSiretsNotCheckedSince = async (
  deps: Deps,
  notCheckedSince: Date,
  report: InseeEstablishmentsDataReport,
): Promise<InseeEstablishmentsDataReport> => {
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

  const updatedReport = addReports(
    report,
    await refreshSirets(deps, sirets, notCheckedSince),
  );

  return sirets.length < limit
    ? updatedReport
    : refreshSiretsNotCheckedSince(deps, notCheckedSince, updatedReport);
};

const refreshSirets = async (
  deps: Deps,
  sirets: SiretDto[],
  notCheckedSince: Date,
): Promise<InseeEstablishmentsDataReport> => {
  const { inseeEstablishments, siretsWithoutInseeData } = splitBySiretFound(
    sirets,
    await deps.siretGateway.getInseeEstablishmentsBySirets(sirets),
  );
  const checkDate = deps.timeGateway.now();

  await deps.uowPerformer.perform(async (uow) => {
    await uow.inseeEstablishmentRepository.save({
      inseeEstablishments,
      checkDate,
    });
    await uow.inseeEstablishmentRepository.deleteCheckedBefore({
      sirets: siretsWithoutInseeData,
      checkDate: notCheckedSince,
    });
  });

  if (siretsWithoutInseeData.length > 0)
    logger.warn({
      message: `${siretsWithoutInseeData.length} refreshed sirets without usable INSEE data anymore, including: ${siretsWithoutInseeData.slice(0, maxLoggedSirets).join(", ")}`,
    });

  return {
    requestedSirets: sirets.length,
    savedInseeEstablishments: inseeEstablishments.length,
    siretsWithoutInseeData: siretsWithoutInseeData.length,
    siretsInError: 0,
  };
};
