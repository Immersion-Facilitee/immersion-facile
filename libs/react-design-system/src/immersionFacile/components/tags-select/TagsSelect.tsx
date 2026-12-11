import { Select } from "@codegouvfr/react-dsfr/SelectNext";
import type { TagProps } from "@codegouvfr/react-dsfr/Tag";
import { TagsGroup } from "@codegouvfr/react-dsfr/TagsGroup";
import type { ReactNode } from "react";

export type TagsSelectOption<T> = {
  value: T;
  label: string;
};

export type TagsSelectProps<T> = {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  placeholder?: string;
  options: TagsSelectOption<T>[];
  selected: T[];
  onSelectedChange: (selected: T[]) => void;
  maxSelected?: number;
  disabled?: boolean;
};

export const TagsSelect = <T,>({
  id,
  label,
  hint,
  placeholder = "Rechercher ou parcourir la liste",
  options,
  selected,
  onSelectedChange,
  maxSelected,
  disabled = false,
}: TagsSelectProps<T>): ReactNode => {
  const isMaxReached =
    maxSelected !== undefined && selected.length >= maxSelected;
  const [firstTag, ...otherTags]: TagProps[] = options
    .filter((option) => selected.includes(option.value))
    .map(
      (option, index): TagProps => ({
        children: option.label,
        dismissible: true,
        nativeButtonProps: {
          type: "button",
          id: `${id}-remove-${index}`,
          "aria-label": `Retirer ${option.label}`,
          onClick: () =>
            onSelectedChange(
              selected.filter((value) => value !== option.value),
            ),
        },
      }),
    );

  return (
    <>
      {firstTag && <TagsGroup smallTags tags={[firstTag, ...otherTags]} />}
      <Select
        label={label}
        hint={hint}
        placeholder={placeholder}
        disabled={disabled}
        state={isMaxReached ? "error" : "default"}
        stateRelatedMessage={`Maximum atteint : ${maxSelected} sur ${maxSelected}. Retirez-en un pour en choisir un autre.`}
        options={options.flatMap((option, index) =>
          selected.includes(option.value)
            ? []
            : [
                {
                  value: String(index),
                  label: option.label,
                  disabled: isMaxReached,
                },
              ],
        )}
        nativeSelectProps={{
          id,
          value: undefined,
          onChange: (event) => {
            const option = options[Number(event.currentTarget.value)];
            if (option) onSelectedChange([...selected, option.value]);
          },
        }}
      />
    </>
  );
};
