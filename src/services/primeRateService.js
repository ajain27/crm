// The New York Fed's daily rates: free, no key, and open to web pages.
const URL =
  "https://markets.newyorkfed.org/api/rates/unsecured/effr/last/1.json";

// Banks set the US prime rate 3 points above the top of the Fed's target
// range, and move it when the Fed does.
const PRIME_OVER_TARGET = 3;

// Today's US prime rate: { rate, asOf } (asOf: "2026-12-24").
export async function fetchPrimeRate() {
  const res = await fetch(URL);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const latest = (await res.json())?.refRates?.[0];
  const top = latest?.targetRateTo;
  if (typeof top !== "number" || !latest.effectiveDate) {
    throw new Error("Unexpected answer from the New York Fed");
  }
  return { rate: top + PRIME_OVER_TARGET, asOf: latest.effectiveDate };
}
