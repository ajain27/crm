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
import { listingRecordId } from "../museAnalysis/museRecordIds";
import AnalysisPill from "../museAnalysis/AnalysisPill";
import { ListingUnreadBadge } from "../sms/UnreadSmsBadge";
import AgentHeading from "./AgentHeading";
import { clubByAgent, clubsOnPage } from "./agentContact";
import CallBadge from "./CallBadge";
import { dueFirst } from "./listingCalls";
import { matchesSearch, money } from "./marketDeals";
import { useListingCounties } from "../../hooks/useListingCounties";
import { ON_MARKET_DEALS_TEXT } from "../../constants/strings";

const EMPTY = "—";

const openHouse = (l) =>
  [l.openHouseStart, l.openHouseEnd].filter(Boolean).join(" – ");

// The columns after the address: `value` sorts, `show` (default: the value)
// is what's displayed. The home's window has the rest (size, lot, year
// built, $/sq ft, HOA, location). `first` is the direction a first click sorts in.
const COLUMNS = [
  // How the last call about it went (see listingCalls.js).
  {
    label: ON_MARKET_DEALS_TEXT.callResult,
    value: (l) => l.callResult,
    show: (l) => (l.callBadge ? <CallBadge badge={l.callBadge} /> : EMPTY),
    optional: true,
  },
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
    label: ON_MARKET_DEALS_TEXT.daysOnMarket,
    value: (l) => l.daysOnMarket,
    first: "desc",
  },
  // Worked out from the home's coordinates, once the county map has loaded.
  {
    label: ON_MARKET_DEALS_TEXT.county,
    value: (l) => l.county,
    optional: true,
  },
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

// Counties in different states share names, so the filter names the state.
const UNKNOWN_COUNTY = "unknown";
const countyKey = (l) =>
  l.county ? [l.county, l.state].filter(Boolean).join(", ") : UNKNOWN_COUNTY;

// The counties the homes are in, A to Z, the unknown ones last:
// [{ value, label, count }].
function countyOptions(listings) {
  const counts = new Map();
  listings.forEach((l) => {
    const key = countyKey(l);
    counts.set(key, (counts.get(key) || 0) + 1);
  });
  return [...counts]
    .map(([value, total]) => ({
      value,
      label:
        value === UNKNOWN_COUNTY ? ON_MARKET_DEALS_TEXT.countyNotKnown : value,
      count: total,
    }))
    .sort(
      (a, b) =>
        (a.value === UNKNOWN_COUNTY) - (b.value === UNKNOWN_COUNTY) ||
        a.label.localeCompare(b.label),
    );
}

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
// ({ min, max } as typed) and `county` ("Wayne, MI") narrow the homes; `inCrmCount` more were added to
// the CRM and aren't in `listings`.
export default function ImportedListings({
  label,
  listings: homes,
  inCrmCount = 0,
  priceRange = ANY_PRICE,
  onPriceRange,
  county = "",
  onCounty,
  loading,
  favorites,
  onToggleFavorite,
  onOpen,
  onDelete,
  onImport,
}) {
  const { listings, ready: countiesReady } = useListingCounties(homes);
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
  const counties = countiesReady ? countyOptions(listings) : [];
  // A remembered county none of the homes is in any more doesn't filter.
  const activeCounty = counties.some((c) => c.value === county) ? county : "";
  const filtered = priced || Boolean(activeCounty) || Boolean(search.trim());
  const found = listings.filter((l) => matchesSearch(l, search));
  const inOrder = found
    .filter(
      (l) =>
        (!activeCounty || countyKey(l) === activeCounty) &&
        (!priced ||
          (l.price > 0 && l.price >= min && (!max || l.price <= max))),
    )
    .sort((a, b) =>
      compareCells(sortColumn.value(a), sortColumn.value(b), sort.direction),
    );
  // Follow-ups due come first, however it's sorted, and an agent's homes stay
  // together.
  const clubs = clubByAgent(dueFirst(inOrder));
  const shown = clubs.flatMap((club) => club.homes);
  const dueHidden =
    listings.filter((l) => l.followUpDue).length -
    shown.filter((l) => l.followUpDue).length;
  const pages = usePagination(shown, {
    resetOn: [search, sort, min, max, activeCounty],
  });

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
        {counties.length > 0 && (
          <label className="omd-county-filter">
            {ON_MARKET_DEALS_TEXT.county}
            <select
              aria-label={ON_MARKET_DEALS_TEXT.filterByCounty}
              value={activeCounty}
              onChange={(e) => onCounty(e.target.value)}
            >
              <option value="">{ON_MARKET_DEALS_TEXT.allCounties}</option>
              {counties.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label} ({c.count})
                </option>
              ))}
            </select>
          </label>
        )}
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
        {dueHidden > 0 && (
          <span className="omd-hint" role="status">
            {ON_MARKET_DEALS_TEXT.followUpsHidden(dueHidden)}
          </span>
        )}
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
          {clubsOnPage(clubs, pages.pageItems).map(
            ({ agent, total, homes }) => (
              <tbody
                key={homes[0].id}
                className={agent ? "omd-agent-club" : undefined}
              >
                {agent && (
                  <tr className="omd-agent-row">
                    <td colSpan={columns.length + 3}>
                      <AgentHeading name={agent} count={total} />
                    </td>
                  </tr>
                )}
                {homes.map((l) => {
                  const area = [
                    l.city,
                    [l.state, l.zip].filter(Boolean).join(" "),
                  ]
                    .filter(Boolean)
                    .join(", ");
                  return (
                    <TableRow
                      key={l.id}
                      className={`clickable-row${l.followUpDue ? " is-follow-up-due" : ""}`}
                      onClick={() => onOpen(l)}
                    >
                      <AccordionHeaderCell
                        id={l.id}
                        label={ON_MARKET_DEALS_TEXT.address}
                        value={
                          <span className="omd-address">
                            <strong>{l.street}</strong>
                            <span className="omd-muted">{area}</span>
                            <AnalysisPill
                              records={[
                                {
                                  id: listingRecordId(l.id),
                                  address: l.address,
                                },
                              ]}
                            />
                            <ListingUnreadBadge address={l.address} />
                          </span>
                        }
                        card={{
                          title: (
                            <>
                              {l.street}
                              <AnalysisPill
                                records={[
                                  {
                                    id: listingRecordId(l.id),
                                    address: l.address,
                                  },
                                ]}
                              />
                              <ListingUnreadBadge address={l.address} />
                            </>
                          ),
                          // On phones the badge goes under the address, else
                          // beside the price (see .omd-row-badge in the CSS).
                          subtitle: (
                            <>
                              {area}
                              <span className="omd-row-badge omd-row-badge--phone">
                                <CallBadge badge={l.callBadge} />
                              </span>
                            </>
                          ),
                          aside: (
                            <span className="omd-row-aside">
                              <span className="omd-row-badge">
                                <CallBadge badge={l.callBadge} />
                              </span>
                              <strong>{money(l.price)}</strong>
                            </span>
                          ),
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
                      <ActionCell
                        className="acc-col-action-mobile"
                        guardWholeCell
                      >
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
            ),
          )}
        </DataTable>
      ) : (
        <p className="omd-empty">
          {backwards
            ? ON_MARKET_DEALS_TEXT.theLowestPriceIsAboveThe
            : priced || activeCounty
              ? ON_MARKET_DEALS_TEXT.noHomesMatchTheseFilters
              : ON_MARKET_DEALS_TEXT.noHomesMatch(search.trim())}
          {!backwards && search.trim() && found.length > 0 && (
            <>
              {" "}
              {ON_MARKET_DEALS_TEXT.hiddenByFilters(
                found.length,
                search.trim(),
              )}{" "}
              <button
                type="button"
                className="omd-link-btn"
                onClick={() => {
                  onPriceRange(ANY_PRICE);
                  onCounty("");
                }}
              >
                {ON_MARKET_DEALS_TEXT.showThem}
              </button>
            </>
          )}
          {!backwards && search.trim() && !found.length && (
            <>
              <br />
              {ON_MARKET_DEALS_TEXT.agentsKnownOnceOpened}
            </>
          )}
        </p>
      )}
    </section>
  );
}
