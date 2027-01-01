import { useEffect, useState } from "react";
import { useMuseAnalysis } from "./useMuseAnalysis";
import MuseAnalysisText from "./MuseAnalysisText";
import MuseVerdict from "./MuseVerdict";
import { readable } from "./verdictAnswers";
import BuyerReportButton from "./buyerReport/BuyerReportButton";
import SpeakButton from "../elements/SpeakButton";
import "./MuseAnalysisModal.css";
import { MUSE_ANALYSIS_TEXT } from "../../constants/strings";

function when(iso) {
  const d = iso ? new Date(iso) : null;
  return d && !isNaN(d) ? d.toLocaleString("en-US") : "";
}

// The lead's or deal's latest Muse analysis, on its Details tab, live:
// the best number, best exit and walk-away number, the summary, and the full write-up behind "Show full analysis". Nothing
// when Muse was never asked. `sectionClass` / `labelClass` match the
// window's own sections (ldm-… on leads, ddm-… on deals).
export default function MuseAnalysisSection({
  recordId, // one id, or several (see museRecordIds)
  sectionClass = "ldm-section",
  labelClass = "ldm-section-label",
  // The lead, deal or listing itself, for its end-buyer report.
  record,
  // "lead", "deal" or "listing".
  kind,
  userId,
}) {
  const { latest, lastDone: analysis } = useMuseAnalysis(recordId);
  const [expanded, setExpanded] = useState(false);

  const firstId = [recordId].flat()[0];
  useEffect(() => setExpanded(false), [firstId]);

  if (!latest) return null;
  // A newer request than the analysis shown: still waiting, or failed.
  const status =
    latest.status === "pending"
      ? MUSE_ANALYSIS_TEXT.museIsGettingANewAnalysis
      : latest.status === "in-progress"
        ? MUSE_ANALYSIS_TEXT.museIsWorkingOnANew
        : latest.status === "failed"
          ? latest.error || MUSE_ANALYSIS_TEXT.museCouldntAnalyzeThis2
          : "";
  // Cancelled with nothing analyzed yet: nothing to show.
  if (!status && !analysis) return null;

  return (
    <div className={`${sectionClass} muse-analysis-section`}>
      <div className={`${labelClass} ldm-notes-label`}>
        {MUSE_ANALYSIS_TEXT.aiAnalysis}
        <span className="section-label-tools">
          {analysis && (
            <SpeakButton
              text={readable(analysis)}
              label={MUSE_ANALYSIS_TEXT.readTheAnalysisAloud}
            />
          )}
          {analysis?.summary && (
            <button
              type="button"
              className="ldm-notes-toggle"
              onClick={() => setExpanded((v) => !v)}
            >
              {expanded
                ? MUSE_ANALYSIS_TEXT.showLess
                : MUSE_ANALYSIS_TEXT.showFullAnalysis}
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
            <MuseVerdict analysis={analysis} />
            {analysis.summary && (
              <p className="muse-analysis-summary">{analysis.summary}</p>
            )}
            {(expanded || !analysis.summary) && (
              <MuseAnalysisText
                text={analysis.result}
                address={record?.address}
              />
            )}
            <p className="muse-analysis-muted muse-analysis-when">
              {MUSE_ANALYSIS_TEXT.muse} {when(analysis.completedAt)}
            </p>
            {record && (
              <div className="br-section-action">
                <BuyerReportButton
                  record={record}
                  kind={kind}
                  userId={userId}
                  analysis={analysis}
                />
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
