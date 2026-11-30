import { AppConfig } from "../../config/bootstrap/appConfig";
import { makeGenerateOtpLinkUrl } from "../../config/bootstrap/magicLinkUrl";
import { makeKyselyDb } from "../../config/pg/kysely/kyselyUtils";
import { createMakeProductionPgPool } from "../../config/pg/pgPool";
import { PgAssessmentRepository } from "../../domains/convention/adapters/PgAssessmentRepository";
import { makeGenerateJwtES256 } from "../../domains/core/jwt";
import { PgNotificationRepository } from "../../domains/core/notifications/adapters/PgNotificationRepository";
import { makeSaveNotificationAndRelatedEvent } from "../../domains/core/notifications/helpers/Notification";
import { RealTimeGateway } from "../../domains/core/time-gateway/adapters/RealTimeGateway";
import { createDbRelatedSystems } from "../../domains/core/unit-of-work/adapters/createDbRelatedSystems";
import { UuidV4Generator } from "../../domains/core/uuid-generator/adapters/UuidGeneratorImplementations";
import { makeAssessmentReminder } from "../../domains/establishment/use-cases/AssessmentReminder";
import { createLogger } from "../../utils/logger";
import { handleCRONScript } from "../handleCRONScript";

const logger = createLogger(__filename);
const config = AppConfig.createFromEnv();

const executeAssessmentReminder = async () => {
  logger.info({ message: "Starting to send emails with assessment reminder" });
  const timeGateway = new RealTimeGateway();
  const generateOtpLinkUrl = makeGenerateOtpLinkUrl(
    config,
    makeGenerateJwtES256<"otp">(config.jwtPrivateKey, 3600 * 24 * 30),
  );

  const pgPool = createMakeProductionPgPool(config)();
  const kyselyDb = makeKyselyDb(pgPool);

  const outOfTrx = {
    assessmentRepository: new PgAssessmentRepository(kyselyDb),
    notificationRepository: new PgNotificationRepository(kyselyDb),
  };

  const { numberOfConventionsReminded: numberOfConventionsReminded3DaysAfter } =
    await makeAssessmentReminder({
      uowPerformer: createDbRelatedSystems(
        config,
        createMakeProductionPgPool(config),
      ).uowPerformer,
      deps: {
        outOfTrx,
        timeGateway,
        saveNotificationAndRelatedEvent: makeSaveNotificationAndRelatedEvent(
          new UuidV4Generator(),
          timeGateway,
        ),
        generateOtpLinkUrl,
      },
    }).execute({ mode: "3daysAfterInitialAssessmentEmail" });

  const {
    numberOfConventionsReminded: numberOfConventionsReminded10DaysAfter,
  } = await makeAssessmentReminder({
    uowPerformer: createDbRelatedSystems(
      config,
      createMakeProductionPgPool(config),
    ).uowPerformer,
    deps: {
      outOfTrx,
      timeGateway,
      saveNotificationAndRelatedEvent: makeSaveNotificationAndRelatedEvent(
        new UuidV4Generator(),
        timeGateway,
      ),
      generateOtpLinkUrl,
    },
  }).execute({ mode: "10daysAfterInitialAssessmentEmail" });

  await pgPool.end();

  return {
    numberOfConventionsReminded3DaysAfter,
    numberOfConventionsReminded10DaysAfter,
  };
};

export const triggerAssessmentReminder = ({
  exitOnFinish,
}: {
  exitOnFinish: boolean;
}) =>
  handleCRONScript({
    name: "assessmentReminder",
    config,
    script: executeAssessmentReminder,
    handleResults: ({
      numberOfConventionsReminded3DaysAfter,
      numberOfConventionsReminded10DaysAfter,
    }) =>
      [
        `Total of reminders D+3 : ${numberOfConventionsReminded3DaysAfter}`,
        `Total of reminders D+10 : ${numberOfConventionsReminded10DaysAfter}`,
      ].join("\n"),
    logger,
    exitOnFinish,
  });
