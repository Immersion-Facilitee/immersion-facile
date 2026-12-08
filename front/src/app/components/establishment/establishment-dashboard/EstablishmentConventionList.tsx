import { fr } from "@codegouvfr/react-dsfr";
import Badge from "@codegouvfr/react-dsfr/Badge";
import { Fragment, type ReactNode, useEffect } from "react";
import {
  type GridItemProps,
  RichTable,
  type RichTableProps,
} from "react-design-system";
import { useDispatch } from "react-redux";
import {
  type AbsoluteUrl,
  domElementIds,
  type EstablishmentUserConventionListDto,
  getFormattedFirstnameAndLastname,
  isConventionArchived,
  isConventionEndingInOneDayOrMore,
  isConventionValidated,
  toDisplayedDate,
} from "shared";
import { WithFeedbackReplacer } from "src/app/components/feedback/WithFeedbackReplacer";
import { MetabaseFullScreenButton } from "src/app/components/MetabaseFullScreenButton";
import { useAppSelector } from "src/app/hooks/reduxHooks";
import { authSelectors } from "src/core-logic/domain/auth/auth.selectors";
import { conventionListSelectors } from "src/core-logic/domain/connected-user/conventionList/connectedUserConventionList.selectors";
import { conventionListSlice } from "src/core-logic/domain/connected-user/conventionList/connectedUserConventionList.slice";
import type { FeedbackTopic } from "src/core-logic/domain/feedback/feedback.content";
import { match, P } from "ts-pattern";
import { ConventionAssessmentStatusBadge } from "../../convention/ConventionAssessmentStatusBadge";
import { ConventionDatesDisplay } from "../../convention/ConventionDatesDisplay";
import { ConventionStatusBadge } from "../../convention/ConventionStatusBadge";
import {
  getUnarchivedOrManageConventionButtonProps,
  UnarchivedOrManageConventionButton,
} from "../../convention/UnarchivedOrManageConventionButton";

const establishmentConventionListFeedbackTopic: FeedbackTopic =
  "connected-user-establishment-convention-list";

type EstablishmentConventionListProps = {
  conventionsDashboardUrl: AbsoluteUrl | null;
};

export const EstablishmentConventionList = ({
  conventionsDashboardUrl,
}: EstablishmentConventionListProps): ReactNode => {
  const dispatch = useDispatch();
  const connectedUserJwt = useAppSelector(authSelectors.connectedUserJwt);
  const {
    data: conventions,
    pagination,
    filters,
  } = useAppSelector(conventionListSelectors.establishmentConventionList);
  const isLoading = useAppSelector(conventionListSelectors.isLoading);

  useEffect(() => {
    if (!connectedUserJwt) return;

    dispatch(
      conventionListSlice.actions.fetchEstablishmentConventionListRequested({
        jwt: connectedUserJwt,
        filters: {
          page: 1,
          perPage: 10,
        },
        feedbackTopic: establishmentConventionListFeedbackTopic,
      }),
    );

    return () => {
      dispatch(
        conventionListSlice.actions.clearEstablishmentConventionListRequested(),
      );
    };
  }, [connectedUserJwt, dispatch]);

  if (!connectedUserJwt) return null;

  return (
    <div className={fr.cx("fr-mt-4w")}>
      {conventionsDashboardUrl && (
        <div className={fr.cx("fr-grid-row", "fr-grid-row--right")}>
          <MetabaseFullScreenButton
            id={
              domElementIds.establishmentDashboardConventions
                .conventionListMetabaseExportLink
            }
            url={conventionsDashboardUrl}
            label="Télécharger les données (Excel/CSV)"
            tooltipText="L’export se fait depuis l’ancien tableau Metabase."
          />
        </div>
      )}
      <WithFeedbackReplacer topic={establishmentConventionListFeedbackTopic}>
        <RichTable
          headers={establishmentConventionTableHeaders}
          isLoading={isLoading}
          label={"Listing des conventions"}
          hasViewSwitch={true}
          gridData={toEstablishmentConventionGridData(conventions)}
          resetFiltersButtonLabel="Afficher toutes les conventions"
          emptyStateMessage={getEstablishmentNoConventionFoundMessage(
            filters.search,
          )}
          tableData={toEstablishmentConventionTableData(conventions)}
          searchBar={{
            clearSearchButtonId:
              domElementIds.establishmentDashboardConventions
                .conventionListClearSearchButton,
            label: "Rechercher",
            placeholder:
              "Rechercher une convention (ID de convention, nom, prénom, email, SIRET, ... )",
            onSubmit: (query: string) => {
              dispatch(
                conventionListSlice.actions.fetchEstablishmentConventionListRequested(
                  {
                    jwt: connectedUserJwt,
                    filters: {
                      ...filters,
                      search: query || undefined,
                      page: 1,
                    },
                    feedbackTopic: establishmentConventionListFeedbackTopic,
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
                  conventionListSlice.actions.fetchEstablishmentConventionListRequested(
                    {
                      jwt: connectedUserJwt,
                      filters: { ...filters, page: pageNumber },
                      feedbackTopic: establishmentConventionListFeedbackTopic,
                    },
                  ),
                );
              },
              href: "#",
              key: `pagination-link-${pageNumber}`,
            }),
          }}
        />
      </WithFeedbackReplacer>
    </div>
  );
};

const establishmentConventionTableHeaders: RichTableProps["headers"] = [
  { content: "Personne en immersion" },
  { content: "Statut" },
  { content: "Bilan" },
  { content: "Dates" },
  { content: "Actions" },
];

const getEstablishmentNoConventionFoundMessage = (
  search: string | undefined,
): RichTableProps["emptyStateMessage"] =>
  match(search)
    .with(P.string.minLength(1), () => ({
      title: "Aucune convention ne correspond à vos critères",
      description:
        "Vérifiez l'orthographe ou modifiez vos critères de recherche.",
    }))
    .otherwise(() => ({ title: "Nous n'avons pas trouvé de convention" }));

const toEstablishmentConventionGridData = (
  conventions: EstablishmentUserConventionListDto[],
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
      id: convention.id,
      title: getFormattedFirstnameAndLastname({
        firstname: convention.beneficiary.firstName,
        lastname: convention.beneficiary.lastName,
      }),
      subTitle: `${convention.immersionAppellation.appellationLabel} - ${convention.businessName}`,
      badge: (
        <ul className={fr.cx("fr-badges-group", "fr-badges-group--sm")}>
          <li>
            <ConventionStatusBadge
              conventionStatus={convention.status}
              userKind="establishment"
            />
          </li>
          {shouldShowAssessmentBadge && (
            <li>
              <ConventionAssessmentStatusBadge
                conventionParams={convention}
                userKind="establishment"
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
        conventionId: convention.id,
        conventionDateEnd: convention.dateEnd,
        isDisabled: false,
        id: `${domElementIds.establishmentDashboardConventions.goToConventionButton}--${convention.id}`,
        unarchiveButtonId: `${domElementIds.establishmentDashboardConventions.unarchiveConventionButton}--${convention.id}`,
      }),
    };
  });

const toEstablishmentConventionTableData = (
  conventions: EstablishmentUserConventionListDto[],
): ReactNode[][] =>
  conventions.map((convention) => [
    <Fragment key={`${convention.id}-beneficiary`}>
      <p>
        <strong>
          {getFormattedFirstnameAndLastname({
            firstname: convention.beneficiary.firstName,
            lastname: convention.beneficiary.lastName,
          })}
        </strong>
      </p>
      <p>
        {`${convention.immersionAppellation.appellationLabel} (${convention.businessName})`}
      </p>
    </Fragment>,
    <Fragment key={`${convention.id}-status`}>
      <ul className={fr.cx("fr-badges-group", "fr-badges-group--sm")}>
        <li>
          <ConventionStatusBadge
            conventionStatus={convention.status}
            userKind="establishment"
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
    <Fragment key={`${convention.id}-assessment`}>
      <ConventionAssessmentStatusBadge
        conventionParams={convention}
        userKind="establishment"
      />
    </Fragment>,
    <Fragment key={`${convention.id}-dates`}>
      <ConventionDatesDisplay
        dateStart={convention.dateStart}
        dateEnd={convention.dateEnd}
      />
    </Fragment>,
    <UnarchivedOrManageConventionButton
      label="Voir la convention"
      key={`${convention.id}-actions`}
      conventionId={convention.id}
      conventionDateEnd={convention.dateEnd}
      isDisabled={false}
      id={`${domElementIds.establishmentDashboardConventions.goToConventionButton}--${convention.id}`}
      unarchiveButtonId={`${domElementIds.establishmentDashboardConventions.unarchiveConventionButton}--${convention.id}`}
    />,
  ]);
