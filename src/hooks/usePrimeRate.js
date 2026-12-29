import { useEffect, useState } from "react";
import { fetchPrimeRate } from "../services/primeRateService";

// Shown only until the first live rate arrives in this browser.
const FALLBACK = { rate: 7.25, asOf: "2026-12-24" };

const CACHE_KEY = "primeRate_cache_v1";
const CACHE_MAX_AGE_MS = 6 * 60 * 60 * 1000;

function readCache() {
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY));
    return typeof cached?.rate === "number" &&
      typeof cached?.fetchedAt === "number"
      ? cached
      : null;
  } catch {
    return null;
  }
}

const isFresh = (cached) =>
  Boolean(cached) && Date.now() - cached.fetchedAt < CACHE_MAX_AGE_MS;

function writeCache(live) {
  try {
    localStorage.setItem(
      CACHE_KEY,
      JSON.stringify({ ...live, fetchedAt: Date.now() }),
    );
  } catch {
    /* localStorage unavailable or full — silently ignore */
  }
}

// The US prime rate, live: { rate, asOf, source, error }. Looked up again
// every few hours, also while the page stays open. If that fails, the last
// rate it got stays ("cache"), else the built-in one ("fallback").
export function usePrimeRate() {
  const [state, setState] = useState(() => {
    const cached = readCache();
    return {
      rate: cached?.rate ?? FALLBACK.rate,
      asOf: cached ? cached.asOf : FALLBACK.asOf,
      source: cached ? "cache" : "fallback",
      error: null,
    };
  });

  useEffect(() => {
    let cancelled = false;
    async function refresh() {
      try {
        const live = await fetchPrimeRate();
        writeCache(live);
        if (!cancelled) setState({ ...live, source: "live", error: null });
      } catch (err) {
        if (!cancelled) {
          setState((prev) => ({ ...prev, error: err?.message || String(err) }));
        }
      }
    }
    if (!isFresh(readCache())) refresh();
    const timer = setInterval(refresh, CACHE_MAX_AGE_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  return state;
}
