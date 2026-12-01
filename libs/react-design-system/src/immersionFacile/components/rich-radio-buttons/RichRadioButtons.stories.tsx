import { fr } from "@codegouvfr/react-dsfr";
import type { ArgTypes, Meta, StoryObj } from "@storybook/react-vite";
import {
  RichRadioButtons,
  type RichRadioButtonsProps,
} from "./RichRadioButtons";

const Component = RichRadioButtons;
type Story = StoryObj<typeof Component>;
const argTypes: Partial<ArgTypes<RichRadioButtonsProps>> | undefined = {};

const componentDescription = `
Affiche des boutons radio riches du DSFR côte à côte, avec la même largeur et la même hauteur, sur grand écran. Ils sont empilés sur petit écran.

\`\`\`tsx
import { RichRadioButtons } from "react-design-system";
\`\`\`
`;

export default {
  title: "RichRadioButtons",
  component: Component,
  argTypes,
  parameters: {
    docs: {
      description: {
        component: componentDescription,
      },
    },
  },
} satisfies Meta<typeof Component>;

export const Default: Story = {
  args: {
    legend: "Moyen de contact",
    name: "contact-mode",
    options: [
      {
        label: "Par e-mail",
        hintText:
          "Vous pourrez échanger et suivre vos candidatures sur un tableau de bord.",
        illustration: <span className={fr.cx("fr-icon-mail-line")} />,
        nativeInputProps: { value: "EMAIL" },
      },
      {
        label: "Par téléphone",
        hintText:
          "Le candidat recevra un email avec le numéro de téléphone choisi.",
        illustration: <span className={fr.cx("fr-icon-phone-line")} />,
        nativeInputProps: { value: "PHONE" },
      },
      {
        label: "En présentiel",
        hintText:
          "Le candidat recevra un email avec votre adresse et vos coordonnées.",
        illustration: <span className={fr.cx("fr-icon-user-line")} />,
        nativeInputProps: { value: "IN_PERSON" },
      },
    ],
  },
};
