// Vacant lots are valued off new construction: the average sold price of
// new builds in the area, times this share. Used by the server
// (api/_lib/museComps.js) and the app.
export const LOT_VALUE_SHARE = 0.1;

// "Land", "Vacant Lot", "vacant land", "Lot / land".
export function isLandType(type) {
  return /\b(land|lot)\b/i.test(String(type || ""));
}

// Whether a deal or lead is a vacant lot: its comps were run as one, or
// its property type says so.
export function isVacantLot(item) {
  return Boolean(item?.compsResult?.lot) || isLandType(item?.propertyType);
}
