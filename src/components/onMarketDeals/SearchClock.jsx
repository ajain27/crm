import { useEffect, useState } from "react";
import { duration } from "./marketDeals";
import { ON_MARKET_DEALS_TEXT } from "../../constants/strings";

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
      {ON_MARKET_DEALS_TEXT.timeSpent}{" "}
      <strong>{duration(now - startedAt)}</strong>
    </span>
  );
}
