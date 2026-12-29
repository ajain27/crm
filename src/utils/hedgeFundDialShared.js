// Shared helpers for dialing Hedge Funds through the Power Dialer
// (used by both the browser UI and api/_lib/voice/dialer.js).

export const HEDGE_FUND_DIAL_PREFIX = "hedgefund:";

export function hedgeFundDialId(id) {
  return id ? `${HEDGE_FUND_DIAL_PREFIX}${id}` : "";
}

export function parseHedgeFundDialId(dialId) {
  const s = String(dialId || "");
  return s.startsWith(HEDGE_FUND_DIAL_PREFIX)
    ? s.slice(HEDGE_FUND_DIAL_PREFIX.length)
    : null;
}

export function hedgeFundPhones(fund) {
  if (!fund) return [];
  const raw = [
    fund.phone,
    fund.phone2,
    ...(Array.isArray(fund.phones) ? fund.phones : []),
  ];
  return raw.map((p) => String(p || "").trim()).filter(Boolean);
}
