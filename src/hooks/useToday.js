import { useEffect, useState } from "react";
import { todayStr } from "../components/leads/leadUtils";

// Today as "2027-01-05", kept right when the page stays open past midnight.
export function useToday() {
  const [today, setToday] = useState(todayStr);
  useEffect(() => {
    const check = () => setToday(todayStr());
    const timer = setInterval(check, 60_000);
    // A computer that slept catches up when it's back.
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);
  return today;
}
