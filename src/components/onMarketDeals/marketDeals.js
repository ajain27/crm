import { STATE_OPTIONS } from "../../constants/stateOptions";
import { ON_MARKET_DEALS_TEXT } from "../../constants/strings.js";
// On Market Deals: combining each city's keyword searches into one list of
// homes, and the filters and sorts the page offers.

// Listing wording investors and motivated or distressed sellers use. Each is
// its own Zillow search (Zillow matches all words of a search, so they
// can't be combined); quotes match the exact phrase.
export const DEFAULT_KEYWORDS = [
  "investor",
  '"cash only"',
  '"cash buyers"',
  '"as is"',
  "fixer",
  "tlc",
  "handyman",
  '"needs work"',
  "rehab",
  '"motivated seller"',
  ON_MARKET_DEALS_TEXT.bringAllOffers,
  '"estate sale"',
  "distressed",
  '"bank owned"',
  "foreclosure",
  ON_MARKET_DEALS_TEXT.pricedToSell,
];

// Listings on the market this many days or fewer are left out.
export const DEFAULT_MIN_DAYS = 20;

export const keywordLabel = (keyword) => keyword.replace(/"/g, "");

export const money = (n) =>
  typeof n === "number" && n > 0
    ? `$${Math.round(n).toLocaleString("en-US")}`
    : "—";

export const HOME_TYPES = {
  SINGLE_FAMILY: "Single family",
  MULTI_FAMILY: "Multi-family",
  CONDO: "Condo",
  TOWNHOUSE: "Townhouse",
  MANUFACTURED: "Manufactured",
  LOT: ON_MARKET_DEALS_TEXT.lotLand,
  APARTMENT: "Apartment",
};

// Auctions aren't homes you can buy outright. Searches leave them out;
// this also drops them from results saved before that.
export const isAuction = (l) =>
  Boolean(l.isAuction) || /auction/i.test(l.statusText || "");

export const cityKey = ({ city, state }) => `${city}, ${state}`.toLowerCase();

// A market is a city ({ city, state }) or a whole state ({ city: "",
// state }). "Pontiac, MI" / "All of Michigan".
export function marketLabel({ city, state }) {
  if (city) return `${city}, ${state}`;
  const option = STATE_OPTIONS.find((o) => o.value === state);
  const name = option ? option.label.replace(/\s*\([A-Z]{2}\)$/, "") : state;
  return `All of ${name}`;
}

// "372 W Columbia Ave" + "48340" → "372 w columbia ave|48340", for matching
// a Zillow listing to Redfin's.
export function addressKey(street, zip) {
  const s = String(street || "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return s ? `${s}|${String(zip || "").slice(0, 5)}` : null;
}

// One city's results: each keyword's Zillow listings (`byKeyword`) and
// Redfin's homes for sale, as one list. A home found by several keywords is
// one listing naming each; Redfin adds year built, HOA, MLS# and its link.
export function combineCityResults(byKeyword, redfinHomes = []) {
  const redfin = new Map(
    redfinHomes.map((h) => [addressKey(h.street, h.zip), h]),
  );
  const byId = new Map();
  Object.entries(byKeyword).forEach(([keyword, listings]) => {
    (listings || []).forEach((l) => {
      const id = l.zpid || addressKey(l.street, l.zip);
      if (!id) return;
      const existing = byId.get(id);
      if (existing) {
        if (!existing.keywords.includes(keyword)) {
          existing.keywords.push(keyword);
        }
        return;
      }
      const r = redfin.get(addressKey(l.street, l.zip));
      byId.set(id, {
        ...l,
        id,
        keywords: [keyword],
        yearBuilt: r?.yearBuilt ?? null,
        hoa: r?.hoa ?? null,
        mls: r?.mls ?? null,
        redfinUrl: r?.url ?? null,
        propertyType: r?.propertyType ?? null,
        daysOnMarket: l.daysOnMarket ?? r?.daysOnMarket ?? null,
        lotSqft: l.lotSqft ?? r?.lotSqft ?? null,
      });
    });
  });
  return [...byId.values()];
}

// Several cities' listings as one list: a home two searches both found
// (overlapping cities, a city and a ZIP in it) once, with the keywords
// either matched.
export function uniqueListings(listings) {
  const byId = new Map();
  listings.forEach((l) => {
    const existing = byId.get(l.id);
    if (!existing) {
      byId.set(l.id, l);
      return;
    }
    const missing = (l.keywords || []).filter(
      (k) => !existing.keywords?.includes(k),
    );
    if (missing.length) {
      byId.set(l.id, {
        ...existing,
        keywords: [...(existing.keywords || []), ...missing],
      });
    }
  });
  return [...byId.values()];
}

// The ARV a listing goes by: the one chosen from its comps (Use ARV), else the
// AI analysis's.
export const listingArv = (savedComps, aiArv) =>
  savedComps?.arv > 0 ? savedComps.arv : aiArv > 0 ? aiArv : null;

export const pricePerSqft = (l) =>
  l.price > 0 && l.sqft > 0 ? l.price / l.sqft : null;

// How far under its Zestimate a home is listed, as a fraction (0.2 = 20%
// under); null without a Zestimate.
export const belowZestimate = (l) =>
  l.price > 0 && l.zestimate > 0 ? (l.zestimate - l.price) / l.zestimate : null;

export const SORTS = {
  longest: {
    label: ON_MARKET_DEALS_TEXT.longestOnMarket,
    compare: (a, b) => (b.daysOnMarket ?? 0) - (a.daysOnMarket ?? 0),
  },
  priceLow: {
    label: ON_MARKET_DEALS_TEXT.priceLowToHigh,
    compare: (a, b) => (a.price ?? Infinity) - (b.price ?? Infinity),
  },
  priceHigh: {
    label: ON_MARKET_DEALS_TEXT.priceHighToLow,
    compare: (a, b) => (b.price ?? 0) - (a.price ?? 0),
  },
  ppsf: {
    label: ON_MARKET_DEALS_TEXT.pricePerSqFtLowTo,
    compare: (a, b) =>
      (pricePerSqft(a) ?? Infinity) - (pricePerSqft(b) ?? Infinity),
  },
  zestimate: {
    label: ON_MARKET_DEALS_TEXT.furthestBelowZestimate,
    compare: (a, b) =>
      (belowZestimate(b) ?? -Infinity) - (belowZestimate(a) ?? -Infinity),
  },
  keywords: {
    label: ON_MARKET_DEALS_TEXT.mostKeywordsMatched,
    compare: (a, b) => b.keywords.length - a.keywords.length,
  },
};

const digitsOf = (text) => String(text || "").replace(/\D/g, "");
// "(734) 555-0100", "734-555" or "+1 734": nothing but a phone number, or
// the start of one.
const PHONE_LIKE = /^[\d\s().+-]+$/;

// Does the listing match what's typed in the search box? Every word must
// appear in something the app knows of it: its address, MLS#, broker, type,
// status, price, size, keywords, and (see searchDetailsOf) its contacts,
// their phone numbers, the notes and the call result. Prices and phone
// numbers match however they're typed.
export function matchesSearch(listing, query) {
  const typed = String(query || "")
    .trim()
    .toLowerCase();
  if (!typed) return true;
  const l = listing || {};
  const { contacts = [], text = "" } = l.searchDetails || {};
  const phones = contacts.map((c) => digitsOf(c.phone)).filter(Boolean);
  const hasPhone = (words) => {
    const digits = digitsOf(words).replace(/^1(?=\d{10}$)/, "");
    return (
      PHONE_LIKE.test(words) &&
      digits.length >= 3 &&
      phones.some((p) => p.includes(digits))
    );
  };
  if (hasPhone(typed)) return true;
  const haystack = [
    l.address,
    l.street,
    l.city,
    l.state,
    l.zip,
    l.county,
    l.location,
    l.mls,
    l.mlsSource,
    l.broker,
    l.statusText,
    l.callResult,
    HOME_TYPES[l.homeType] || l.homeType,
    l.propertyType,
    ...(l.keywords || []).map((k) => keywordLabel(k)),
    l.price != null ? String(l.price) : "",
    ...contacts.flatMap((c) => [c.name, c.company, c.email, c.role]),
    text,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  // Only in full: part of a lot size would match too much.
  const numbers = [l.sqft, l.lotSqft, l.yearBuilt].map(String);
  return typed.split(/\s+/).every((w) => {
    const digits = w.replace(/[$,]/g, "");
    return (
      haystack.includes(w) ||
      hasPhone(w) ||
      (/^\d+$/.test(digits) &&
        (haystack.includes(digits) || numbers.includes(digits)))
    );
  });
}

// The listings to show: on the market more than `minDays` (homes without a
// days-on-market count are left out), no auctions, sorted.
export function visibleListings(listings, { minDays, sort }) {
  return listings
    .filter(
      (l) =>
        typeof l.daysOnMarket === "number" &&
        l.daysOnMarket > minDays &&
        !isAuction(l),
    )
    .sort(SORTS[sort]?.compare || SORTS.longest.compare);
}

// 65000 → "1m 05s", for how long a search took.
export function duration(ms) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const two = (n) => String(n).padStart(2, "0");
  const minutes = Math.floor(seconds / 60);
  if (!minutes) return `${seconds}s`;
  if (minutes < 60) return `${minutes}m ${two(seconds % 60)}s`;
  return `${Math.floor(minutes / 60)}h ${two(minutes % 60)}m ${two(seconds % 60)}s`;
}
