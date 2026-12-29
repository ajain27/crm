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
