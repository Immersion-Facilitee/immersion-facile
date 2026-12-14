import Button from "@codegouvfr/react-dsfr/Button";
import { zodResolver } from "@hookform/resolvers/zod";
import type { ReactNode } from "react";
import { useForm } from "react-hook-form";
import {
  type EstablishmentFormOffer,
  establishmentFormOfferSchema,
} from "shared";
import {
  type CurrentOffer,
  OfferFields,
} from "src/app/components/forms/establishment/sections/offer/OfferFields";

export const OfferEditionForm = ({
  submitButtonId,
  initialOffer,
  onOfferSubmitted,
}: {
  submitButtonId: string;
  initialOffer: CurrentOffer;
  onOfferSubmitted: (offer: EstablishmentFormOffer) => void;
}): ReactNode => {
  const {
    handleSubmit,
    getValues,
    reset,
    formState: { errors },
  } = useForm<EstablishmentFormOffer>({
    defaultValues: initialOffer,
    resolver: zodResolver(establishmentFormOfferSchema),
  });

  return (
    <form onSubmit={handleSubmit(onOfferSubmitted)}>
      <OfferFields
        mode="edit"
        offer={getValues()}
        onOfferChange={(offer) => reset(offer)}
        hasAppellationError={
          !!errors.appellationCode ||
          !!errors.appellationLabel ||
          !!errors.romeCode ||
          !!errors.romeLabel
        }
        hasRemoteWorkModeError={!!errors.remoteWorkMode}
        hasImmersionActivitiesError={!!errors.immersionActivities}
        hasSpecialConditionsError={!!errors.specialConditions}
      />
      <Button type="submit" iconId="fr-icon-save-line" id={submitButtonId}>
        Enregistrer les modifications
      </Button>
    </form>
  );
};
