import { fr } from "@codegouvfr/react-dsfr";
import Button, { type ButtonProps } from "@codegouvfr/react-dsfr/Button";
import ButtonsGroup from "@codegouvfr/react-dsfr/ButtonsGroup";
import Checkbox from "@codegouvfr/react-dsfr/Checkbox";
import Input from "@codegouvfr/react-dsfr/Input";
import type { ReactNode } from "react";
import {
  domElementIds,
  MAX_255_TEXT_INPUT,
  maxSpecialConditions,
  type SpecialConditionKind,
  type SpecialConditions,
  specialConditionKinds,
} from "shared";
import {
  specialConditionsFieldsContent as content,
  specialConditionContents,
} from "src/app/contents/forms/establishment/formEstablishment";
import type { Mode } from "src/app/routes/routes.hooks";

const [firstSpecialConditionKind, ...otherSpecialConditionKinds] =
  specialConditionKinds;

export const emptySpecialConditions: SpecialConditions = {
  hasNoSpecialCondition: false,
  conditions: [],
};

export const areSpecialConditionsCompleted = ({
  hasNoSpecialCondition,
  conditions,
}: SpecialConditions): boolean =>
  hasNoSpecialCondition ||
  conditions.some(({ description }) => description.trim() !== "");

export const SpecialConditionsFields = ({
  mode,
  specialConditions,
  onSpecialConditionsChange,
  hasSpecialConditionsError,
}: {
  mode: Mode;
  specialConditions: SpecialConditions;
  hasSpecialConditionsError: boolean;
  onSpecialConditionsChange: (specialConditions: SpecialConditions) => void;
}): ReactNode => {
  const ids = domElementIds.formEstablishment[mode];
  const { hasNoSpecialCondition, conditions } = specialConditions;
  const isMaxReached = conditions.length >= maxSpecialConditions;
  const makeAddConditionButton = (kind: SpecialConditionKind): ButtonProps => ({
    id: `${ids.addSpecialConditionButton}-${kind}`,
    type: "button",
    priority: "secondary",
    iconId: "fr-icon-add-line",
    iconPosition: "left",
    disabled: hasNoSpecialCondition,
    children: specialConditionContents[kind].label,
    onClick: () => {
      if (isMaxReached) return;
      onSpecialConditionsChange({
        ...specialConditions,
        conditions: [...conditions, { kind, description: "" }],
      });
    },
  });

  return (
    <>
      <p style={{ color: "var(--text-mention-grey)" }}>{content.intro}</p>
      <Checkbox
        options={[
          {
            label: content.noSpecialConditionLabel,
            nativeInputProps: {
              id: ids.noSpecialCondition,
              checked: hasNoSpecialCondition,
              disabled: conditions.length > 0,
              onChange: (event) =>
                onSpecialConditionsChange({
                  ...specialConditions,
                  hasNoSpecialCondition: event.currentTarget.checked,
                }),
            },
          },
        ]}
      />
      <p className={fr.cx("fr-mb-1w")}>
        {content.addConditionLabel}
        <span className={fr.cx("fr-hint-text")}>
          {content.addConditionHint}
        </span>
      </p>
      <ButtonsGroup
        inlineLayoutWhen="always"
        buttonsSize="small"
        buttons={[
          makeAddConditionButton(firstSpecialConditionKind),
          ...otherSpecialConditionKinds.map(makeAddConditionButton),
        ]}
      />
      {conditions.length > 0 && (
        <>
          <p
            className={fr.cx(
              "fr-message",
              isMaxReached ? "fr-message--error" : "fr-message--info",
              "fr-mb-2w",
            )}
          >
            {isMaxReached
              ? content.maxReached
              : content.addedCount(conditions.length)}
          </p>
          <div className={fr.cx("fr-grid-row", "fr-grid-row--gutters")}>
            {conditions.map((condition, index) => (
              <div
                // biome-ignore lint/suspicious/noArrayIndexKey: conditions have no stable id and can share the same kind
                key={index}
                className={fr.cx(
                  "fr-col-12",
                  "fr-col-md-6",
                  "fr-grid-row",
                  "fr-grid-row--bottom",
                )}
              >
                <div className={fr.cx("fr-col")}>
                  <Input
                    label={specialConditionContents[condition.kind].label}
                    hintText={specialConditionContents[condition.kind].hint}
                    nativeInputProps={{
                      id: `${ids.specialCondition}-${index}`,
                      value: condition.description,
                      maxLength: MAX_255_TEXT_INPUT,
                      onChange: (event) =>
                        onSpecialConditionsChange({
                          ...specialConditions,
                          conditions: conditions.map(
                            (currentCondition, currentIndex) =>
                              currentIndex === index
                                ? {
                                    ...currentCondition,
                                    description: event.currentTarget.value,
                                  }
                                : currentCondition,
                          ),
                        }),
                    }}
                    state={
                      hasSpecialConditionsError &&
                      condition.description.trim() === ""
                        ? "error"
                        : "default"
                    }
                    stateRelatedMessage={content.missingDescription}
                  />
                </div>
                <Button
                  id={`${ids.removeSpecialConditionButton}-${index}`}
                  type="button"
                  priority="tertiary no outline"
                  size="small"
                  iconId="fr-icon-delete-line"
                  iconPosition="left"
                  className={fr.cx("fr-ml-1w", "fr-mb-1w")}
                  onClick={() =>
                    onSpecialConditionsChange({
                      ...specialConditions,
                      conditions: conditions.filter(
                        (_, currentIndex) => currentIndex !== index,
                      ),
                    })
                  }
                >
                  {content.removeConditionLabel}
                </Button>
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );
};
