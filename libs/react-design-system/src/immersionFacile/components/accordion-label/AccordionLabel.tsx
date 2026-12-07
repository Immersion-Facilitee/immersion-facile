import { fr } from "@codegouvfr/react-dsfr";
import type { ReactNode } from "react";

type AccordionLabelProps = {
  title: ReactNode;
  badge?: ReactNode;
};

export const AccordionLabel = ({
  title,
  badge,
}: AccordionLabelProps): ReactNode => (
  <span className={fr.cx("fr-grid-row", "fr-grid-row--middle", "fr-col")}>
    <span className={fr.cx("fr-col")}>{title}</span>
    {badge !== undefined && (
      <span className={fr.cx("fr-ml-1w", "fr-mr-2w")}>{badge}</span>
    )}
  </span>
);
