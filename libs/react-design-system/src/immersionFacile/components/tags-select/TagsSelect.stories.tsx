import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { TagsSelect, type TagsSelectProps } from "./TagsSelect";

const Component = TagsSelect<string>;
type Story = StoryObj<typeof Component>;

const componentDescription = `
Liste déroulante à choix multiples : chaque option choisie s'affiche en tag supprimable au-dessus du champ.

\`\`\`tsx
import { TagsSelect } from "react-design-system";
\`\`\`
`;

export default {
  title: "TagsSelect",
  component: Component,
  parameters: {
    docs: {
      description: {
        component: componentDescription,
      },
    },
  },
} as Meta<typeof Component>;

const ControlledTagsSelect = (args: TagsSelectProps<string>) => {
  const [selected, setSelected] = useState(args.selected);
  return (
    <TagsSelect {...args} selected={selected} onSelectedChange={setSelected} />
  );
};

const options = [
  { value: "rigueur", label: "Faire preuve de rigueur et de précision" },
  { value: "equipe", label: "Travailler en équipe" },
  { value: "autonomie", label: "Faire preuve d’autonomie" },
  { value: "reactivite", label: "Faire preuve de réactivité" },
];

export const Default: Story = {
  render: ControlledTagsSelect,
  args: {
    id: "tags-select",
    label: "Savoir-être",
    hint: "Choisissez jusqu'à 3 qualités.",
    options,
    selected: [],
    maxSelected: 3,
  },
};

export const MaxReached: Story = {
  render: ControlledTagsSelect,
  args: {
    ...Default.args,
    selected: ["rigueur", "equipe", "autonomie"],
  },
};
