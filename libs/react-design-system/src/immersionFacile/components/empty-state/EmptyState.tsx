import { fr } from "@codegouvfr/react-dsfr";
import Button, { type ButtonProps } from "@codegouvfr/react-dsfr/Button";
import type { ReactNode } from "react";
import { BorderedSection } from "../bordered-section";

export type EmptyStateProps = {
  title: ReactNode;
  description?: ReactNode;
  button?: ButtonProps;
};

export const EmptyState = ({
  title,
  description,
  button,
}: EmptyStateProps): ReactNode => (
  <BorderedSection>
    <p className={fr.cx("fr-text--lg", "fr-text--bold", "fr-mb-1w")}>{title}</p>
    {description && <p className={fr.cx("fr-mb-0")}>{description}</p>}
    {button && (
      <Button
        size="small"
        priority="tertiary"
        {...button}
        className={fr.cx("fr-mt-2w")}
      />
    )}
  </BorderedSection>
);
