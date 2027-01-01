import { LoaderCircle, Sparkles } from "lucide-react";
import { MUSE_ANALYSIS_TEXT } from "../../constants/strings";
import { useAnalysisStatuses } from "./analysisContext";
import { museRecordIds, reportWaiting } from "./museRecordIds";
import "./AnalysisPill.css";

// "Analyzing…" while Muse works on a lead, deal or home (or on its end-buyer
// report), then "Analyzed".
// Nothing when it was never analyzed. `records`: every property on the row;
// when only some were analyzed it says how many.
export default function AnalysisPill({ records }) {
  const statuses = useAnalysisStatuses();
  const found = records.map((record) => {
    if (reportWaiting(statuses, record)) return "waiting";
    const own = museRecordIds(record).map((id) => statuses[id]);
    return own.find((s) => s === "waiting") || own.find(Boolean);
  });
  if (found.includes("waiting")) {
    return (
      <span className="analysis-pill analysis-pill--waiting">
        <LoaderCircle size={11} aria-hidden="true" />
        {MUSE_ANALYSIS_TEXT.analyzingPill}
      </span>
    );
  }
  const done = found.filter(Boolean).length;
  return done > 0 ? (
    <span className="analysis-pill">
      <Sparkles size={11} aria-hidden="true" />
      {done < records.length
        ? MUSE_ANALYSIS_TEXT.analyzedSomePill(done, records.length)
        : MUSE_ANALYSIS_TEXT.analyzedPill}
    </span>
  ) : null;
}
