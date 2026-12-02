import { fr } from "@codegouvfr/react-dsfr";
import { Table, type TableProps } from "@codegouvfr/react-dsfr/Table";
import { forwardRef } from "react";
import { useLayout } from "../../hooks";
import { EmptyState, type EmptyStateProps } from "../empty-state";

export type ResponsiveTableProps = Omit<TableProps, "fixed"> & {
  isEmptyStateDisplayed: boolean;
  emptyState: EmptyStateProps;
};

export const ResponsiveTable = forwardRef<HTMLDivElement, ResponsiveTableProps>(
  (props, ref) => {
    const { isLayoutDesktop } = useLayout();
    return (
      <>
        <Table
          {...props}
          ref={ref}
          fixed={isLayoutDesktop}
          className={props.isEmptyStateDisplayed ? fr.cx("fr-mb-0") : undefined}
        />
        {props.isEmptyStateDisplayed && <EmptyState {...props.emptyState} />}
      </>
    );
  },
);
