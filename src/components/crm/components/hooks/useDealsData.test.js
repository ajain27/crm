import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";

const live = { onData: null, onError: null, stop: vi.fn() };
const subscribeToDeals = vi.fn((_userId, onData, onError) => {
  live.onData = onData;
  live.onError = onError;
  return live.stop;
});
const deleteDealById = vi.fn();

vi.mock("../../../../firebase/firestoreService", () => ({
  subscribeToDeals: (...args) => subscribeToDeals(...args),
  deleteDealById: (...args) => deleteDealById(...args),
}));

const { useDealsData } = await import("./useDealsData");

beforeEach(() => {
  subscribeToDeals.mockClear();
  live.stop.mockClear();
  deleteDealById.mockReset();
  vi.spyOn(global, "alert").mockImplementation(() => {});
  vi.spyOn(window, "confirm").mockReturnValue(true);
});

const one = { id: "d1", address: "1 Main", tags: { a: 1, b: [1, 2] } };
const two = { id: "d2", address: "2 Main" };
const ids = (result) => result.current.deals.map((d) => d.id);

function signedIn(deals) {
  const view = renderHook(({ user }) => useDealsData({ currentUser: user }), {
    initialProps: { user: { id: "u1" } },
  });
  if (deals) act(() => live.onData(deals));
  return view;
}

describe("useDealsData", () => {
  it("sets deals=[] and isLoading=false when no user is signed in", () => {
    const { result } = renderHook(() => useDealsData({ currentUser: null }));
    expect(result.current.isLoading).toBe(false);
    expect(result.current.deals).toEqual([]);
    expect(subscribeToDeals).not.toHaveBeenCalled();
  });

  it("follows the current user's deals until they sign out", () => {
    const { result, rerender } = signedIn();
    expect(result.current.isLoading).toBe(true);
    act(() => live.onData([one]));
    expect(result.current.isLoading).toBe(false);
    expect(result.current.deals).toEqual([one]);
    rerender({ user: null });
    expect(live.stop).toHaveBeenCalled();
    expect(result.current.deals).toEqual([]);
  });

  it("shows a deal added elsewhere, first, without a refresh", () => {
    const { result } = signedIn([one, two]);
    act(() => live.onData([one, { id: "d3", address: "3 Main" }, two]));
    expect(ids(result)).toEqual(["d3", "d1", "d2"]);
    act(() => live.onData([two]));
    expect(ids(result)).toEqual(["d2"]);
  });

  it("lists a deal once when the page adds it and it also arrives live", () => {
    const { result } = signedIn([one]);
    act(() => live.onData([one, two]));
    act(() => result.current.setDeals((prev) => [{ ...two }, ...prev]));
    expect(ids(result)).toEqual(["d2", "d1"]);
  });

  it("keeps unchanged deals as they were, so open edits aren't dropped", () => {
    const { result } = signedIn([one, two]);
    const before = result.current.deals[0];
    act(() =>
      live.onData([
        { tags: { b: [1, 2], a: 1 }, address: "1 Main", id: "d1" },
        { ...two, address: "2 Elm" },
      ]),
    );
    expect(result.current.deals[0]).toBe(before);
    expect(result.current.deals[1].address).toBe("2 Elm");
  });

  it("captures errorMessage on a load failure", () => {
    const { result } = signedIn();
    act(() => live.onError(new Error("net")));
    expect(result.current.isLoading).toBe(false);
    expect(result.current.errorMessage).toMatch(/Unable to load deals/);
  });

  it("deleteDeal removes the deal after user confirms", async () => {
    deleteDealById.mockResolvedValue(undefined);
    const { result } = signedIn([one]);
    await act(async () => {
      await result.current.deleteDeal("d1");
    });
    expect(deleteDealById).toHaveBeenCalledWith("d1");
    expect(result.current.deals).toHaveLength(0);
  });

  it("deleteDeal does nothing when user cancels confirm", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(false);
    const { result } = signedIn([one]);
    await act(async () => {
      await result.current.deleteDeal("d1");
    });
    expect(deleteDealById).not.toHaveBeenCalled();
    expect(result.current.deals).toHaveLength(1);
  });

  it("persist replaces deals array", () => {
    const { result } = signedIn([]);
    act(() => result.current.persist([{ id: "new", address: "X" }]));
    expect(result.current.deals).toHaveLength(1);
  });
});
