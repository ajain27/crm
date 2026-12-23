// The comp rules and helpers shared by every step.

export const COMP_RULES = {
  radiusMiles: 0.5,
  soldWithinDays: 90,
  yearBuiltTolerance: 5,
  // A comp's size within this share of the subject's (±25%). Bigger homes
  // sell for less per sq ft, so far-off sizes skew a $/sq ft ARV.
  sqftTolerance: 0.25,
  // A comp's lot within this share of the subject's (±50%). Lots vary more
  // than house sizes, but a much bigger or smaller lot changes the value.
  lotTolerance: 0.5,
  maxComps: 5,
  // The ARV never goes more than this share over the highest comp sale.
  arvOverTopSale: 0.1,
  // For a property much smaller than its comps, each sq ft of difference
  // is worth this share of a comp's $/sq ft: smaller homes sell for more
  // per sq ft, so scaling $/sq ft straight down undervalues them.
  sqftDifferenceValue: 0.5,
  // How many comps that look renovated it takes for the ARV to be worked
  // out from them alone.
  minRenovatedComps: 2,
  // A unit with fewer same-complex sales than this looks 12 months back.
  minComplexComps: 3,
  // Sales under this share of the area's typical price per sq ft (or price,
  // without a size) are taken as distressed and left out — ARV is the
  // value after repair, so as-is shells and auction sales don't count.
  distressedShare: 0.4,
  // Sales are gathered this far out so there are always enough to fill 5
  // comps; ones outside the rules are labeled with how they differ.
  searchRadiusMiles: 1,
  searchDays: 180,
  // When that finds no comps, the search goes out to each of these in
  // turn (over 12 months) until it does: 2 mi, then 5, then 10.
  wideSearchRadiusMiles: [2, 5, 10],
  wideSearchDays: 365,
};

// The areas sales are gathered from: the usual one, then the wider ones,
// tried in order while there are still no comps.
export const SEARCH = {
  miles: COMP_RULES.searchRadiusMiles,
  days: COMP_RULES.searchDays,
};
export const WIDE_SEARCHES = COMP_RULES.wideSearchRadiusMiles.map((miles) => ({
  miles,
  days: COMP_RULES.wideSearchDays,
}));
// For a unit: further back, for more sales in its own building or complex.
export const COMPLEX_SEARCH = {
  miles: COMP_RULES.searchRadiusMiles,
  days: COMP_RULES.wideSearchDays,
};
export const SEARCHES = [SEARCH, ...WIDE_SEARCHES];

export const isNum = (v) =>
  typeof v === "number" && Number.isFinite(v) && v > 0;

// Broad type buckets so "Single Family Residential" matches "Single Family"
// and a county's "Two Family Flat" matches Redfin's "Multi-Family (2-4 Unit)".
export function typeBucket(type) {
  const t = String(type || "").toLowerCase();
  if (!t) return null;
  if (
    /multi|duplex|triplex|fourplex|quadplex|2-4|(two|three|four|2|3|4)[ -]?(family|unit)|income/.test(
      t,
    )
  ) {
    return "multi";
  }
  if (/condo|co-?op|apartment/.test(t)) return "condo";
  if (/town/.test(t)) return "townhouse";
  if (/single|house|residential|detached/.test(t)) return "single";
  return t;
}

export function distanceMiles(a, b) {
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 3958.8 * 2 * Math.asin(Math.sqrt(h));
}

export function errorWithStatus(message, status) {
  const error = new Error(message);
  error.status = status;
  return error;
}
