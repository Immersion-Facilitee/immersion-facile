import { Alert } from "@codegouvfr/react-dsfr/Alert";
import { useEffect } from "react";
import { Loader } from "react-design-system";
import { useDispatch } from "react-redux";
import {
  allAgencyRoles,
  badSchemaErrorMessagePrefix,
  type EstablishmentRole,
  establishmentsRoles,
  expiredJwtErrorMessage,
  getDisplayedBusinessName,
  isSignatoryRole,
  type Role,
  useRoute,
  userHasEnoughRightsOnConvention,
  type WithConventionId,
} from "shared";
import { Feedback } from "src/app/components/feedback/Feedback";
import { throwIfArchivedConventionError } from "src/app/contents/convention-archive/conventionArchive.helpers";
import { useConvention } from "src/app/hooks/convention.hooks";
import { useFeedbackTopic } from "src/app/hooks/feedback.hooks";
import { getConventionAccessFromJwt } from "src/app/hooks/jwt.hooks";
import { useAppSelector } from "src/app/hooks/reduxHooks";
import { frontErrors } from "src/app/pages/error/front-errors";
import { connectedUserSelectors } from "src/core-logic/domain/connected-user/connectedUser.selectors";
import { conventionSlice } from "src/core-logic/domain/convention/convention.slice";
import { conventionManageFeedbackTopicsToClearOnUnmount } from "src/core-logic/domain/feedback/feedback.content";
import {
  type Feedback as FeedbackType,
  feedbackSlice,
} from "src/core-logic/domain/feedback/feedback.slice";
import { partnersErroredConventionSelectors } from "src/core-logic/domain/partnersErroredConvention/partnersErroredConvention.selectors";
import { partnersErroredConventionSlice } from "src/core-logic/domain/partnersErroredConvention/partnersErroredConvention.slice";
import { match } from "ts-pattern";
import { ShowConventionErrorOrRenewExpiredJwt } from "../../../pages/convention/ShowConventionErrorOrRenewExpiredJwt";
import { NpsSection } from "../../nps/NpsSection";
import {
  ConventionManageActions,
  type JwtKindProps,
} from "./ConventionManageActions";
import { ConventionValidation } from "./ConventionValidation";

export const ConventionManageContent = ({
  conventionId,
  jwtParams,
}: WithConventionId & { jwtParams: JwtKindProps }): JSX.Element => {
  const route = useRoute();
  const userRolesForFetchedConvention = useAppSelector(
    connectedUserSelectors.userRolesForFetchedConvention,
  );
  const currentUser = useAppSelector(connectedUserSelectors.currentUser);
  const userRolesAreLoading = useAppSelector(connectedUserSelectors.isLoading);
  const conventionLastBroadcastFeedbackIsLoading = useAppSelector(
    partnersErroredConventionSelectors.isLoading,
  );
  const conventionFormFeedback = useFeedbackTopic("convention-form");
  const fetchConventionError =
    conventionFormFeedback?.level === "error" &&
    conventionFormFeedback.on === "fetch";

  const roles: Role[] = match({
    name: route.name,
    userRolesForFetchedConvention,
  })
    .with({ name: "manageConvention" }, (): Role[] => {
      const conventionAccess = getConventionAccessFromJwt(jwtParams.jwt);
      return conventionAccess ? [conventionAccess.role] : [];
    })
    .with(
      { name: "adminConventionDetail" },
      ({ userRolesForFetchedConvention }): Role[] => [
        "back-office",
        ...userRolesForFetchedConvention,
      ],
    )
    .with(
      { name: "manageConventionConnectedUser" },
      ({ userRolesForFetchedConvention }): Role[] =>
        userRolesForFetchedConvention,
    )
    .otherwise((): Role[] => []);

  const { convention, isLoading } = useConvention({
    jwt: jwtParams.jwt,
    conventionId,
  });

  const userHasRightToGetLastBroadcastFeedback =
    currentUser &&
    convention &&
    userHasEnoughRightsOnConvention(currentUser, convention, [
      ...allAgencyRoles,
    ]);
  const dispatch = useDispatch();

  const getUpdatedConventionFeedback = convention
    ? getUpdatedConventionFeedbackByRole(
        getDisplayedBusinessName({
          businessName: convention.businessName ?? "",
          businessNameCustomized: convention.businessNameCustomized ?? "",
        }),
      )
    : null;

  useEffect(
    () => () => {
      dispatch(
        feedbackSlice.actions.clearFeedbackTopics(
          conventionManageFeedbackTopicsToClearOnUnmount,
        ),
      );
      dispatch(conventionSlice.actions.clearFetchedConvention());
      dispatch(
        partnersErroredConventionSlice.actions.clearConventionLastBroadcastFeedback(),
      );
    },
    [dispatch],
  );

  useEffect(() => {
    if (userHasRightToGetLastBroadcastFeedback) {
      dispatch(
        partnersErroredConventionSlice.actions.fetchConventionLastBroadcastFeedbackRequested(
          {
            conventionId,
            jwt: jwtParams.jwt,
          },
        ),
      );
    }
  }, [
    conventionId,
    jwtParams.jwt,
    userHasRightToGetLastBroadcastFeedback,
    dispatch,
  ]);

  if (fetchConventionError) {
    const message = conventionFormFeedback?.message ?? "";

    if (message.includes(expiredJwtErrorMessage))
      return (
        <ShowConventionErrorOrRenewExpiredJwt
          errorMessage={message}
          jwt={jwtParams.jwt}
        />
      );

    if (message.includes(badSchemaErrorMessagePrefix))
      throw frontErrors.convention.badSchema({
        conventionId,
        errorMessage: message,
      });

    throwIfArchivedConventionError({
      errorMessage: message,
      conventionId,
    });

    throw frontErrors.convention.noRightsOnConvention({
      userEmail: currentUser?.email,
      conventionId,
    });
  }

  if (
    isLoading ||
    userRolesAreLoading ||
    conventionLastBroadcastFeedbackIsLoading
  )
    return <Loader />;
  if (!convention) return <p>Pas de convention correspondante trouvée</p>;
  if (!roles.length)
    return <p>Vous n'êtes pas autorisé à accéder à cette convention</p>;

  return (
    <>
      {getUpdatedConventionFeedback &&
        conventionFormFeedback?.on === "update" && (
          <Feedback
            topics={["convention-form"]}
            className="fr-mb-4w"
            render={({ level, message, title }) => {
              const feedback = getUpdatedConventionFeedback(roles);
              return (
                <Alert
                  severity={level}
                  className="fr-mb-4w"
                  title={
                    level === "error"
                      ? title || "Une erreur est survenue"
                      : feedback.title
                  }
                  description={level === "error" ? message : feedback.message}
                />
              );
            }}
          />
        )}
      <ConventionValidation
        convention={convention}
        jwtParams={jwtParams}
        roles={roles}
      />
      <ConventionManageActions
        jwtParams={jwtParams}
        convention={convention}
        roles={roles}
      />
      <NpsSection convention={convention} roles={roles} />
    </>
  );
};

type NotSignatoryEstablishmentRole = "establishment-tutor" | EstablishmentRole;
const notSignatoryEstablishmentRoles = [
  "establishment-tutor",
  ...establishmentsRoles,
] as const satisfies readonly NotSignatoryEstablishmentRole[];

const hasEstablishmentRoleButNotSignatory = (roles: Role[]): boolean =>
  !hasSignatoryRole(roles) &&
  roles.some((role) =>
    notSignatoryEstablishmentRoles.some(
      (establishmentRole) => establishmentRole === role,
    ),
  );

const hasSignatoryRole = (roles: Role[]): boolean =>
  roles.some((role) => isSignatoryRole(role));

type FeedbackTitleAndMessage = Required<
  Pick<FeedbackType, "title" | "message">
>;
type FeedbackByRole = Record<
  NotSignatoryEstablishmentRole,
  FeedbackTitleAndMessage
>;

const getUpdatedConventionFeedbackByRole = (
  businessName: string,
): ((roles: Role[]) => FeedbackTitleAndMessage) => {
  const establishmentUserFeedback: FeedbackTitleAndMessage = {
    title: "La convention a bien été modifiée",
    message: `Votre adresse email n'apparaît plus sur la convention, vous n'avez plus besoin de la signer. Vous pouvez toujours la consulter depuis votre espace entreprise, car vous êtes rattaché à ${businessName}. les signataires ont reçu un email leur demandant de signer la version modifiée.`,
  };
  const defaultFeedback: FeedbackTitleAndMessage = {
    title: "La convention a bien été modifiée",
    message:
      "Les signataires ont reçu un email leur demandant de signer la version modifiée.",
  };
  const feedbackByRole: FeedbackByRole = {
    "establishment-tutor": {
      title: "La convention a bien été modifiée",
      message:
        "Vous n'êtes plus indiqué comme représentant de l'entreprise, vous n'avez plus besoin de la signer. Vous restez tuteur de l'immersion et pouvez toujours consulter la convention. Les signataires ont reçu un email leur demandant de signer la version modifiée.",
    },
    "establishment-admin": establishmentUserFeedback,
    "establishment-contact": establishmentUserFeedback,
  };

  return (roles: Role[]) => {
    if (hasEstablishmentRoleButNotSignatory(roles)) {
      if (roles.includes("establishment-tutor"))
        return feedbackByRole["establishment-tutor"];
      if (roles.includes("establishment-admin"))
        return feedbackByRole["establishment-admin"];
      if (roles.includes("establishment-contact"))
        return feedbackByRole["establishment-contact"];
    }
    if (hasSignatoryRole(roles) || roles.includes("back-office"))
      return defaultFeedback;

    return defaultFeedback;
  };
};
