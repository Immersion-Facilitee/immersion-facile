import { fr } from "@codegouvfr/react-dsfr";
import { Alert } from "@codegouvfr/react-dsfr/Alert";
import type { ReactNode } from "react";
import {
  isFeedbackError,
  type SubmitFeedBack,
} from "src/core-logic/domain/SubmitFeedback";

type SubmitFeedbackProps<T extends string> = {
  submitFeedback: SubmitFeedBack<T>;
  messageByKind: Record<
    T,
    { title: string; message: NonNullable<ReactNode>; isError?: boolean }
  >;
};

export const SubmitFeedbackNotification = <T extends string>({
  submitFeedback,
  messageByKind,
}: SubmitFeedbackProps<T>) => {
  if (submitFeedback.kind === "idle") return null;
  if (submitFeedback.kind === "agencyOptionsFetched") return null;

  return (
    <div className={fr.cx("fr-my-2w")}>
      {isFeedbackError(submitFeedback) ? (
        <Alert
          severity="error"
          title="Désolé : nous n'avons pas été en mesure d'enregistrer vos informations. Veuillez réessayer ultérieurement"
          description={submitFeedback.errorMessage}
        />
      ) : (
        <Alert
          severity={
            messageByKind[submitFeedback.kind].isError ? "error" : "success"
          }
          title={messageByKind[submitFeedback.kind].title}
          description={messageByKind[submitFeedback.kind].message}
        />
      )}
    </div>
  );
};
