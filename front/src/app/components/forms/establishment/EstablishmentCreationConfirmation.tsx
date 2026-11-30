import { fr } from "@codegouvfr/react-dsfr";
import Highlight from "@codegouvfr/react-dsfr/Highlight";
import {
  domElementIds,
  type FormEstablishmentDto,
  frontRoutes,
  toDisplayedDate,
} from "shared";
import { FullPageFeedback } from "src/app/components/feedback/FullpageFeedback";
import { commonIllustrations } from "src/assets/img/illustrations";

type EstablishmentCreationConfirmationProps = {
  formEstablishment: FormEstablishmentDto;
};

export const EstablishmentCreationConfirmation = ({
  formEstablishment,
}: EstablishmentCreationConfirmationProps): JSX.Element => {
  const establishmentName =
    formEstablishment.businessNameCustomized || formEstablishment.businessName;
  const nextAvailabilityDate = formEstablishment.nextAvailabilityDate
    ? new Date(formEstablishment.nextAvailabilityDate)
    : null;
  const availableFrom =
    nextAvailabilityDate && nextAvailabilityDate > new Date()
      ? toDisplayedDate({ date: nextAvailabilityDate })
      : null;
  const establishmentDetailsLinkProps =
    frontRoutes.establishmentDashboardEstablishmentOffers({
      siret: formEstablishment.siret,
    }).link;

  return (
    <FullPageFeedback
      includeWrapper={false}
      title="Votre entreprise a bien été inscrite"
      titleClassName="fr-h3"
      illustration={commonIllustrations.establishmentCreated}
      content={
        <>
          <p className={fr.cx("fr-text--lg", "fr-mb-4w")}>
            {establishmentName}{" "}
            {availableFrom
              ? `apparaîtra à partir du ${availableFrom}`
              : "apparaît dès maintenant"}{" "}
            dans la recherche d'Immersion Facilitée.
          </p>
          <Highlight className={fr.cx("fr-ml-0")}>
            <strong>
              Vous souhaitez apparaître dans les premiers résultats ?
            </strong>{" "}
            Obtenez la reconnaissance « Super entreprise » en étant répondant
            aux demandes, en accueillant des immersions et en maintenant votre
            profil à jour.
          </Highlight>
        </>
      }
      buttons={[
        {
          children: "Ajouter une autre offre",
          id: domElementIds.formEstablishment.create.addOtherOfferButton,
          linkProps: frontRoutes.establishmentDashboardEstablishmentOffer({
            siret: formEstablishment.siret,
          }).link,
        },
        {
          children: "Voir ma fiche entreprise",
          priority: "secondary",
          id: domElementIds.formEstablishment.create
            .navigateToEstablishmentDashboard,
          linkProps: establishmentDetailsLinkProps,
        },
      ]}
    />
  );
};
