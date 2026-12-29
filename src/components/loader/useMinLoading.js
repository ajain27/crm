import { useEffect, useRef, useState } from "react";
import { MIN_LOADING_MS } from "./minLoading";

// `loading`, but true for at least `minDuration` once it starts.
export default function useMinLoading(loading, minDuration = MIN_LOADING_MS) {
  const [held, setHeld] = useState(loading);
  const startedAt = useRef(null);
  useEffect(() => {
    if (loading) {
      startedAt.current = Date.now();
      setHeld(true);
      return undefined;
    }
    if (startedAt.current === null) return undefined;
    const left = minDuration - (Date.now() - startedAt.current);
    if (left <= 0) {
      setHeld(false);
      return undefined;
    }
    const timer = setTimeout(() => setHeld(false), left);
    return () => clearTimeout(timer);
  }, [loading, minDuration]);
  return loading || held;
}
