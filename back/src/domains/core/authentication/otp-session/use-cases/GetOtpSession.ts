import {
  type ActiveOtpSession,
  errors,
  getOtpSessionQueryParamsSchema,
  type OtpSessionPayload,
} from "shared";
import { match } from "ts-pattern";
import { getConventionActorMatchingEmailHashOrThrow } from "../../../../../utils/emailHash";
import type { TimeGateway } from "../../../time-gateway/ports/TimeGateway";
import { useCaseBuilder } from "../../../useCaseBuilder";
import {
  getActiveOtpSessionOrThrow,
  toActiveOtpSession,
} from "../entities/otpSession.helper";

export type GetOtpSession = ReturnType<typeof makeGetOtpSession>;

export const makeGetOtpSession = useCaseBuilder("GetOtpSession")
  .withInput(getOtpSessionQueryParamsSchema)
  .withOutput<ActiveOtpSession>()
  .withCurrentUser<OtpSessionPayload>()
  .withDeps<{ timeGateway: TimeGateway }>()
  .build(
    async ({
      inputParams,
      currentUser,
      uow,
      deps,
    }): Promise<ActiveOtpSession> => {
      const otpSession = await getActiveOtpSessionOrThrow({
        uow,
        sessionId: currentUser.sessionId,
        now: deps.timeGateway.now(),
      });

      if (otpSession.purpose !== inputParams.purpose)
        throw errors.otpSession.purposeMismatch({
          sessionPurpose: otpSession.purpose,
          inputPurpose: inputParams.purpose,
        });

      return match(otpSession)
        .with(
          { purpose: "manageConvention" },
          { purpose: "accessAssessment" },
          { purpose: "fillAssessment" },
          async ({ subject }): Promise<ActiveOtpSession> => {
            const { conventionId, role, emailHash } = subject;

            if (conventionId !== inputParams.conventionId)
              throw errors.otpSession.conventionMismatch({
                sessionConventionId: conventionId,
                inputConventionId: inputParams.conventionId,
              });

            const convention =
              await uow.conventionRepository.getById(conventionId);

            if (!convention) throw errors.convention.notFound({ conventionId });

            getConventionActorMatchingEmailHashOrThrow({
              convention,
              emailHash,
              role,
            });

            return toActiveOtpSession(otpSession);
          },
        )
        .exhaustive();
    },
  );
