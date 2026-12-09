import { createAxiosSharedClient } from "shared-routes/axios";
import { AppConfig } from "../../config/bootstrap/appConfig";
import { logPartnerResponses } from "../../config/bootstrap/logPartnerResponses";
import { partnerNames } from "../../config/bootstrap/partnerNames";
import { createMakeScriptPgPool } from "../../config/pg/pgPool";
import { withNoCache } from "../../domains/core/caching-gateway/adapters/withNoCache";
import { noRetries } from "../../domains/core/retry-strategy/ports/RetryStrategy";
import { InseeSiretGateway } from "../../domains/core/sirene/adapters/InseeSiretGateway";
import { inseeExternalRoutes } from "../../domains/core/sirene/adapters/InseeSiretGateway.routes";
import {
  type InseeEstablishmentsDataReport,
  makeUpdateInseeEstablishmentsData,
  type UpdateInseeEstablishmentsDataReport,
} from "../../domains/core/sirene/use-cases/UpdateInseeEstablishmentsData";
import { RealTimeGateway } from "../../domains/core/time-gateway/adapters/RealTimeGateway";
import { createDbRelatedSystems } from "../../domains/core/unit-of-work/adapters/createDbRelatedSystems";
import { makeAxiosInstances } from "../../utils/axiosUtils";
import { createLogger } from "../../utils/logger";
import { handleCRONScript } from "../handleCRONScript";

const logger = createLogger(__filename);

const config = AppConfig.createFromEnv();

const makeUpdateInseeEstablishmentsDataUseCase = () => {
  const timeGateway = new RealTimeGateway();

  const siretGateway = new InseeSiretGateway(
    config.inseeHttpConfig,
    createAxiosSharedClient(
      inseeExternalRoutes,
      makeAxiosInstances(config.externalAxiosTimeout).axiosWithValidateStatus,
      {
        skipResponseValidation: true,
        onResponseSideEffect: logPartnerResponses({
          partnerName: partnerNames.inseeSiret,
          redactLogInputOnFailure: () => ({}),
        }),
      },
    ),
    timeGateway,
    noRetries,
    withNoCache,
  );

  const { uowPerformer } = createDbRelatedSystems(
    config,
    createMakeScriptPgPool(config),
  );

  return makeUpdateInseeEstablishmentsData({
    deps: {
      uowPerformer,
      siretGateway,
      timeGateway,
      ...config.updateInseeEstablishmentsDataConfig,
    },
  });
};

const formatReport = ({
  requestedSirets,
  savedInseeEstablishments,
  siretsWithoutInseeData,
  siretsInError,
}: InseeEstablishmentsDataReport): string =>
  `${requestedSirets} sirets requested, ${savedInseeEstablishments} saved, ${siretsWithoutInseeData} without usable INSEE data, ${siretsInError} in error`;

export const triggerUpdateInseeEstablishmentsDataScript = ({
  exitOnFinish,
}: {
  exitOnFinish: boolean;
}) =>
  handleCRONScript({
    name: "update-insee-establishments-data",
    config,
    script: () => makeUpdateInseeEstablishmentsDataUseCase().execute(),
    handleResults: ({
      queuedSirets,
      refreshedSirets,
    }: UpdateInseeEstablishmentsDataReport) =>
      `Queued sirets: ${formatReport(queuedSirets)}. Refreshed sirets: ${formatReport(refreshedSirets)}`,
    logger,
    exitOnFinish,
  });
