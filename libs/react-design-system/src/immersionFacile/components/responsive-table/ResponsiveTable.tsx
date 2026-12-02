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
  ({ isEmptyStateDisplayed, emptyState, ...tableProps }, ref) => {
    const { isLayoutDesktop } = useLayout();
    return (
      <>
        <Table
          {...tableProps}
          ref={ref}
          fixed={isLayoutDesktop}
          className={isEmptyStateDisplayed ? fr.cx("fr-mb-0") : undefined}
        />
        {isEmptyStateDisplayed && <EmptyState {...emptyState} />}
      </>
    );
  },
);
