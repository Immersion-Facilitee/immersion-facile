import { type ReactNode, useEffect } from "react";
import { Loader, MainWrapper } from "react-design-system";
import { useDispatch } from "react-redux";
import {
  type ActiveOtpSession,
  type ConnectedUserJwt,
  type ConventionId,
  decodeMagicLinkJwtWithoutSignatureCheck,
  frontRoutes,
  type GetOtpSessionQueryParams,
  type OtpDomainJwtPayload,
  type OtpJwt,
  type OtpJwtPayload,
} from "shared";
import { HeaderFooterLayout } from "src/app/components/layout/HeaderFooterLayout";
import { useFeedbackTopic } from "src/app/hooks/feedback.hooks";
import { isOtpJwt } from "src/app/hooks/jwt.hooks";
import { useAppSelector } from "src/app/hooks/reduxHooks";
import { OtpChallengePage } from "src/app/pages/auth/OtpChallengePage";
import { frontErrors } from "src/app/pages/error/front-errors";
import { authSelectors } from "src/core-logic/domain/auth/auth.selectors";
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
  const isOtpSessionLoading = useAppSelector(otpSessionSelectors.isLoading);
  const isConnectedUserRecipient = useAppSelector(
    otpSessionSelectors.isConnectedUserRecipient,
  );
  const otpSessionFeedback = useFeedbackTopic(otpSessionFeedbackTopic);
  const isAuthLoading = useAppSelector(authSelectors.isLoading);
  const connectedUserJwt = useAppSelector(authSelectors.connectedUserJwt);

  const jwt = route.params.jwt;
  const otpJwt = jwt && isOtpJwt(jwt) ? jwt : undefined;
  const isOtpFlowRequired =
    !isAuthLoading && (!connectedUserJwt || isConnectedUserRecipient === false);

  useEffect(() => {
    if (!otpJwt || isAuthLoading) return;

    if (connectedUserJwt)
      dispatch(
        otpSessionSlice.actions.connectedUserRecipientCheckRequested({
          emailHash:
            decodeMagicLinkJwtWithoutSignatureCheck<OtpJwtPayload>(otpJwt)
              .subject.emailHash,
          connectedUserJwt,
        }),
      );

    return () => {
      dispatch(otpSessionSlice.actions.resetOtpSessionRequested());
      dispatch(
        feedbackSlice.actions.clearFeedbackTopics([otpSessionFeedbackTopic]),
      );
    };
  }, [dispatch, otpJwt, isAuthLoading, connectedUserJwt]);

  useEffect(() => {
    if (!otpJwt || !isOtpFlowRequired) return;

    dispatch(
      otpSessionSlice.actions.otpSessionRequested({
        ...makeOtpSessionQueryParams(otpJwt),
        feedbackTopic: otpSessionFeedbackTopic,
      }),
    );
  }, [dispatch, otpJwt, isOtpFlowRequired]);

  useEffect(() => {
    if (!otpJwt || !connectedUserJwt || !isConnectedUserRecipient) return;

    makeConnectedUserRoute({
      route,
      conventionId:
        decodeMagicLinkJwtWithoutSignatureCheck<OtpJwtPayload>(otpJwt).subject
          .conventionId,
      connectedUserJwt,
    }).replace();
  }, [route, otpJwt, connectedUserJwt, isConnectedUserRecipient]);

  if (otpJwt) {
    const otpJwtPayload =
      decodeMagicLinkJwtWithoutSignatureCheck<OtpJwtPayload>(otpJwt);

    throwIfOtpSessionRefused({ otpJwtPayload, otpSessionFeedback });

    if (!isOtpFlowRequired || isOtpSessionLoading)
      return (
        <HeaderFooterLayout>
          <MainWrapper layout="boxed" vSpacing={8}>
            <Loader />
          </MainWrapper>
        </HeaderFooterLayout>
      );

    if (
      !activeSession ||
      !isActiveSessionMatchingOtpJwtPayload({ activeSession, otpJwtPayload })
    )
      return <OtpChallengePage jwt={otpJwt} />;
  }

  return <>{children}</>;
};

const makeOtpSessionQueryParams = (otpJwt: OtpJwt): GetOtpSessionQueryParams =>
  match(decodeMagicLinkJwtWithoutSignatureCheck<OtpJwtPayload>(otpJwt))
    .with(
      { purpose: "manageConvention" },
      { purpose: "accessAssessment" },
      { purpose: "fillAssessment" },
      ({ purpose, subject }): GetOtpSessionQueryParams => ({
        purpose,
        conventionId: subject.conventionId,
      }),
    )
    .exhaustive();

const makeConnectedUserRoute = ({
  route,
  conventionId,
  connectedUserJwt,
}: {
  route: OtpProtectedRoute;
  conventionId: ConventionId;
  connectedUserJwt: ConnectedUserJwt;
}): Route<typeof frontRoutes> =>
  match(route)
    .with({ name: "manageConvention" }, () =>
      frontRoutes.manageConventionConnectedUser({ conventionId }),
    )
    .with({ name: "assessmentDocument" }, () =>
      frontRoutes.assessmentDocument({ conventionId }),
    )
    .with({ name: "conventionDocument" }, () =>
      frontRoutes.conventionDocument({ conventionId }),
    )
    .with({ name: "assessment" }, () =>
      frontRoutes.assessment({ jwt: connectedUserJwt, conventionId }),
    )
    .with({ name: "conventionImmersion" }, ({ params }) =>
      frontRoutes.conventionImmersion({ ...params, jwt: connectedUserJwt }),
    )
    .with({ name: "conventionMiniStage" }, ({ params }) =>
      frontRoutes.conventionMiniStage({ ...params, jwt: connectedUserJwt }),
    )
    .exhaustive();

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

  const {
    purpose,
    subject: { conventionId },
  } = otpJwtPayload;
  const errorMessage = otpSessionFeedback.message;

  throw match(purpose)
    .with("manageConvention", () =>
      frontErrors.convention.otpSessionRefused({ conventionId, errorMessage }),
    )
    .with("accessAssessment", "fillAssessment", () =>
      frontErrors.assessment.otpSessionRefused({ conventionId, errorMessage }),
    )
    .exhaustive();
};
