// "Run comps" through Muse: what Muse is asked for, and its answer checked
// and turned into the shape /api/run-comps returns, so the comps window,
// the Comps tab, the note and the copied report show either one.
// Requests travel with the "Analyze with AI" ones: see museAnalysis.js.

import { LOT_VALUE_SHARE, isLandType } from "../../src/utils/vacantLot.js";
import { listingPhotoUrl } from "./comps/subject.js";
import { mergeTaxes, mergeTimeline, salesSummary } from "./propertyHistory.js";

export const COMP_STATUSES = ["sold", "pending", "active"];
export const MAX_COMPS = 15;
const MAX_TEXT = 300;
const MAX_COMPS_SUMMARY = 2000;

export const COMPS_TASK = [
  "Find comparable sales (comps) and the after-repair value (ARV) for record.address.",
  "Sold comps are required: always send homes that actually sold, 3 to 5 of them, and work the ARV out from those. An answer without a sold comp is refused.",
  "A condo, townhome or any unit in a building or complex: use sales in the same building or complex, going back up to 24 months. When it has fewer than 3, add sales of the same kind of home in similar complexes nearby, and say so in the summary. Never use detached houses for a unit.",
  "A house: use the same type, close in beds, baths, size and age, within 0.5 miles and sold in the last 6 months. When there are fewer than 3, look further back (12 months), then further out.",
  "Where sold prices aren't public (Texas, for example), still use the homes that sold: Redfin, Realtor.com, Zillow and agents' pages often show the sale. If only the sold date is shown, send the last list price before the sale and say so in the reason.",
  "Pending and active listings are optional extras, after the sold ones, with their list price and the right status. They never replace sold comps.",
  "If you truly can't find one sale, answer with { id, error } saying where you looked. Never pass a listing off as sold or make up a sale.",
  "Also send the property's own price history, tax history and main listing photo, from its Zillow, Redfin or Realtor.com page or county records, when you can find them.",
  "Only send homes you found on a real page, with its link. Leave a fact out when you don't know it; never guess one.",
].join(" ");

const LOT_TASK =
  "A vacant lot is different: send comps.vacantLot true, and as comps only new-construction homes that sold in the area: built within 2 years of the sale, each with its yearBuilt, within 1 mile and the last 12 months, of the kind that could be built on this lot. Send every one you find, up to 15. With fewer than 3, look out to 3 miles and back 24 months. Don't send lot sales or older homes, and leave arv out: the CRM averages the sold prices and values the lot at 10% of that.";

// What Muse is asked for a property: `property.propertyType` is the CRM's.
export function compsTask(property) {
  return isLandType(property?.propertyType)
    ? `This property is a VACANT LOT. ${LOT_TASK} ${COMPS_TASK}`
    : `${COMPS_TASK} ${LOT_TASK} Check whether the property is a vacant lot before you start.`;
}

export const COMPS_GUIDE = {
  id: "The request's id",
  comps: {
    vacantLot: "true when the property is a vacant lot, else false",
    arv: "After-repair value in dollars, one number, e.g. 385000 (leave out for a vacant lot)",
    rent: "Monthly rent estimate in dollars",
    summary:
      "How you got the ARV, and anything to be careful about, in a few sentences",
    property: {
      propertyType: "e.g. Townhouse",
      beds: 3,
      baths: 2,
      sqft: 1272,
      lotSqft: "Lot in sq ft (leave out for a unit)",
      yearBuilt: 2008,
      zestimate: "In dollars",
      redfinEstimate: "In dollars",
      photoUrl:
        "Direct link to its main listing photo (photos.zillowstatic.com, ssl.cdn-redfin.com or ap.rdcpix.com)",
      priceHistory: [
        {
          date: "YYYY-MM-DD",
          event: "e.g. Sold, Listed for sale, Price change, Pending",
          price: 375000,
        },
      ],
      taxHistory: [{ year: 2025, tax: 5200, assessedValue: 340000 }],
    },
    comps: [
      {
        address: "Full address, with the unit, city, state and zip",
        status: "sold (at least one must be), pending or active",
        price:
          "Sold price (or the last list price when the sold price isn't public, saying so in reason); the list price when pending or active",
        date: "YYYY-MM-DD: when it sold, went pending or was listed",
        beds: 3,
        baths: 3,
        sqft: 1263,
        lotSqft: "Lot in sq ft (leave out for a unit)",
        yearBuilt: 2008,
        distanceMiles: 0,
        condition: "renovated, as-is or unknown",
        reason: "Why it's a comp, in one line, e.g. Same complex, furnished",
        url: "Link to its listing page",
      },
    ],
  },
};

// 368000, "$368,000" or "1,263 sq ft" → a positive number; else null.
export function number(value, { zero = false } = {}) {
  const n =
    typeof value === "number"
      ? value
      : typeof value === "string"
        ? Number(
            value
              .match(
                /^\s*\$?\s*([\d,]*\.?\d+)\s*(?:sq\.? ?ft|sf|mi|miles)?\s*$/i,
              )?.[1]
              .replace(/,/g, "") ?? NaN,
          )
        : NaN;
  return Number.isFinite(n) && (n > 0 || (zero && n === 0)) ? n : null;
}

// One line of text: the comps note is read back line by line, with " — "
// and " · " between its parts.
export const text = (value, max = MAX_TEXT) =>
  typeof value === "string"
    ? value
        .replace(/\s+/g, " ")
        .replace(/ [—·] /g, " - ")
        .trim()
        .slice(0, max)
    : "";

const date = (value) =>
  typeof value === "string" && !Number.isNaN(Date.parse(value))
    ? value.match(/^\d{4}-\d{2}-\d{2}/)?.[0] || null
    : null;

function link(value) {
  try {
    const url = new URL(String(value));
    return /^https?:$/.test(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

function siteName(url) {
  if (!url) return "";
  const host = new URL(url).hostname.replace(/^www\./, "");
  const site = [
    ["zillow.com", "Zillow"],
    ["redfin.com", "Redfin"],
    ["realtor.com", "Realtor.com"],
  ].find(([domain]) => host === domain || host.endsWith(`.${domain}`));
  return site ? site[1] : host;
}

// The property's history in the shape the history tabs show; null when
// Muse sent none.
function history(property) {
  const rows = (list) => (Array.isArray(list) ? list.slice(0, 100) : []);
  const timeline = mergeTimeline({
    muse: rows(property.priceHistory).map((row) => ({
      date: row?.date,
      event: text(row?.event),
      price: number(row?.price),
    })),
  }).map((event) => ({ ...event, sources: ["Muse"] }));
  const taxes = mergeTaxes({
    zillow: rows(property.taxHistory).map((row) => ({
      year: row?.year,
      tax: number(row?.tax),
      assessedValue: number(row?.assessedValue),
    })),
  });
  return timeline.length || taxes.length
    ? { timeline, sales: salesSummary(timeline), taxes }
    : null;
}

// Whether a sold comp was new when it sold.
function newWhenSold(comp) {
  const age = Number(comp.soldDate.slice(0, 4)) - comp.yearBuilt;
  return comp.yearBuilt !== null && age >= -1 && age <= 2;
}

const dollars = (n) => `$${Math.round(n).toLocaleString("en-US")}`;

// A vacant lot's value from its sold new-construction comps: the average
// sold price, times LOT_VALUE_SHARE. Worked out here, not by Muse.
function lotValue(comps) {
  const prices = comps.filter((c) => c.status === "sold").map((c) => c.price);
  const average = Math.round(
    prices.reduce((sum, price) => sum + price, 0) / prices.length,
  );
  return {
    value: Math.round(average * LOT_VALUE_SHARE),
    lot: {
      newBuildAverage: average,
      newBuildCount: prices.length,
      share: LOT_VALUE_SHARE,
    },
  };
}

// Muse's `comps` as { comps } to save, or { error } saying what to fix.
// `property` is what the CRM asked about ({ propertyType }).
export function cleanComps(answer, address, property = {}) {
  if (!answer || typeof answer !== "object" || !Array.isArray(answer.comps)) {
    return {
      error:
        "This is a comps request: send comps { arv, rent, summary, property, comps: [...] } (see respondWith)",
    };
  }
  if (answer.comps.length === 0) {
    return {
      error:
        "comps.comps is empty: send at least one, or { id, error } if there are none",
    };
  }
  const vacantLot =
    isLandType(property?.propertyType) || answer.vacantLot === true;
  const topComps = [];
  for (const [i, c] of answer.comps.entries()) {
    const at = `comps.comps[${i}]`;
    const place = text(c?.address);
    const price = number(c?.price);
    const status = String(c?.status || "")
      .trim()
      .toLowerCase();
    if (!place) return { error: `${at}.address is required` };
    if (price === null) return { error: `${at}.price must be a number` };
    if (!COMP_STATUSES.includes(status)) {
      return { error: `${at}.status must be sold, pending or active` };
    }
    const url = link(c.url);
    // A sale has to be one that can be looked up.
    if (status === "sold" && !date(c.date)) {
      return { error: `${at}.date (when it sold, YYYY-MM-DD) is required` };
    }
    if (status === "sold" && !url) {
      return { error: `${at}.url (the page showing the sale) is required` };
    }
    const condition = String(c.condition || "")
      .trim()
      .toLowerCase();
    topComps.push({
      address: place,
      status,
      price,
      soldDate: status === "sold" ? date(c.date) : null,
      statusDate: status === "sold" ? null : date(c.date),
      beds: number(c.beds, { zero: true }),
      baths: number(c.baths),
      sqft: number(c.sqft),
      lotSqft: number(c.lotSqft),
      yearBuilt: number(c.yearBuilt),
      distance: number(c.distanceMiles, { zero: true }),
      condition: ["renovated", "as-is"].includes(condition)
        ? condition
        : "unknown",
      reason: text(c.reason),
      url,
      source: siteName(url),
      differs: null,
    });
    if (vacantLot && status === "sold" && !newWhenSold(topComps.at(-1))) {
      return {
        error: `${at} isn't new construction: this is a vacant lot, so send only homes built within 2 years of the sale, with yearBuilt`,
      };
    }
  }
  const arv = number(answer.arv);
  if (arv === null && !vacantLot)
    return { error: "comps.arv must be one number" };
  const p = answer.property || {};
  const zestimate = number(p.zestimate);
  const redfinEstimate = number(p.redfinEstimate);
  const known = [zestimate, redfinEstimate].filter((n) => n !== null);
  if (!topComps.some((c) => c.status === "sold")) {
    return {
      error:
        "Send sold comps: none of these sold. Look further back (up to 24 months) or at similar complexes or homes nearby, or send { id, error } if you can't find one sale",
    };
  }
  // Sold ones first, each group in Muse's order.
  topComps.sort((a, b) => (b.status === "sold") - (a.status === "sold"));
  const shown = topComps.slice(0, MAX_COMPS);
  const { value, lot } = vacantLot
    ? lotValue(shown)
    : { value: arv, lot: null };
  const lotSummary = lot
    ? `Vacant lot: ${lot.newBuildCount} new-construction ${lot.newBuildCount === 1 ? "home" : "homes"} sold nearby for ${lot.newBuildCount === 1 ? "" : "an average of "}${dollars(lot.newBuildAverage)}. The lot is valued at ${Math.round(LOT_VALUE_SHARE * 100)}% of that: ${dollars(value)}.`
    : "";
  return {
    comps: {
      method: "muse",
      address,
      location: null,
      // A vacant lot's is the lot's value (see `lot`).
      arvEstimate: value,
      lot,
      rentEstimate: number(answer.rent),
      summary: [lotSummary, text(answer.summary, MAX_COMPS_SUMMARY)]
        .filter(Boolean)
        .join(" "),
      property: {
        propertyType: text(p.propertyType) || null,
        beds: number(p.beds, { zero: true }),
        baths: number(p.baths),
        sqft: number(p.sqft),
        lotSqft: number(p.lotSqft),
        yearBuilt: number(p.yearBuilt),
      },
      photoUrl: listingPhotoUrl({ ogImage: p.photoUrl }),
      history: history(p),
      valueEstimates: known.length
        ? {
            zestimate,
            redfinEstimate,
            average: Math.round(
              known.reduce((sum, n) => sum + n, 0) / known.length,
            ),
          }
        : null,
      topComps: shown,
    },
  };
}
