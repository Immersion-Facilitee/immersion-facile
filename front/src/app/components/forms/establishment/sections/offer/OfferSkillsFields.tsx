import { fr } from "@codegouvfr/react-dsfr";
import Checkbox from "@codegouvfr/react-dsfr/Checkbox";
import { type ReactNode, useState } from "react";
import { TagsSelect, type TagsSelectOption } from "react-design-system";
import { maxOfferSkills, type OfferSkills } from "shared";

// shortcut: fake skills until the France Travail referential exists, replace with real data
const savoirFaireOptions: TagsSelectOption<string>[] = [
  "Préparer des produits alimentaires",
  "Respecter les règles d’hygiène et de sécurité",
  "Accueillir et conseiller les clients",
  "Encaisser des paiements",
  "Mettre en place les produits en vitrine",
  "Contrôler la qualité des produits",
].map((label) => ({ value: label, label }));

const savoirEtreOptions: TagsSelectOption<string>[] = [
  "Faire preuve de rigueur et de précision",
  "Respecter ses engagements, assumer ses responsabilités",
  "Travailler en équipe",
  "Faire preuve d’autonomie",
  "Faire preuve de réactivité",
  "Gérer son stress",
].map((label) => ({ value: label, label }));

type OfferSkillsFieldsProps = {
  noSkillsCheckboxId: string;
  savoirFaireSelectId: string;
  savoirEtreSelectId: string;
  skills: OfferSkills;
  onSkillsChange: (skills: OfferSkills) => void;
};

export const OfferSkillsFields = ({
  noSkillsCheckboxId,
  savoirFaireSelectId,
  savoirEtreSelectId,
  skills,
  onSkillsChange,
}: OfferSkillsFieldsProps): ReactNode => {
  const [hasNoSkills, setHasNoSkills] = useState(false);

  return (
    <>
      <p className={fr.cx("fr-hint-text", "fr-text--md")}>
        Ce ne sont pas des conditions obligatoires : un candidat peut faire une
        demande même s'il ne les a pas toutes.
      </p>
      <Checkbox
        id={noSkillsCheckboxId}
        className={fr.cx("fr-mb-2w")}
        options={[
          {
            label: "Aucun savoir-faire ou savoir-être demandé",
            nativeInputProps: {
              checked: hasNoSkills,
              onChange: (event) => {
                setHasNoSkills(event.currentTarget.checked);
                if (!event.currentTarget.checked) return;
                onSkillsChange({ savoirFaire: [], savoirEtre: [] });
              },
            },
          },
        ]}
      />
      <TagsSelect
        id={savoirFaireSelectId}
        label="Savoir-faire"
        hint="Choisissez jusqu'à 3 savoir-faire parmi ceux de la fiche métier France Travail."
        options={savoirFaireOptions}
        selected={skills.savoirFaire ?? []}
        onSelectedChange={(savoirFaire) =>
          onSkillsChange({ ...skills, savoirFaire })
        }
        maxSelected={maxOfferSkills}
        disabled={hasNoSkills}
      />
      <TagsSelect
        id={savoirEtreSelectId}
        label="Savoir-être"
        hint="Choisissez jusqu'à 3 qualités parmi le référentiel France Travail."
        options={savoirEtreOptions}
        selected={skills.savoirEtre ?? []}
        onSelectedChange={(savoirEtre) =>
          onSkillsChange({ ...skills, savoirEtre })
        }
        maxSelected={maxOfferSkills}
        disabled={hasNoSkills}
      />
    </>
  );
};
