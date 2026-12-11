import { fr } from "@codegouvfr/react-dsfr";
import Checkbox from "@codegouvfr/react-dsfr/Checkbox";
import { type ReactNode, useEffect, useState } from "react";
import { TagsSelect, type TagsSelectOption } from "react-design-system";
import { useDispatch } from "react-redux";
import {
  maxOfferSkills,
  type OfferSkills,
  type RomeCode,
  type SkillCode,
  type SkillDto,
} from "shared";
import { useAppSelector } from "src/app/hooks/reduxHooks";
import { skillsSelectors } from "src/core-logic/domain/skills/skills.selectors";
import { skillsSlice } from "src/core-logic/domain/skills/skills.slice";

const toOptions = (skills: SkillDto[]): TagsSelectOption<SkillCode>[] =>
  skills.map(({ code, label }) => ({ value: code, label }));

type OfferSkillsFieldsProps = {
  noSkillsCheckboxId: string;
  hardSkillsSelectId: string;
  softSkillsSelectId: string;
  romeCode: RomeCode;
  skills: OfferSkills;
  onSkillsChange: (skills: OfferSkills) => void;
};

export const OfferSkillsFields = ({
  noSkillsCheckboxId,
  hardSkillsSelectId,
  softSkillsSelectId,
  romeCode,
  skills,
  onSkillsChange,
}: OfferSkillsFieldsProps): ReactNode => {
  const dispatch = useDispatch();
  const [hasNoSkills, setHasNoSkills] = useState(false);
  const hardSkillsOptions = toOptions(
    useAppSelector(skillsSelectors.hardSkills),
  );
  const softSkillsOptions = toOptions(
    useAppSelector(skillsSelectors.softSkills),
  );

  useEffect(() => {
    if (romeCode)
      dispatch(
        skillsSlice.actions.fetchSkillsRequested({
          romeCode,
        }),
      );
  }, [romeCode, dispatch]);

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
                onSkillsChange({ hardSkills: [], softSkills: [] });
              },
            },
          },
        ]}
      />
      <TagsSelect
        id={hardSkillsSelectId}
        label="Savoir-faire"
        hint="Choisissez jusqu'à 3 savoir-faire parmi ceux de la fiche métier France Travail."
        options={hardSkillsOptions}
        selected={skills.hardSkills ?? []}
        onSelectedChange={(hardSkills) =>
          onSkillsChange({ ...skills, hardSkills })
        }
        maxSelected={maxOfferSkills}
        disabled={hasNoSkills}
      />
      <TagsSelect
        id={softSkillsSelectId}
        label="Savoir-être"
        hint="Choisissez jusqu'à 3 qualités parmi le référentiel France Travail."
        options={softSkillsOptions}
        selected={skills.softSkills ?? []}
        onSelectedChange={(softSkills) =>
          onSkillsChange({ ...skills, softSkills })
        }
        maxSelected={maxOfferSkills}
        disabled={hasNoSkills}
      />
    </>
  );
};
