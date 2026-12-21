import { useEffect, useState } from "react";
import { useMuseAnalysis } from "./useMuseAnalysis";
import MuseAnalysisText from "./MuseAnalysisText";
import SpeakButton from "../elements/SpeakButton";
import "./MuseAnalysisModal.css";

function when(iso) {
  const d = iso ? new Date(iso) : null;
  return d && !isNaN(d) ? d.toLocaleString("en-US") : "";
}

// The analysis as read aloud: the summary, then the full write-up.
export function readable(analysis) {
  return [analysis?.summary, analysis?.result].filter(Boolean).join("\n\n");
}

// The lead's or deal's latest Muse analysis, on its Details tab, live:
// the summary, and the full write-up behind "Show full analysis". Nothing
// when Muse was never asked. `sectionClass` / `labelClass` match the
// window's own sections (ldm-… on leads, ddm-… on deals).
export default function MuseAnalysisSection({
  recordId,
  sectionClass = "ldm-section",
  labelClass = "ldm-section-label",
}) {
  const { latest, lastDone: analysis } = useMuseAnalysis(recordId);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => setExpanded(false), [recordId]);

  if (!latest) return null;
  // A newer request than the analysis shown: still waiting, or failed.
  const status =
    latest.status === "pending"
      ? "Muse is getting a new analysis: waiting for Muse to pick it up…"
      : latest.status === "in-progress"
        ? "Muse is working on a new analysis…"
        : latest.status === "failed"
          ? latest.error || "Muse couldn't analyze this."
          : "";
  // Cancelled with nothing analyzed yet: nothing to show.
  if (!status && !analysis) return null;

  return (
    <div className={`${sectionClass} muse-analysis-section`}>
      <div className={`${labelClass} ldm-notes-label`}>
        AI Analysis
        <span className="section-label-tools">
          {analysis && (
            <SpeakButton
              text={readable(analysis)}
              label="Read the analysis aloud"
            />
          )}
          {analysis?.summary && (
            <button
              type="button"
              className="ldm-notes-toggle"
              onClick={() => setExpanded((v) => !v)}
            >
              {expanded ? "Show less" : "Show full analysis"}
            </button>
          )}
        </span>
      </div>
      <div className="muse-analysis">
        {status && (
          <p
            className={
              latest.status === "failed"
                ? "muse-analysis-error"
                : "muse-analysis-muted"
            }
            role="status"
          >
            {status}
          </p>
        )}
        {analysis && (
          <>
            {analysis.summary && (
              <p className="muse-analysis-summary">{analysis.summary}</p>
            )}
            {(expanded || !analysis.summary) && (
              <MuseAnalysisText text={analysis.result} />
            )}
            <p className="muse-analysis-muted muse-analysis-when">
              Muse, {when(analysis.completedAt)}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
