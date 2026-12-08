import { fr } from "@codegouvfr/react-dsfr";
import Button from "@codegouvfr/react-dsfr/Button";
import { useEffect, useMemo, useState } from "react";
import {
  HeadingSection,
  Loader,
  TaskSummary,
  useScrollTo,
} from "react-design-system";
import { useDispatch, useSelector } from "react-redux";
import type { UserParamsForAgency } from "shared";
import {
  type AgencyRight,
  activeAgencyStatuses,
  type ConnectedUser,
  domElementIds,
  frontRoutes,
} from "shared";
import { AgencyRightsTable } from "src/app/components/agency/agencies-table/AgencyRightsTable";
import { AgencyAdminUsersToReview } from "src/app/components/agency/agency-dashboard/AgencyAdminUsersToReview";
import { Feedback } from "src/app/components/feedback/Feedback";
import { useFeedbackTopics } from "src/app/hooks/feedback.hooks";
import { removeUserFromAgencySlice } from "src/core-logic/domain/agencies/remove-user-from-agency/removeUserFromAgency.slice";
import { updateUserOnAgencySlice } from "src/core-logic/domain/agencies/update-user-on-agency/updateUserOnAgency.slice";
import { usersToReviewSelectors } from "src/core-logic/domain/agency-admin/usersToReview/usersToReview.selectors";
import { usersToReviewSlice } from "src/core-logic/domain/agency-admin/usersToReview/usersToReview.slice";
import type { FeedbackTopic } from "src/core-logic/domain/feedback/feedback.content";
import { SelfRemoveUserAgencyRightFeedback } from "../../removeUserAgencyRights";

export const AgencyAdminTabContent = ({
  activeAgencyRights,
  currentUser,
  toReviewAgencyRights,
}: {
  activeAgencyRights: AgencyRight[];
  toReviewAgencyRights: AgencyRight[];
  currentUser: ConnectedUser;
}) => {
  const dispatch = useDispatch();

  const agenciesUserIsAdminOn = activeAgencyRights.filter((agencyRight) =>
    agencyRight.roles.includes("agency-admin"),
  );
  const agenciesUserIsNotAdminOn = activeAgencyRights.filter(
    (agencyRight) => !agencyRight.roles.includes("agency-admin"),
  );
  const usersToReview = useSelector(usersToReviewSelectors.usersToReview);
  const isLoadingUsersToReview = useSelector(usersToReviewSelectors.isLoading);
  const [hasRequestedUsersToReview, setHasRequestedUsersToReview] =
    useState(false);
  const activeAgenciesUserIsAdminOn = useMemo(
    () =>
      activeAgencyRights
        .filter(
          (agencyRight) =>
            agencyRight.roles.includes("agency-admin") &&
            activeAgencyStatuses.includes(agencyRight.agency.status),
        )
        .map((agencyRight) => agencyRight.agency),
    [activeAgencyRights],
  );

  useScrollTo(
    useFeedbackTopics(["agency-user-for-dashboard", "agency-users-to-review"])
      .length > 0,
  );

  const onUserUpdateRequested =
    (feedbackTopic: FeedbackTopic) =>
    (userParamsForAgency: UserParamsForAgency) => {
      dispatch(
        updateUserOnAgencySlice.actions.updateUserAgencyRightRequested({
          ...userParamsForAgency,
          feedbackTopic,
        }),
      );
    };

  const onUserRegistrationCancelledRequested =
    (feedbackTopic: FeedbackTopic) => (agencyRight: AgencyRight) => {
      dispatch(
        removeUserFromAgencySlice.actions.removeUserFromAgencyRequested({
          agencyId: agencyRight.agency.id,
          feedbackTopic,
          userId: currentUser.id,
        }),
      );
    };

  useEffect(() => {
    if (activeAgenciesUserIsAdminOn.length === 0) return;

    dispatch(
      usersToReviewSlice.actions.fetchUsersToReviewRequested({
        agencies: activeAgenciesUserIsAdminOn,
        feedbackTopic: "agency-users-to-review",
      }),
    );
  }, [dispatch, activeAgenciesUserIsAdminOn]);

  if (hasRequestedUsersToReview) {
    return (
      <>
        <Button
          priority="secondary"
          iconId="fr-icon-arrow-left-line"
          className={fr.cx("fr-mb-3w")}
          onClick={() => {
            setHasRequestedUsersToReview(false);
          }}
        >
          Retour
        </Button>
        <AgencyAdminUsersToReview />
      </>
    );
  }

  return (
    <>
      {isLoadingUsersToReview && <Loader />}
      <Feedback
        topics={["agency-user-for-dashboard", "agency-users-to-review"]}
        closable
        className={fr.cx("fr-mb-2w", "fr-mt-0")}
      />
      <HeadingSection
        className={fr.cx("fr-mt-0")}
        title="Mes Organismes"
        titleAs="h2"
        titleAction={
          <Button
            id={domElementIds.agencyDashboard.registerAgencies.newAgencyButton}
            linkProps={frontRoutes.agencyUserRegistration().link}
          >
            Demander l'accès à un organisme
          </Button>
        }
      >
        {usersToReview.length > 0 && activeAgenciesUserIsAdminOn.length > 0 && (
          <HeadingSection
            title="Tâches à traiter"
            titleAs="h3"
            className={fr.cx("fr-mt-2w", "fr-mb-6w")}
          >
            <div className={fr.cx("fr-col-12", "fr-col-md-4")}>
              <TaskSummary
                count={usersToReview.length}
                countLabel={`${usersToReview.length > 1 ? "Rattachements" : "Rattachement"} en attente`}
                icon="fr-icon-user-add-line"
                buttonProps={{
                  id: domElementIds.agencyDashboard.agencyTab
                    .usersToReviewButton,
                  children: "Traiter cette liste",
                  onClick: () => setHasRequestedUsersToReview(true),
                }}
              />
            </div>
          </HeadingSection>
        )}
        {agenciesUserIsAdminOn.length > 0 && (
          <AgencyRightsTable
            mode="other-rights"
            agencyRights={agenciesUserIsAdminOn}
            user={currentUser}
            title={`Organismes sur lesquels vous êtes administrateur (${agenciesUserIsAdminOn.length} ${agenciesUserIsAdminOn.length === 1 ? "organisme" : "organismes"})`}
            modalId={domElementIds.agencyDashboard.agencyTab.adminRightsModal}
            onUserUpdateRequested={onUserUpdateRequested(
              "agency-user-for-dashboard",
            )}
          />
        )}

        {agenciesUserIsNotAdminOn.length > 0 && (
          <AgencyRightsTable
            mode="other-rights"
            agencyRights={agenciesUserIsNotAdminOn}
            user={currentUser}
            title={`Organismes auxquels vous êtes rattaché (${agenciesUserIsNotAdminOn.length} ${agenciesUserIsNotAdminOn.length === 1 ? "organisme" : "organismes"})`}
            modalId={domElementIds.agencyDashboard.agencyTab.userRightsModal}
            onUserUpdateRequested={onUserUpdateRequested(
              "agency-user-for-dashboard",
            )}
          />
        )}
        <SelfRemoveUserAgencyRightFeedback />

        {toReviewAgencyRights.length > 0 && (
          <AgencyRightsTable
            mode="rights-to-review"
            agencyRights={toReviewAgencyRights}
            user={currentUser}
            title={`Mes demandes d'accès envoyées (${toReviewAgencyRights.length}
              ${toReviewAgencyRights.length === 1 ? "organisme" : "organismes"})`}
            onUserRegistrationCancelledRequested={onUserRegistrationCancelledRequested(
              "user",
            )}
          />
        )}
      </HeadingSection>
    </>
  );
};
