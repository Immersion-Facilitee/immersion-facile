import { fr } from "@codegouvfr/react-dsfr";
import Badge from "@codegouvfr/react-dsfr/Badge";
import { Fragment, useEffect } from "react";
import {
  type GridItemProps,
  RichTable,
  type RichTableProps,
  SectionHighlight,
} from "react-design-system";
import { useDispatch } from "react-redux";
import {
  type BeneficiaryConventionInList,
  defaultPerPageInWebPagination,
  domElementIds,
  immersionFacileHelpdeskRootUrl,
  isConventionArchived,
  isConventionEndingInOneDayOrMore,
  isConventionValidated,
  toDisplayedDate,
} from "shared";
import { useFeedbackTopic } from "src/app/hooks/feedback.hooks";
import { useAppSelector } from "src/app/hooks/reduxHooks";
import { useFeatureFlags } from "src/app/hooks/useFeatureFlags";
import { authSelectors } from "src/core-logic/domain/auth/auth.selectors";
import { connectedUserSelectors } from "src/core-logic/domain/connected-user/connectedUser.selectors";
import { conventionListSelectors } from "src/core-logic/domain/connected-user/conventionList/connectedUserConventionList.selectors";
import { conventionListSlice } from "src/core-logic/domain/connected-user/conventionList/connectedUserConventionList.slice";
import type { FeedbackTopic } from "src/core-logic/domain/feedback/feedback.content";
import { feedbackSlice } from "src/core-logic/domain/feedback/feedback.slice";
import { ConventionAssessmentStatusBadge } from "../../convention/ConventionAssessmentStatusBadge";
import { ConventionDatesDisplay } from "../../convention/ConventionDatesDisplay";
import { ConventionStatusBadge } from "../../convention/ConventionStatusBadge";
import {
  getUnarchivedOrManageConventionButtonProps,
  UnarchivedOrManageConventionButton,
} from "../../convention/UnarchivedOrManageConventionButton";
import { WithFeedbackReplacer } from "../../feedback/WithFeedbackReplacer";

export const BeneficiaryConventionList = (): React.ReactNode => {
  const feedbackTopic: FeedbackTopic =
    "connected-user-beneficiary-convention-list";
  const dispatch = useDispatch();
  const jwt = useAppSelector(authSelectors.connectedUserJwt);
  const currentUser = useAppSelector(connectedUserSelectors.currentUser);
  const {
    data: conventions,
    pagination,
    filters,
  } = useAppSelector(conventionListSelectors.beneficiaryConventionList);
  const isLoading = useAppSelector(conventionListSelectors.isLoading);
  const feedback = useFeedbackTopic(feedbackTopic);
  const { enableBeneficiaryManageConvention } = useFeatureFlags();
  const hasActiveSearch = !!filters.search;
  const hasConventions = conventions.length > 0;
  const showHelpdeskEmptyState =
    !hasConventions &&
    !hasActiveSearch &&
    !!currentUser &&
    feedback?.level === "success";
  const showTable = !!jwt && (hasConventions || hasActiveSearch);

  useEffect(() => {
    if (jwt)
      dispatch(
        conventionListSlice.actions.fetchBeneficiaryConventionListRequested({
          jwt,
          filters: {
            page: 1,
            perPage: defaultPerPageInWebPagination,
          },
          feedbackTopic,
        }),
      );

    return () => {
      dispatch(
        conventionListSlice.actions.clearBeneficiaryConventionListRequested(),
      );
      dispatch(feedbackSlice.actions.clearFeedbacksTriggered());
    };
  }, [jwt, dispatch]);

  return (
    <>
      <h2 className={fr.cx("fr-h5")}>Conventions</h2>
      <WithFeedbackReplacer topic={feedbackTopic} level="error" />
      {showTable && (
        <RichTable
          headers={beneficiaryConventionTableHeaders}
          isLoading={isLoading}
          tableData={conventionListToTableData(
            conventions,
            enableBeneficiaryManageConvention.isActive,
          )}
          label={"Listing des conventions"}
          hasViewSwitch={true}
          gridData={toBeneficiaryConventionGridData(
            conventions,
            enableBeneficiaryManageConvention.isActive,
          )}
          resetFiltersButtonLabel="Afficher toutes les conventions"
          emptyStateMessage={noConventionFoundWithFiltersMessage}
          searchBar={{
            clearSearchButtonId:
              domElementIds.beneficiaryDashboardConventions
                .conventionListClearSearchButton,
            label: "Rechercher",
            placeholder:
              "Rechercher une convention (ID, entreprise, email, etc.)",
            onSubmit: (query: string) => {
              dispatch(
                conventionListSlice.actions.fetchBeneficiaryConventionListRequested(
                  {
                    jwt,
                    filters: {
                      ...filters,
                      search: query || undefined,
                      page: 1,
                      perPage: defaultPerPageInWebPagination,
                    },
                    feedbackTopic,
                  },
                ),
              );
            },
          }}
          pagination={{
            count: pagination.totalPages,
            defaultPage: pagination.currentPage,
            showFirstLast: true,
            getPageLinkProps: (pageNumber) => ({
              title: `Résultats de recherche, page : ${pageNumber}`,
              onClick: (event) => {
                event.preventDefault();
                dispatch(
                  conventionListSlice.actions.fetchBeneficiaryConventionListRequested(
                    {
                      jwt,
                      filters: { ...filters, page: pageNumber },
                      feedbackTopic,
                    },
                  ),
                );
              },
              href: "#",
              key: `pagination-link-${pageNumber}`,
            }),
          }}
        />
      )}
      {showHelpdeskEmptyState && currentUser && (
        <SectionHighlight priority="discrete">
          <p>
            Aucune convention associée à votre mail{" "}
            <strong>{currentUser.email}</strong> n’a été trouvée.
          </p>
          <p>
            Si vous avez déjà une convention en cours, vérifiez que vous vous
            êtes connecté avec le même mail que celui renseigné sur vos
            conventions.
          </p>
          <p>
            Pour plus d’informations,{" "}
            <a
              id={
                domElementIds.beneficiaryDashboardConventions
                  .beneficiaryConventionListHelpdeskNoConventionHint
              }
              href={`${immersionFacileHelpdeskRootUrl}/article/consulter-mes-conventions-dimmersion-12be20q/`}
              className={fr.cx("fr-link")}
              target="_blank"
              rel="noreferrer"
            >
              consultez notre centre d’aide
            </a>
            .
          </p>
        </SectionHighlight>
      )}
    </>
  );
};

const noConventionFoundWithFiltersMessage: RichTableProps["emptyStateMessage"] =
  {
    title: "Aucune convention trouvée avec ces filtres",
    description:
      "Vous pouvez modifier les filtres pour élargir votre recherche.",
  };

const beneficiaryConventionTableHeaders: RichTableProps["headers"] = [
  { content: "Entreprise" },
  { content: "Statut" },
  { content: "Bilan" },
  { content: "Dates" },
  { content: "Actions" },
];

const toBeneficiaryConventionGridData = (
  conventions: BeneficiaryConventionInList[],
  isBeneficiaryManageConventionEnabled: boolean,
): GridItemProps[] =>
  conventions.map((convention) => {
    const shouldShowAssessmentBadge =
      isConventionValidated(convention.status) &&
      !isConventionEndingInOneDayOrMore(convention.dateEnd);
    const isArchived = isConventionArchived({
      dateEnd: convention.dateEnd,
      now: new Date(),
    });
    return {
      id: convention.conventionId,
      title: convention.businessName,
      badge: (
        <ul className={fr.cx("fr-badges-group", "fr-badges-group--sm")}>
          <li>
            <ConventionStatusBadge
              conventionStatus={convention.status}
              userKind="beneficiary"
            />
          </li>
          {shouldShowAssessmentBadge && (
            <li>
              <ConventionAssessmentStatusBadge
                conventionParams={convention}
                userKind="beneficiary"
              />
            </li>
          )}
          {isArchived && (
            <li>
              <Badge small>Archivée</Badge>
            </li>
          )}
        </ul>
      ),
      content: (
        <dl className={fr.cx("fr-raw-list", "fr-mt-1w")}>
          <dt className={fr.cx("fr-text--xs", "fr-mb-0")}>Dates</dt>
          <dd className={fr.cx("fr-text--sm", "fr-text--bold")}>
            {`Du ${toDisplayedDate({
              date: new Date(convention.dateStart),
              withHours: false,
            })} au ${toDisplayedDate({
              date: new Date(convention.dateEnd),
              withHours: false,
            })}`}
          </dd>
        </dl>
      ),
      cta: getUnarchivedOrManageConventionButtonProps({
        label: "Voir la convention",
        conventionId: convention.conventionId,
        conventionDateEnd: convention.dateEnd,
        isDisabled: !isBeneficiaryManageConventionEnabled,
        id: `${domElementIds.beneficiaryDashboardConventions.goToConventionButton}--${convention.conventionId}`,
        unarchiveButtonId: `${domElementIds.beneficiaryDashboardConventions.unarchiveConventionButton}--${convention.conventionId}`,
      }),
    };
  });

const conventionListToTableData = (
  conventionList: BeneficiaryConventionInList[],
  isBeneficiaryManageConventionEnabled: boolean,
): React.ReactNode[][] =>
  conventionList.map<React.ReactNode[]>((convention) => [
    convention.businessName,
    <Fragment key={convention.conventionId}>
      <ul className={fr.cx("fr-badges-group", "fr-badges-group--sm")}>
        <li>
          <ConventionStatusBadge
            conventionStatus={convention.status}
            userKind="beneficiary"
          />
        </li>
        {isConventionArchived({
          dateEnd: convention.dateEnd,
          now: new Date(),
        }) && (
          <li>
            <Badge small>Archivée</Badge>
          </li>
        )}
      </ul>
    </Fragment>,
    <Fragment key={convention.conventionId}>
      <ConventionAssessmentStatusBadge
        conventionParams={convention}
        userKind="beneficiary"
      />
    </Fragment>,
    <Fragment key={convention.conventionId}>
      <ConventionDatesDisplay
        dateStart={convention.dateStart}
        dateEnd={convention.dateEnd}
      />
    </Fragment>,
    <UnarchivedOrManageConventionButton
      label="Voir la convention"
      key={convention.conventionId}
      conventionId={convention.conventionId}
      conventionDateEnd={convention.dateEnd}
      isDisabled={!isBeneficiaryManageConventionEnabled}
      id={`${domElementIds.beneficiaryDashboardConventions.goToConventionButton}--${convention.conventionId}`}
      unarchiveButtonId={`${domElementIds.beneficiaryDashboardConventions.unarchiveConventionButton}--${convention.conventionId}`}
    />,
  ]);
