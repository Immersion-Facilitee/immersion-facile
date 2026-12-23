import {
  lazy,
  type ReactElement,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
} from "react";
import { PageHeader } from "react-design-system";
import {
  type AdminTabRouteName,
  adminTabRouteNames,
  frontRoutes,
  useRoute,
} from "shared";
import { AddAgencyForm } from "src/app/components/forms/agency/AddAgencyForm";
import { AdminAgencyDetail } from "src/app/components/forms/agency/AdminAgencyDetail";
import { AgencyDetailForAgencyDashboard } from "src/app/components/forms/agency/AgencyDetailForAgencyDashboard";
import { EstablishmentForm } from "src/app/components/forms/establishment/EstablishmentForm";
import { useFeedbackTopic } from "src/app/hooks/feedback.hooks";
import { AdminTabs } from "src/app/pages/admin/AdminTabs";
import { AdminUserDetail } from "src/app/pages/admin/AdminUserDetail";
import { AgencyUserRegistrationPage } from "src/app/pages/agency/AgencyUserRegistrationPage";
import { AgencyDashboardMainTab } from "src/app/pages/agency-dashboard/AgencyDashboardMainTab";
import { AdminPrivateRoutePage } from "src/app/pages/auth/AdminPrivateRoutePage";
import { ConnectedPrivateRoutePage } from "src/app/pages/auth/ConnectedPrivateRoutePage";
import { DashboardPrivateRoutePage } from "src/app/pages/auth/DashboardPrivateRoutePage";
import { MagicLinkInterstitialPage } from "src/app/pages/auth/MagicLinkInterstitialPage";
import { OtpPrivateRoute } from "src/app/pages/auth/OtpPrivateRoute";
import { BeneficiaryDashboardPage } from "src/app/pages/beneficiary-dashboard/BeneficiaryDashboardPage";
import { ArchivedConventionRequestPage } from "src/app/pages/convention/ArchivedConventionRequestPage";
import { AssessmentDocumentPage } from "src/app/pages/convention/AssessmentDocumentPage";
import { ConventionConfirmationPage } from "src/app/pages/convention/ConventionConfirmationPage";
import { ConventionImmersionPage } from "src/app/pages/convention/ConventionImmersionPage";
import { ConventionManageConnectedUser } from "src/app/pages/convention/ConventionManageConnectedUser";
import { ConventionMiniStagePage } from "src/app/pages/convention/ConventionMiniStagePage";
import { ConventionSignPage } from "src/app/pages/convention/ConventionSignPage";
import { ConventionStatusDashboardPage } from "src/app/pages/convention/ConventionStatusDashboardPage";
import { ConventionTemplateForm } from "src/app/pages/convention/ConventionTemplateForm";
import { InitiateConventionPage } from "src/app/pages/convention/InitiateConventionPage";
import { frontErrors } from "src/app/pages/error/front-errors";
import { EstablishmentLeadRegistrationRejectedPage } from "src/app/pages/establishment/EstablishmentLeadRegistrationRejectedPage";
import { EstablishmentUserRegistrationPage } from "src/app/pages/establishment/EstablishmentUserRegistrationPage";
import { EstablishmentDashboardMainTab } from "src/app/pages/establishment-dashboard/EstablishmentDashboardMainTab";
import { EstablishmentDetailsPage } from "src/app/pages/establishment-dashboard/EstablishmentDetailsPage";
import { EstablishmentOfferPage } from "src/app/pages/establishment-dashboard/EstablishmentOfferPage";
import { StatsPage } from "src/app/pages/StatsPage";
import { SearchPage } from "src/app/pages/search/SearchPage";
import { MyAccountPage } from "src/app/pages/user/MyAccountPage";
import { store } from "src/config/dependencies";
import { connectedUserSlice } from "src/core-logic/domain/connected-user/connectedUser.slice";
import type { Route } from "type-route";
import {
  type StandardPageSlugs,
  standardPageSlugs,
} from "../../../../shared/src/routes/routeParams/standardPage";
import { StandardLayoutPage } from "../components/layout/StandardLayoutPage";
import { AdminConventionDetail } from "../pages/convention/AdminConventionDetail";
import { ConventionDocumentPage } from "../pages/convention/ConventionDocumentPage";
import { ConventionManagePage } from "../pages/convention/ConventionManagePage";
import { ConventionPageForExternals } from "../pages/convention/ConventionPageForExternals";
import { ErrorPage } from "../pages/error/ErrorPage";
import { HomePage } from "../pages/home/HomePage";
import { AssessmentPage } from "../pages/immersion-assessment/AssessmentPage";
import { SearchResultPage } from "../pages/search/SearchResultPage";

const OpenApiDocV2Page = lazy(
  () => import("src/app/pages/open-api-doc/OpenApiDocV2Page"),
);

const OpenApiDocV3Page = lazy(
  () => import("src/app/pages/open-api-doc/OpenApiDocV3Page"),
);

type Routes = typeof frontRoutes;

const adminRoutes: {
  [K in AdminTabRouteName]: (route: Route<Routes[K]>) => ReactElement;
} = adminTabRouteNames.reduce(
  (acc, tabRouteName) => ({
    ...acc,
    [tabRouteName]: (route: Route<any>) => (
      <AdminPrivateRoutePage route={route}>
        <AdminTabs route={route} />
      </AdminPrivateRoutePage>
    ),
  }),

  {} as {
    [K in AdminTabRouteName]: (route: Route<Routes[K]>) => ReactElement;
  },
);

const RedirectTo = ({ route }: { route: Route<typeof frontRoutes> }) => {
  const routeReplace = useCallback(() => {
    route.replace();
  }, [route]);

  useEffect(() => {
    routeReplace();
  }, [routeReplace]);

  return null;
};

const fetchCurrentUser = (): void => {
  store.dispatch(
    connectedUserSlice.actions.currentUserFetchRequested({
      feedbackTopic: "unused",
    }),
  );
};

const getPageSideEffectByRouteName: Partial<Record<keyof Routes, () => void>> =
  {
    establishmentDashboard: fetchCurrentUser,
    establishmentDashboardEstablishments: fetchCurrentUser,
    establishmentDashboardDiscussions: fetchCurrentUser,
    establishmentDashboardConventions: fetchCurrentUser,
    establishmentDashboardEstablishmentOffers: fetchCurrentUser,
    establishmentDashboardEstablishmentOffer: fetchCurrentUser,
  };

const getPageByRouteName: {
  [K in keyof Routes]: (route: Route<Routes[K]>) => ReactNode;
} = {
  addAgency: (route) => (
    <ConnectedPrivateRoutePage
      route={route}
      oAuthConnectionPageHeader={
        <PageHeader title="Ajout d'organisme encadrant les PMSMP" />
      }
    >
      <AddAgencyForm />
    </ConnectedPrivateRoutePage>
  ),
  admin: (route) => (
    <AdminPrivateRoutePage route={frontRoutes.adminConventions(route.params)}>
      <AdminTabs route={frontRoutes.adminConventions(route.params)} />
    </AdminPrivateRoutePage>
  ),
  ...adminRoutes,
  adminEstablishments: (route) =>
    route.params.siret ? (
      <RedirectTo
        route={frontRoutes.adminEstablishmentOffers({
          siret: route.params.siret,
        })}
      />
    ) : (
      <AdminPrivateRoutePage route={route}>
        <AdminTabs route={route} />
      </AdminPrivateRoutePage>
    ),
  adminEstablishmentOffers: (route) => (
    <AdminPrivateRoutePage route={route}>
      <EstablishmentDetailsPage route={route} />
    </AdminPrivateRoutePage>
  ),
  adminEstablishmentInformations: (route) => (
    <AdminPrivateRoutePage route={route}>
      <EstablishmentDetailsPage route={route} />
    </AdminPrivateRoutePage>
  ),
  adminEstablishmentOffer: (route) => (
    <AdminPrivateRoutePage route={route}>
      <EstablishmentOfferPage route={route} />
    </AdminPrivateRoutePage>
  ),
  adminConventionDetail: (route) => (
    <AdminPrivateRoutePage route={route}>
      <AdminConventionDetail route={route} />
    </AdminPrivateRoutePage>
  ),
  adminAgencyDetail: (route) => (
    <AdminPrivateRoutePage route={route}>
      <AdminAgencyDetail route={route} />
    </AdminPrivateRoutePage>
  ),
  adminUserDetail: (route) => (
    <RedirectTo route={frontRoutes.adminUserDetailAgencies(route.params)} />
  ),
  adminUserDetailAgencies: (route) => (
    <AdminPrivateRoutePage route={route}>
      <AdminUserDetail route={route} />
    </AdminPrivateRoutePage>
  ),
  adminUserDetailEstablishments: (route) => (
    <AdminPrivateRoutePage route={route}>
      <AdminUserDetail route={route} />
    </AdminPrivateRoutePage>
  ),
  agencyDashboard: (route) => (
    <RedirectTo route={frontRoutes.agencyDashboardMain(route.params)} />
  ),
  legacyMyAccountAgencies: () => (
    <RedirectTo route={frontRoutes.agencyDashboardAgencies()} />
  ),
  agencyDashboardMain: (route) => (
    <DashboardPrivateRoutePage route={route}>
      <AgencyDashboardMainTab route={route} />
    </DashboardPrivateRoutePage>
  ),
  agencyDashboardOnboarding: (route) => (
    <DashboardPrivateRoutePage route={route}>
      <AgencyDashboardMainTab route={route} />
    </DashboardPrivateRoutePage>
  ),
  agencyDashboardAgencies: (route) => (
    <DashboardPrivateRoutePage route={route}>
      <AgencyDashboardMainTab route={route} />
    </DashboardPrivateRoutePage>
  ),
  agencyDashboardAgencyDetails: (route) => (
    <DashboardPrivateRoutePage route={route}>
      <AgencyDetailForAgencyDashboard route={route} />
    </DashboardPrivateRoutePage>
  ),
  agencyManagement: (route) => (
    <DashboardPrivateRoutePage route={route}>
      <AgencyDashboardMainTab route={route} />
    </DashboardPrivateRoutePage>
  ),
  establishmentManagement: (route) => (
    <DashboardPrivateRoutePage route={route}>
      <AgencyDashboardMainTab route={route} />
    </DashboardPrivateRoutePage>
  ),
  statsEstablishmentDetails: (route) => (
    <DashboardPrivateRoutePage route={route}>
      <AgencyDashboardMainTab route={route} />
    </DashboardPrivateRoutePage>
  ),
  conventionTemplate: (route) => (
    <DashboardPrivateRoutePage route={route}>
      <ConventionTemplateForm route={route} />
    </DashboardPrivateRoutePage>
  ),
  assessmentDocument: (route) =>
    route.params.jwt ? (
      <OtpPrivateRoute route={route}>
        <AssessmentDocumentPage route={route} />
      </OtpPrivateRoute>
    ) : (
      <ConnectedPrivateRoutePage
        route={route}
        oAuthConnectionPageHeader={
          <PageHeader title="Vous devez vous connecter pour accéder au bilan" />
        }
      >
        <AssessmentDocumentPage route={route} />
      </ConnectedPrivateRoutePage>
    ),
  archivedConventionRequest: (route) => (
    <ConnectedPrivateRoutePage
      route={route}
      oAuthConnectionPageHeader={
        <PageHeader title="Vous devez vous connecter pour accéder à une convention archivée" />
      }
    >
      <ArchivedConventionRequestPage route={route} />
    </ConnectedPrivateRoutePage>
  ),
  beneficiaryDashboard: (route) => (
    <RedirectTo
      route={frontRoutes.beneficiaryDashboardDiscussions(route.params)}
    />
  ),
  beneficiaryDashboardDiscussions: (route) => (
    <ConnectedPrivateRoutePage
      route={route}
      oAuthConnectionPageHeader={
        <PageHeader title="Vous devez vous connecter pour accéder à votre espace candidat" />
      }
    >
      <BeneficiaryDashboardPage route={route} />
    </ConnectedPrivateRoutePage>
  ),
  beneficiaryDashboardConventions: (route) => (
    <ConnectedPrivateRoutePage
      route={route}
      oAuthConnectionPageHeader={
        <PageHeader title="Vous devez vous connecter pour accéder à votre espace candidat" />
      }
    >
      <BeneficiaryDashboardPage route={route} />
    </ConnectedPrivateRoutePage>
  ),
  initiateConvention: () => <InitiateConventionPage />,
  conventionImmersion: (route) => (
    <OtpPrivateRoute route={route}>
      <ConventionImmersionPage route={route} />
    </OtpPrivateRoute>
  ),
  conventionMiniStage: (route) => (
    <OtpPrivateRoute route={route}>
      <ConventionMiniStagePage route={route} />
    </OtpPrivateRoute>
  ),
  conventionConfirmation: (route) => (
    <ConventionConfirmationPage route={route} />
  ),
  conventionImmersionForExternals: (route) => (
    <ConventionPageForExternals route={route} />
  ),
  conventionDocument: (route) => (
    <OtpPrivateRoute route={route}>
      <ConventionDocumentPage route={route} />
    </OtpPrivateRoute>
  ),
  conventionStatusDashboard: (route) => (
    <ConventionStatusDashboardPage route={route} />
  ),
  conventionToSign: (route) => <ConventionSignPage route={route} />,

  establishmentDashboard: (route) => (
    <RedirectTo
      route={frontRoutes.establishmentDashboardConventions(route.params)}
    />
  ),
  establishmentDashboardConventions: (route) => (
    <DashboardPrivateRoutePage route={route}>
      <EstablishmentDashboardMainTab route={route} />
    </DashboardPrivateRoutePage>
  ),
  establishmentDashboardEstablishments: (route) => (
    <DashboardPrivateRoutePage route={route}>
      <EstablishmentDashboardMainTab route={route} />
    </DashboardPrivateRoutePage>
  ),
  establishmentDashboardEstablishmentDetails: (route) => (
    <RedirectTo
      route={
        route.params.siret
          ? frontRoutes.establishmentDashboardEstablishmentOffers({
              siret: route.params.siret,
            })
          : frontRoutes.establishmentDashboardEstablishments()
      }
    />
  ),
  establishmentDashboardEstablishmentOffers: (route) => (
    <DashboardPrivateRoutePage route={route}>
      <EstablishmentDetailsPage route={route} />
    </DashboardPrivateRoutePage>
  ),
  establishmentDashboardEstablishmentInformations: (route) => (
    <DashboardPrivateRoutePage route={route}>
      <EstablishmentDetailsPage route={route} />
    </DashboardPrivateRoutePage>
  ),
  establishmentDashboardEstablishmentOffer: (route) => (
    <DashboardPrivateRoutePage route={route}>
      <EstablishmentOfferPage route={route} />
    </DashboardPrivateRoutePage>
  ),
  establishmentDashboardDiscussions: (route) => (
    <DashboardPrivateRoutePage route={route}>
      <EstablishmentDashboardMainTab route={route} />
    </DashboardPrivateRoutePage>
  ),
  formEstablishment: (route) => (
    <ConnectedPrivateRoutePage
      route={route}
      oAuthConnectionPageHeader={<PageHeader title="Inscrire une entreprise" />}
      mainWrapperProps={{ vSpacing: 5 }}
    >
      <EstablishmentForm mode="create" />
    </ConnectedPrivateRoutePage>
  ),
  group: () => <SearchPage />,
  home: () => <HomePage type="default" />,
  homeAgencies: () => <HomePage type="agency" />,
  homeCandidates: () => <HomePage type="candidate" />,
  homeEstablishments: () => <HomePage type="establishment" />,
  assessment: (route) => (
    <OtpPrivateRoute route={route}>
      <AssessmentPage route={route} />
    </OtpPrivateRoute>
  ),
  searchResult: () => <SearchResultPage isExternal={false} />,
  searchResultForStudent: () => <SearchResultPage isExternal={false} />,
  searchResultExternal: () => <SearchResultPage isExternal={true} />,
  manageConvention: (route) => (
    <OtpPrivateRoute route={route}>
      <ConventionManagePage route={route} />
    </OtpPrivateRoute>
  ),
  manageConventionConnectedUser: (route) => (
    <ConnectedPrivateRoutePage
      route={route}
      oAuthConnectionPageHeader={
        <PageHeader title="Vous devez vous connecter pour accéder à cette convention" />
      }
    >
      <ConventionManageConnectedUser route={route} />
    </ConnectedPrivateRoutePage>
  ),
  myAccount: (route) => (
    <ConnectedPrivateRoutePage
      route={route}
      oAuthConnectionPageHeader={
        <PageHeader title="Vous devez vous connecter pour accéder à votre compte" />
      }
    >
      <MyAccountPage />
    </ConnectedPrivateRoutePage>
  ),
  agencyUserRegistration: (route) => (
    <ConnectedPrivateRoutePage
      route={route}
      oAuthConnectionPageHeader={
        <PageHeader title="Vous devez vous connecter pour accéder à votre compte" />
      }
    >
      <AgencyUserRegistrationPage />
    </ConnectedPrivateRoutePage>
  ),

  establishmentUserRegistration: (route) => (
    <ConnectedPrivateRoutePage
      route={route}
      oAuthConnectionPageHeader={
        <PageHeader title="Vous devez vous connecter pour accéder à votre compte" />
      }
    >
      <EstablishmentUserRegistrationPage />
    </ConnectedPrivateRoutePage>
  ),
  openApiDoc: (route: Route<typeof frontRoutes.openApiDoc>) => {
    if (route.params.version === "v3") return <OpenApiDocV3Page />;
    return <OpenApiDocV2Page />;
  },
  magicLinkInterstitial: () => <MagicLinkInterstitialPage />,
  search: () => <SearchPage key="internal-search" />,
  externalSearch: () => <SearchPage key="external-search" />,
  searchForStudent: () => <SearchPage />,
  standard: (route) =>
    standardPageSlugs.includes(route.params.pagePath as StandardPageSlugs) ? (
      <StandardLayoutPage route={route} />
    ) : (
      <ErrorPage error={frontErrors.generic.pageNotFound()} />
    ),
  stats: () => <StatsPage />,
  unregisterEstablishmentLead: (route) => (
    <EstablishmentLeadRegistrationRejectedPage route={route} />
  ),
  temporaryError: (route) => (
    <ErrorPage
      error={
        route.params.message
          ? new Error(route.params.message)
          : frontErrors.generic.temporaryError()
      }
      title={route.params.title ? route.params.title : undefined}
    />
  ),
};

export const Router = (): ReactNode => {
  const featureFlagsGlobalFeedback = useFeedbackTopic("feature-flags-global");

  if (
    featureFlagsGlobalFeedback?.on === "fetch" &&
    featureFlagsGlobalFeedback.level === "error"
  )
    throw frontErrors.generic.backendUnreachable();

  const route = useRoute();
  const routeName = route.name;
  const sideEffectRouteName =
    routeName === "establishmentDashboardEstablishmentInformations"
      ? "establishmentDashboardEstablishmentOffers"
      : routeName;
  const previousRouteName = useRef<keyof Routes | undefined>(undefined);
  useEffect(() => {
    if (
      sideEffectRouteName &&
      previousRouteName.current !== sideEffectRouteName &&
      getPageSideEffectByRouteName[sideEffectRouteName]
    ) {
      previousRouteName.current = sideEffectRouteName;
      getPageSideEffectByRouteName[sideEffectRouteName]();
    }
  }, [sideEffectRouteName]);
  return routeName === false ? (
    <ErrorPage error={frontErrors.generic.pageNotFound()} />
  ) : (
    (getPageByRouteName[routeName](route as Route<unknown>) as ReactNode)
  );
};
