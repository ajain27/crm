import YweSpinner from "../../loader/YweSpinner";
import useMinLoading from "../../loader/useMinLoading";
import SearchBox from "../../elements/SearchBox";
import ClearFiltersButton from "../../elements/ClearFiltersButton";
import Pagination from "../../pagination/Pagination";
import { leadStateOf, paginate, pluralizeLeads } from "../leadUtils";
import DataTable from "../../elements/DataTable";
import { SelectAllCheckbox, SelectPageCheckbox } from "./LeadTableCells";

export function LeadSearchInput({ value, onChange, placeholder }) {
  return (
    <SearchBox
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onClear={() => onChange("")}
      placeholder={placeholder}
    />
  );
}

// Called / Not called filter, stored as `filters.called`.
export function LeadCallFilter({ listState }) {
  return (
    <select
      value={listState.filters.called || ""}
      onChange={(e) => listState.setFilter("called", e.target.value)}
      className="leads-filter-select"
      aria-label="Filter by called"
    >
      <option value="">Called or not</option>
      <option value="called">Called</option>
      <option value="notCalled">Not called</option>
    </select>
  );
}

// Rating filter (good / bad / not rated), stored as `filters.quality`.
export function LeadQualityFilter({ listState }) {
  return (
    <select
      value={listState.filters.quality || ""}
      onChange={(e) => listState.setFilter("quality", e.target.value)}
      className="leads-filter-select"
      aria-label="Filter by rating"
    >
      <option value="">Any rating</option>
      <option value="good">Good leads</option>
      <option value="bad">Bad leads</option>
      <option value="none">Not rated</option>
    </select>
  );
}

// State filter, stored as `filters.state`; lists only the states the
// given leads are in.
export function LeadStateFilter({ listState, leads }) {
  const states = [...new Set(leads.map(leadStateOf).filter(Boolean))].sort();
  return (
    <select
      value={listState.filters.state || ""}
      onChange={(e) => listState.setFilter("state", e.target.value)}
      className="leads-filter-select"
      aria-label="Filter by state"
    >
      <option value="">All states</option>
      {states.map((s) => (
        <option key={s} value={s}>
          {s}
        </option>
      ))}
    </select>
  );
}

export function LeadClearFilters({ listState }) {
  return (
    <ClearFiltersButton
      onClear={listState.clearFilters}
      hasActiveFilters={listState.hasActiveFilters}
      className="leads-clear-filters"
      iconSize={13}
    />
  );
}

// The panel every lead list shares: title + "X of Y leads" count with the
// list's own buttons (`actions`: Add, Import…), the search and filters,
// empty states, the table and pagination. `children` is a render
// function given the current page's leads; it returns the <thead>/<tbody>.
// Columns can be resized by dragging their header edges; widths are
// remembered under `resizeKey` (the title by default). `matchCount` is how
// many leads match when rows stand for more than one (a seller's
// properties share a row). `selectAll` ({ ids, selectedLeads, idsOfRow })
// adds the selection bar: "Select this page" (when there are more) and "Select
// all" (the card layout has no header row for it), how many are selected, and
// `selectionActions`, the buttons that act on them. While `loading`, the
// spinner shows in place of the list, with `loadingLabel`. `idsOfRow(lead)` gives
// the leads a row stands for, when it can be more than one.
export default function LeadListPanel({
  title,
  totalCount,
  filteredLeads,
  matchCount = filteredLeads.length,
  listState,
  filters,
  actions,
  selectionActions,
  statusMessage,
  loading = false,
  loadingLabel,
  noLeadsSubtitle,
  noLeadsMessage,
  noMatchMessage = "No leads match the current search.",
  revealDelay = "80ms",
  resizeKey,
  selectAll,
  children,
}) {
  const { pageItems, totalPages, page, summary } = paginate(
    filteredLeads,
    listState.page,
  );

  const showLoading = useMinLoading(loading);
  const selectedCount = selectAll?.selectedLeads.length || 0;
  const pageIds = pageItems.flatMap((l) => selectAll?.idsOfRow?.(l) ?? [l.id]);

  return (
    <section
      className="panel leads-list-panel"
      data-reveal="left"
      style={{ "--reveal-delay": revealDelay }}
    >
      <div className="panel-header leads-list-header">
        <div>
          <h2>{title}</h2>
          <p>
            {showLoading
              ? loadingLabel
              : totalCount === 0
                ? noLeadsSubtitle
                : `${matchCount} of ${totalCount} ${pluralizeLeads(totalCount)}`}
          </p>
        </div>
        {actions && <div className="leads-list-actions">{actions}</div>}
      </div>
      <div className="leads-filters">{filters}</div>
      {statusMessage && <p className="leads-sync-status">{statusMessage}</p>}

      {selectAll && totalCount > 0 && (
        <div
          className={`leads-selection-bar${selectedCount > 0 ? " is-active" : ""}`}
        >
          {totalPages > 1 && (
            <label className="leads-select-all">
              <SelectPageCheckbox ids={pageIds} listState={listState} />
              <span>Select this page ({pageIds.length})</span>
            </label>
          )}
          <label className="leads-select-all">
            <SelectAllCheckbox {...selectAll} listState={listState} />
            <span>
              Select all {selectAll.ids.length}
              {listState.hasActiveFilters ? " matching" : ""}{" "}
              {pluralizeLeads(selectAll.ids.length)}
            </span>
          </label>
          {selectedCount > 0 && (
            <span className="leads-selected-count" aria-live="polite">
              {selectedCount} selected
            </span>
          )}
          {selectionActions && (
            <div className="leads-selection-actions">{selectionActions}</div>
          )}
        </div>
      )}

      {showLoading ? (
        <YweSpinner label={loadingLabel} block />
      ) : totalCount === 0 ? (
        <div className="leads-empty">
          <p>{noLeadsMessage}</p>
        </div>
      ) : filteredLeads.length === 0 ? (
        <div className="leads-empty">
          <p>{noMatchMessage}</p>
        </div>
      ) : (
        <>
          <DataTable
            cards="wide"
            resizeKey={resizeKey || title}
            className="leads-table"
            wrapClassName="leads-table-wrap"
            wrapStyle={{ overflowX: "auto" }}
          >
            {children(pageItems)}
          </DataTable>
          <Pagination
            currentPage={page}
            totalPages={totalPages}
            setCurrentPage={listState.setPage}
          >
            <span className="pagination-summary">{summary}</span>
          </Pagination>
        </>
      )}
    </section>
  );
}
