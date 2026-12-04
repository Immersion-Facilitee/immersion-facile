import { fr } from "@codegouvfr/react-dsfr";
import Accordion from "@codegouvfr/react-dsfr/Accordion";
import Alert from "@codegouvfr/react-dsfr/Alert";
import Badge from "@codegouvfr/react-dsfr/Badge";
import Input from "@codegouvfr/react-dsfr/Input";
import RadioButtons from "@codegouvfr/react-dsfr/RadioButtons";
import { type ReactNode, useEffect, useRef } from "react";
import { AccordionLabel } from "react-design-system";
import { useDispatch } from "react-redux";
import {
  domElementIds,
  type EstablishmentFormOffer,
  MAX_1024_TEXT_INPUT,
  type OmitFromExistingKeys,
  type RemoteWorkMode,
  remoteWorkModeLabels,
  remoteWorkModes,
} from "shared";
import { AppellationAutocomplete } from "src/app/components/forms/autocomplete/AppellationAutocomplete";
import { OfferSkillsFields } from "src/app/components/forms/establishment/sections/offer/OfferSkillsFields";
import type { Mode } from "src/app/routes/routes.hooks";
import { appellationSlice } from "src/core-logic/domain/appellation/appellation.slice";

export type CurrentOffer = OmitFromExistingKeys<
  EstablishmentFormOffer,
  "remoteWorkMode"
> & {
  remoteWorkMode?: RemoteWorkMode;
};

export const emptyOffer: CurrentOffer = {
  appellationCode: "",
  appellationLabel: "",
  romeCode: "",
  romeLabel: "",
  remoteWorkMode: undefined,
};

type OfferFieldsProps<T extends CurrentOffer> = {
  hasAppellationError: boolean;
  hasRemoteWorkModeError: boolean;
  hasImmersionActivitiesError: boolean;
  mode: Mode;
  offer: T;
  onOfferChange: (offer: T) => void;
};

const OfferSectionStatusBadge = ({
  isRequired,
  isCompleted,
}: {
  isRequired: boolean;
  isCompleted: boolean;
}): ReactNode => {
  if (isCompleted)
    return (
      <Badge severity="success" small noIcon>
        Complété
      </Badge>
    );
  if (isRequired)
    return (
      <Badge severity="warning" small noIcon>
        Obligatoire
      </Badge>
    );
  return (
    <Badge small noIcon>
      Facultatif
    </Badge>
  );
};

export const OfferFields = <T extends CurrentOffer>({
  mode,
  offer,
  onOfferChange,
  hasAppellationError,
  hasRemoteWorkModeError,
  hasImmersionActivitiesError,
}: OfferFieldsProps<T>): ReactNode => {
  const dispatch = useDispatch();
  const initialOffer = useRef(offer).current;
  const ids = domElementIds.formEstablishment[mode];

  useEffect(() => {
    if (initialOffer.appellationCode)
      dispatch(
        appellationSlice.actions.selectSuggestionRequested({
          item: {
            appellationCode: initialOffer.appellationCode,
            appellationLabel: initialOffer.appellationLabel,
            romeCode: initialOffer.romeCode,
            romeLabel: initialOffer.romeLabel,
          },
          locator: "form-establishment-offer-modal",
        }),
      );
    return () => {
      dispatch(
        appellationSlice.actions.clearLocatorDataRequested({
          locator: "form-establishment-offer-modal",
        }),
      );
    };
  }, [dispatch, initialOffer]);

  return (
    <>
      <Alert
        id={ids.offerOptionalPartsAlert}
        severity="info"
        closable
        title="Seule la partie 1 est obligatoire."
        description="Les autres parties aident les candidats à savoir si l'immersion leur correspond. Vous pouvez les remplir maintenant ou plus tard depuis votre fiche entreprise."
        className={fr.cx("fr-mb-4w")}
      />
      <div className={fr.cx("fr-accordions-group", "fr-mb-4w")}>
        <Accordion
          id={ids.offerJobAccordion}
          label={
            <AccordionLabel
              title="1. Le métier"
              badge={
                <OfferSectionStatusBadge
                  isRequired
                  isCompleted={
                    offer.appellationCode !== "" &&
                    offer.remoteWorkMode !== undefined
                  }
                />
              }
            />
          }
          defaultExpanded
        >
          <AppellationAutocomplete
            label="Métier proposé"
            locator="form-establishment-offer-modal"
            selectProps={{
              inputId: ids.appellations,
            }}
            initialInputValue={initialOffer.appellationLabel || undefined}
            onAppellationSelected={(appellation) =>
              onOfferChange({
                ...offer,
                appellationCode: appellation.appellationCode,
                appellationLabel: appellation.appellationLabel,
                romeCode: appellation.romeCode,
                romeLabel: appellation.romeLabel,
                hardSkills:
                  appellation.romeCode === offer.romeCode
                    ? offer.hardSkills
                    : [],
              })
            }
            onAppellationClear={() =>
              onOfferChange({
                ...offer,
                appellationCode: "",
                appellationLabel: "",
                romeCode: "",
                romeLabel: "",
                hardSkills: [],
              })
            }
            stateRelatedMessage={
              hasAppellationError ? (
                "Le métier sélectionné semble invalide"
              ) : (
                <>
                  Les métiers sont basés sur la&nbsp;
                  <a
                    id={ids.appellationsListLink}
                    href="https://candidat.francetravail.fr/metierscope/metiers"
                    target="_blank"
                    rel="noreferrer"
                  >
                    liste officielle de France Travail
                  </a>
                </>
              )
            }
            state={hasAppellationError ? "error" : "info"}
          />
          <RadioButtons
            legend="Proposez-vous du télétravail sur ce métier ?"
            id={ids.remoteWorkMode}
            options={remoteWorkModes.map((remoteWorkMode) => ({
              label: remoteWorkModeLabels[remoteWorkMode].answerLabel,
              nativeInputProps: {
                value: remoteWorkMode,
                checked: offer.remoteWorkMode === remoteWorkMode,
                onChange: () => onOfferChange({ ...offer, remoteWorkMode }),
              },
            }))}
            state={hasRemoteWorkModeError ? "error" : "default"}
            stateRelatedMessage={
              hasRemoteWorkModeError
                ? "Le mode de travail sélectionné semble invalide"
                : undefined
            }
          />
        </Accordion>
        <Accordion
          id={ids.offerImmersionActivitiesAccordion}
          label={
            <AccordionLabel
              title="2. Activités pendant l'immersion"
              badge={
                <OfferSectionStatusBadge
                  isRequired={false}
                  isCompleted={!!offer.immersionActivities?.trim()}
                />
              }
            />
          }
        >
          <Input
            textArea
            label="Décrivez ce que le candidat fera ou découvrira pendant l'immersion"
            hintText="Soyez concret pour l'aider à se projeter."
            nativeTextAreaProps={{
              id: ids.immersionActivities,
              rows: 4,
              value: offer.immersionActivities ?? "",
              maxLength: MAX_1024_TEXT_INPUT,
              onChange: (event) =>
                onOfferChange({
                  ...offer,
                  immersionActivities: event.currentTarget.value,
                }),
            }}
            state={hasImmersionActivitiesError ? "error" : "default"}
            stateRelatedMessage={
              hasImmersionActivitiesError
                ? "La description des activités semble invalide"
                : undefined
            }
          />
        </Accordion>
        <Accordion
          id={ids.skillsAccordion}
          label={
            <AccordionLabel
              title="3. Compétences et qualités attendues"
              badge={
                <OfferSectionStatusBadge
                  isRequired={false}
                  isCompleted={
                    !!offer.hardSkills?.length || !!offer.softSkills?.length
                  }
                />
              }
            />
          }
        >
          <OfferSkillsFields
            noSkillsCheckboxId={ids.noSkillsCheckbox}
            hardSkillsSelectId={ids.hardSkillsSelect}
            softSkillsSelectId={ids.softSkillsSelect}
            romeCode={offer.romeCode}
            skills={{
              hardSkills: offer.hardSkills,
              softSkills: offer.softSkills,
            }}
            onSkillsChange={(skills) => onOfferChange({ ...offer, ...skills })}
          />
        </Accordion>
      </div>
    </>
  );
};
