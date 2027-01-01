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
import { ON_MARKET_DEALS_TEXT } from "../../constants/strings";

const EMPTY = "—";
const count = (n) => (n > 0 ? n.toLocaleString("en-US") : EMPTY);

const openHouse = (l) =>
  [l.openHouseStart, l.openHouseEnd].filter(Boolean).join(" – ");

// The columns after the address: `value` sorts, `show` (default: the value)
// is what's displayed. `first` is the direction a first click sorts in.
const COLUMNS = [
  {
    label: ON_MARKET_DEALS_TEXT.price,
    value: (l) => l.price,
    show: (l) => money(l.price),
    className: "omd-imported-price",
  },
  {
    label: ON_MARKET_DEALS_TEXT.type,
    value: (l) => l.propertyType,
    className: "omd-imported-type",
  },
  { label: ON_MARKET_DEALS_TEXT.beds, value: (l) => l.beds },
  { label: ON_MARKET_DEALS_TEXT.baths, value: (l) => l.baths },
  {
    label: ON_MARKET_DEALS_TEXT.sqFt,
    value: (l) => l.sqft,
    show: (l) => count(l.sqft),
  },
  {
    label: ON_MARKET_DEALS_TEXT.lotSqFt,
    value: (l) => l.lotSqft,
    show: (l) => count(l.lotSqft),
  },
  { label: ON_MARKET_DEALS_TEXT.yearBuilt, value: (l) => l.yearBuilt },
  {
    label: ON_MARKET_DEALS_TEXT.daysOnMarket,
    value: (l) => l.daysOnMarket,
    first: "desc",
  },
  {
    label: ON_MARKET_DEALS_TEXT.sqFt2,
    value: pricePerSqft,
    show: (l) => money(pricePerSqft(l)),
  },
  {
    label: ON_MARKET_DEALS_TEXT.hoaMonth,
    value: (l) => l.hoa,
    show: (l) => money(l.hoa),
  },
  { label: ON_MARKET_DEALS_TEXT.location, value: (l) => l.location },
  { label: ON_MARKET_DEALS_TEXT.status, value: (l) => l.statusText },
  // Few homes have one: shown when any does.
  { label: ON_MARKET_DEALS_TEXT.openHouse, value: openHouse, optional: true },
  { label: ON_MARKET_DEALS_TEXT.mls, value: (l) => l.mls },
  { label: ON_MARKET_DEALS_TEXT.source, value: (l) => l.mlsSource },
];
const ADDRESS = {
  label: ON_MARKET_DEALS_TEXT.address,
  value: (l) => l.address,
};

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
        title={ON_MARKET_DEALS_TEXT.sortBy(column.label)}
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
    label: ON_MARKET_DEALS_TEXT.daysOnMarket,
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
    if (!window.confirm(ON_MARKET_DEALS_TEXT.removeFromOnMarketDeals(what)))
      return;
    onDelete(shown.map((l) => l.id));
  }

  if (loading) {
    return (
      <section className="panel omd-results">
        <YweSpinner label={ON_MARKET_DEALS_TEXT.loadingImportedHomes} />
      </section>
    );
  }
  if (!listings.length) {
    return (
      <section className="panel omd-results">
        <div className="omd-empty omd-import-empty">
          <strong>
            {inCrmCount
              ? ON_MARKET_DEALS_TEXT.allYourHomesAreInThe(label.toLowerCase())
              : ON_MARKET_DEALS_TEXT.noHomesYet(label.toLowerCase())}
          </strong>
          <ol>
            <li>{ON_MARKET_DEALS_TEXT.onRedfinSearchACityOr}</li>
            <li>{ON_MARKET_DEALS_TEXT.scrollToTheEndOfThe}</li>
            <li>{ON_MARKET_DEALS_TEXT.clickImportCsvAndChooseThe}</li>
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
          placeholder={ON_MARKET_DEALS_TEXT.searchAddressCityZipMls}
          label={ON_MARKET_DEALS_TEXT.searchHomes(label.toLowerCase())}
        />
        <div
          className="omd-price-filter"
          role="group"
          aria-label={ON_MARKET_DEALS_TEXT.priceRange}
        >
          <span>{ON_MARKET_DEALS_TEXT.price}</span>
          <CurrencyInput
            value={priceRange.min}
            onValueChange={(value) =>
              onPriceRange({ ...priceRange, min: value })
            }
            placeholder={ON_MARKET_DEALS_TEXT.min}
            aria-label={ON_MARKET_DEALS_TEXT.lowestPrice}
          />
          <span>{ON_MARKET_DEALS_TEXT.to}</span>
          <CurrencyInput
            value={priceRange.max}
            onValueChange={(value) =>
              onPriceRange({ ...priceRange, max: value })
            }
            placeholder={ON_MARKET_DEALS_TEXT.max}
            aria-label={ON_MARKET_DEALS_TEXT.highestPrice}
          />
          {priced && (
            <button
              type="button"
              className="omd-link-btn"
              onClick={() => onPriceRange(ANY_PRICE)}
            >
              {ON_MARKET_DEALS_TEXT.clear}
            </button>
          )}
        </div>
        {inCrmCount > 0 && (
          <span className="omd-hint">
            {inCrmCount} {ON_MARKET_DEALS_TEXT.inTheCrmNotShownHere}
          </span>
        )}
        {shown.length > 0 && (
          <button type="button" className="omd-link-btn" onClick={removeShown}>
            {filtered
              ? ON_MARKET_DEALS_TEXT.removeThese(shown.length)
              : ON_MARKET_DEALS_TEXT.removeAll}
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
                {pages.from}–{pages.to} {ON_MARKET_DEALS_TEXT.of} {pages.total}{" "}
                {pages.total === 1
                  ? ON_MARKET_DEALS_TEXT.home
                  : ON_MARKET_DEALS_TEXT.homes}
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
              <th>{ON_MARKET_DEALS_TEXT.link}</th>
              <th aria-label={ON_MARKET_DEALS_TEXT.actions} />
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
                    label={ON_MARKET_DEALS_TEXT.address}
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
                  <ActionCell data-label={ON_MARKET_DEALS_TEXT.link}>
                    {l.redfinUrl ? (
                      <a
                        href={l.redfinUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="leads-mls-link"
                      >
                        <ExternalLink size={12} />
                        {ON_MARKET_DEALS_TEXT.redfin}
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
                        {ON_MARKET_DEALS_TEXT.viewDetails}
                      </button>
                      <FavoriteButton
                        favorite={Boolean(favorites[l.id])}
                        onToggle={() => onToggleFavorite(l)}
                      />
                      <button
                        type="button"
                        className="leads-delete-btn"
                        aria-label={ON_MARKET_DEALS_TEXT.remove(l.street)}
                        title={ON_MARKET_DEALS_TEXT.removeThisHome}
                        onClick={() => {
                          if (
                            window.confirm(
                              ON_MARKET_DEALS_TEXT.remove2(l.address),
                            )
                          )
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
            ? ON_MARKET_DEALS_TEXT.theLowestPriceIsAboveThe
            : priced
              ? ON_MARKET_DEALS_TEXT.noHomesMatchTheseFilters
              : ON_MARKET_DEALS_TEXT.noHomesMatch(search.trim())}
        </p>
      )}
    </section>
  );
}
