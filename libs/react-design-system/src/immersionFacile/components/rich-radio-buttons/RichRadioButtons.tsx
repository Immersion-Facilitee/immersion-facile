import {
  RadioButtons,
  type RadioButtonsProps,
} from "@codegouvfr/react-dsfr/RadioButtons";
import { forwardRef } from "react";
import { useStyles } from "tss-react/dsfr";
import Styles from "./RichRadioButtons.styles";

export type RichRadioButtonsProps = RadioButtonsProps;

export const RichRadioButtons = forwardRef<
  HTMLFieldSetElement,
  RichRadioButtonsProps
>(({ className, ...props }, ref) => {
  const { cx } = useStyles();

  return (
    <RadioButtons {...props} ref={ref} className={cx(Styles.root, className)} />
  );
});
