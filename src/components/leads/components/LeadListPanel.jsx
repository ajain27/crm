import SearchBox from "../../elements/SearchBox";
import ClearFiltersButton from "../../elements/ClearFiltersButton";
import Pagination from "../../pagination/Pagination";
import { leadStateOf, paginate, pluralizeLeads } from "../leadUtils";
import AccordionTable from "../../elements/AccordionTable";
import { SelectAllCheckbox } from "./LeadTableCells";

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

// The panel every lead list shares: title + "X of Y leads" count, a filter
// bar, empty states, the table and pagination. `children` is a render
// function given the current page's leads; it returns the <thead>/<tbody>.
// Columns can be resized by dragging their header edges; widths are
// remembered under `resizeKey` (the title by default). `matchCount` is how
// many leads match when rows stand for more than one (a seller's
// properties share a row). `selectAll` ({ ids, selectedLeads }) adds the
// "Select all" line, which the card layout needs since it has no header row.
export default function LeadListPanel({
  title,
  totalCount,
  filteredLeads,
  matchCount = filteredLeads.length,
  listState,
  filters,
  statusMessage,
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
            {totalCount === 0
              ? noLeadsSubtitle
              : `${matchCount} of ${totalCount} ${pluralizeLeads(totalCount)}`}
          </p>
        </div>
        <div className="leads-filters">{filters}</div>
      </div>
      {statusMessage && <p className="leads-sync-status">{statusMessage}</p>}

      {totalCount === 0 ? (
        <div className="leads-empty">
          <p>{noLeadsMessage}</p>
        </div>
      ) : filteredLeads.length === 0 ? (
        <div className="leads-empty">
          <p>{noMatchMessage}</p>
        </div>
      ) : (
        <>
          {selectAll && (
            <div className="leads-select-all">
              <label>
                <SelectAllCheckbox {...selectAll} listState={listState} />
                Select all {selectAll.ids.length}
                {listState.hasActiveFilters ? " matching" : ""}{" "}
                {pluralizeLeads(selectAll.ids.length)}
              </label>
              {selectAll.selectedLeads.length > 0 && (
                <span>{selectAll.selectedLeads.length} selected</span>
              )}
            </div>
          )}
          <AccordionTable
            wide
            resizeKey={resizeKey || title}
            className="compact-table leads-table"
            wrapClassName="leads-table-wrap"
            wrapStyle={{ overflowX: "auto" }}
          >
            {children(pageItems)}
          </AccordionTable>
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
