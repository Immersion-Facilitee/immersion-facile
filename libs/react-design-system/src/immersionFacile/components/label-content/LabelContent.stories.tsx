import type { ArgTypes, Meta, StoryObj } from "@storybook/react-vite";
import { LabelContent, type LabelContentProps } from "./LabelContent";

const Component = LabelContent;
type Story = StoryObj<typeof Component>;
const argTypes: Partial<ArgTypes<LabelContentProps>> | undefined = {};

const componentDescription = `
Affiche une valeur précédée de son libellé, dans une petite carte grise.

\`\`\`tsx  
import { LabelContent } from "react-design-system";
\`\`\`
`;

export default {
  title: "LabelContent",
  component: Component,
  argTypes,
  parameters: {
    docs: {
      description: {
        component: componentDescription,
      },
    },
  },
} as Meta<typeof Component>;

export const Default: Story = {
  args: { label: "Jours et horaires", content: "4h - 12h (nuit)" },
};
