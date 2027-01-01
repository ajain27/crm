import { useEffect, useState } from "react";
import "./MuseAnalysisModal.css";
import { MUSE_ANALYSIS_TEXT } from "../../constants/strings";

const two = (n) => String(n).padStart(2, "0");

// 65000 → "01:05"; an hour or more → "1:02:05".
function clock(ms) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(seconds / 3600);
  const rest = `${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)}`;
  return hours ? `${hours}:${rest}` : rest;
}

// A stopwatch since Muse was asked (`since`, an ISO time), ticking every
// second. Counted from that time, so closing the window doesn't reset it.
export default function MuseStopwatch({ since }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const start = Date.parse(since || "");
  if (!Number.isFinite(start)) return null;
  return (
    <div
      className="muse-stopwatch"
      role="timer"
      aria-label={MUSE_ANALYSIS_TEXT.timeSinceAsked}
    >
      {clock(now - start)}
    </div>
  );
}
