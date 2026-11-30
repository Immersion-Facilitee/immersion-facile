import { frontRoutes, useRoute } from "shared";
import { frontErrors } from "src/app/pages/error/front-errors";
import type { Route } from "type-route";

type CurrentRoute = ReturnType<typeof useRoute>;
type CurrentRouteName = Exclude<CurrentRoute["name"], false>;
type RouteByName<TRouteName extends CurrentRouteName> = Extract<
  CurrentRoute,
  { name: TRouteName }
>;
type EnsureRouteNamesMatchUnion<
  TRouteName extends CurrentRouteName,
  TRouteNames extends readonly TRouteName[],
> =
  Exclude<TRouteName, TRouteNames[number]> extends never ? TRouteNames : never;

const isRouteAmong = <TRouteName extends CurrentRouteName>(
  route: CurrentRoute,
  routeNames: readonly TRouteName[],
): route is RouteByName<TRouteName> =>
  routeNames.some((routeName) => routeName === route.name);

const useTypedRoute = <
  TRouteName extends CurrentRouteName,
  const TRouteNames extends readonly TRouteName[],
>(
  routeNames: EnsureRouteNamesMatchUnion<TRouteName, TRouteNames>,
): RouteByName<TRouteName> => {
  const route = useRoute();
  if (isRouteAmong(route, routeNames)) return route;
  throw frontErrors.generic.wrongRoute({
    supportedRoutes: routeNames.map((routeName) => routeName.toString()),
    originalRoute: route.name.toString(),
  });
};

export const makeUseTypedRoute =
  <TRouteName extends CurrentRouteName>() =>
  <const TRouteNames extends readonly TRouteName[]>(
    routeNames: EnsureRouteNamesMatchUnion<TRouteName, TRouteNames>,
  ) =>
    useTypedRoute<TRouteName, TRouteNames>(routeNames);

type ConventionRouteName =
  | (typeof frontRoutes.conventionImmersion)["name"]
  | (typeof frontRoutes.conventionMiniStage)["name"]
  | (typeof frontRoutes.conventionImmersionForExternals)["name"]
  | (typeof frontRoutes.conventionTemplate)["name"];

const conventionRouteNames = [
  frontRoutes.conventionImmersion.name,
  frontRoutes.conventionMiniStage.name,
  frontRoutes.conventionImmersionForExternals.name,
  frontRoutes.conventionTemplate.name,
] as const;

const useConventionTypedRoute = makeUseTypedRoute<ConventionRouteName>();

export const useConventionRoute = () =>
  useConventionTypedRoute(conventionRouteNames);

export type RouteByMode = {
  create: Route<typeof frontRoutes.formEstablishment>;
  edit: Route<
    | typeof frontRoutes.establishmentDashboardEstablishmentOffers
    | typeof frontRoutes.establishmentDashboardEstablishmentInformations
  >;
  admin: Route<
    | typeof frontRoutes.adminEstablishmentOffers
    | typeof frontRoutes.adminEstablishmentInformations
  >;
};

export type Mode = keyof RouteByMode;

export const establishmentDetailsRoutesByMode = {
  edit: {
    offers: frontRoutes.establishmentDashboardEstablishmentOffers,
    informations: frontRoutes.establishmentDashboardEstablishmentInformations,
    offer: frontRoutes.establishmentDashboardEstablishmentOffer,
  },
  admin: {
    offers: frontRoutes.adminEstablishmentOffers,
    informations: frontRoutes.adminEstablishmentInformations,
    offer: frontRoutes.adminEstablishmentOffer,
  },
};

type EstablishmentRouteName = RouteByMode[Mode]["name"];

const establishmentRouteNames = [
  frontRoutes.formEstablishment.name,
  frontRoutes.establishmentDashboardEstablishmentOffers.name,
  frontRoutes.establishmentDashboardEstablishmentInformations.name,
  frontRoutes.adminEstablishmentOffers.name,
  frontRoutes.adminEstablishmentInformations.name,
] as const;

const useEstablishmentTypedRoute = makeUseTypedRoute<EstablishmentRouteName>();

export const useEstablishmentRoute = () =>
  useEstablishmentTypedRoute(establishmentRouteNames);

export const useSearchResultRoute =
  makeUseTypedRoute<
    (
      | typeof frontRoutes.searchResult
      | typeof frontRoutes.searchResultForStudent
      | typeof frontRoutes.searchResultExternal
    )["name"]
  >();

export const useSearchRoute =
  makeUseTypedRoute<
    (
      | typeof frontRoutes.search
      | typeof frontRoutes.searchForStudent
      | typeof frontRoutes.externalSearch
      | typeof frontRoutes.group
    )["name"]
  >();

type CreateDiscussionRouteName = (
  | typeof frontRoutes.searchResult
  | typeof frontRoutes.searchResultForStudent
)["name"];

const createDiscussionRouteNames = [
  frontRoutes.searchResult.name,
  frontRoutes.searchResultForStudent.name,
] as const;

const useCreateDiscussionTypedRoute =
  makeUseTypedRoute<CreateDiscussionRouteName>();

export const useCreateDiscussionRoute = () =>
  useCreateDiscussionTypedRoute(createDiscussionRouteNames);

const adminEmailPreviewRouteNames = [
  frontRoutes.adminEmailPreview.name,
] as const;

const useAdminEmailPreviewTypedRoute =
  makeUseTypedRoute<(typeof frontRoutes.adminEmailPreview)["name"]>();

export const useAdminEmailPreviewRoute = () =>
  useAdminEmailPreviewTypedRoute(adminEmailPreviewRouteNames);
