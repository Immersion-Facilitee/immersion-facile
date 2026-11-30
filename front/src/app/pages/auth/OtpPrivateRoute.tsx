import { type ReactNode, useEffect } from "react";
import { Loader } from "react-design-system";
import { useDispatch } from "react-redux";
import {
  type ActiveOtpSession,
  decodeMagicLinkJwtWithoutSignatureCheck,
  type frontRoutes,
  type GetOtpSessionQueryParams,
  type OtpDomainJwtPayload,
  type OtpJwtPayload,
} from "shared";
import { useFeedbackTopic } from "src/app/hooks/feedback.hooks";
import { isOtpJwt } from "src/app/hooks/jwt.hooks";
import { useAppSelector } from "src/app/hooks/reduxHooks";
import { OtpChallengePage } from "src/app/pages/auth/OtpChallengePage";
import { frontErrors } from "src/app/pages/error/front-errors";
import type { FeedbackTopic } from "src/core-logic/domain/feedback/feedback.content";
import {
  type Feedback,
  feedbackSlice,
} from "src/core-logic/domain/feedback/feedback.slice";
import { otpSessionSelectors } from "src/core-logic/domain/otpSession/otpSession.selectors";
import { otpSessionSlice } from "src/core-logic/domain/otpSession/otpSession.slice";
import { match } from "ts-pattern";
import type { Route } from "type-route";

const otpSessionFeedbackTopic: FeedbackTopic = "otp-session";

type OtpProtectedRoute =
  | Route<typeof frontRoutes.conventionImmersion>
  | Route<typeof frontRoutes.conventionMiniStage>
  | Route<typeof frontRoutes.conventionDocument>
  | Route<typeof frontRoutes.assessment>
  | Route<typeof frontRoutes.assessmentDocument>
  | Route<typeof frontRoutes.manageConvention>;

type OtpPrivateRouteProps = {
  route: OtpProtectedRoute;
  children: ReactNode;
};

export const OtpPrivateRoute = ({
  route,
  children,
}: OtpPrivateRouteProps): JSX.Element => {
  const dispatch = useDispatch();
  const activeSession = useAppSelector(otpSessionSelectors.activeSession);
  const isLoading = useAppSelector(otpSessionSelectors.isLoading);
  const otpSessionFeedback = useFeedbackTopic(otpSessionFeedbackTopic);

  const jwt = route.params.jwt;
  const otpJwt = jwt && isOtpJwt(jwt) ? jwt : undefined;

  useEffect(() => {
    if (!otpJwt) return;

    const otpSessionQueryParams: GetOtpSessionQueryParams = match(
      decodeMagicLinkJwtWithoutSignatureCheck<OtpJwtPayload>(otpJwt),
    )
      .with(
        { purpose: "manageConvention" },
        ({ subject }): GetOtpSessionQueryParams => ({
          purpose: "manageConvention",
          conventionId: subject.conventionId,
        }),
      )
      .with(
        { purpose: "accessAssessment" },
        ({ subject }): GetOtpSessionQueryParams => ({
          purpose: "accessAssessment",
          conventionId: subject.conventionId,
        }),
      )
      .with(
        { purpose: "fillAssessment" },
        ({ subject }): GetOtpSessionQueryParams => ({
          purpose: "fillAssessment",
          conventionId: subject.conventionId,
        }),
      )
      .exhaustive();

    dispatch(
      otpSessionSlice.actions.otpSessionRequested({
        ...otpSessionQueryParams,
        feedbackTopic: otpSessionFeedbackTopic,
      }),
    );
    return () => {
      dispatch(otpSessionSlice.actions.resetOtpSessionRequested());
      dispatch(
        feedbackSlice.actions.clearFeedbackTopics([otpSessionFeedbackTopic]),
      );
    };
  }, [dispatch, otpJwt]);

  if (!otpJwt) return <>{children}</>;

  const otpJwtPayload =
    decodeMagicLinkJwtWithoutSignatureCheck<OtpJwtPayload>(otpJwt);

  throwIfOtpSessionRefused({ otpJwtPayload, otpSessionFeedback });

  if (isLoading) return <Loader />;

  if (
    activeSession &&
    isActiveSessionMatchingOtpJwtPayload({ activeSession, otpJwtPayload })
  )
    return <>{children}</>;

  return <OtpChallengePage jwt={otpJwt} />;
};

const isActiveSessionMatchingOtpJwtPayload = ({
  activeSession,
  otpJwtPayload,
}: {
  activeSession: ActiveOtpSession;
  otpJwtPayload: OtpDomainJwtPayload;
}): boolean =>
  match(otpJwtPayload)
    .with(
      { purpose: "manageConvention" },
      { purpose: "accessAssessment" },
      { purpose: "fillAssessment" },
      ({ purpose, subject }) =>
        activeSession.purpose === purpose &&
        activeSession.conventionId === subject.conventionId &&
        activeSession.role === subject.role,
    )
    .exhaustive();

const throwIfOtpSessionRefused = ({
  otpJwtPayload,
  otpSessionFeedback,
}: {
  otpJwtPayload: OtpDomainJwtPayload;
  otpSessionFeedback: Feedback | undefined;
}): void => {
  if (otpSessionFeedback?.level !== "error") return;

  throw match(otpJwtPayload)
    .with({ purpose: "manageConvention" }, ({ subject }) =>
      frontErrors.convention.otpSessionRefused({
        conventionId: subject.conventionId,
        errorMessage: otpSessionFeedback.message,
      }),
    )
    .with(
      { purpose: "accessAssessment" },
      { purpose: "fillAssessment" },
      ({ subject }) =>
        frontErrors.assessment.otpSessionRefused({
          conventionId: subject.conventionId,
          errorMessage: otpSessionFeedback.message,
        }),
    )
    .exhaustive();
};
