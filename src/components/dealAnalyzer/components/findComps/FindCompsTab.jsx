import TableRow from "../../../elements/TableRow";
import { useRef, useState } from "react";
import { ExternalLink, Search, MapPin, Trash2 } from "lucide-react";
import Pagination from "../../../pagination/Pagination";
import { useAddressAutocomplete } from "../../../../hooks/useAddressAutocomplete";
import RunCompsModal from "../../../crm/components/data/comps/RunCompsModal";
import { zillowUrl } from "../../../leads/leadUtils";
import { StreetViewButton } from "../../../elements/StreetView";
import SubjectAdjuster from "./SubjectAdjuster";
import {
  compsCriteriaText,
  compsStatsText,
} from "../../../crm/components/data/comps/compsNote";
import ResizableTable from "../../../elements/ResizableTable";
import {
  PriceHistory,
  PropertyHistory,
} from "../../../propertyHistory/PropertyHistoryViews";
import { historyToSave } from "../../../propertyHistory/propertyHistory";
import TabReport from "../pdfExport/TabReport";
import { DEAL_ANALYZER_TEXT } from "../../../../constants/strings";

// v5: comps found by Muse. Searches saved under older keys (the app's own
// search) are no longer read.
const CACHE_KEY = "findComps_cache_v5";
const MAX_CACHE = 100;
const COMPS_PER_PAGE = 5;
const MAX_SUGGESTIONS = 8;

// Strip the API response down to only the fields rendered in the UI so each
// cache entry stays small and 50 results fit comfortably within localStorage's
// 5 MB quota. Storing the raw API payload (with extra metadata on every comp)
// caused silent quota failures that wiped the cache on each write.
function slimResult(data) {
  const sp = data.subjectProperty;
  return {
    price: data.price,
    rentEstimate: data.rentEstimate,
    valueEstimate: data.valueEstimate,
    valueEstimates: data.valueEstimates,
    summary: data.summary,
    criteria: data.criteria,
    location: data.location,
    subjectSources: data.subjectSources,
    adjusted: data.adjusted,
    stats: data.stats,
    method: data.method,
    lot: data.lot,
    museRequestId: data.museRequestId,
    listingUrls: data.listingUrls,
    history: data.history,
    subjectProperty: sp
      ? {
          formattedAddress: sp.formattedAddress,
          propertyType: sp.propertyType,
          bedrooms: sp.bedrooms,
          bathrooms: sp.bathrooms,
          squareFootage: sp.squareFootage,
          lotSqft: sp.lotSqft,
          yearBuilt: sp.yearBuilt,
          annualTax: sp.annualTax,
        }
      : undefined,
    comparables: (data.comparables ?? []).map((c) => ({
      id: c.id,
      formattedAddress: c.formattedAddress,
      status: c.status,
      price: c.price,
      bedrooms: c.bedrooms,
      bathrooms: c.bathrooms,
      squareFootage: c.squareFootage,
      lotSqft: c.lotSqft,
      soldDate: c.soldDate,
      distance: c.distance,
      yearBuilt: c.yearBuilt,
      differs: c.differs,
      lat: c.lat,
      lng: c.lng,
      url: c.url,
      source: c.source,
    })),
  };
}

// Muse's comps (see api/_lib/museComps.js) → the shape this tab shows (and caches).
export function toFindCompsResult(api, address) {
  const p = api.property || {};
  return {
    price: api.arvEstimate,
    rentEstimate: api.rentEstimate ?? p.rentEstimate,
    valueEstimate: api.valueEstimates?.average,
    valueEstimates: api.valueEstimates,
    summary: api.summary,
    criteria: api.criteria,
    location: api.location,
    subjectSources: api.subjectSources,
    adjusted: api.adjusted,
    stats: api.stats,
    method: api.method,
    lot: api.lot,
    museRequestId: api.museRequestId,
    listingUrls: api.listingUrls,
    history: historyToSave(api.history),
    subjectProperty: {
      formattedAddress: api.address || address,
      propertyType: p.propertyType,
      bedrooms: p.beds,
      bathrooms: p.baths,
      squareFootage: p.sqft,
      lotSqft: p.lotSqft,
      yearBuilt: p.yearBuilt,
      annualTax: p.annualTax,
    },
    comparables: (api.topComps || []).map((c, i) => ({
      id: `${i}-${c.address}`,
      formattedAddress: c.address,
      // "Sold", "Pending" or "Active", with the date it did.
      status: (c.status || "sold").replace(/^./, (l) => l.toUpperCase()),
      price: c.price,
      bedrooms: c.beds,
      bathrooms: c.baths,
      squareFootage: c.sqft,
      lotSqft: c.lotSqft,
      soldDate: c.soldDate || c.statusDate,
      distance: c.distance,
      yearBuilt: c.yearBuilt,
      differs: c.differs,
      lat: c.lat,
      lng: c.lng,
      url: c.url,
      source: c.source,
    })),
  };
}

const LISTING_SITES = [
  ["zillow", DEAL_ANALYZER_TEXT.zillow],
  ["redfin", DEAL_ANALYZER_TEXT.redfin],
  ["realtor", DEAL_ANALYZER_TEXT.realtorCom],
];

function loadCache() {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY)) || [];
  } catch {
    return [];
  }
}

function readCache() {
  return loadCache();
}

function writeCache(searchAddress, data) {
  const slim = slimResult(data);
  const prev = loadCache();
  const filtered = prev.filter(
    (e) => e.address.toLowerCase() !== searchAddress.toLowerCase(),
  );
  const next = [
    {
      address: searchAddress,
      result: slim,
      searchedAt: new Date().toISOString(),
    },
    ...filtered,
  ].slice(0, MAX_CACHE);
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(next));
  } catch {
    // Quota still exceeded even after slimming — evict the oldest half and retry.
    try {
      localStorage.setItem(
        CACHE_KEY,
        JSON.stringify(next.slice(0, Math.ceil(MAX_CACHE / 2))),
      );
    } catch {}
  }
  return next;
}

function deleteFromCache(searchAddress) {
  const next = loadCache().filter(
    (e) => e.address.toLowerCase() !== searchAddress.toLowerCase(),
  );
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(next));
  } catch {}
}

const fmt = (n) => (n != null ? `$${Math.round(n).toLocaleString()}` : "—");

// "3 bd · 2 ba · 1,450 sq ft · built 1962" — whichever facts it has.
function factsText(p) {
  return [
    p.bedrooms != null && `${p.bedrooms} bd`,
    p.bathrooms != null && `${p.bathrooms} ba`,
    p.squareFootage && `${p.squareFootage.toLocaleString()} sq ft`,
    p.lotSqft && `${p.lotSqft.toLocaleString()} sq ft lot`,
    p.yearBuilt && `built ${p.yearBuilt}`,
  ]
    .filter(Boolean)
    .join(" · ");
}

// The Generate Report props (see TabReport) for a comps search: the
// subject, its ARV and estimates, and every comp (not just this page's).
export function compsReportProps(result, subject, address) {
  const comps = result.comparables || [];
  return {
    filename: "comps-report",
    tagline: DEAL_ANALYZER_TEXT.comparableSalesReport,
    verdict: {
      label: result.lot
        ? DEAL_ANALYZER_TEXT.lotValue
        : DEAL_ANALYZER_TEXT.estimatedArv,
      value: fmt(result.price),
      positive: result.price > 0,
    },
    sections: [
      {
        title: DEAL_ANALYZER_TEXT.property,
        rows: [
          {
            label: DEAL_ANALYZER_TEXT.address,
            value: subject?.formattedAddress || address,
          },
          {
            label: DEAL_ANALYZER_TEXT.facts,
            value: subject ? factsText(subject) || null : null,
          },
          {
            label: DEAL_ANALYZER_TEXT.rentEstimate,
            value:
              result.rentEstimate != null
                ? `${fmt(result.rentEstimate)}/mo`
                : null,
          },
          {
            label: DEAL_ANALYZER_TEXT.onlineValueEstimate,
            value:
              result.valueEstimate != null ? fmt(result.valueEstimate) : null,
          },
        ],
      },
      {
        title: DEAL_ANALYZER_TEXT.comparableSales(comps.length),
        rows: comps.map((c, i) => ({
          label: `${i + 1}. ${c.formattedAddress}`,
          value: [
            fmt(c.price),
            [c.status, c.soldDate].filter(Boolean).join(" "),
            factsText(c),
            typeof c.distance === "number" ? `${c.distance} mi` : "",
          ]
            .filter(Boolean)
            .join(" · "),
        })),
      },
    ],
    formula: result.criteria
      ? {
          text: DEAL_ANALYZER_TEXT.rules(compsCriteriaText(result)),
          calc: compsStatsText(result),
        }
      : null,
    note: result.summary || "",
  };
}

const statusColor = (s) => {
  if (!s) return "var(--muted)";
  if (s === "Active") return "#16a34a";
  if (s === "Sold" || s === "Inactive") return "#2563eb";
  if (s === "Pending") return "#d97706";
  return "var(--muted)";
};

// The property on Zillow: its Zillow page once comps have found it,
// otherwise a Zillow search for the typed address (which lands on the
// property page when the address is a single home).
function propertyZillowUrl(address, result) {
  return (
    result?.listingUrls?.zillow ||
    zillowUrl(address) ||
    "https://www.zillow.com"
  );
}

function FindCompsTab({ tab }) {
  const [address, setAddress] = useState("");
  const [status, setStatus] = useState("idle");
  const [result, setResult] = useState(null);
  // What Muse is being asked for, while its window is open: { address,
  // facts, savedRequestId, onResult }.
  const [asking, setAsking] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  const [compsPage, setCompsPage] = useState(1);

  const addressInputRef = useRef(null);
  useAddressAutocomplete(addressInputRef, ({ formatted }) => {
    setAddress(formatted);
    setSuggestions([]);
    if (status === "done") {
      setResult(null);
      setStatus("idle");
    }
  });

  function saveToCache(searchAddress, data) {
    writeCache(searchAddress, data);
  }

  function handleDeleteSuggestion(e, entryAddress) {
    e.preventDefault();
    e.stopPropagation();
    deleteFromCache(entryAddress);
    setSuggestions((prev) => prev.filter((s) => s.address !== entryAddress));
    if (
      status === "done" &&
      address.toLowerCase() === entryAddress.toLowerCase()
    ) {
      setResult(null);
      setStatus("idle");
    }
  }

  function handleAddressChange(e) {
    const value = e.target.value;
    setAddress(value);

    // Clear any displayed result when the user edits the address
    if (status === "done") {
      setResult(null);
      setStatus("idle");
    }

    const trimmed = value.trim();
    if (!trimmed) {
      setSuggestions([]);
      return;
    }

    const q = trimmed.toLowerCase();
    const matches = readCache()
      .filter((entry) => entry.address.toLowerCase().includes(q))
      .slice(0, MAX_SUGGESTIONS);
    setSuggestions(matches);
  }

  function handleSelectSuggestion(entry) {
    setAddress(entry.address);
    setSuggestions([]);
    saveToCache(entry.address, entry.result);
    setResult(entry.result);
    setStatus("done");
    setCompsPage(1);
  }

  function handleFindComps() {
    const trimmed = address.trim();
    if (!trimmed) return;

    setSuggestions([]);

    // Check cache for exact match before asking Muse
    const cached = readCache().find(
      (entry) => entry.address.toLowerCase() === trimmed.toLowerCase(),
    );
    if (cached) {
      saveToCache(cached.address, cached.result);
      setResult(cached.result);
      setStatus("done");
      setCompsPage(1);
      return;
    }

    setAsking({
      address: trimmed,
      onResult: (api) => showResult(trimmed, toFindCompsResult(api, trimmed)),
    });
  }

  function showResult(searchAddress, data) {
    saveToCache(searchAddress, data);
    setResult(data);
    setStatus("done");
    setCompsPage(1);
    setAsking(null);
  }

  // Asks Muse again with the subject facts the user corrected.
  function handleAdjust(facts) {
    const searched = address.trim();
    setAsking({
      address: searched,
      facts: {
        ...facts,
        note: DEAL_ANALYZER_TEXT.theUserCorrectedTheseFactsUse,
      },
      savedRequestId: result.museRequestId,
      onResult: (api) => {
        const next = toFindCompsResult(
          { ...api, property: { ...api.property, ...facts } },
          searched,
        );
        showResult(searched, {
          ...next,
          history: next.history || result.history,
        });
      },
    });
  }

  function handleReset() {
    setStatus("idle");
    setResult(null);
    setAddress("");
    setCompsPage(1);
    setSuggestions([]);
  }

  const zillowLink = propertyZillowUrl(address.trim(), result);
  const sp = result?.subjectProperty;

  const comparables = result?.comparables ?? [];
  const compsTotalPages = Math.ceil(comparables.length / COMPS_PER_PAGE);
  const pagedComps = comparables.slice(
    (compsPage - 1) * COMPS_PER_PAGE,
    compsPage * COMPS_PER_PAGE,
  );

  return (
    <>
      <div className="deal-analyzer-hero">
        <span className="deal-analyzer-eyebrow">{tab.eyebrow}</span>
        <h2>{tab.title}</h2>
        <p>{tab.description}</p>
      </div>

      <div
        className="deal-analyzer-cards"
        data-reveal-group
        style={{ "--reveal-delay": "120ms" }}
      >
        {tab.prompts.map((prompt) => (
          <article key={prompt} className="deal-analyzer-card">
            <strong>{DEAL_ANALYZER_TEXT.reviewFocus}</strong>
            <p>{prompt}</p>
          </article>
        ))}
      </div>

      <section
        className="deal-analyzer-form"
        data-reveal="left"
        style={{ "--reveal-delay": "160ms" }}
      >
        <div className="panel-header deal-analyzer-form-header">
          <div>
            <h2>{DEAL_ANALYZER_TEXT.findComparableProperties}</h2>
            <p>{DEAL_ANALYZER_TEXT.enterTheFullPropertyAddressAnd}</p>
          </div>
        </div>

        <div className="find-comps-search-section">
          <div className="find-comps-search-row">
            <div className="find-comps-input-wrap field">
              <span>{DEAL_ANALYZER_TEXT.propertyAddress}</span>
              <div className="find-comps-input-inner">
                <MapPin size={16} className="find-comps-input-icon" />
                <input
                  ref={addressInputRef}
                  type="text"
                  style={{ paddingLeft: "2.25rem" }}
                  value={address}
                  onChange={handleAddressChange}
                  onBlur={() => setTimeout(() => setSuggestions([]), 150)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") setSuggestions([]);
                    if (e.key === "Enter" && status !== "done")
                      handleFindComps();
                  }}
                  placeholder={DEAL_ANALYZER_TEXT.eG5500GrandLakeDr}
                />
              </div>

              {suggestions.length > 0 && (
                <ul className="find-comps-suggestions-list">
                  {suggestions.map((entry) => (
                    <li key={entry.address}>
                      <button
                        className="find-comps-recent-item"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handleSelectSuggestion(entry);
                        }}
                      >
                        <span className="find-comps-recent-address">
                          {entry.address}
                        </span>
                        <span className="find-comps-suggestion-meta">
                          {entry.result?.price != null && (
                            <span className="find-comps-recent-arv">
                              {fmt(entry.result.price)}
                            </span>
                          )}
                          <span
                            className="find-comps-suggestion-delete"
                            role="button"
                            aria-label={DEAL_ANALYZER_TEXT.delete(
                              entry.address,
                            )}
                            onMouseDown={(e) =>
                              handleDeleteSuggestion(e, entry.address)
                            }
                          >
                            <Trash2 size={13} />
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <button
              className="primary-btn find-comps-btn"
              type="button"
              onClick={handleFindComps}
              disabled={!address.trim() || status === "done"}
            >
              <Search size={16} />
              {DEAL_ANALYZER_TEXT.findComps}
            </button>
          </div>
        </div>

        {/* Only once there's an address to look up. */}
        {address.trim() && (
          <div className="find-comps-external">
            <span className="find-comps-external-label">
              {DEAL_ANALYZER_TEXT.viewProperty}
            </span>
            <a
              href={zillowLink}
              target="_blank"
              rel="noopener noreferrer"
              className="find-comps-external-link"
              aria-label={DEAL_ANALYZER_TEXT.openThisPropertyInZillow}
            >
              <ExternalLink size={13} />
              {DEAL_ANALYZER_TEXT.zillow}
            </a>
            {/* The property's other pages, once a search has found them. */}
            {LISTING_SITES.filter(
              ([key]) => key !== "zillow" && result?.listingUrls?.[key],
            ).map(([key, label]) => (
              <a
                key={key}
                href={result.listingUrls[key]}
                target="_blank"
                rel="noopener noreferrer"
                className="find-comps-external-link"
              >
                <ExternalLink size={13} />
                {label}
              </a>
            ))}
            <StreetViewButton
              address={address.trim()}
              location={result?.location}
              className="find-comps-external-link"
            />
          </div>
        )}

        {status === "done" && result && (
          <div className="find-comps-results">
            <div className="find-comps-results-header">
              <span className="find-comps-results-label">
                {DEAL_ANALYZER_TEXT.resultsFor}
              </span>
              <strong className="find-comps-results-address">
                {sp?.formattedAddress || address}
              </strong>

              <button className="find-comps-new-search" onClick={handleReset}>
                {DEAL_ANALYZER_TEXT.newSearch}
              </button>
            </div>

            <div className="find-comps-arv-row">
              <div className="find-comps-arv-card find-comps-arv-main">
                <span>
                  {result.lot
                    ? DEAL_ANALYZER_TEXT.lotValue
                    : DEAL_ANALYZER_TEXT.estimatedArv}
                </span>
                <strong>{fmt(result.price)}</strong>
              </div>
              <div className="find-comps-arv-card">
                <span>{DEAL_ANALYZER_TEXT.rentEstimate}</span>
                <strong className="find-comps-muted">
                  {result.rentEstimate != null
                    ? DEAL_ANALYZER_TEXT.mo(fmt(result.rentEstimate))
                    : "—"}
                </strong>
              </div>
              <div className="find-comps-arv-card">
                <span>{DEAL_ANALYZER_TEXT.onlineValueEstimate}</span>
                <strong className="find-comps-muted">
                  {fmt(result.valueEstimate)}
                </strong>
              </div>
            </div>

            {sp && (
              <SubjectAdjuster
                subject={sp}
                sources={result.subjectSources}
                onRerun={handleAdjust}
              />
            )}

            {result.summary && (
              <p className="find-comps-summary">
                {result.summary}{" "}
                {comparables.length > 0 && (
                  <span className="find-comps-muted">
                    {DEAL_ANALYZER_TEXT.compsFoundByMuse}
                  </span>
                )}
              </p>
            )}

            {result.criteria && (
              <p className="find-comps-rules find-comps-muted">
                <strong>{DEAL_ANALYZER_TEXT.rules2}</strong>{" "}
                {compsCriteriaText(result)}
                <br />
                {compsStatsText(result)}
              </p>
            )}

            {comparables.length > 0 && (
              <div className="find-comps-table-wrap">
                <span className="find-comps-section-label">
                  {DEAL_ANALYZER_TEXT.comparableSales2}
                  {comparables.length})
                </span>
                <div className="table-wrap">
                  <ResizableTable
                    resizeKey="find-comps"
                    className="compact-table find-comps-table"
                  >
                    <thead>
                      <TableRow>
                        <th>{DEAL_ANALYZER_TEXT.address}</th>
                        <th>{DEAL_ANALYZER_TEXT.status}</th>
                        <th>{DEAL_ANALYZER_TEXT.price}</th>
                        <th>{DEAL_ANALYZER_TEXT.beds}</th>
                        <th>{DEAL_ANALYZER_TEXT.baths}</th>
                        <th>{DEAL_ANALYZER_TEXT.sqFt}</th>
                        <th>{DEAL_ANALYZER_TEXT.lot}</th>
                        <th>{DEAL_ANALYZER_TEXT.built}</th>
                        <th>{DEAL_ANALYZER_TEXT.distance}</th>
                      </TableRow>
                    </thead>
                    <tbody>
                      {pagedComps.map((c) => (
                        <TableRow key={c.id}>
                          <td className="find-comps-address-cell">
                            {c.url ? (
                              <a
                                href={c.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                title={
                                  c.source
                                    ? DEAL_ANALYZER_TEXT.viewOn(c.source)
                                    : undefined
                                }
                              >
                                {c.formattedAddress}
                              </a>
                            ) : (
                              c.formattedAddress
                            )}
                            {c.differs && (
                              <span className="find-comps-differs">
                                {c.differs}
                              </span>
                            )}
                            <StreetViewButton
                              compact
                              address={c.formattedAddress}
                              location={
                                c.lat != null && c.lng != null
                                  ? { lat: c.lat, lng: c.lng }
                                  : undefined
                              }
                            />
                          </td>
                          <td>
                            <span
                              className="find-comps-status-badge"
                              style={{ color: statusColor(c.status) }}
                            >
                              {c.status || "—"}
                              {c.soldDate ? ` ${c.soldDate}` : ""}
                            </span>
                          </td>
                          <td>
                            <strong>{fmt(c.price)}</strong>
                          </td>
                          <td>{c.bedrooms ?? "—"}</td>
                          <td>{c.bathrooms ?? "—"}</td>
                          <td>
                            {c.squareFootage
                              ? c.squareFootage.toLocaleString()
                              : "—"}
                          </td>
                          <td>
                            {c.lotSqft ? c.lotSqft.toLocaleString() : "—"}
                          </td>
                          <td>{c.yearBuilt ?? "—"}</td>
                          <td>
                            {typeof c.distance === "number"
                              ? DEAL_ANALYZER_TEXT.mi(c.distance)
                              : "—"}
                          </td>
                        </TableRow>
                      ))}
                    </tbody>
                  </ResizableTable>
                </div>
                <Pagination
                  currentPage={compsPage}
                  totalPages={compsTotalPages}
                  setCurrentPage={setCompsPage}
                >
                  <span className="table-footer-count">
                    {comparables.length} {DEAL_ANALYZER_TEXT.comparable}
                    {comparables.length !== 1 ? "s" : ""}
                  </span>
                </Pagination>
              </div>
            )}

            {/* Searches cached before history was read have none
                (undefined); null means none of the sites had any. */}
            {result.history === null && (
              <p className="find-comps-history find-comps-rules">
                {DEAL_ANALYZER_TEXT.museFoundNoPriceHistoryFor}
              </p>
            )}
            {result.history && (
              <div className="find-comps-history">
                <PropertyHistory history={result.history} />
                <PriceHistory history={result.history} />
              </div>
            )}

            <TabReport {...compsReportProps(result, sp, address)} />
          </div>
        )}
      </section>

      {asking && (
        <RunCompsModal
          address={asking.address}
          facts={asking.facts}
          matchFacts
          savedRequestId={asking.savedRequestId}
          onSaveNote={(_note, api) => asking.onResult(api)}
          onClose={() => setAsking(null)}
        />
      )}
    </>
  );
}

export default FindCompsTab;
