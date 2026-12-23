// Runs comps for a property address.
//
// A comp is a home that SOLD within 0.5 miles of the subject in the last
// 90 days, with the same beds and baths, built within 5 years of it, and
// of the same type (the county's public records type when a page shows it).
//
//   1. The subject: Serper finds its Zillow, Redfin and Realtor.com pages
//      and a scraper reads its facts (beds, baths, sq ft, year built…)
//      from each; the US Census geocoder gives its coordinates.
//   2. Candidates: Redfin's sold-homes data for the last 90 days around
//      those coordinates (sold date, beds, baths, year built, location).
//   3. Sales across a major highway (interstate/expressway, from
//      OpenStreetMap) from the subject are dropped, and so are distressed
//      sales (under 40% of the area's typical price per sq ft). Every other sale
//      within 1 mile over 180 days is ranked: those meeting all
//      the rules above first (closest, then most recent), then the rest by
//      how closely they match. The top 5 are shown; any outside the rules
//      are labeled with exactly how they differ. When there are no comps
//      (no sales, or Claude finds none fit), the search widens over 12
//      months to 2 miles, then 5, then 10.
//   4. Claude (optional) reviews the top candidates — with what web
//      search results say about each sale — drops bad or irrelevant comps
//      and labels each kept sale renovated, as-is or unknown. The code then
//      picks the 5 (renovated first, then unknown, then as-is, each in the
//      ranking's order), so the same judgments always give the same comps.
//      It never estimates value. Without Claude, or if it fails, the
//      ranking's top 5 are used.
//   5. The property's own history (sales, listings, taxes) comes from the
//      same pages, read in the same scrape.
//   6. The listing's main photo (from the same pages; Street View for a
//      home with none) is downloaded so it can be added to the lead.
//   7. ARV is worked out in code from the final comps — just the renovated
//      ones when at least 2 are — mostly the upper quartile of their price
//      per sq ft × the subject's size (see estimateArv). The Zestimate and
//      Redfin Estimate (from the same pages) are averaged and are a floor
//      for the ARV; in states that don't publish sale prices (Texas…),
//      where comps can be well off, a higher comps ARV is averaged with
//      them (see blendArv).
//
// Env: SERPER_API_KEY, FIRECRAWL_API_KEY and/or CRAWL4AI_API_KEY
// (required); ANTHROPIC_API_KEY
// (optional — Claude's review of the candidates).

import {
  COMPLEX_SEARCH,
  COMP_RULES,
  SEARCH,
  SEARCHES,
  errorWithStatus,
  isNum,
} from "./rules.js";
import { unitOf, zillowAddressUrl } from "./address.js";
import {
  SITES,
  extractSubject,
  findSubjectPhoto,
  pageCoordinates,
  pickListingUrls,
  reconcileSubject,
  saneValue,
  serperSearch,
  siteEstimates,
  listingQueries,
} from "./subject.js";
import { fetchPhotoData } from "./photo.js";
import { missingScraperKey } from "../scraper.js";
import { geocodeAddress, geocodeWithOpenStreetMap } from "./geocode.js";
import { fetchRedfinSold } from "./sales.js";
import { fetchMajorHighways } from "./highways.js";
import { rankComps } from "./rank.js";
import { claudeReview, pickReviewed } from "./review.js";
import { fetchListingNotes } from "./condition.js";
import {
  NON_DISCLOSURE_STATES,
  blendArv,
  estimateArv,
  plural,
  ruleReason,
  stateFromAddress,
  valueEstimates,
} from "./arv.js";
import { historyFromSources } from "../propertyHistory.js";

// Vercel stops run-comps at 60 seconds (vercel.json), and a run still going
// then fails with a 504 — the user gets "the comps service isn't
// reachable" and nothing else. So a run fits itself into this budget: a
// slow listing page is left out, and Claude's review is skipped (the
// ranking's top 5 are used) when there isn't time for it.
export const TIME_BUDGET_MS = 52_000;
// Listing pages still loading this far into the run are left out.
export const SCRAPE_CUTOFF_MS = 32_000;
// Claude's review only starts with at least this much time left.
const MIN_REVIEW_MS = 15_000;
const NOTES_MAX_MS = 6_000;
// The search only widens with at least this much time left (loading a
// wider area's sales takes a few seconds).
const MIN_WIDEN_MS = 8_000;

// `promise`, or `onTimeout()` (its value, or its thrown error) once `ms`
// have passed.
export function within(promise, ms, onTimeout) {
  let timer;
  return Promise.race([
    Promise.resolve(promise).finally(() => clearTimeout(timer)),
    new Promise((resolve, reject) => {
      timer = setTimeout(
        () => {
          try {
            resolve(onTimeout());
          } catch (err) {
            reject(err);
          }
        },
        Math.max(0, ms),
      );
    }),
  ]);
}

// The sales and major highways around a location, loaded together.
async function loadArea(location, search = SEARCH) {
  const [sales, highways] = await Promise.all([
    fetchRedfinSold(location, search),
    fetchMajorHighways(location, search.miles),
  ]);
  return { sales, highways };
}

// Finds the subject's pages, reads its facts from each, locates it and
// loads the sales around it.
async function gatherSubject(address, env, started = Date.now()) {
  const missing = [
    env.SERPER_API_KEY ? null : "SERPER_API_KEY",
    missingScraperKey(env, "extract"),
  ].filter(Boolean);
  if (missing.length) {
    throw errorWithStatus(
      `Comps aren't set up yet: missing ${missing.join(", ")}.`,
      500,
    );
  }

  // The subject's pages and its coordinates, in parallel.
  const [searchResults, geocoded] = await Promise.all([
    serperSearch(listingQueries(address), env.SERPER_API_KEY).catch((err) => {
      console.warn("run-comps: search unavailable:", err.message);
      return null;
    }),
    geocodeAddress(address),
  ]);
  // Without the search, Zillow's page can still be opened by address.
  const listingUrls = searchResults
    ? pickListingUrls(searchResults, address)
    : { zillow: zillowAddressUrl(address), redfin: null, realtor: null };

  // Scrape the subject's pages; when the address was geocoded, load nearby
  // sales at the same time.
  const scrapeAll = Promise.all(
    SITES.map(async (site) => {
      const url = listingUrls[site.key];
      if (!url) {
        return [site.key, { url: null, data: null, error: "No page found" }];
      }
      try {
        const data = await within(
          extractSubject(url, env),
          started + SCRAPE_CUTOFF_MS - Date.now(),
          () => {
            throw new Error(
              "The page took too long to load; left out so comps finish in time",
            );
          },
        );
        return [site.key, { url, data, error: null }];
      } catch (err) {
        return [site.key, { url, data: null, error: err.message }];
      }
    }),
  );
  const [scraped, areaNearGeocode] = await Promise.all([
    scrapeAll,
    geocoded ? loadArea(geocoded) : null,
  ]);
  const sources = Object.fromEntries(scraped);

  // Geocoder couldn't place it: use the pages' own map coordinates, then
  // OpenStreetMap.
  const location =
    geocoded ||
    pageCoordinates(sources, address) ||
    (await geocodeWithOpenStreetMap(address));
  if (!location) {
    throw errorWithStatus(
      "Couldn't locate this address. Check it and include the city, state and zip.",
      404,
    );
  }
  const { sales, highways } = areaNearGeocode || (await loadArea(location));
  return {
    location,
    sales,
    highways,
    sources,
    listingUrls,
    property: reconcileSubject(sources, address),
  };
}

// Corrected subject facts from the user ("adjust"), checked like scraped
// ones. Fields left blank stay unknown.
const ADJUSTABLE = [
  "propertyType",
  "beds",
  "baths",
  "sqft",
  "lotSqft",
  "yearBuilt",
  "valueEstimate",
  "rentEstimate",
  "annualTax",
];

export function sanitizeSubject(subject = {}) {
  return Object.fromEntries(
    ADJUSTABLE.map((field) => {
      const value = subject[field];
      if (field === "propertyType") {
        return [
          field,
          typeof value === "string" && value.trim() ? value.trim() : null,
        ];
      }
      return [
        field,
        saneValue(field, typeof value === "string" ? Number(value) : value),
      ];
    }),
  );
}

// `adjust` re-runs comps with the user's corrected subject facts at a known
// location — no searching or scraping, so it's quick and costs no credits.
// Its `estimates` ({ zestimate, redfinEstimate }) carry over from the first
// run, as there are no pages to read them from. `known` holds facts the
// user entered on the deal or lead ({ lotSqft }), which win over the sites'.
export async function runComps(
  address,
  env = process.env,
  now = Date.now(),
  adjust = null,
  known = null,
) {
  const started = Date.now();
  const timeLeft = () => started + TIME_BUDGET_MS - Date.now();
  let location;
  let sales;
  let highways;
  let sources = {};
  let listingUrls = null;
  let property;
  if (adjust) {
    const { lat, lng } = adjust.location || {};
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      throw errorWithStatus(
        "Adjusting comps needs the property's location.",
        400,
      );
    }
    location = {
      lat,
      lng,
      matchedAddress: adjust.location.matchedAddress ?? null,
    };
    ({ sales, highways } = await loadArea(location));
    property = sanitizeSubject(adjust.subject);
  } else {
    ({ location, sales, highways, sources, listingUrls, property } =
      await gatherSubject(address, env, started));
  }
  const knownLot = saneValue("lotSqft", Number(known?.lotSqft) || null);
  if (knownLot !== null) property = { ...property, lotSqft: knownLot };
  const fromSites = adjust
    ? {
        zestimate: saneValue("valueEstimate", adjust.estimates?.zestimate),
        redfinEstimate: saneValue(
          "valueEstimate",
          adjust.estimates?.redfinEstimate,
        ),
      }
    : siteEstimates(sources, address);
  const estimates = valueEstimates(
    fromSites.zestimate,
    fromSites.redfinEstimate,
  );
  if (estimates.average !== null) {
    property = { ...property, valueEstimate: estimates.average };
  }
  const state = stateFromAddress(address);
  // Downloaded while the comps are ranked and reviewed.
  const photoData = (async () => {
    const url = adjust ? null : await findSubjectPhoto(sources, address, env);
    const data = await fetchPhotoData(url);
    return data ? { url, data } : null;
  })();

  const rank = (search) =>
    rankComps({
      subject: property,
      location,
      sales,
      highways,
      search,
      subjectAddress: address,
      now,
    });
  let step = 0;
  let search = SEARCHES[step];
  let ranking = rank(search);
  const canWiden = () =>
    step < SEARCHES.length - 1 && timeLeft() > MIN_WIDEN_MS;
  // Look further out (2 mi, then 5, then 10, over 12 months).
  const widen = async () => {
    step += 1;
    search = SEARCHES[step];
    ({ sales, highways } = await loadArea(location, search));
    ranking = rank(search);
  };
  // A unit with few sales in its own complex: look 12 months back for more
  // before settling for other complexes.
  if (
    unitOf(address) !== null &&
    !(
      ranking.sameComplex && ranking.ranked.length >= COMP_RULES.minComplexComps
    ) &&
    timeLeft() > MIN_WIDEN_MS
  ) {
    const area = await loadArea(location, COMPLEX_SEARCH).catch(() => null);
    const before = { sales, highways, ranking };
    if (area) {
      ({ sales, highways } = area);
      ranking = rank(COMPLEX_SEARCH);
      if (ranking.sameComplex) search = COMPLEX_SEARCH;
      else ({ sales, highways, ranking } = before);
    }
  }
  // No sales at all nearby: widen until some turn up.
  while (ranking.ranked.length === 0 && canWiden()) await widen();

  // The 5 best-ranked; Claude, when available, reviews the top candidates,
  // drops bad ones and picks the 5 closest (it never sets the value).
  const reviewRanked = async (ranked) => {
    const candidates = ranked.slice(0, 15);
    const out = {
      candidates,
      method: "rules",
      aiError: null,
      removedByAi: [],
      picked: ranked
        .slice(0, COMP_RULES.maxComps)
        .map((m) => ({ ...m, reason: ruleReason(m) })),
    };
    if (!env.ANTHROPIC_API_KEY || candidates.length === 0) return out;
    if (timeLeft() < MIN_REVIEW_MS) {
      out.aiError =
        "Claude's review was skipped so comps finish in time (the listing pages were slow).";
      return out;
    }
    try {
      const listingNotes = await within(
        fetchListingNotes(candidates, env.SERPER_API_KEY),
        Math.min(NOTES_MAX_MS, timeLeft() - MIN_REVIEW_MS),
        () => candidates.map(() => ""),
      );
      const review = await within(
        claudeReview(property, candidates, env.ANTHROPIC_API_KEY, listingNotes),
        timeLeft() - 3000,
        () => {
          throw new Error("Claude's review took too long");
        },
      );
      out.picked = pickReviewed(candidates, review, COMP_RULES.maxComps).map(
        ({ index, reason, condition }) => ({
          ...candidates[index],
          reason: reason || ruleReason(candidates[index]),
          condition,
        }),
      );
      out.removedByAi = review.removed.map(({ id, reason }) => ({
        address: candidates[Number(id)].address,
        reason,
      }));
      out.method = "claude";
    } catch (err) {
      out.aiError = err.message;
      console.warn("run-comps: Claude unavailable, using rules:", err.message);
    }
    return out;
  };
  let reviewed = await reviewRanked(ranking.ranked);
  // Claude found none of the sales fit: widen and look again.
  while (reviewed.picked.length === 0 && canWiden()) {
    await widen();
    reviewed = await reviewRanked(ranking.ranked);
  }
  const { ranked, strictCount, excluded, acrossHighway, distressed, unknown } =
    ranking;
  const { candidates, method, aiError, removedByAi, picked } = reviewed;

  const topComps = picked.map((c) => ({
    address: c.address,
    meetsRules: c.misses.length === 0,
    differs: c.misses.length
      ? c.misses.map(([, label]) => label).join(" · ")
      : null,
    price: c.price,
    beds: c.beds,
    baths: c.baths,
    sqft: isNum(c.sqft) ? c.sqft : null,
    lotSqft: isNum(c.lotSqft) ? c.lotSqft : null,
    yearBuilt: isNum(c.yearBuilt) ? c.yearBuilt : null,
    soldDate: c.soldDate,
    distance: c.distance,
    lat: c.lat,
    lng: c.lng,
    url: c.url,
    source: "Redfin",
    reason: c.reason,
    // "renovated", "as-is" or "unknown" (as Claude judged it; "unknown"
    // without Claude).
    condition: c.condition || "unknown",
  }));
  // The other nearby sales that were looked at but not picked, with why
  // (Claude's reason when it removed one), for a full list of comps.
  const pickedAddresses = new Set(picked.map((c) => c.address));
  const removedReasons = new Map(
    removedByAi.map(({ address: a, reason }) => [a, reason]),
  );
  const otherSales = candidates
    .filter((c) => !pickedAddresses.has(c.address))
    .map((c) => ({
      address: c.address,
      price: c.price,
      beds: c.beds,
      baths: c.baths,
      sqft: isNum(c.sqft) ? c.sqft : null,
      yearBuilt: isNum(c.yearBuilt) ? c.yearBuilt : null,
      soldDate: c.soldDate,
      distance: c.distance,
      url: c.url,
      reason:
        removedReasons.get(c.address) ||
        (c.misses.length
          ? c.misses.map(([, label]) => label).join(" · ")
          : "Less alike than the comps picked"),
    }));
  const outsideRules = topComps.filter((c) => !c.meetsRules).length;
  // ARV is the value after repair: when enough comps look renovated, only
  // their sales set it.
  const renovated = topComps.filter((c) => c.condition === "renovated");
  const arvComps =
    renovated.length >= COMP_RULES.minRenovatedComps ? renovated : topComps;
  // Without its size, a unit's comps say little: one complex can sell for
  // several times another down the street. No ARV beats a wrong one.
  const unsizedUnit =
    topComps.length > 0 && unitOf(address) !== null && !isNum(property.sqft);
  const { arvEstimate: compsArv, arvBasis: basis } = unsizedUnit
    ? {
        arvEstimate: null,
        arvBasis:
          "This is a unit and its size couldn't be found, so the comps weren't used for an ARV.",
      }
    : estimateArv(arvComps, property.sqft);
  const arvBasis =
    !unsizedUnit && arvComps === renovated && renovated.length < topComps.length
      ? `${basis} Only the ${renovated.length} comps that look renovated count — the others look as-is or unclear.`
      : basis;
  const { arvEstimate, note: blendNote } = blendArv({
    compsArv,
    estimates,
    state,
  });
  const estimateNote = !unsizedUnit
    ? blendNote
    : arvEstimate !== null
      ? "The ARV is the sites' own estimate."
      : null;
  // The photo is optional: it doesn't hold up the comps.
  const photo = await within(photoData, Math.max(timeLeft(), 1000), () => null);

  return {
    address,
    location,
    listingUrls,
    sourceErrors: Object.fromEntries(
      Object.entries(sources)
        .filter(([, s]) => s.error)
        .map(([key, s]) => [key, s.error]),
    ),
    property,
    // What each site said, so differences can be spotted and corrected.
    subjectSources: Object.fromEntries(
      Object.entries(sources)
        .filter(([, src]) => src.data)
        .map(([key, src]) => [
          key,
          Object.fromEntries(
            [
              "propertyType",
              "publicRecordsType",
              "beds",
              "baths",
              "sqft",
              "lotSqft",
              "yearBuilt",
            ].map((f) => [
              f,
              f === "propertyType" || f === "publicRecordsType"
                ? (src.data[f] ?? null)
                : saneValue(f, src.data[f]),
            ]),
          ),
        ]),
    ),
    adjusted: Boolean(adjust),
    // The property's sales, listings and taxes, from the same pages (none
    // on a re-run, which doesn't scrape).
    history: adjust ? null : historyFromSources(sources, address),
    // The listing's main photo (none on a re-run, or when it couldn't be
    // downloaded).
    photo,
    criteria: {
      radiusMiles: COMP_RULES.radiusMiles,
      soldWithinDays: COMP_RULES.soldWithinDays,
      beds: property.beds,
      baths: property.baths,
      searchRadiusMiles: search.miles,
      searchDays: search.days,
      widened: search !== SEARCH && search !== COMPLEX_SEARCH,
      // Only sales in the unit's own building or complex were used.
      sameComplex: ranking.sameComplex,
      yearBuiltFrom: isNum(property.yearBuilt)
        ? property.yearBuilt - COMP_RULES.yearBuiltTolerance
        : null,
      yearBuiltTo: isNum(property.yearBuilt)
        ? property.yearBuilt + COMP_RULES.yearBuiltTolerance
        : null,
      sqftFrom: isNum(property.sqft)
        ? Math.round(property.sqft * (1 - COMP_RULES.sqftTolerance))
        : null,
      sqftTo: isNum(property.sqft)
        ? Math.round(property.sqft * (1 + COMP_RULES.sqftTolerance))
        : null,
      lotFrom: isNum(property.lotSqft)
        ? Math.round(property.lotSqft * (1 - COMP_RULES.lotTolerance))
        : null,
      lotTo: isNum(property.lotSqft)
        ? Math.round(property.lotSqft * (1 + COMP_RULES.lotTolerance))
        : null,
      // False when OpenStreetMap couldn't be reached, so sales across a
      // highway weren't screened out.
      highwayCheck: highways !== null,
      unknown,
    },
    stats: {
      nearbySales: ranked.length,
      matched: strictCount,
      outsideRules,
      excluded,
      acrossHighway,
      distressed,
      removedByAi,
    },
    topComps,
    otherSales,
    arvEstimate,
    // The ARV from the comps alone, and the sites' own estimates.
    compsArv,
    valueEstimates: estimates,
    nonDisclosureState: NON_DISCLOSURE_STATES[state] ? state : null,
    rentEstimate: property.rentEstimate,
    summary: [
      ranking.sameComplex && topComps.length > 0
        ? "Only sales in the same building or complex were used."
        : null,
      topComps.length === 0
        ? `No homes sold within ${search.miles} mi in the last ${Math.round(search.days / 30.4)} months.`
        : arvBasis,
      estimateNote,
      // A duplex valued against single-family homes (or the reverse) can
      // be far off, so say when the type wasn't settled.
      !property.propertyType && unitOf(address) === null && topComps.length > 0
        ? "The property's type (single family or multi-family) couldn't be confirmed, so comps weren't held to one — check it before relying on the ARV."
        : null,
      outsideRules > 0
        ? `${plural(outsideRules, "comp")} ${outsideRules === 1 ? "falls" : "fall"} outside the comp rules — see how each differs.`
        : null,
    ]
      .filter(Boolean)
      .join(" "),
    method,
    ...(aiError ? { aiError } : {}),
  };
}
