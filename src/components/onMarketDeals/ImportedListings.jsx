import { useState } from "react";
import { ExternalLink, Trash2 } from "lucide-react";
import DataTable from "../elements/DataTable";
import TableRow from "../elements/TableRow";
import SearchBox from "../elements/SearchBox";
import CurrencyInput from "../elements/CurrencyInput";
import { AccordionHeaderCell } from "../elements/elements";
import LeadImportButton from "../leads/components/LeadImportButton";
import { ActionCell } from "../leads/components/LeadTableCells";
import { compareCells } from "../leads/countyRecords/countyRecordsCsv";
import Pagination from "../pagination/Pagination";
import { usePagination } from "../pagination/usePagination";
import YweSpinner from "../loader/YweSpinner";
import FavoriteButton from "./FavoriteButton";
import { matchesSearch, money, pricePerSqft } from "./marketDeals";

const EMPTY = "—";
const count = (n) => (n > 0 ? n.toLocaleString("en-US") : EMPTY);

const openHouse = (l) =>
  [l.openHouseStart, l.openHouseEnd].filter(Boolean).join(" – ");

// The columns after the address: `value` sorts, `show` (default: the value)
// is what's displayed. `first` is the direction a first click sorts in.
const COLUMNS = [
  {
    label: "Price",
    value: (l) => l.price,
    show: (l) => money(l.price),
    className: "omd-imported-price",
  },
  {
    label: "Type",
    value: (l) => l.propertyType,
    className: "omd-imported-type",
  },
  { label: "Beds", value: (l) => l.beds },
  { label: "Baths", value: (l) => l.baths },
  { label: "Sq Ft", value: (l) => l.sqft, show: (l) => count(l.sqft) },
  {
    label: "Lot Sq Ft",
    value: (l) => l.lotSqft,
    show: (l) => count(l.lotSqft),
  },
  { label: "Year Built", value: (l) => l.yearBuilt },
  { label: "Days on Market", value: (l) => l.daysOnMarket, first: "desc" },
  {
    label: "$/Sq Ft",
    value: pricePerSqft,
    show: (l) => money(pricePerSqft(l)),
  },
  { label: "HOA/Month", value: (l) => l.hoa, show: (l) => money(l.hoa) },
  { label: "Location", value: (l) => l.location },
  { label: "Status", value: (l) => l.statusText },
  // Few homes have one: shown when any does.
  { label: "Open House", value: openHouse, optional: true },
  { label: "MLS #", value: (l) => l.mls },
  { label: "Source", value: (l) => l.mlsSource },
];
const ADDRESS = { label: "Address", value: (l) => l.address };

const ANY_PRICE = { min: "", max: "" };
const amount = (text) => Number(String(text || "").replace(/[^\d.]/g, "")) || 0;

const cellText = (column, l) =>
  column.show ? column.show(l) : (column.value(l) ?? "") || EMPTY;

function SortHeader({ column, sort, onSort, ...props }) {
  const direction = sort.label === column.label ? sort.direction : null;
  return (
    <th
      aria-sort={
        direction ? (direction === "asc" ? "ascending" : "descending") : "none"
      }
      {...props}
    >
      <button
        type="button"
        className={`sort-header${direction ? " active" : ""}`}
        onClick={() => onSort(column)}
        title={`Sort by ${column.label}`}
      >
        {column.label}
        <span className="sort-indicator" aria-hidden="true">
          {direction === "asc" ? "▲" : direction === "desc" ? "▼" : ""}
        </span>
      </button>
    </th>
  );
}

// One tab of homes imported from Redfin (`label`: Single Family or Multi
// Family). Clicking a row opens the home's window (`onOpen`). `priceRange`
// ({ min, max } as typed) narrows the homes; `inCrmCount` more were added to
// the CRM and aren't in `listings`.
export default function ImportedListings({
  label,
  listings,
  inCrmCount = 0,
  priceRange = ANY_PRICE,
  onPriceRange,
  loading,
  favorites,
  onToggleFavorite,
  onOpen,
  onDelete,
  onImport,
}) {
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState({
    label: "Days on Market",
    direction: "desc",
  });

  const columns = COLUMNS.filter(
    (c) => !c.optional || listings.some((l) => c.value(l)),
  );
  const sortColumn =
    [ADDRESS, ...COLUMNS].find((c) => c.label === sort.label) || ADDRESS;
  const min = amount(priceRange.min);
  const max = amount(priceRange.max);
  const priced = min > 0 || max > 0;
  const backwards = max > 0 && min > max;
  const filtered = priced || Boolean(search.trim());
  const shown = listings
    .filter(
      (l) =>
        matchesSearch(l, search) &&
        (!priced ||
          (l.price > 0 && l.price >= min && (!max || l.price <= max))),
    )
    .sort((a, b) =>
      compareCells(sortColumn.value(a), sortColumn.value(b), sort.direction),
    );
  const pages = usePagination(shown, { resetOn: [search, sort, min, max] });

  function handleSort(column) {
    setSort((prev) => ({
      label: column.label,
      direction:
        prev.label !== column.label
          ? column.first || "asc"
          : prev.direction === "asc"
            ? "desc"
            : "asc",
    }));
  }

  function removeShown() {
    const what = `${shown.length} ${label.toLowerCase()} ${shown.length === 1 ? "home" : "homes"}`;
    if (!window.confirm(`Remove ${what} from On Market Deals?`)) return;
    onDelete(shown.map((l) => l.id));
  }

  if (loading) {
    return (
      <section className="panel omd-results">
        <YweSpinner label="Loading imported homes…" />
      </section>
    );
  }
  if (!listings.length) {
    return (
      <section className="panel omd-results">
        <div className="omd-empty omd-import-empty">
          <strong>
            {inCrmCount
              ? `All your ${label.toLowerCase()} homes are in the CRM`
              : `No ${label.toLowerCase()} homes yet`}
          </strong>
          <ol>
            <li>On Redfin, search a city or ZIP.</li>
            <li>Scroll to the end of the results and click Download All.</li>
            <li>Click Import CSV and choose the downloaded file.</li>
          </ol>
          <LeadImportButton onImport={onImport} />
        </div>
      </section>
    );
  }
  return (
    <section className="panel omd-results">
      <div className="omd-toolbar">
        <SearchBox
          className="omd-search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onClear={() => setSearch("")}
          placeholder="Search address, city, ZIP, MLS#…"
          label={`Search ${label.toLowerCase()} homes`}
        />
        <div className="omd-price-filter" role="group" aria-label="Price range">
          <span>Price</span>
          <CurrencyInput
            value={priceRange.min}
            onValueChange={(value) =>
              onPriceRange({ ...priceRange, min: value })
            }
            placeholder="Min"
            aria-label="Lowest price"
          />
          <span>to</span>
          <CurrencyInput
            value={priceRange.max}
            onValueChange={(value) =>
              onPriceRange({ ...priceRange, max: value })
            }
            placeholder="Max"
            aria-label="Highest price"
          />
          {priced && (
            <button
              type="button"
              className="omd-link-btn"
              onClick={() => onPriceRange(ANY_PRICE)}
            >
              Clear
            </button>
          )}
        </div>
        {inCrmCount > 0 && (
          <span className="omd-hint">
            {inCrmCount} in the CRM, not shown here
          </span>
        )}
        {shown.length > 0 && (
          <button type="button" className="omd-link-btn" onClick={removeShown}>
            {filtered ? `Remove these ${shown.length}` : "Remove all"}
          </button>
        )}
      </div>
      {shown.length ? (
        <DataTable
          cards="wide"
          resizeKey="omd-imported"
          className="omd-imported-table"
          footer={
            <Pagination
              currentPage={pages.page}
              totalPages={pages.totalPages}
              setCurrentPage={pages.setPage}
            >
              <span className="table-footer-count">
                {pages.from}–{pages.to} of {pages.total}{" "}
                {pages.total === 1 ? "home" : "homes"}
              </span>
            </Pagination>
          }
        >
          <thead>
            <TableRow>
              <SortHeader
                column={ADDRESS}
                sort={sort}
                onSort={handleSort}
                data-column="keep"
              />
              {columns.map((c) => (
                <SortHeader
                  key={c.label}
                  column={c}
                  sort={sort}
                  onSort={handleSort}
                />
              ))}
              <th>Link</th>
              <th aria-label="Actions" />
            </TableRow>
          </thead>
          <tbody>
            {pages.pageItems.map((l) => {
              const area = [l.city, [l.state, l.zip].filter(Boolean).join(" ")]
                .filter(Boolean)
                .join(", ");
              return (
                <TableRow
                  key={l.id}
                  className="clickable-row"
                  onClick={() => onOpen(l)}
                >
                  <AccordionHeaderCell
                    id={l.id}
                    label="Address"
                    value={
                      <span className="omd-address">
                        <strong>{l.street}</strong>
                        <span className="omd-muted">{area}</span>
                      </span>
                    }
                    card={{
                      title: l.street,
                      subtitle: area,
                      aside: money(l.price),
                    }}
                  />
                  {columns.map((c) => (
                    <td
                      key={c.label}
                      data-label={c.label}
                      className={c.className}
                    >
                      {cellText(c, l)}
                    </td>
                  ))}
                  <ActionCell data-label="Link">
                    {l.redfinUrl ? (
                      <a
                        href={l.redfinUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="leads-mls-link"
                      >
                        <ExternalLink size={12} />
                        Redfin
                      </a>
                    ) : (
                      EMPTY
                    )}
                  </ActionCell>
                  <ActionCell className="acc-col-action-mobile" guardWholeCell>
                    <span className="omd-imported-actions">
                      <button
                        type="button"
                        className="omd-open-btn omd-imported-open"
                        onClick={() => onOpen(l)}
                      >
                        View details
                      </button>
                      <FavoriteButton
                        favorite={Boolean(favorites[l.id])}
                        onToggle={() => onToggleFavorite(l)}
                      />
                      <button
                        type="button"
                        className="leads-delete-btn"
                        aria-label={`Remove ${l.street}`}
                        title="Remove this home"
                        onClick={() => {
                          if (window.confirm(`Remove ${l.address}?`))
                            onDelete([l.id]);
                        }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </span>
                  </ActionCell>
                </TableRow>
              );
            })}
          </tbody>
        </DataTable>
      ) : (
        <p className="omd-empty">
          {backwards
            ? "The lowest price is above the highest."
            : priced
              ? "No homes match these filters."
              : `No homes match "${search.trim()}".`}
        </p>
      )}
    </section>
  );
}
