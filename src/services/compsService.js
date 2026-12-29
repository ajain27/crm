// Property lookups through /api/run-comps, and reading a typed lot size.
// Comps themselves come from Muse (see RunCompsModal).

// A lot size as typed — "6,500", "6500 sq ft", "0.25 ac", "1.5 acres" —
// in sq ft, or null. A bare number under 100 is taken as acres (no lot is
// that small in sq ft).
export function lotSqftFromText(text) {
  const raw = String(text ?? "").toLowerCase();
  const n = Number(raw.replace(/[^\d.]/g, ""));
  if (!raw.trim() || !Number.isFinite(n) || n <= 0) return null;
  const acres = /\bac/.test(raw) || (!/sq|ft|sf/.test(raw) && n < 100);
  return Math.round(acres ? n * 43560 : n);
}

// The property's own Redfin page, found by the comps service's search;
// null when there's none (or the search failed). Remembered per address.
const redfinPages = new Map();
export async function requestRedfinUrl(address) {
  if (!redfinPages.has(address)) {
    redfinPages.set(
      address,
      fetch("/api/run-comps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ address, redfinLink: true }),
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => data?.url || null)
        .catch(() => null),
    );
  }
  const url = await redfinPages.get(address);
  if (!url) redfinPages.delete(address);
  return url;
}
