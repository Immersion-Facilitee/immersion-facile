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
  type OtpJwtPayload,
} from "shared";
import { HeaderFooterLayout } from "src/app/components/layout/HeaderFooterLayout";
import { useFeedbackTopic } from "src/app/hooks/feedback.hooks";
import { isOtpJwt } from "src/app/hooks/jwt.hooks";
import { useAppSelector } from "src/app/hooks/reduxHooks";
import { OtpChallengePage } from "src/app/pages/auth/OtpChallengePage";
import { frontErrors } from "src/app/pages/error/front-errors";
import { isEmailMatchingEmailHash } from "src/app/utils/emailHash";
import { authSelectors } from "src/core-logic/domain/auth/auth.selectors";
import { connectedUserSelectors } from "src/core-logic/domain/connected-user/connectedUser.selectors";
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
  const isAuthLoading = useAppSelector(authSelectors.isLoading);
  const isCurrentUserLoading = useAppSelector(connectedUserSelectors.isLoading);
  const isConnectedUserLoading = isAuthLoading || isCurrentUserLoading;
  const connectedUserJwt = useAppSelector(authSelectors.connectedUserJwt);
  const currentUser = useAppSelector(connectedUserSelectors.currentUser);

  const jwt = route.params.jwt;
  const otpJwt = jwt && isOtpJwt(jwt) ? jwt : undefined;
  const isConnectedUserOtpLinkRecipient =
    !!otpJwt &&
    !!currentUser &&
    isEmailMatchingEmailHash({
      email: currentUser.email,
      emailHash:
        decodeMagicLinkJwtWithoutSignatureCheck<OtpJwtPayload>(otpJwt).subject
          .emailHash,
    });

  useEffect(() => {
    if (!otpJwt || isConnectedUserLoading || isConnectedUserOtpLinkRecipient)
      return;

    const otpSessionQueryParams: GetOtpSessionQueryParams = match(
      decodeMagicLinkJwtWithoutSignatureCheck<OtpJwtPayload>(otpJwt),
    )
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
  }, [
    dispatch,
    otpJwt,
    isConnectedUserLoading,
    isConnectedUserOtpLinkRecipient,
  ]);

  useEffect(() => {
    if (!otpJwt || !connectedUserJwt || !isConnectedUserOtpLinkRecipient)
      return;

    makeConnectedUserRoute({
      route,
      conventionId:
        decodeMagicLinkJwtWithoutSignatureCheck<OtpJwtPayload>(otpJwt).subject
          .conventionId,
      connectedUserJwt,
    }).replace();
  }, [route, otpJwt, connectedUserJwt, isConnectedUserOtpLinkRecipient]);

  if (otpJwt) {
    const otpJwtPayload =
      decodeMagicLinkJwtWithoutSignatureCheck<OtpJwtPayload>(otpJwt);

    throwIfOtpSessionRefused({ otpJwtPayload, otpSessionFeedback });

    if (isLoading)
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
