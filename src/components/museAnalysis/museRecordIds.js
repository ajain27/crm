import { dealAddress } from "../leads/leadDuplicates";

// The ids a record's Muse analyses are kept under: its own and, for a deal
// made from a lead or an On Market listing, that one's, so what Muse said
// there (or is still working on) shows on the deal too.
export const listingRecordId = (listingId) => `listing:${listingId}`;

export function museRecordIds(record) {
  if (!record?.id) return [];
  // Deals added before listingId was kept: the id is in the Zillow link.
  const listingId =
    record.listingId ||
    (record.source === "On Market Deals" &&
      String(record.listingUrl || "").match(/(\d+)_zpid/)?.[1]);
  return [
    record.id,
    listingId && listingRecordId(listingId),
    record.fromLead?.id,
  ].filter(Boolean);
}

// The property's address on one line. Deals keep the city, state and ZIP
// apart; leads and listings have them in the address.
export function buyerReportAddress(record) {
  const address = String(record?.address || "").trim();
  return address.includes(",") ? address : dealAddress(record).trim();
}

// The id an address's end-buyer report is kept under.
export function buyerReportRecordId(address) {
  const key = String(address || "")
    .replace(/,?\s*(USA|United States)\s*$/i, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  return key ? `buyer:${key}` : "";
}

// Whether Muse is working on the record's end-buyer report. `statuses`: see
// analysisStatuses.
export const reportWaiting = (statuses, record) =>
  statuses[buyerReportRecordId(buyerReportAddress(record))] === "waiting";
