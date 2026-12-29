import { useEffect, useState } from "react";
import { duration } from "./marketDeals";

// How long the search has been running, ticking every second. Counted from
// its start time, so it stays right when the browser slows a background tab.
export default function SearchClock({ startedAt }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <span className="omd-clock" role="timer">
      Time spent: <strong>{duration(now - startedAt)}</strong>
    </span>
  );
}
