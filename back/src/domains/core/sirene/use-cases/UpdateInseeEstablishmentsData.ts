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
  sirets: SiretDto[];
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
  z.object({ sirets: z.array(siretSchema) });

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
};

export const makeUpdateInseeEstablishmentsData = useCaseBuilder(
  "UpdateInseeEstablishmentsData",
)
  .notTransactional()
  .withInput(updateInseeEstablishmentsDataInputSchema)
  .withOutput<UpdateInseeEstablishmentsDataReport>()
  .withDeps<Deps>()
  .build(async ({ inputParams: { sirets }, deps }) =>
    updateSiretsBatches(
      deps,
      deps.timeGateway.now(),
      splitEvery(maxSiretsPerInseeEstablishmentsRequest, uniq(sirets)),
    ),
  );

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

  await deps.uowPerformer.perform((uow) =>
    uow.inseeEstablishmentRepository.save({
      inseeEstablishments,
      checkDate,
    }),
  );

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
