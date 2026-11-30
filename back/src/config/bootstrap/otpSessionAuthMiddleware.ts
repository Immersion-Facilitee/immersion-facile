import type { NextFunction, Request, RequestHandler, Response } from "express";
import jwt from "jsonwebtoken";
import {
  errors,
  isOtpJwtPayload,
  type OtpSession,
  otpSessionCookieName,
} from "shared";
import { match } from "ts-pattern";
import { getActiveOtpSessionOrThrow } from "../../domains/core/authentication/otp-session/entities/otpSession.helper";
import type { TimeGateway } from "../../domains/core/time-gateway/ports/TimeGateway";
import type { UnitOfWorkPerformer } from "../../domains/core/unit-of-work/ports/UnitOfWorkPerformer";
import { handleHttpJsonResponseError } from "../helpers/handleHttpJsonResponseError";

type OtpSessionAuthMiddlewareDeps = {
  uowPerformer: UnitOfWorkPerformer;
  timeGateway: TimeGateway;
};

export const makeOtpSessionAuthMiddleware =
  (deps: OtpSessionAuthMiddlewareDeps): RequestHandler =>
  (req: Request, res: Response, next: NextFunction) =>
    getActiveOtpSessionOfRequest(req, deps)
      .then((otpSession) => {
        match(otpSession)
          .with(
            { purpose: "manageConvention" },
            { purpose: "accessAssessment" },
            { purpose: "fillAssessment" },
            ({ subject }) => {
              const { conventionId, role, emailHash } = subject;

              if (conventionId !== getConventionIdFromRequest(req))
                throw errors.otpSession.unauthorized();

              req.payloads = {
                convention: {
                  applicationId: conventionId,
                  role,
                  emailHash,
                },
              };
            },
          )
          .exhaustive();

        next();
      })
      .catch((error) => handleHttpJsonResponseError(req, res, error));

const getActiveOtpSessionOfRequest = async (
  req: Request,
  deps: OtpSessionAuthMiddlewareDeps,
): Promise<OtpSession> => {
  const sessionId = req.cookies?.[otpSessionCookieName];
  if (!sessionId) throw errors.otpSession.unauthorized();

  const otpSession = await deps.uowPerformer.perform((uow) =>
    getActiveOtpSessionOrThrow({
      uow,
      sessionId,
      now: deps.timeGateway.now(),
    }),
  );

  const { authorization } = req.headers;
  if (
    authorization &&
    !isAuthorizationMatchingOtpSessionPurpose(authorization, otpSession)
  )
    throw errors.otpSession.unauthorized();

  return otpSession;
};

const getConventionIdFromRequest = (req: Request): string | undefined => {
  const conventionId =
    req.params.conventionId ?? req.body?.conventionId ?? req.query.conventionId;
  return typeof conventionId === "string" ? conventionId : undefined;
};

const isAuthorizationMatchingOtpSessionPurpose = (
  authorization: string,
  otpSession: OtpSession,
): boolean => {
  const unsafePayload = jwt.decode(authorization);

  return (
    unsafePayload !== null &&
    typeof unsafePayload === "object" &&
    isOtpJwtPayload(unsafePayload) &&
    unsafePayload.purpose === otpSession.purpose
  );
};
