import { fr } from "@codegouvfr/react-dsfr";
import { Button, type ButtonProps } from "@codegouvfr/react-dsfr/Button";
import { Input } from "@codegouvfr/react-dsfr/Input";
import {
  Pagination,
  type PaginationProps,
} from "@codegouvfr/react-dsfr/Pagination";
import { SegmentedControl } from "@codegouvfr/react-dsfr/SegmentedControl";
import type { TableProps } from "@codegouvfr/react-dsfr/Table";
import {
  type ReactNode,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useStyles } from "tss-react/dsfr";
import { useDebounce, useLayout, useScrollTo } from "../../hooks";
import { BorderedSection } from "../bordered-section";
import { EmptyState, type EmptyStateProps } from "../empty-state";
import { Loader } from "../loader";
import { ResponsiveTable } from "../responsive-table";
import { RichDropdown, type RichDropdownProps } from "../rich-dropdown";
import {
  SortableTableHeader,
  type TableSortDirection,
} from "../sortable-table-header";
import Styles from "./RichTable.styles";

type ViewMode = "grid" | "table";

export type RichTableSortDirection = TableSortDirection;

export type GridItemProps = {
  badge?: ReactNode;
  id: string;
  title: string;
  subTitle?: string;
  content: ReactNode;
  footerLeftNode?: string;
  cta: ButtonProps;
};

export type RichTableHeader = {
  content: ReactNode;
  sort?: {
    direction: RichTableSortDirection;
    onClick: () => void;
  };
};

type EmptyStateMessage = Omit<EmptyStateProps, "button">;

export type RichTableProps = {
  headers: RichTableHeader[];
  tableData: TableProps["data"];
  dropdownFilters?: {
    items: RichDropdownProps[];
    onSubmit: () => void;
    onReset?: () => void;
  };
  searchBar?: {
    label: string;
    placeholder: string;
    hintText?: string;
    clearSearchButtonId: string;
    onSubmit: (value: string) => void;
  };
  pagination?: PaginationProps;
  isLoading: boolean;
  label: string;
  emptyStateMessage: EmptyStateMessage;
  resetFiltersButtonLabel: string;
  className?: string;
} & (
  | {
      hasViewSwitch: true;
      gridData: GridItemProps[];
    }
  | {
      hasViewSwitch: false;
      gridData?: never;
    }
);

export const RichTable = ({
  headers,
  tableData,
  gridData,
  emptyStateMessage,
  resetFiltersButtonLabel,
  dropdownFilters,
  searchBar,
  pagination,
  isLoading,
  hasViewSwitch,
  label,
  className,
}: RichTableProps) => {
  const { cx } = useStyles();
  const { isLayoutDesktop } = useLayout();
  const [selectedViewMode, setSelectedViewMode] = useState<ViewMode>(
    isLayoutDesktop ? "table" : "grid",
  );
  const [searchValue, setSearchValue] = useState("");
  const debouncedSearchValue = useDebounce(searchValue, 500);
  const searchBarOnSubmitRef = useRef(searchBar?.onSubmit);
  searchBarOnSubmitRef.current = searchBar?.onSubmit;
  const tableRef = useRef<HTMLDivElement>(null);
  const headersWithControls = headers.map((header) => {
    if (!header.sort) {
      return header.content;
    }

    return (
      <SortableTableHeader
        key={header.content?.toString()}
        content={header.content}
        direction={header.sort.direction}
        onClick={header.sort.onClick}
      />
    );
  });

  const isTableViewDisplayed = !hasViewSwitch || selectedViewMode === "table";
  const displayedItemsCount = isTableViewDisplayed
    ? tableData.length
    : (gridData?.length ?? 0);
  const isEmptyStateDisplayed = !isLoading && displayedItemsCount === 0;
  const emptyState: EmptyStateProps = {
    ...emptyStateMessage,
    button:
      debouncedSearchValue || dropdownFilters?.onReset
        ? {
            id: searchBar?.clearSearchButtonId,
            iconId: "fr-icon-refresh-line",
            children: resetFiltersButtonLabel,
            onClick: () => {
              setSearchValue("");
              dropdownFilters?.onReset?.();
            },
          }
        : undefined,
  };

  const rootId = useId();

  useScrollTo(pagination?.defaultPage ?? 1, rootId);

  useLayoutEffect(() => {
    if (selectedViewMode !== "table") return;
    tableRef.current?.querySelectorAll("th").forEach((th, index) => {
      const header = headers?.[index];
      th.classList.toggle(
        "has-date-text",
        typeof header?.content === "string" && header.content.includes("Date"),
      );
    });
  }, [headers, selectedViewMode]);

  useEffect(() => {
    searchBarOnSubmitRef.current?.(debouncedSearchValue);
  }, [debouncedSearchValue]);

  useEffect(() => {
    setSelectedViewMode(isLayoutDesktop ? "table" : "grid");
  }, [isLayoutDesktop]);

  return (
    <section
      id={rootId}
      role="tabpanel"
      aria-label={label}
      className={cx(Styles.root, className)}
    >
      {isLoading && <Loader />}
      <header className={cx(Styles.header)}>
        {searchBar && (
          <form
            onSubmit={(event: React.FormEvent<HTMLFormElement>) => {
              event.preventDefault();
              const formData = new FormData(event.currentTarget);
              const query = formData.get("search");
              if (query && typeof query === "string") {
                searchBar.onSubmit(query);
              }
            }}
            className={fr.cx("fr-grid-row", "fr-search-bar")}
          >
            <div className={fr.cx("fr-col-lg-7")}>
              <Input
                label={searchBar.label}
                nativeInputProps={{
                  placeholder: searchBar.placeholder,
                  role: "search",
                  name: "search",
                  value: searchValue,
                  onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
                    setSearchValue(event.target.value);
                  },
                }}
                className={fr.cx("fr-mb-0")}
              />
              {searchBar.hintText && (
                <span className={fr.cx("fr-hint-text", "fr-mt-1w")}>
                  {searchBar.hintText}
                </span>
              )}
            </div>
            <Button type="submit">Rechercher</Button>
          </form>
        )}
        {(dropdownFilters || hasViewSwitch) && (
          <div className={cx(Styles.tools)}>
            {dropdownFilters && (
              <form
                onSubmit={(event: React.FormEvent<HTMLFormElement>) => {
                  event.preventDefault();
                  dropdownFilters.onSubmit();
                }}
                className={cx(Styles.dropdowns)}
              >
                {dropdownFilters?.items.map((dropdownFilter) => (
                  <RichDropdown
                    {...dropdownFilter}
                    as="Tag"
                    key={dropdownFilter.id}
                  />
                ))}
              </form>
            )}
            {hasViewSwitch && (
              <SegmentedControl
                hideLegend
                small
                segments={[
                  {
                    label: "Tableau",
                    iconId: "fr-icon-table-line",
                    nativeInputProps: {
                      checked: selectedViewMode === "table",
                      value: "table",
                      onChange: () => setSelectedViewMode("table"),
                    },
                  },
                  {
                    label: "Grille",
                    iconId: "fr-icon-grid-line",
                    nativeInputProps: {
                      checked: selectedViewMode === "grid",
                      value: "grid",
                      onChange: () => setSelectedViewMode("grid"),
                    },
                  },
                ]}
              />
            )}
          </div>
        )}
      </header>
      {isTableViewDisplayed && (
        <ResponsiveTable
          ref={tableRef}
          headers={headersWithControls}
          data={tableData}
          bordered={false}
          isEmptyStateDisplayed={isEmptyStateDisplayed}
          emptyState={emptyState}
        />
      )}
      {!isEmptyStateDisplayed && hasViewSwitch && !isTableViewDisplayed && (
        <div
          className={fr.cx(
            "fr-grid-row",
            "fr-grid-row--gutters",
            "fr-mt-1w",
            "fr-mb-2w",
          )}
        >
          {gridData.map((gridItem) => (
            <div
              key={gridItem.id}
              className={fr.cx("fr-col-12", "fr-col-lg-4")}
            >
              <BorderedSection className={cx(Styles.card)}>
                <div>
                  {gridItem.badge}
                  <h3 className={fr.cx("fr-h6", "fr-mb-0")}>
                    {gridItem.title}
                  </h3>
                  <span className={fr.cx("fr-text--xs")}>
                    {gridItem.subTitle}
                  </span>
                  <div>{gridItem.content}</div>
                </div>
                <footer>
                  <hr className={fr.cx("fr-hr", "fr-mt-2w", "fr-pb-2w")} />
                  <div className={fr.cx("fr-grid-row")}>
                    {gridItem.footerLeftNode && (
                      <span className={fr.cx("fr-hint-text")}>
                        {gridItem.footerLeftNode}
                      </span>
                    )}
                    <Button
                      className={fr.cx("fr-ml-auto")}
                      size="small"
                      priority="secondary"
                      {...gridItem.cta}
                    />
                  </div>
                </footer>
              </BorderedSection>
            </div>
          ))}
        </div>
      )}
      {isEmptyStateDisplayed && hasViewSwitch && !isTableViewDisplayed && (
        <div className={fr.cx("fr-mt-2w", "fr-mb-2w")}>
          <EmptyState {...emptyState} />
        </div>
      )}
      {!isEmptyStateDisplayed && pagination && <Pagination {...pagination} />}
    </section>
  );
};
