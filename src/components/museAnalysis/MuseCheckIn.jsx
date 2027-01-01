import { useEffect, useState } from "react";
import { subscribeMuseCheckIn } from "../../firebase/museAnalysisStore";
import { ago } from "./ago";
import "./MuseAnalysisModal.css";
import { MUSE_ANALYSIS_TEXT } from "../../constants/strings";

// Muse checks every few minutes; quiet for longer than this, its schedule
// has probably stopped.
const QUIET_MS = 15 * 60 * 1000;

// When Muse last checked in, shown while a request waits for it, with what
// to do once it's been quiet too long. Nothing until that's known.
export default function MuseCheckIn() {
  const [lastPollAt, setLastPollAt] = useState(undefined);
  const [now, setNow] = useState(() => Date.now());

  useEffect(
    () =>
      subscribeMuseCheckIn((at) => {
        setLastPollAt(at);
        setNow(Date.now());
      }),
    [],
  );
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30 * 1000);
    return () => clearInterval(timer);
  }, []);

  if (lastPollAt === undefined) return null;
  const quiet = !lastPollAt || now - Date.parse(lastPollAt) > QUIET_MS;
  return (
    <p
      className={`muse-check-in ${quiet ? "muse-analysis-error" : "muse-analysis-muted"}`}
    >
      {lastPollAt
        ? MUSE_ANALYSIS_TEXT.museLastCheckedIn(ago(lastPollAt, now))
        : MUSE_ANALYSIS_TEXT.museHasntCheckedInYet}
      {quiet && MUSE_ANALYSIS_TEXT.itsScheduleMayHaveStoppedAsk}
    </p>
  );
}
