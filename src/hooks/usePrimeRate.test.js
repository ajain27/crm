import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { usePrimeRate } from "./usePrimeRate";

vi.unmock("../services/primeRateService");

const HOUR = 60 * 60 * 1000;
const answer = (targetRateTo, effectiveDate = "2026-12-24") => ({
  ok: true,
  json: async () => ({ refRates: [{ effectiveDate, targetRateTo }] }),
});
const cache = (rate, age) =>
  localStorage.setItem(
    "primeRate_cache_v1",
    JSON.stringify({ rate, asOf: "2026-05-01", fetchedAt: Date.now() - age }),
  );

beforeEach(() => {
  localStorage.clear();
  vi.spyOn(global, "fetch").mockResolvedValue(answer(4.5));
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("usePrimeRate", () => {
  it("is 3 points over the Fed's target, and remembered", async () => {
    const { result } = renderHook(() => usePrimeRate());
    await waitFor(() => expect(result.current.source).toBe("live"));
    expect(result.current).toMatchObject({ rate: 7.5, asOf: "2026-12-24" });
    expect(JSON.parse(localStorage.getItem("primeRate_cache_v1")).rate).toBe(
      7.5,
    );
  });

  it("uses a rate from the last few hours without asking again", () => {
    cache(6.5, HOUR);
    const { result } = renderHook(() => usePrimeRate());
    expect(result.current).toMatchObject({ rate: 6.5, source: "cache" });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("shows an older rate until the new one arrives", async () => {
    cache(6.5, 25 * HOUR);
    const { result } = renderHook(() => usePrimeRate());
    expect(result.current.rate).toBe(6.5);
    await waitFor(() => expect(result.current.rate).toBe(7.5));
  });

  it("keeps the last rate when the lookup fails", async () => {
    cache(6.5, 25 * HOUR);
    fetch.mockRejectedValue(new Error("network"));
    const { result } = renderHook(() => usePrimeRate());
    await waitFor(() => expect(result.current.error).toBe("network"));
    expect(result.current).toMatchObject({ rate: 6.5, source: "cache" });
  });

  it("uses the built-in rate when there's nothing else", async () => {
    fetch.mockResolvedValue({ ok: true, json: async () => ({}) });
    const { result } = renderHook(() => usePrimeRate());
    await waitFor(() => expect(result.current.error).not.toBeNull());
    expect(result.current).toMatchObject({ rate: 7.25, source: "fallback" });
  });

  it("looks again while the page stays open", async () => {
    vi.useFakeTimers();
    cache(6.5, 0);
    const { result } = renderHook(() => usePrimeRate());
    await act(() => vi.advanceTimersByTimeAsync(6 * HOUR));
    expect(result.current).toMatchObject({ rate: 7.5, source: "live" });
  });
});
