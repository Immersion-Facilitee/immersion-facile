import { fr } from "@codegouvfr/react-dsfr";
import Accordion from "@codegouvfr/react-dsfr/Accordion";
import Badge from "@codegouvfr/react-dsfr/Badge";
import RadioButtons from "@codegouvfr/react-dsfr/RadioButtons";
import { type ReactNode, useEffect, useRef } from "react";
import { useDispatch } from "react-redux";
import {
  domElementIds,
  type EstablishmentFormOffer,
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
  mode: Mode;
  offer: T;
  onOfferChange: (offer: T) => void;
};

export const OfferFields = <T extends CurrentOffer>({
  mode,
  offer,
  onOfferChange,
  hasAppellationError,
  hasRemoteWorkModeError,
}: OfferFieldsProps<T>): ReactNode => {
  const dispatch = useDispatch();
  const initialOffer = useRef(offer).current;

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

  const elementIds = domElementIds.formEstablishment[mode];
  const isJobPartCompleted =
    offer.appellationCode !== "" && offer.remoteWorkMode !== undefined;

  return (
    <div className={fr.cx("fr-accordions-group", "fr-mb-4w")}>
      <Accordion
        id={elementIds.jobAccordion}
        titleAs="h2"
        defaultExpanded
        label={
          <>
            1. Le métier
            <Badge
              small
              noIcon
              severity={isJobPartCompleted ? "success" : "warning"}
              className={fr.cx("fr-ml-2w")}
            >
              {isJobPartCompleted ? "Complété" : "Obligatoire"}
            </Badge>
          </>
        }
      >
        <AppellationAutocomplete
          label="Métier proposé"
          locator="form-establishment-offer-modal"
          selectProps={{
            inputId: domElementIds.formEstablishment[mode].appellations,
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
                appellation.romeCode === offer.romeCode ? offer.hardSkills : [],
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
                  id={
                    domElementIds.formEstablishment[mode].appellationsListLink
                  }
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
          id={domElementIds.formEstablishment[mode].remoteWorkMode}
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
        id={elementIds.skillsAccordion}
        titleAs="h2"
        label={
          <>
            2. Compétences et qualités attendues
            <Badge small noIcon className={fr.cx("fr-ml-2w")}>
              Facultatif
            </Badge>
          </>
        }
      >
        <OfferSkillsFields
          noSkillsCheckboxId={elementIds.noSkillsCheckbox}
          hardSkillsSelectId={elementIds.hardSkillsSelect}
          softSkillsSelectId={elementIds.softSkillsSelect}
          romeCode={offer.romeCode}
          skills={{
            hardSkills: offer.hardSkills,
            softSkills: offer.softSkills,
          }}
          onSkillsChange={(skills) => onOfferChange({ ...offer, ...skills })}
        />
      </Accordion>
    </div>
  );
};
