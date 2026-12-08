import { fr } from "@codegouvfr/react-dsfr";
import { Checkbox, type CheckboxProps } from "@codegouvfr/react-dsfr/Checkbox";
import { equals, pick } from "ramda";
import { Fragment, useEffect, useMemo, useState } from "react";
import {
  HeadingSection,
  RichTable,
  type RichTableProps,
} from "react-design-system";
import { useDispatch } from "react-redux";
import {
  defaultPerPageInWebPagination,
  domElementIds,
  type FlatGetConventionsForAgencyUserParams,
  isNotEmptyArray,
} from "shared";
import { WithFeedbackReplacer } from "src/app/components/feedback/WithFeedbackReplacer";
import { MetabaseFullScreenButton } from "src/app/components/MetabaseFullScreenButton";
import { useAppSelector } from "src/app/hooks/reduxHooks";
import { authSelectors } from "src/core-logic/domain/auth/auth.selectors";
import { connectedUserSelectors } from "src/core-logic/domain/connected-user/connectedUser.selectors";
import { conventionListSelectors } from "src/core-logic/domain/connected-user/conventionList/connectedUserConventionList.selectors";
import {
  conventionListSlice,
  initialConventionWithPagination,
} from "src/core-logic/domain/connected-user/conventionList/connectedUserConventionList.slice";
import { match, P } from "ts-pattern";
import { ConventionAssessmentStatusBadge } from "../../convention/ConventionAssessmentStatusBadge";
import { ConventionDatesDisplay } from "../../convention/ConventionDatesDisplay";
import {
  AgencyReferentCell,
  BeneficiaryCell,
  ConventionStatusBadges,
} from "../../convention/convention-list/ConventionListCells";
import {
  type BeforeOrAfterDateFilterLabels,
  makeAssessmentCompletionStatusDropdownFilter,
  makeBeforeOrAfterDateDropdownFilter,
  makeConventionStatusDropdownFilter,
} from "../../convention/convention-list/conventionListFilters";
import { UnarchivedOrManageConventionButton } from "../../convention/UnarchivedOrManageConventionButton";

const dateStartFilterLabels: BeforeOrAfterDateFilterLabels = {
  filterTitle: "Filtrer par date de début",
  defaultLabel: "Date de début",
  before: "Démarrant avant le",
  after: "Démarrant après le",
};

const dateEndFilterLabels: BeforeOrAfterDateFilterLabels = {
  filterTitle: "Filtrer par date de fin",
  defaultLabel: "Date de fin",
  before: "Se terminant avant le",
  after: "Se terminant après le",
};

export const ConventionList = () => {
  const dispatch = useDispatch();
  const connectedUserJwt = useAppSelector(authSelectors.connectedUserJwt);
  const currentUser = useAppSelector(connectedUserSelectors.currentUser);
  const {
    data: conventions,
    pagination,
    filters,
  } = useAppSelector(conventionListSelectors.conventionsWithPagination);
  const hasManyAgencies = (currentUser?.agencyRights?.length ?? 0) > 1;
  const filtersAreEmpty = equals(
    filters,
    initialConventionWithPagination.filters,
  );
  const isLoading = useAppSelector(conventionListSelectors.isLoading);

  const defaultFilters = useMemo(
    () =>
      pick(
        [
          "statuses",
          "dateStartFrom",
          "dateStartTo",
          "dateEndFrom",
          "dateEndTo",
          "assessmentCompletionStatus",
          "agencyIds",
        ],
        initialConventionWithPagination.filters,
      ),
    [],
  );

  const [tempFilters, setTempFilters] =
    useState<
      Pick<
        FlatGetConventionsForAgencyUserParams,
        | "statuses"
        | "dateStartFrom"
        | "dateStartTo"
        | "dateEndFrom"
        | "dateEndTo"
        | "assessmentCompletionStatus"
        | "agencyIds"
      >
    >(defaultFilters);

  const agencyOptions: CheckboxProps["options"] = useMemo(() => {
    if (!hasManyAgencies || !currentUser?.agencyRights) return [];

    return currentUser.agencyRights
      .filter(
        (agencyRight) =>
          agencyRight.agency.status !== "needsReview" &&
          agencyRight.agency.status !== "rejected",
      )
      .sort((a, b) => a.agency.name.localeCompare(b.agency.name))
      .map((agencyRight) => ({
        label: agencyRight.agency.name,
        nativeInputProps: {
          value: agencyRight.agency.id,
          checked:
            tempFilters.agencyIds?.includes(agencyRight.agency.id) ?? false,
          onChange: (event) => {
            const existingAgencyIds = tempFilters.agencyIds ?? [];
            const newAgencyIds = event.currentTarget.checked
              ? [...existingAgencyIds, event.currentTarget.value]
              : existingAgencyIds.filter(
                  (id) => id !== event.currentTarget.value,
                );

            setTempFilters({
              ...tempFilters,
              agencyIds: isNotEmptyArray(newAgencyIds)
                ? newAgencyIds
                : undefined,
            });
          },
        },
      }));
  }, [hasManyAgencies, currentUser?.agencyRights, tempFilters]);

  const onSubmit = (
    filtersToUse = tempFilters,
    searchQuery = filters.search,
  ) => {
    if (!connectedUserJwt) return;

    dispatch(
      conventionListSlice.actions.fetchConventionListRequested({
        jwt: connectedUserJwt,
        filters: {
          ...filters,
          ...filtersToUse,
          search: searchQuery || undefined,
          page: 1,
          perPage: defaultPerPageInWebPagination,
        },
        feedbackTopic: "connected-user-convention-list",
      }),
    );
  };

  useEffect(() => {
    if (connectedUserJwt) {
      dispatch(
        conventionListSlice.actions.fetchConventionListRequested({
          filters: {
            sortBy: "dateSubmission",
            sortDirection: "desc",
            page: 1,
            perPage: 10,
          },
          jwt: connectedUserJwt,
          feedbackTopic: "connected-user-conventions",
        }),
      );
    }

    return () => {
      dispatch(conventionListSlice.actions.clearConventionListFilters());
    };
  }, [dispatch, connectedUserJwt]);

  if (!connectedUserJwt) {
    return;
  }

  const agencyConventionTableHeaders: RichTableProps["headers"] = [
    { content: "Conseiller" },
    { content: "Statut" },
    { content: "Bilan" },
    { content: "Personne en immersion" },
    { content: "Établissement" },
    { content: "Dates" },
    { content: "Actions" },
  ];

  return (
    <HeadingSection
      title="Conventions"
      titleAs="h3"
      className={fr.cx("fr-mt-4w")}
      titleAction={
        currentUser?.dashboards.agencies.agencyDashboardUrl ? (
          <MetabaseFullScreenButton
            id={
              domElementIds.agencyDashboardMain.conventionListMetabaseExportLink
            }
            url={currentUser.dashboards.agencies.agencyDashboardUrl}
            label="Télécharger les données (Excel/CSV)"
            tooltipText="L’export se fait depuis l’ancien tableau Metabase."
          />
        ) : null
      }
    >
      <WithFeedbackReplacer topic="connected-user-convention-list">
        {match({
          conventions,
        })

          .with({ conventions: P.nullish }, () => (
            <p>Nous n'avons pas trouvé de conventions</p>
          ))
          .with({ conventions: P.not(P.nullish) }, () => (
            <RichTable
              headers={agencyConventionTableHeaders}
              isLoading={isLoading}
              label={"Listing des conventions"}
              resetFiltersButtonLabel="Afficher toutes les conventions"
              emptyStateMessage={
                filtersAreEmpty
                  ? { title: "Nous n'avons pas trouvé de convention" }
                  : {
                      title: "Aucune convention trouvée avec ces filtres",
                      description:
                        "Vous pouvez modifier les filtres pour élargir votre recherche.",
                    }
              }
              hasViewSwitch={false}
              tableData={conventions.map((convention) => [
                <AgencyReferentCell
                  key={`${convention.id}-counsellor`}
                  agencyReferent={convention.agencyReferent}
                  agencyName={convention.agencyName}
                />,
                <ConventionStatusBadges
                  key={`${convention.id}-status`}
                  status={convention.status}
                  dateEnd={convention.dateEnd}
                />,
                <Fragment key={`${convention.id}-assessment`}>
                  <ConventionAssessmentStatusBadge
                    conventionParams={convention}
                    userKind="agency"
                  />
                </Fragment>,

                <BeneficiaryCell
                  key={`${convention.id}-beneficiary`}
                  beneficiary={convention.beneficiary}
                />,
                <Fragment key={`${convention.id}-establishment`}>
                  <strong>{convention.businessName}</strong>
                </Fragment>,
                <Fragment key={`${convention.id}-dates`}>
                  <ConventionDatesDisplay
                    dateStart={convention.dateStart}
                    dateEnd={convention.dateEnd}
                  />
                </Fragment>,

                <UnarchivedOrManageConventionButton
                  label="Piloter"
                  key={`${convention.id}-actions`}
                  conventionId={convention.id}
                  conventionDateEnd={convention.dateEnd}
                  isDisabled={false}
                  id={`${domElementIds.agencyDashboard.dashboard.goToConventionButton}--${convention.id}`}
                  unarchiveButtonId={`${domElementIds.agencyDashboard.dashboard.unarchiveConventionButton}--${convention.id}`}
                />,
              ])}
              dropdownFilters={{
                items: [
                  makeConventionStatusDropdownFilter({
                    id: "status",
                    appliedValues: filters.statuses,
                    selectedValues: tempFilters.statuses,
                    onChange: (statuses) =>
                      setTempFilters({ ...tempFilters, statuses }),
                    onReset: () => {
                      const newFilters = {
                        ...tempFilters,
                        statuses: undefined,
                      };
                      setTempFilters(newFilters);
                      onSubmit(newFilters);
                    },
                  }),
                  makeAssessmentCompletionStatusDropdownFilter({
                    id: "assessment",
                    appliedValues: filters.assessmentCompletionStatus,
                    selectedValues: tempFilters.assessmentCompletionStatus,
                    onChange: (assessmentCompletionStatus) =>
                      setTempFilters({
                        ...tempFilters,
                        assessmentCompletionStatus,
                      }),
                    onReset: () => {
                      const newFilters = {
                        ...tempFilters,
                        assessmentCompletionStatus: undefined,
                      };
                      setTempFilters(newFilters);
                      onSubmit(newFilters);
                    },
                  }),
                  makeBeforeOrAfterDateDropdownFilter({
                    id: "dateStart",
                    labels: dateStartFilterLabels,
                    appliedValue: {
                      from: filters.dateStartFrom,
                      to: filters.dateStartTo,
                    },
                    selectedValue: {
                      from: tempFilters.dateStartFrom,
                      to: tempFilters.dateStartTo,
                    },
                    onChange: ({ from, to }) =>
                      setTempFilters({
                        ...tempFilters,
                        dateStartFrom: from,
                        dateStartTo: to,
                      }),
                    onReset: () => {
                      const newFilters = {
                        ...tempFilters,
                        dateStartFrom: undefined,
                        dateStartTo: undefined,
                      };
                      setTempFilters(newFilters);
                      onSubmit(newFilters);
                    },
                  }),
                  makeBeforeOrAfterDateDropdownFilter({
                    id: "dateEnd",
                    labels: dateEndFilterLabels,
                    appliedValue: {
                      from: filters.dateEndFrom,
                      to: filters.dateEndTo,
                    },
                    selectedValue: {
                      from: tempFilters.dateEndFrom,
                      to: tempFilters.dateEndTo,
                    },
                    onChange: ({ from, to }) =>
                      setTempFilters({
                        ...tempFilters,
                        dateEndFrom: from,
                        dateEndTo: to,
                      }),
                    onReset: () => {
                      const newFilters = {
                        ...tempFilters,
                        dateEndFrom: undefined,
                        dateEndTo: undefined,
                      };
                      setTempFilters(newFilters);
                      onSubmit(newFilters);
                    },
                  }),
                  ...(hasManyAgencies
                    ? [
                        {
                          id: "agencies",
                          iconId: "fr-icon-checkbox-line" as const,
                          defaultValue: "Toutes les agences",
                          submenuPosition: "bottom-right" as const,
                          values: [
                            (() => {
                              if (filters.agencyIds?.length) {
                                const selectedAgencies =
                                  currentUser?.agencyRights
                                    ?.filter((agencyRight) =>
                                      filters.agencyIds?.includes(
                                        agencyRight.agency.id,
                                      ),
                                    )
                                    .map(
                                      (agencyRight) => agencyRight.agency.name,
                                    );

                                if (selectedAgencies?.length === 1) {
                                  return selectedAgencies[0];
                                }
                                if (
                                  selectedAgencies &&
                                  selectedAgencies.length > 1
                                ) {
                                  return `Agences (${selectedAgencies.length})`;
                                }
                              }
                              return "Toutes les agences";
                            })(),
                          ],
                          submenu: {
                            title: "Filtrer par agence",
                            content: (
                              <>
                                <Checkbox options={agencyOptions} />
                              </>
                            ),
                          },
                          onReset: () => {
                            const newFilters = {
                              ...tempFilters,
                              agencyIds: undefined,
                            };
                            setTempFilters(newFilters);
                            onSubmit(newFilters);
                          },
                        },
                      ]
                    : []),
                ],
                onSubmit: () => onSubmit(),
                onReset: () => {
                  const newFilters = {
                    statuses: undefined,
                    assessmentCompletionStatus: undefined,
                    dateStartFrom: undefined,
                    dateStartTo: undefined,
                    dateEndFrom: undefined,
                    dateEndTo: undefined,
                    agencyIds: undefined,
                  };
                  setTempFilters(newFilters);
                  onSubmit(newFilters, "");
                },
              }}
              searchBar={{
                clearSearchButtonId:
                  domElementIds.agencyDashboardMain
                    .conventionListClearSearchButton,
                label: "Rechercher",
                hintText:
                  "Astuce : saisir un nom de conseiller dans la recherche permet d’afficher uniquement ses conventions.",
                placeholder:
                  "Rechercher une convention (ID, nom, prénom, conseiller, email, SIRET, etc.)",
                onSubmit: (query: string) => {
                  onSubmit(tempFilters, query);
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
                      conventionListSlice.actions.fetchConventionListRequested({
                        jwt: connectedUserJwt,
                        filters: { ...filters, page: pageNumber },
                        feedbackTopic:
                          "establishment-dashboard-discussion-list",
                      }),
                    );
                  },
                  href: "#",
                  key: `pagination-link-${pageNumber}`,
                }),
              }}
            />
          ))
          .exhaustive()}
      </WithFeedbackReplacer>
    </HeadingSection>
  );
};
