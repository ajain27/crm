import { parseCsv } from "../leads/countyRecords/countyRecordsCsv";
import { addressKey } from "./marketDeals";
import { ON_MARKET_DEALS_TEXT } from "../../constants/strings.js";

// Homes from a CSV downloaded from a Redfin search ("Download All"), as
// On Market listings. SALE TYPE isn't kept: everything here is on market.

// Which tab a home is on.
export const IMPORT_TABS = [
  { id: "single", label: ON_MARKET_DEALS_TEXT.singleFamily },
  { id: "multi", label: ON_MARKET_DEALS_TEXT.multiFamily },
];

export const importTabOf = (l) =>
  l.homeType === "MULTI_FAMILY" ? "multi" : "single";

// Redfin's property types as the app's home types (see HOME_TYPES).
function homeTypeOf(propertyType) {
  const t = propertyType.toLowerCase();
  if (/multi|duplex|triplex|fourplex|quadplex/.test(t)) return "MULTI_FAMILY";
  if (/condo|co-op/.test(t)) return "CONDO";
  if (/town/.test(t)) return "TOWNHOUSE";
  if (/mobile|manufactured/.test(t)) return "MANUFACTURED";
  if (/land|lot/.test(t)) return "LOT";
  return "SINGLE_FAMILY";
}

// "135900" or "$135,900" → 135900; null when blank or not a number.
function number(text) {
  const clean = text.replace(/[$,\s]/g, "");
  return /^-?\d*\.?\d+$/.test(clean) ? Number(clean) : null;
}

// Only Redfin's own pages: the link is opened from the app.
const redfinPage = (url) =>
  /^https:\/\/(www\.)?redfin\.com\//i.test(url) ? url : null;

// The same home always gets the same id, so importing it again updates it.
function listingId({ redfinUrl, street, city, state, zip }) {
  const home = redfinUrl?.match(/\/home\/(\d+)/)?.[1];
  const key = home || addressKey(`${street} ${city} ${state}`, zip);
  return `redfin-${key.replace(/[^a-z0-9]+/gi, "-")}`;
}

// The file's homes, and how many rows were left out and why:
// { listings, skipped: { land, sold, noAddress } }. Throws when the file
// isn't a Redfin download.
export function parseRedfinCsv(text) {
  const [header = [], ...rows] = parseCsv(text);
  const names = header.map((h) => h.trim().toUpperCase());
  // The link's column name goes on: "URL (SEE https://…)".
  const urlColumn = names.findIndex((n) => n.startsWith("URL"));
  if (["ADDRESS", "PRICE", "PROPERTY TYPE"].some((n) => !names.includes(n))) {
    throw new Error(ON_MARKET_DEALS_TEXT.thisDoesntLookLikeARedfin);
  }

  const byId = new Map();
  const skipped = { land: 0, sold: 0, noAddress: 0 };
  rows.forEach((row) => {
    const get = (name) => (row[names.indexOf(name)] || "").trim();
    // Blank lines, and Redfin's note about MLS rules under the header.
    if (row.filter((cell) => cell.trim()).length < 2) return;
    const street = get("ADDRESS");
    if (!street) {
      skipped.noAddress += 1;
      return;
    }
    const propertyType = get("PROPERTY TYPE");
    const homeType = homeTypeOf(propertyType);
    if (homeType === "LOT") {
      skipped.land += 1;
      return;
    }
    const statusText = get("STATUS");
    if (/^sold$/i.test(statusText) || get("SOLD DATE")) {
      skipped.sold += 1;
      return;
    }
    const city = get("CITY");
    const state = get("STATE OR PROVINCE").toUpperCase();
    const zip = get("ZIP OR POSTAL CODE");
    const redfinUrl = redfinPage((row[urlColumn] || "").trim());
    const id = listingId({ redfinUrl, street, city, state, zip });
    byId.set(id, {
      id,
      address: [street, city, [state, zip].filter(Boolean).join(" ")]
        .filter(Boolean)
        .join(", "),
      street,
      city,
      state,
      zip,
      price: number(get("PRICE")),
      beds: number(get("BEDS")),
      baths: number(get("BATHS")),
      sqft: number(get("SQUARE FEET")),
      lotSqft: number(get("LOT SIZE")),
      yearBuilt: number(get("YEAR BUILT")),
      daysOnMarket: number(get("DAYS ON MARKET")),
      hoa: number(get("HOA/MONTH")),
      location: get("LOCATION"),
      homeType,
      propertyType,
      statusText,
      openHouseStart: get("NEXT OPEN HOUSE START TIME"),
      openHouseEnd: get("NEXT OPEN HOUSE END TIME"),
      mls: get("MLS#") || null,
      mlsSource: get("SOURCE"),
      redfinUrl,
      lat: number(get("LATITUDE")),
      lng: number(get("LONGITUDE")),
      // Listings from a search name the keywords they matched.
      keywords: [],
    });
  });
  return { listings: [...byId.values()], skipped };
}

const homes = (n) => `${n} ${n === 1 ? "home" : "homes"}`;

// "Imported 14 homes: 2 single family, 12 multi family. 3 were already
// here and got updated. Left out 1 land listing."
export function importSummary({ listings, skipped }, alreadyHere) {
  const multi = listings.filter((l) => importTabOf(l) === "multi").length;
  const left = [
    skipped.land && `${skipped.land} land`,
    skipped.sold && `${skipped.sold} sold`,
    skipped.noAddress && `${skipped.noAddress} without an address`,
  ].filter(Boolean);
  return [
    ON_MARKET_DEALS_TEXT.importedSingleFamilyMultiFamily(
      homes(listings.length),
      listings.length - multi,
      multi,
    ),
    alreadyHere > 0 && `${homes(alreadyHere)} already here updated.`,
    left.length > 0 && ON_MARKET_DEALS_TEXT.leftOut(left.join(", ")),
  ]
    .filter(Boolean)
    .join(" ");
}
