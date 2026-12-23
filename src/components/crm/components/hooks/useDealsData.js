import { useCallback, useEffect, useState } from "react";
import {
  subscribeToDeals,
  deleteDealById,
} from "../../../../firebase/firestoreService";
import { uniqueById } from "../../../leads/leadUtils";

const isObject = (value) => value !== null && typeof value === "object";

// Whether two saved values hold the same data, whatever order their fields
// are in; a field set to undefined counts as missing.
function sameData(a, b) {
  if (Object.is(a, b)) return true;
  if (!isObject(a) || !isObject(b)) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].every((key) =>
    sameData(a[key], b[key]),
  );
}

// `next` with one entry per id, keeping the deal objects from `prev` that
// didn't change: an open deal window takes a new object as a changed deal
// and would drop unsaved edits.
export function reconcileDeals(prev, next) {
  const before = new Map(prev.map((d) => [d.id, d]));
  return uniqueById(next).map((deal) => {
    const old = before.get(deal.id);
    return old && sameData(old, deal) ? old : deal;
  });
}

// A live update in the order already on screen, new deals first.
export function mergeLiveDeals(prev, live) {
  const order = new Map(prev.map((d, i) => [d.id, i]));
  const sorted = [...live].sort(
    (a, b) => (order.get(a.id) ?? -1) - (order.get(b.id) ?? -1),
  );
  return reconcileDeals(prev, sorted);
}

// The signed-in user's deals, live: one added, changed or deleted on another
// page, tab or device shows without a refresh. Pages also put their own
// changes in with `setDeals`, so they show at once.
export function useDealsData({ currentUser }) {
  const [deals, setDealsState] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  const setDeals = useCallback(
    (next) =>
      setDealsState((prev) =>
        reconcileDeals(prev, typeof next === "function" ? next(prev) : next),
      ),
    [],
  );

  useEffect(() => {
    setDealsState([]);
    setErrorMessage("");
    if (!currentUser?.id) {
      setIsLoading(false);
      return undefined;
    }
    setIsLoading(true);
    return subscribeToDeals(
      currentUser.id,
      (live) => {
        setDealsState((prev) => mergeLiveDeals(prev, live));
        setErrorMessage("");
        setIsLoading(false);
      },
      (error) => {
        console.error("Failed to load deals", error);
        setErrorMessage(
          "Unable to load deals. Check your Firebase connection and Firestore rules.",
        );
        setIsLoading(false);
      },
    );
  }, [currentUser?.id]);

  async function deleteDeal(id) {
    const deal = deals.find((item) => item.id === id);
    if (!window.confirm(`Delete ${deal?.address || "this deal"}?`))
      return false;

    try {
      await deleteDealById(id);
      setDeals((prevDeals) => prevDeals.filter((d) => d.id !== id));
      return true;
    } catch (error) {
      console.error("Failed to delete property", error);
      alert("Unable to delete property. Check your database connection.");
      return false;
    }
  }

  return {
    deals,
    setDeals,
    isLoading,
    errorMessage,
    deleteDeal,
    persist: setDeals,
  };
}
