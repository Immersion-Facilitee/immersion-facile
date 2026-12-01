import { random, sleep } from "shared";
import { createAxiosSharedClient } from "shared-routes/axios";
import { AppConfig } from "../../config/bootstrap/appConfig";
import { logPartnerResponses } from "../../config/bootstrap/logPartnerResponses";
import { partnerNames } from "../../config/bootstrap/partnerNames";
import { createMakeProductionPgPool } from "../../config/pg/pgPool";
import { withNoCache } from "../../domains/core/caching-gateway/adapters/withNoCache";
import {
  defaultMaxBackoffPeriodMs,
  defaultRetryDeadlineMs,
  ExponentialBackoffRetryStrategy,
} from "../../domains/core/retry-strategy/adapters/ExponentialBackoffRetryStrategy";
import { InseeSiretGateway } from "../../domains/core/sirene/adapters/InseeSiretGateway";
import { inseeExternalRoutes } from "../../domains/core/sirene/adapters/InseeSiretGateway.routes";
import { makeAddMissingInseeEstablishmentsData } from "../../domains/core/sirene/use-cases/AddMissingInseeEstablishmentsData";
import {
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

const makeInseeEstablishmentsDataUseCases = () => {
  const timeGateway = new RealTimeGateway();

  const siretGateway = new InseeSiretGateway(
    config.inseeHttpConfig,
    createAxiosSharedClient(
      inseeExternalRoutes,
      makeAxiosInstances(config.externalAxiosTimeout).axiosWithValidateStatus,
      {
        skipResponseValidation: true,
        onResponseSideEffect: (response) =>
          logPartnerResponses({ partnerName: partnerNames.inseeSiret })?.({
            ...response,
            input: {},
          }),
      },
    ),
    timeGateway,
    new ExponentialBackoffRetryStrategy(
      defaultMaxBackoffPeriodMs,
      defaultRetryDeadlineMs,
      timeGateway,
      sleep,
      random,
    ),
    withNoCache,
  );

  const { uowPerformer } = createDbRelatedSystems(
    config,
    createMakeProductionPgPool(config),
  );

  const {
    maxSiretsToAddPerRun,
    maxSiretsToRefreshPerRun,
    numberOfDaysAgoToCheckForInseeUpdates,
  } = config.updateInseeEstablishmentsDataConfig;

  const updateInseeEstablishmentsData = makeUpdateInseeEstablishmentsData({
    deps: {
      uowPerformer,
      siretGateway,
      timeGateway,
      numberOfDaysAgoToCheckForInseeUpdates,
      maxSiretsToRefreshPerRun,
    },
  });

  return {
    updateInseeEstablishmentsData,
    addMissingInseeEstablishmentsData: makeAddMissingInseeEstablishmentsData({
      deps: {
        uowPerformer,
        updateInseeEstablishmentsData,
        maxSiretsToAddPerRun,
      },
    }),
  };
};

const formatReport = ({
  requestedSirets,
  savedInseeEstablishments,
  siretsNotFoundAtInsee,
  siretsInError,
}: UpdateInseeEstablishmentsDataReport): string =>
  `${requestedSirets} sirets requested, ${savedInseeEstablishments} saved, ${siretsNotFoundAtInsee} not found at INSEE, ${siretsInError} in error`;

export const triggerUpdateInseeEstablishmentsDataScript = ({
  exitOnFinish,
}: {
  exitOnFinish: boolean;
}) =>
  handleCRONScript({
    name: "update-insee-establishments-data",
    config,
    script: () =>
      makeInseeEstablishmentsDataUseCases().updateInseeEstablishmentsData.execute(
        {},
      ),
    handleResults: formatReport,
    logger,
    exitOnFinish,
  });

export const triggerAddMissingInseeEstablishmentsDataScript = ({
  exitOnFinish,
}: {
  exitOnFinish: boolean;
}) =>
  handleCRONScript({
    name: "add-missing-insee-establishments-data",
    config,
    script: () =>
      makeInseeEstablishmentsDataUseCases().addMissingInseeEstablishmentsData.execute(),
    handleResults: formatReport,
    logger,
    exitOnFinish,
  });
