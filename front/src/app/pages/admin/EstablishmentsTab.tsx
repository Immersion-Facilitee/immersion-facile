import { fr } from "@codegouvfr/react-dsfr";
import { AddEstablishmentsByBatch } from "src/app/components/admin/establishments/AddEstablishmentsByBatch";
import { AdminEstablishmentListSection } from "src/app/components/admin/establishments/AdminEstablishmentListSection";
import { ManageEstablishment } from "src/app/components/admin/establishments/ManageEstablishment";
import { Feedback } from "src/app/components/feedback/Feedback";
import { makeStyles } from "tss-react/dsfr";

export const EstablishmentsTab = () => {
  const { cx } = useStyles();

  return (
    <div className={cx("admin-tab__import-establishments")}>
      <Feedback topics={["ban-establishment"]} className={fr.cx("fr-mb-2w")} />
      <ManageEstablishment />
      <AdminEstablishmentListSection />
      <AddEstablishmentsByBatch />
    </div>
  );
};

const useStyles = makeStyles()({});
