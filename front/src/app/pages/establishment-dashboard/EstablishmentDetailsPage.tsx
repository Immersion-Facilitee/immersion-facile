import { fr } from "@codegouvfr/react-dsfr";
import Alert from "@codegouvfr/react-dsfr/Alert";
import Button from "@codegouvfr/react-dsfr/Button";
import { type ReactNode, useCallback, useEffect } from "react";
import { Loader } from "react-design-system";
import { useDispatch } from "react-redux";
import {
  frontRoutes,
  getDisplayedBusinessName,
  onlyAdminUserRightsWithStatusAccepted,
} from "shared";
import {
  type EstablishmentEditTab,
  EstablishmentForm,
} from "src/app/components/forms/establishment/EstablishmentForm";
import { useAppSelector } from "src/app/hooks/reduxHooks";
import { establishmentDetailsRoutesByMode } from "src/app/routes/routes.hooks";
import { authSelectors } from "src/core-logic/domain/auth/auth.selectors";
import { connectedUserSelectors } from "src/core-logic/domain/connected-user/connectedUser.selectors";
import { establishmentSelectors } from "src/core-logic/domain/establishment/establishment.selectors";
import { establishmentSlice } from "src/core-logic/domain/establishment/establishment.slice";
import { geocodingSlice } from "src/core-logic/domain/geocoding/geocoding.slice";
import { siretSlice } from "src/core-logic/domain/siret/siret.slice";
import type { Route } from "type-route";

type EstablishmentDetailsPageProps = {
  route: Route<
    | typeof frontRoutes.establishmentDashboardEstablishmentOffers
    | typeof frontRoutes.establishmentDashboardEstablishmentInformations
    | typeof frontRoutes.adminEstablishmentOffers
    | typeof frontRoutes.adminEstablishmentInformations
  >;
};

export const EstablishmentDetailsPage = ({
  route,
}: EstablishmentDetailsPageProps): ReactNode => {
  const dispatch = useDispatch();
  const currentUser = useAppSelector(connectedUserSelectors.currentUser);
  const isLoadingUser = useAppSelector(connectedUserSelectors.isLoading);
  const connectedUserJwt = useAppSelector(authSelectors.connectedUserJwt);
  const formEstablishment = useAppSelector(
    establishmentSelectors.formEstablishment,
  );
  const siret = route.params.siret;
  const mode =
    route.name === "adminEstablishmentOffers" ||
    route.name === "adminEstablishmentInformations"
      ? "admin"
      : "edit";
  const establishmentDetailsRoutes = establishmentDetailsRoutesByMode[mode];

  const isUserNotAdminOfEstablishment =
    mode === "edit" &&
    !!currentUser &&
    !currentUser.establishments?.some(
      (establishment) =>
        establishment.siret === siret &&
        onlyAdminUserRightsWithStatusAccepted(establishment),
    );

  useEffect(() => {
    if (isUserNotAdminOfEstablishment)
      frontRoutes.establishmentDashboardEstablishments().replace();
  }, [isUserNotAdminOfEstablishment]);

  useEffect(
    () => () => {
      dispatch(establishmentSlice.actions.clearEstablishmentRequested());
      dispatch(siretSlice.actions.siretInfoClearRequested());
      dispatch(
        geocodingSlice.actions.clearLocatorDataRequested({
          locator: "create-establishment-in-person-address",
        }),
      );
    },
    [dispatch],
  );

  const goToEstablishmentEditTab = useCallback(
    (tab: EstablishmentEditTab): void => {
      establishmentDetailsRoutes[tab]({
        siret: formEstablishment.siret,
      }).push();
    },
    [establishmentDetailsRoutes, formEstablishment.siret],
  );

  if (!currentUser)
    return isLoadingUser ? (
      <Loader />
    ) : (
      <Alert
        severity="error"
        title="Vous n'êtes pas connecté avec ProConnect."
      />
    );

  if (isUserNotAdminOfEstablishment) return null;

  return (
    <>
      {mode === "admin" && (
        <Button
          linkProps={frontRoutes.adminEstablishments().link}
          iconId="fr-icon-arrow-go-back-line"
          iconPosition="left"
          size="small"
          priority="tertiary"
          className={fr.cx("fr-mb-2w")}
        >
          Retour
        </Button>
      )}
      {formEstablishment.siret === siret && (
        <h1 className={fr.cx("fr-mb-4w")}>
          {getDisplayedBusinessName(formEstablishment)}
        </h1>
      )}
      <EstablishmentForm
        mode={mode}
        key={siret}
        selectedTab={
          route.name === "establishmentDashboardEstablishmentInformations" ||
          route.name === "adminEstablishmentInformations"
            ? "informations"
            : "offers"
        }
        onTabChange={goToEstablishmentEditTab}
        onEditOffer={(appellationCode) =>
          establishmentDetailsRoutes
            .offer({ siret: formEstablishment.siret, appellationCode })
            .push()
        }
        onDeleteOffer={(appellationCode) => {
          if (!connectedUserJwt) return;
          dispatch(
            establishmentSlice.actions.updateEstablishmentRequested({
              establishmentUpdate: {
                formEstablishment: {
                  ...formEstablishment,
                  offers: formEstablishment.offers.filter(
                    (offer) => offer.appellationCode !== appellationCode,
                  ),
                },
                jwt: connectedUserJwt,
              },
              feedbackTopic: "form-establishment",
            }),
          );
        }}
      />
    </>
  );
};
