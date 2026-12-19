// Pure helpers shared by the Dashboard and the power dialer's API
// (api/_lib/voice/), so both agree on which numbers a CRM deal has. They
// live under src/ because the browser can't load modules from api/.

// The id the power dialer uses for a CRM deal (a "properties" document),
// and back.
export const dealDialId = (dealId) => `deal:${dealId}`;
export function parseDealDialId(id) {
  const match = String(id || "").match(/^deal:(.+)$/);
  return match ? match[1] : null;
}

// The numbers shown for a deal on the Dashboard: the seller's (or, without
// one, the agent's), then any more the seller has.
export function dealPhones(deal) {
  return [deal?.sellerPhone || deal?.agentPhone, ...(deal?.sellerPhones || [])]
    .map((p) => String(p || "").trim())
    .filter(Boolean);
}

// "12 Oak St, Houston, TX 77002": the state lets the server work out the
// seller's time zone for calling hours.
export function dealFullAddress(deal) {
  const stateZip = [deal?.state, deal?.zipCode].filter(Boolean).join(" ");
  return [deal?.address, deal?.city, stateZip].filter(Boolean).join(", ");
}
