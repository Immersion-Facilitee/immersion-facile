import { fr } from "@codegouvfr/react-dsfr";
import type { ReactNode } from "react";
import { useStyles } from "tss-react/dsfr";
import Styles from "./LabelContent.styles";

export type LabelContentProps = {
  label: ReactNode;
  content: ReactNode;
  className?: string;
};

export const LabelContent = ({
  label,
  content,
  className,
}: LabelContentProps): ReactNode => {
  const { cx } = useStyles();

  return (
    <div className={cx(fr.cx("fr-py-1v", "fr-px-1w"), Styles.root, className)}>
      <p className={fr.cx("fr-text--xs", "fr-mb-0")}>{label}</p>
      <p className={fr.cx("fr-text--sm", "fr-text--bold", "fr-mb-0")}>
        {content}
      </p>
    </div>
  );
};
