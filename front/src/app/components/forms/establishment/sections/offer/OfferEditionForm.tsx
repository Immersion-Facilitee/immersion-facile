import Button from "@codegouvfr/react-dsfr/Button";
import { type ReactNode, useState } from "react";
import {
  type EstablishmentFormOffer,
  establishmentFormOfferSchema,
} from "shared";
import {
  type CurrentOffer,
  OfferFields,
  offerFieldsErrorsFromIssues,
} from "src/app/components/forms/establishment/sections/offer/OfferFields";
import { establishmentEditSubmitLabel } from "src/app/contents/forms/establishment/formEstablishment";
import type { $ZodIssue } from "zod/v4/core";

export const OfferEditionForm = ({
  submitButtonId,
  initialOffer,
  onOfferSubmitted,
}: {
  submitButtonId: string;
  initialOffer: CurrentOffer;
  onOfferSubmitted: (offer: EstablishmentFormOffer) => void;
}): ReactNode => {
  const [offer, setOffer] = useState(initialOffer);
  const [issues, setIssues] = useState<$ZodIssue[]>([]);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const result = establishmentFormOfferSchema.safeParse(offer);
        if (!result.success) return setIssues(result.error.issues);
        onOfferSubmitted(result.data);
      }}
    >
      <OfferFields
        mode="edit"
        offer={offer}
        onOfferChange={(offer) => {
          setIssues([]);
          setOffer(offer);
        }}
        {...offerFieldsErrorsFromIssues(issues)}
      />
      <Button type="submit" iconId="fr-icon-save-line" id={submitButtonId}>
        {establishmentEditSubmitLabel}
      </Button>
    </form>
  );
};
