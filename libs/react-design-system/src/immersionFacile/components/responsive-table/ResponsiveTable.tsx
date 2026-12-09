import { fr } from "@codegouvfr/react-dsfr";
import { Table, type TableProps } from "@codegouvfr/react-dsfr/Table";
import { forwardRef } from "react";
import { useStyles } from "tss-react/dsfr";
import { useLayout } from "../../hooks";
import { EmptyState, type EmptyStateProps } from "../empty-state";

export type ResponsiveTableProps = Omit<TableProps, "fixed"> & {
  emptyState: EmptyStateProps;
};

export const ResponsiveTable = forwardRef<HTMLDivElement, ResponsiveTableProps>(
  ({ emptyState, ...tableProps }, ref) => {
    const { isLayoutDesktop } = useLayout();
    const { cx } = useStyles();
    const isEmptyStateDisplayed = tableProps.data.length === 0;
    return (
      <>
        <Table
          {...tableProps}
          ref={ref}
          fixed={isLayoutDesktop}
          className={cx(
            tableProps.className,
            isEmptyStateDisplayed && fr.cx("fr-mb-0"),
          )}
        />
        {isEmptyStateDisplayed && <EmptyState {...emptyState} />}
      </>
    );
  },
);
