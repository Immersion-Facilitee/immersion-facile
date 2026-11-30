import {
  type ActiveOtpSession,
  errors,
  type OtpSession,
  type OtpSessionId,
} from "shared";
import { match } from "ts-pattern";
import type { UnitOfWork } from "../../../unit-of-work/ports/UnitOfWork";

export const getActiveOtpSessionOrThrow = async ({
  uow,
  sessionId,
  now,
}: {
  uow: UnitOfWork;
  sessionId: OtpSessionId;
  now: Date;
}): Promise<OtpSession> => {
  const otpSession = await uow.otpSessionRepository.getById(sessionId);

  if (
    !otpSession ||
    otpSession.revokedAt ||
    new Date(otpSession.expiresAt) <= now
  )
    throw errors.otpSession.unauthorized();

  return otpSession;
};

export const toActiveOtpSession = (otpSession: OtpSession): ActiveOtpSession =>
  match(otpSession)
    .with(
      { purpose: "manageConvention" },
      { purpose: "accessAssessment" },
      { purpose: "fillAssessment" },
      ({ purpose, subject, expiresAt }): ActiveOtpSession => ({
        purpose,
        conventionId: subject.conventionId,
        role: subject.role,
        expiresAt,
      }),
    )
    .exhaustive();
