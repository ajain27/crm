import { useEffect, useMemo, useRef, useState } from "react";
import {
  Building2,
  Crosshair,
  ExternalLink,
  ImageOff,
  MapPin,
  Clock,
  Heart,
  House,
  Plus,
  RefreshCw,
  Search,
  Tag,
  X,
} from "lucide-react";
import SearchBox from "../elements/SearchBox";
import { useAddressAutocomplete } from "../../hooks/useAddressAutocomplete";
import {
  requestListingDetails,
  requestImportedListingDetails,
  requestMarketListings,
} from "../../services/marketListingsService";
import RunCompsModal from "../crm/components/data/comps/RunCompsModal";
import {
  saveListingComps,
  subscribeListingComps,
} from "../../firebase/listingCompsStore";
import { compsResultToSave } from "../leads/comps/leadComps";
import { StreetViewButton } from "../elements/StreetView";
import Spinner from "../elements/Spinner";
import YweSpinner from "../loader/YweSpinner";
import {
  dealAddressMatcher,
  findAddressConflict,
} from "../leads/leadDuplicates";
import { buildDealFromListing } from "./listingDeal";
import ListingDetailsModal from "./ListingDetailsModal";
import ImportedListings from "./ImportedListings";
import {
  IMPORT_TABS,
  importSummary,
  importTabOf,
  parseRedfinCsv,
} from "./redfinImport";
import {
  deleteImportedListings,
  saveImportedListings,
  subscribeImportedListings,
} from "../../firebase/importedListingsStore";
import LeadImportButton from "../leads/components/LeadImportButton";
import SniperPanel from "./sniper/SniperPanel";
import FavoriteButton from "./FavoriteButton";
import SearchClock from "./SearchClock";
import { useKeepWorking } from "../keepWorking/keepWorking";
import Pagination from "../pagination/Pagination";
import { usePagination } from "../pagination/usePagination";
import {
  DEFAULT_KEYWORDS,
  DEFAULT_MIN_DAYS,
  HOME_TYPES,
  SORTS,
  belowZestimate,
  cityKey,
  marketLabel,
  matchesSearch,
  combineCityResults,
  duration,
  keywordLabel,
  money,
  pricePerSqft,
  uniqueListings,
  visibleListings,
} from "./marketDeals";
import { STATE_OPTIONS } from "../../constants/stateOptions";
import "../leads/Leads.css";
import "./OnMarketDeals.css";
import "./sniper/SniperPanel.css";

// The chosen cities, keywords and settings, and each city's last results,
// are kept in this browser so the page opens as it was left. Each search
// costs Zillow scrapes, so a city's results are reused for a day unless
// refreshed.
const STORAGE_KEY = "onMarketDeals_v1";
const RESULTS_FRESH_MS = 24 * 60 * 60 * 1000;
// Searches running at once. Firecrawl's plan allows ~10 pages a minute, so
// a city's 17 searches pace themselves: a search turned away waits the
// seconds Firecrawl names and tries again.
const CONCURRENCY = 2;
const MAX_RETRIES = 4;

// The days-on-market choices (0 = any).
const DAY_OPTIONS = [0, 20, 30, 60, 90];

// "3 hours ago", for when a market was last searched.
function timeAgo(iso) {
  const minutes = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (!(minutes >= 1)) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function withRetry(load, onWait) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await load();
    } catch (err) {
      if (!err.retryAfter || attempt >= MAX_RETRIES) throw err;
      onWait(err.retryAfter);
      await sleep((err.retryAfter + 1) * 1000);
    }
  }
}

function loadSaved() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
  } catch {
    return {};
  }
}

function save(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {}
}

const IMPORT_ICONS = { single: House, multi: Building2 };

const count = (n, suffix = "") =>
  typeof n === "number" && n > 0
    ? `${n.toLocaleString("en-US")}${suffix}`
    : null;

// Runs `tasks` (functions returning promises), `limit` at a time.
async function runLimited(tasks, limit, onDone) {
  let next = 0;
  async function worker() {
    while (next < tasks.length) {
      const task = tasks[next++];
      await task();
      onDone();
    }
  }
  await Promise.all(Array.from({ length: limit }, worker));
}

// A home's Zillow or Redfin page details (photos, description, contacts) loaded when
// its window opens; kept for the most recent homes so reopening is free.
const MAX_SAVED_DETAILS = 80;
// Zillow's home types as the comps rules name them.
const COMPS_TYPES = {
  SINGLE_FAMILY: "Single Family",
  MULTI_FAMILY: "Multi-Family",
  CONDO: "Condo",
  TOWNHOUSE: "Townhouse",
  LOT: "Land",
};

// Comps this browser saved before they went to the account, with their ARV in
// use. Ones from the app's own search, before Muse ran them, are left out.
const museComps = (saved) =>
  Object.fromEntries(
    Object.entries(saved || {})
      .filter(([, c]) => c?.result?.method === "muse")
      .map(([id, c]) => [id, { arv: c.result.arvEstimate, ...c }]),
  );

// What Muse is told of a listing when it's asked for comps.
function compsFacts(l, details) {
  return {
    propertyType: COMPS_TYPES[l.homeType],
    beds: l.beds,
    baths: l.baths,
    sqft: l.sqft,
    lotSqft: l.lotSqft,
    yearBuilt: details?.yearBuilt || l.yearBuilt,
    askingPrice: l.price,
    zestimate: l.zestimate,
    description: details?.description?.slice(0, 3000),
  };
}

// Clicks on the card's own links and buttons don't open the window.
const INTERACTIVE = "a, button";

function ListingCard({ listing: l, onOpen, favorite, onToggleFavorite }) {
  const [photoFailed, setPhotoFailed] = useState(false);
  const under = belowZestimate(l);
  const ppsf = pricePerSqft(l);
  const facts = [
    count(l.beds, " bd"),
    count(l.baths, " ba"),
    count(l.sqft, " sq ft"),
    count(l.lotSqft, " sq ft lot"),
    l.yearBuilt ? `built ${l.yearBuilt}` : null,
  ].filter(Boolean);
  const details = [
    ["Price / sq ft", ppsf ? money(ppsf) : "—"],
    ["Rent Zestimate", l.rentZestimate ? `${money(l.rentZestimate)}/mo` : "—"],
    ["Tax assessed", money(l.taxAssessedValue)],
    ["HOA", l.hoa ? `${money(l.hoa)}/mo` : "—"],
    ["Type", HOME_TYPES[l.homeType] || l.propertyType || "—"],
    ["MLS #", l.mls || "—"],
  ];
  return (
    <article
      className="omd-card"
      onClick={(e) => {
        if (!e.target.closest(INTERACTIVE)) onOpen(l);
      }}
    >
      <div className="omd-photo">
        {l.photo && !photoFailed ? (
          <img
            src={l.photo}
            alt={l.street || l.address}
            loading="lazy"
            onError={() => setPhotoFailed(true)}
          />
        ) : (
          <div className="omd-photo-empty">
            <ImageOff size={22} />
            No photo
          </div>
        )}
        {l.daysOnMarket != null && (
          <span className="omd-days">{l.daysOnMarket} days on market</span>
        )}
        {l.saleType === "For sale by owner" && (
          <span className="omd-fsbo">For sale by owner</span>
        )}
        <FavoriteButton
          favorite={favorite}
          onToggle={() => onToggleFavorite(l)}
        />
      </div>
      <div className="omd-card-body">
        <div className="omd-price-row">
          <strong className="omd-price">{money(l.price)}</strong>
          {l.statusText && <span className="omd-status">{l.statusText}</span>}
        </div>
        {l.zestimate > 0 && (
          <div className="omd-zestimate">
            Zestimate {money(l.zestimate)}
            {under !== null && (
              <span className={under > 0 ? "omd-under" : "omd-over"}>
                {" · "}
                {Math.abs(Math.round(under * 100))}%{" "}
                {under > 0 ? "under" : "over"}
              </span>
            )}
          </div>
        )}
        <div className="omd-address">
          <span>{l.street || l.address}</span>
          <span className="omd-muted">
            {[l.city, [l.state, l.zip].filter(Boolean).join(" ")]
              .filter(Boolean)
              .join(", ")}
          </span>
        </div>
        {facts.length > 0 && (
          <div className="omd-facts">{facts.join(" · ")}</div>
        )}
        <dl className="omd-details">
          {details.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        {l.broker && (
          <div className="omd-muted omd-broker">Listed by {l.broker}</div>
        )}
        <div className="omd-keywords" aria-label="Matched keywords">
          {l.keywords.map((k) => (
            <span key={k} className="omd-keyword">
              {keywordLabel(k)}
            </span>
          ))}
        </div>
        <div className="omd-links">
          <button
            type="button"
            className="omd-open-btn"
            onClick={() => onOpen(l)}
          >
            View details
          </button>
          {l.zillowUrl && (
            <a href={l.zillowUrl} target="_blank" rel="noopener noreferrer">
              <ExternalLink size={13} />
              Zillow
            </a>
          )}
          {l.redfinUrl && (
            <a href={l.redfinUrl} target="_blank" rel="noopener noreferrer">
              <ExternalLink size={13} />
              Redfin
            </a>
          )}
          <StreetViewButton
            address={l.address}
            location={
              l.lat != null && l.lng != null
                ? { lat: l.lat, lng: l.lng }
                : undefined
            }
          />
        </div>
      </div>
    </article>
  );
}

export default function OnMarketDeals({
  currentUser,
  deals = [],
  leads = [],
  saveDeal,
  setDeals,
  onOpenDeal,
}) {
  const [saved] = useState(loadSaved);
  const [cities, setCities] = useState(saved.cities || []);
  const [keywords, setKeywords] = useState(saved.keywords || DEFAULT_KEYWORDS);
  const [minDays, setMinDays] = useState(saved.minDays ?? DEFAULT_MIN_DAYS);
  const [sort, setSort] = useState(saved.sort || "longest");
  const [results, setResults] = useState(saved.results || {});
  // "all", a city's key, or "favorites".
  const [cityFilter, setCityFilter] = useState("all");
  // Favorite homes, kept as they were when saved so they stay after
  // results refresh or their city is removed: { id: listing }.
  const [favorites, setFavorites] = useState(saved.favorites || {});
  const [cityInput, setCityInput] = useState("");
  // The results' search box: narrows the homes shown.
  const [search, setSearch] = useState("");
  const [keywordInput, setKeywordInput] = useState("");
  const [editingKeywords, setEditingKeywords] = useState(false);
  const [progress, setProgress] = useState(null);
  const [waitingUntil, setWaitingUntil] = useState(null);
  const [error, setError] = useState("");
  const [openId, setOpenId] = useState(null);
  const [details, setDetails] = useState(saved.details || {});
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState("");
  const [activeMode, setActiveMode] = useState("search"); // search | single | multi | sniper
  const [sniperCount, setSniperCount] = useState(0);
  const userId = currentUser?.id;
  // Homes imported from Redfin files; null until loaded.
  const [imported, setImported] = useState(null);
  const [importing, setImporting] = useState(false);
  // The last import's outcome: { text, error }.
  const [importNote, setImportNote] = useState(null);
  // Each imported tab's price range: { single: { min, max } }.
  const [priceRanges, setPriceRanges] = useState(saved.priceRanges || {});
  // A home added to the CRM leaves every list here, and comes back if its
  // deal is deleted.
  const inCrm = useMemo(() => dealAddressMatcher(deals), [deals]);
  const notInCrm = (list) => list.filter((l) => !inCrm(l.address));
  const browserComps = useRef(null);
  browserComps.current ??= museComps(saved.comps);
  // The user's saved comps by listing id (see listingCompsStore).
  const [accountComps, setAccountComps] = useState({});
  const comps = { ...browserComps.current, ...accountComps };
  // Whether the open home's Run comps window is showing.
  const [compsOpen, setCompsOpen] = useState(false);
  // Letters of intent sent, by listing: { id: { sentAt, toEmail, price } }.
  const [lois, setLois] = useState(saved.lois || {});

  // Saves only what changed: a search that ends minutes later mustn't put
  // back the favorites and settings from when it started.
  function persist(next) {
    save({ ...loadSaved(), ...next });
  }

  function recordLoi(listing, sent) {
    const next = { ...lois, [listing.id]: sent };
    setLois(next);
    persist({ lois: next });
  }

  useEffect(() => {
    let first = true;
    return subscribeListingComps(userId, (loaded) => {
      setAccountComps(loaded);
      if (first) moveBrowserComps(loaded);
      first = false;
    });
    // Once per user.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  useEffect(() => {
    if (!userId) {
      setImported([]);
      return undefined;
    }
    setImported(null);
    return subscribeImportedListings(userId, setImported, () => {
      setImported((prev) => prev || []);
      setImportNote({
        error: true,
        text: "Couldn't load your imported homes. Reload the page to try again.",
      });
    });
  }, [userId]);

  // Imports a Redfin CSV: each home goes to its own tab by property type.
  async function importRedfin(text) {
    setImportNote(null);
    setImporting(true);
    try {
      const parsed = parseRedfinCsv(text);
      const { listings: found } = parsed;
      if (!found.length) {
        setImportNote({
          error: true,
          text: `No homes to import. ${importSummary(parsed, 0)}`,
        });
        return;
      }
      const known = new Map((imported || []).map((l) => [l.id, l]));
      await saveImportedListings(
        userId,
        found.map((l) => ({
          ...l,
          importedAt: known.get(l.id)?.importedAt || null,
        })),
      );
      setImportNote({
        text: importSummary(
          parsed,
          found.filter((l) => known.has(l.id)).length,
        ),
      });
      // Show the homes: stay on a tab that got some, else open one that did.
      const tabs = new Set(found.map(importTabOf));
      setActiveMode((mode) => (tabs.has(mode) ? mode : [...tabs][0]));
    } catch (err) {
      console.error("Couldn't import the Redfin file", err);
      setImportNote({
        error: true,
        text: err.message || "Couldn't import the file. Try again.",
      });
    } finally {
      setImporting(false);
    }
  }

  async function removeImported(ids) {
    setImportNote(null);
    try {
      await deleteImportedListings(userId, ids);
    } catch (err) {
      console.error("Couldn't remove the imported homes", err);
      setImportNote({
        error: true,
        text: "Couldn't remove the homes. Try again.",
      });
    }
  }

  // Comps used to be kept in this browser: moves them to the account.
  async function moveBrowserComps(loaded) {
    const entries = Object.entries(browserComps.current);
    if (!entries.length) return;
    try {
      await Promise.all(
        entries
          .filter(([id]) => !loaded[id])
          .map(([id, c]) =>
            saveListingComps(userId, id, { address: c.result.address, ...c }),
          ),
      );
      browserComps.current = {};
      save({ ...loadSaved(), comps: {} });
    } catch (err) {
      console.error("Couldn't move this browser's comps to the account", err);
    }
  }

  // Adds the home to the Dashboard as a deal, with its saved comps. `aiArv`:
  // the AI analysis's ARV, used when none was chosen from comps.
  async function addToCrm(listing, aiArv) {
    const deal = buildDealFromListing(listing, {
      details: details[listing.id],
      savedComps: comps[listing.id],
      aiArv,
      userId,
    });
    const saved = (await saveDeal(deal)) || deal;
    // The live deals may have it already.
    setDeals?.((prev) => [saved, ...prev.filter((d) => d.id !== saved.id)]);
  }

  // Saves the comps Muse found for the home. Use ARV also makes their ARV
  // the home's; Save comps leaves the one in use as it was.
  function saveComps(listing, result, useArv) {
    return saveListingComps(userId, listing.id, {
      address: listing.address,
      // The history isn't shown here; leave it out of what's saved.
      result: { ...compsResultToSave(result), history: null },
      summary: result.summary,
      arv: useArv ? result.arvEstimate : comps[listing.id]?.arv,
    });
  }

  async function loadDetails(listing) {
    if (!listing?.zillowUrl && !listing?.address) return;
    setDetailsLoading(true);
    setDetailsError("");
    try {
      const loaded = await withRetry(
        () =>
          listing.zillowUrl
            ? requestListingDetails(listing.zillowUrl, listing.redfinUrl)
            : requestImportedListingDetails(listing),
        () => {},
      );
      setDetails((prev) => {
        const next = Object.fromEntries(
          Object.entries({ ...prev, [listing.id]: loaded }).slice(
            -MAX_SAVED_DETAILS,
          ),
        );
        persist({ details: next });
        return next;
      });
    } catch (err) {
      setDetailsError(err.message || "Couldn't load this home's details.");
    } finally {
      setDetailsLoading(false);
    }
  }

  const cityInputRef = useRef(null);
  useAddressAutocomplete(
    cityInputRef,
    ({ city, state }) => {
      if (!city || !state) return;
      setCityInput("");
      setCities((prev) => {
        if (prev.some((c) => cityKey(c) === cityKey({ city, state }))) {
          return prev;
        }
        const next = [...prev, { city, state }];
        persist({ cities: next });
        return next;
      });
    },
    { types: ["(cities)"] },
  );

  // A whole state: { city: "", state }.
  function addState(state) {
    if (!state) return;
    const market = { city: "", state };
    setCities((prev) => {
      if (prev.some((c) => cityKey(c) === cityKey(market))) return prev;
      const next = [...prev, market];
      persist({ cities: next });
      return next;
    });
  }

  function removeCity(c) {
    const next = cities.filter((x) => cityKey(x) !== cityKey(c));
    setCities(next);
    if (cityFilter === cityKey(c)) setCityFilter("all");
    persist({ cities: next });
  }

  function addKeyword(e) {
    e.preventDefault();
    const k = keywordInput.trim().toLowerCase();
    if (!k || keywords.includes(k)) return;
    const next = [...keywords, k];
    setKeywords(next);
    setKeywordInput("");
    persist({ keywords: next });
  }

  function resetKeywords() {
    setKeywords(DEFAULT_KEYWORDS);
    persist({ keywords: DEFAULT_KEYWORDS });
  }

  function removeKeyword(k) {
    const next = keywords.filter((x) => x !== k);
    setKeywords(next);
    persist({ keywords: next });
  }

  const keywordsSig = [...keywords].sort().join("|");
  const isFresh = (c) => {
    const r = results[cityKey(c)];
    return (
      r &&
      r.keywordsSig === keywordsSig &&
      Date.now() - Date.parse(r.fetchedAt) < RESULTS_FRESH_MS
    );
  };

  // Searches each city (all of them when refreshing, else only those
  // without fresh results): Redfin once, Zillow once per keyword.
  async function findDeals(refresh = false) {
    const toSearch = cities.filter((c) => refresh || !isFresh(c));
    if (!toSearch.length || !keywords.length) return;
    setError("");
    const perCity = Object.fromEntries(
      toSearch.map((c) => [
        cityKey(c),
        { byKeyword: {}, redfin: [], failed: [] },
      ]),
    );
    const tasks = toSearch.flatMap((c) => {
      const bucket = perCity[cityKey(c)];
      return [
        // Redfin's extra details need a city: its data covers a small area.
        ...(c.city
          ? [
              () =>
                requestMarketListings({ ...c, redfin: true })
                  .then((homes) => (bucket.redfin = homes))
                  .catch(() => {}),
            ]
          : []),
        ...keywords.map(
          (keyword) => () =>
            withRetry(
              () => requestMarketListings({ ...c, keyword }),
              (seconds) => setWaitingUntil(Date.now() + seconds * 1000),
            )
              .then((listings) => (bucket.byKeyword[keyword] = listings))
              .catch((err) =>
                bucket.failed.push({ keyword, message: err.message }),
              ),
        ),
      ];
    });
    const startedAt = Date.now();
    setProgress({ done: 0, total: tasks.length, startedAt });
    await runLimited(tasks, CONCURRENCY, () => {
      setWaitingUntil(null);
      setProgress((p) => ({ ...p, done: p.done + 1 }));
    });
    setWaitingUntil(null);
    const fetchedAt = new Date().toISOString();
    const tookMs = Date.now() - startedAt;
    const next = { ...results };
    toSearch.forEach((c) => {
      const { byKeyword, redfin, failed } = perCity[cityKey(c)];
      next[cityKey(c)] = {
        fetchedAt,
        tookMs,
        keywordsSig,
        listings: combineCityResults(byKeyword, redfin),
        failed: failed.map((f) => f.keyword),
      };
    });
    const allFailed = toSearch.every(
      (c) => perCity[cityKey(c)].failed.length === keywords.length,
    );
    if (allFailed) {
      setError(
        perCity[cityKey(toSearch[0])].failed[0]?.message ||
          "Couldn't load listings. Try again in a minute.",
      );
    }
    setResults(next);
    setProgress(null);
    persist({ results: next });
  }

  function toggleFavorite(listing) {
    setFavorites((prev) => {
      const next = { ...prev };
      if (next[listing.id]) delete next[listing.id];
      else {
        next[listing.id] = {
          ...listing,
          favoritedAt: new Date().toISOString(),
        };
      }
      persist({ favorites: next });
      return next;
    });
  }

  const shownCities = cities.filter((c) => results[cityKey(c)]);
  const resultsOf = (c) => notInCrm(results[cityKey(c)]?.listings || []);
  const favoriteList = notInCrm(Object.values(favorites));
  const showingFavorites = cityFilter === "favorites";
  const pooled = uniqueListings(
    shownCities
      .filter((c) => cityFilter === "all" || cityKey(c) === cityFilter)
      .flatMap(resultsOf),
  );
  // Favorites show whatever their days on market.
  const listings = (
    showingFavorites
      ? [...favoriteList].sort(SORTS[sort]?.compare || SORTS.longest.compare)
      : visibleListings(pooled, { minDays, sort })
  ).filter((l) => matchesSearch(l, search));
  const listingPages = usePagination(listings, {
    resetOn: [cityFilter, sort, minDays, results, search],
  });
  const openListing = openId
    ? shownCities
        .flatMap((c) => results[cityKey(c)].listings)
        .find((l) => l.id === openId) ||
      imported?.find((l) => l.id === openId) ||
      favorites[openId] ||
      null
    : null;

  function openDetails(listing) {
    setOpenId(listing.id);
    setDetailsError("");
    setCompsOpen(false);
    if (!details[listing.id]) loadDetails(listing);
    // Comps run only when asked (Run comps in the window).
  }
  const countFor = (c) =>
    visibleListings(resultsOf(c), {
      minDays,
      sort,
    }).length;
  const failedNotes = shownCities
    .filter((c) => results[cityKey(c)].failed?.length)
    .map(
      (c) =>
        `${marketLabel(c)}: ${results[cityKey(c)].failed.map(keywordLabel).join(", ")}`,
    );
  const searching = progress !== null;
  // A search goes on when another page is opened.
  useKeepWorking(searching || importing);
  const lastSearch = shownCities
    .map((c) => results[cityKey(c)])
    .sort((a, b) => a.fetchedAt.localeCompare(b.fetchedAt))
    .at(-1);
  // Not known for searches from before it was kept.
  const tookNote =
    lastSearch?.tookMs != null
      ? ` · total time ${duration(lastSearch.tookMs)}`
      : "";
  const statusLine = !cities.length
    ? "Add a city or state to start. Each one takes about 1–2 minutes to search."
    : lastSearch
      ? `Last searched ${timeAgo(lastSearch.fetchedAt)}${tookNote} · results are kept for a day`
      : `Ready to search ${cities.length} ${cities.length === 1 ? "market" : "markets"} · about 1–2 minutes each`;
  const needsSearch = cities.some((c) => !isFresh(c));

  return (
    <>
      <div
        className="sniper-subtabs"
        role="tablist"
        aria-label="On Market Deals view"
        style={{ marginBottom: "0.9rem" }}
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeMode === "search"}
          className={`sniper-subtab${activeMode === "search" ? " is-active" : ""}`}
          onClick={() => setActiveMode("search")}
        >
          <Search size={14} />
          Search Deals
        </button>
        {IMPORT_TABS.map(({ id, label }) => {
          const Icon = IMPORT_ICONS[id];
          const total = notInCrm(
            (imported || []).filter((l) => importTabOf(l) === id),
          ).length;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={activeMode === id}
              className={`sniper-subtab${activeMode === id ? " is-active" : ""}`}
              onClick={() => setActiveMode(id)}
            >
              <Icon size={14} />
              {label}
              {total > 0 ? ` (${total})` : ""}
            </button>
          );
        })}
        <button
          type="button"
          role="tab"
          aria-selected={activeMode === "sniper"}
          className={`sniper-subtab${activeMode === "sniper" ? " is-active" : ""}`}
          onClick={() => setActiveMode("sniper")}
        >
          <Crosshair size={14} />
          Sniper Outreach{sniperCount > 0 ? ` (${sniperCount})` : ""}
        </button>
      </div>

      <div className="omd-import-bar">
        <LeadImportButton onImport={importRedfin} />
        {importNote ? (
          <span
            className={importNote.error ? "omd-error" : "omd-hint"}
            role={importNote.error ? "alert" : "status"}
          >
            {importNote.text}
          </span>
        ) : (
          <span className="omd-hint">
            Redfin file: homes are sorted into Single Family and Multi Family
          </span>
        )}
      </div>

      {IMPORT_TABS.filter(({ id }) => id === activeMode).map(
        ({ id, label }) => {
          const homes = (imported || []).filter((l) => importTabOf(l) === id);
          const listings = notInCrm(homes);
          return (
            <ImportedListings
              key={id}
              label={label}
              listings={listings}
              inCrmCount={homes.length - listings.length}
              priceRange={priceRanges[id]}
              onPriceRange={(range) => {
                const next = { ...priceRanges, [id]: range };
                setPriceRanges(next);
                persist({ priceRanges: next });
              }}
              loading={imported === null}
              favorites={favorites}
              onToggleFavorite={toggleFavorite}
              onOpen={openDetails}
              onDelete={removeImported}
              onImport={importRedfin}
            />
          );
        },
      )}

      {activeMode === "sniper" && (
        <SniperPanel currentUser={currentUser} onCountChange={setSniperCount} />
      )}

      {activeMode === "search" && (
        <>
          <section className="panel omd-setup" data-reveal="left">
            <div className="omd-setup-grid">
              <div className="omd-block">
                <div className="omd-block-head">
                  <MapPin size={16} />
                  <h2>Markets</h2>
                  <span className="omd-hint">Cities or whole states</span>
                </div>
                <div
                  className={`omd-tag-input${searching ? " is-disabled" : ""}`}
                  onClick={() => cityInputRef.current?.focus()}
                >
                  {cities.map((c) => (
                    <span key={cityKey(c)} className="omd-chip">
                      {marketLabel(c)}
                      <button
                        type="button"
                        onClick={() => removeCity(c)}
                        aria-label={`Remove ${marketLabel(c)}`}
                        disabled={searching}
                      >
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                  <input
                    ref={cityInputRef}
                    value={cityInput}
                    onChange={(e) => setCityInput(e.target.value)}
                    placeholder={
                      cities.length
                        ? "Add another city"
                        : "Add a city, e.g. Pontiac, MI"
                    }
                    aria-label="Add a city"
                    disabled={searching}
                  />
                </div>
                <select
                  className="omd-state-select"
                  aria-label="Add a whole state"
                  value=""
                  onChange={(e) => addState(e.target.value)}
                  disabled={searching}
                >
                  <option value="">Or search a whole state…</option>
                  {STATE_OPTIONS.filter((o) => o.value).map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="omd-block">
                <div className="omd-block-head">
                  <Clock size={16} />
                  <h2>Days on market</h2>
                  <span className="omd-hint">Listed longer than</span>
                </div>
                <div
                  className="omd-segmented"
                  role="radiogroup"
                  aria-label="On the market more than"
                >
                  {DAY_OPTIONS.map((days) => (
                    <button
                      key={days}
                      type="button"
                      role="radio"
                      aria-checked={minDays === days}
                      className={minDays === days ? "active" : ""}
                      onClick={() => {
                        setMinDays(days);
                        persist({ minDays: days });
                      }}
                    >
                      {days === 0 ? "Any" : `${days}+ days`}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="omd-block">
              <div className="omd-block-head">
                <Tag size={16} />
                <h2>Listing keywords</h2>
                <span className="omd-hint">
                  {keywords.length} searches per market · quotes match the exact
                  phrase
                </span>
                <button
                  type="button"
                  className="omd-link-btn"
                  onClick={() => setEditingKeywords((v) => !v)}
                  disabled={searching}
                >
                  {editingKeywords ? "Done" : "Edit"}
                </button>
              </div>
              <div className="omd-chips">
                {keywords.map((k) => (
                  <span
                    key={k}
                    className={`omd-chip omd-chip--keyword${editingKeywords ? "" : " is-static"}`}
                  >
                    {editingKeywords ? k : keywordLabel(k)}
                    {editingKeywords && (
                      <button
                        type="button"
                        onClick={() => removeKeyword(k)}
                        aria-label={`Remove ${keywordLabel(k)}`}
                        disabled={searching}
                      >
                        <X size={12} />
                      </button>
                    )}
                  </span>
                ))}
              </div>
              {editingKeywords && (
                <div className="omd-keyword-tools">
                  <form className="omd-keyword-add" onSubmit={addKeyword}>
                    <input
                      value={keywordInput}
                      onChange={(e) => setKeywordInput(e.target.value)}
                      placeholder='Add a keyword, e.g. "sweat equity"'
                      aria-label="Add a keyword"
                      disabled={searching}
                    />
                    <button
                      type="submit"
                      className="secondary-btn"
                      disabled={searching || !keywordInput.trim()}
                    >
                      <Plus size={14} />
                      Add
                    </button>
                  </form>
                  <button
                    type="button"
                    className="omd-link-btn"
                    onClick={resetKeywords}
                    disabled={searching}
                  >
                    Reset to defaults
                  </button>
                </div>
              )}
            </div>

            <div className="omd-footer">
              <span className="omd-hint">{statusLine}</span>
              <div className="omd-buttons">
                {shownCities.length > 0 && (
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() => findDeals(true)}
                    disabled={searching}
                  >
                    <RefreshCw size={14} />
                    Refresh
                  </button>
                )}
                <button
                  type="button"
                  className="primary-btn"
                  onClick={() => findDeals(false)}
                  disabled={
                    searching ||
                    !cities.length ||
                    !keywords.length ||
                    !needsSearch
                  }
                >
                  {searching ? (
                    <Spinner size="sm" decorative />
                  ) : (
                    <Search size={15} />
                  )}
                  {searching ? "Searching…" : "Find deals"}
                </button>
              </div>
            </div>

            {searching && (
              <div className="omd-progress">
                <div
                  className="omd-progress-bar"
                  style={{
                    width: `${(progress.done / progress.total) * 100}%`,
                  }}
                />
                <YweSpinner
                  label={
                    `Searching Zillow and Redfin… ${progress.done} of ${progress.total} searches` +
                    (waitingUntil
                      ? " · pausing for the scraper's per-minute limit, then continuing"
                      : "")
                  }
                />
                <SearchClock startedAt={progress.startedAt} />
              </div>
            )}
            {error && <p className="omd-error">{error}</p>}
          </section>

          {(shownCities.length > 0 || favoriteList.length > 0) && (
            <section className="panel omd-results" data-reveal="left">
              <div className="omd-toolbar">
                <div className="omd-city-tabs" role="tablist">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={cityFilter === "all"}
                    className={cityFilter === "all" ? "active" : ""}
                    onClick={() => setCityFilter("all")}
                  >
                    All
                    <span className="omd-tab-count">
                      {
                        visibleListings(
                          uniqueListings(shownCities.flatMap(resultsOf)),
                          { minDays, sort },
                        ).length
                      }
                    </span>
                  </button>
                  {shownCities.map((c) => (
                    <button
                      key={cityKey(c)}
                      type="button"
                      role="tab"
                      aria-selected={cityFilter === cityKey(c)}
                      className={cityFilter === cityKey(c) ? "active" : ""}
                      onClick={() => setCityFilter(cityKey(c))}
                    >
                      {marketLabel(c)}
                      <span className="omd-tab-count">{countFor(c)}</span>
                    </button>
                  ))}
                  <button
                    type="button"
                    role="tab"
                    aria-selected={showingFavorites}
                    className={`omd-tab-fav${showingFavorites ? " active" : ""}`}
                    onClick={() => setCityFilter("favorites")}
                  >
                    <Heart
                      size={13}
                      fill={favoriteList.length ? "currentColor" : "none"}
                    />
                    Favorites
                    <span className="omd-tab-count">{favoriteList.length}</span>
                  </button>
                </div>
                <SearchBox
                  className="omd-search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onClear={() => setSearch("")}
                  placeholder="Search address, city, ZIP, MLS#, broker…"
                  label="Search these homes"
                />
                <label className="omd-sort">
                  Sort
                  <select
                    value={sort}
                    onChange={(e) => {
                      setSort(e.target.value);
                      persist({ sort: e.target.value });
                    }}
                  >
                    {Object.entries(SORTS).map(([id, { label }]) => (
                      <option key={id} value={id}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {failedNotes.length > 0 && (
                <p className="omd-muted omd-note">
                  Some keyword searches didn't load — {failedNotes.join("; ")}.
                  Refresh to try them again.
                </p>
              )}

              {listings.length ? (
                <>
                  <div className="omd-grid">
                    {listingPages.pageItems.map((l) => (
                      <ListingCard
                        key={l.id}
                        listing={l}
                        onOpen={openDetails}
                        favorite={Boolean(favorites[l.id])}
                        onToggleFavorite={toggleFavorite}
                      />
                    ))}
                  </div>
                  <Pagination
                    currentPage={listingPages.page}
                    totalPages={listingPages.totalPages}
                    setCurrentPage={listingPages.setPage}
                  >
                    <span className="table-footer-count">
                      {listingPages.from}–{listingPages.to} of{" "}
                      {listingPages.total}{" "}
                      {listingPages.total === 1 ? "home" : "homes"}
                    </span>
                  </Pagination>
                </>
              ) : (
                <p className="omd-empty">
                  {search.trim()
                    ? `No homes match "${search.trim()}".`
                    : showingFavorites
                      ? "No favorites yet — tap the heart on a home to save it here."
                      : `No listings with these keywords have been on the market more than ${minDays} days.`}
                </p>
              )}
            </section>
          )}
        </>
      )}

      {openListing && (
        <ListingDetailsModal
          listing={openListing}
          detailsState={{
            details: details[openListing.id] || null,
            loading: detailsLoading,
            error: detailsError,
            retry: () => loadDetails(openListing),
          }}
          compsState={{
            saved: comps[openListing.id] || null,
            run: () => setCompsOpen(true),
            useArv: () => {
              const entry = comps[openListing.id];
              return saveListingComps(userId, openListing.id, {
                ...entry,
                address: openListing.address,
                arv: entry.result.arvEstimate,
              });
            },
          }}
          favorite={Boolean(favorites[openListing.id])}
          onToggleFavorite={() => toggleFavorite(openListing)}
          loiSent={lois[openListing.id] || null}
          onLoiSent={(sent) => recordLoi(openListing, sent)}
          currentUserId={currentUser?.id}
          crmState={
            saveDeal && {
              // The deal or lead already at this address, if any.
              conflict: findAddressConflict({
                address: openListing.address,
                deals,
                leads,
              }),
              add: (aiArv) => addToCrm(openListing, aiArv),
              openDeal: onOpenDeal,
            }
          }
          onClose={() => setOpenId(null)}
        />
      )}
      {openListing && compsOpen && (
        <RunCompsModal
          address={openListing.address}
          facts={compsFacts(openListing, details[openListing.id])}
          savedRequestId={comps[openListing.id]?.result.museRequestId}
          manualSave
          noteSavedLabel="Comps saved"
          onSaveNote={(_note, result, { useArv }) =>
            saveComps(openListing, result, useArv)
          }
          onClose={() => setCompsOpen(false)}
        />
      )}
    </>
  );
}
