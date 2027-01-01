import { APP_TEXT } from "../constants/strings.js";

// A property's main listing photo ({ url, data }), from its Zillow, Redfin
// or Realtor.com page; null when it has none. `photoUrl` is one already
// known (Muse's), tried first. Served by the listings function, as
// Vercel's Hobby plan allows 12 functions.
//
// A lookup takes up to a minute, so one that's still going, or finished,
// is shared by every window that asks for the same address; a failed one
// can be asked again.
const lookups = new Map();

export function requestListingPhoto(address, photoUrl = null) {
  const key = `${address}|${photoUrl || ""}`;
  if (!lookups.has(key)) {
    const lookup = load(address, photoUrl);
    lookups.set(key, lookup);
    lookup.catch(() => lookups.delete(key));
  }
  return lookups.get(key);
}

// Looks again next time, e.g. after the user asks to.
export function forgetListingPhoto(address, photoUrl = null) {
  lookups.delete(`${address}|${photoUrl || ""}`);
}

async function load(address, photoUrl) {
  const res = await fetch("/api/market-listings", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ photoAddress: address, photoUrl }),
  });
  const data = await res.json().catch(() => null);
  if (res.ok && data) return data.photo;
  throw new Error(
    data?.error || APP_TEXT.loadingTheListingPhotoFailed(res.status),
  );
}
