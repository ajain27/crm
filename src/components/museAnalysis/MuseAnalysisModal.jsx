import { useEffect, useState } from "react";
import { Sparkles, X } from "lucide-react";
import Modal from "../modal/Modal";
import ModalActions, { ActionButton } from "../elements/ModalActions";
import {
  cancelMuseAnalysis,
  requestMuseAnalysis,
  subscribeLatestMuseAnalysis,
} from "../../firebase/museAnalysisStore";
import { analysisIsCurrent } from "./museFingerprint";
import MuseAnalysisText from "./MuseAnalysisText";
import "./MuseAnalysisModal.css";

const STATUS_TEXT = {
  pending:
    "Waiting for Muse to pick this up. Muse checks every few minutes; you can close this window and come back.",
  "in-progress": "Muse is analyzing it…",
};

// "just now", "12 minutes ago", "3 hours ago".
function ago(iso, now = Date.now()) {
  const minutes = Math.floor((now - Date.parse(iso || "")) / 60000);
  if (!Number.isFinite(minutes) || minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.floor(minutes / 60);
  return `${hours} hour${hours === 1 ? "" : "s"} ago`;
}

function when(iso) {
  const d = iso ? new Date(iso) : null;
  return d && !isNaN(d) ? d.toLocaleString("en-US") : "";
}

// "Analyze with AI": asks Muse (Meta's AI agent) to analyze a lead or a
// deal (`kind`: "lead" | "deal") and shows its latest analysis, live, as
// soon as it lands. See src/firebase/museAnalysisStore.js and
// api/_lib/museAnalysis.js.
export default function MuseAnalysisModal({
  isOpen,
  onClose,
  record,
  kind,
  userId,
}) {
  const [analysis, setAnalysis] = useState(undefined);
  const [lastDone, setLastDone] = useState(null);
  const [asking, setAsking] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isOpen || !record?.id) return undefined;
    setAnalysis(undefined);
    setError("");
    return subscribeLatestMuseAnalysis(record.id, (latest, done) => {
      setAnalysis(latest);
      setLastDone(done);
    });
  }, [isOpen, record?.id]);

  const waiting =
    analysis?.status === "pending" || analysis?.status === "in-progress";
  // Muse already analyzed the record as it is now.
  const current = analysisIsCurrent(lastDone, record);

  // Gives up on a request Muse hasn't answered, so it can be asked again.
  async function cancel() {
    setCancelling(true);
    setError("");
    try {
      await cancelMuseAnalysis(analysis.id);
    } catch (err) {
      console.error("Couldn't cancel the Muse request", err);
      setError("Couldn't cancel the request. Try again.");
    } finally {
      setCancelling(false);
    }
  }

  async function ask() {
    setAsking(true);
    setError("");
    try {
      await requestMuseAnalysis(record, kind, userId);
    } catch (err) {
      console.error("Couldn't ask Muse", err);
      setError("Couldn't send the request to Muse. Try again.");
    } finally {
      setAsking(false);
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Analyze with AI"
      className="muse-analysis-modal"
      style={{ width: "min(720px, 96vw)", height: "auto" }}
      actions={
        <ModalActions
          end={
            <>
              <ActionButton label="Close" onClick={onClose} />
              {waiting ? (
                <ActionButton
                  icon={X}
                  tone="danger"
                  busy={cancelling}
                  label="Cancel request"
                  onClick={cancel}
                  disabled={cancelling}
                  title="Stop waiting for Muse, so you can ask again"
                />
              ) : (
                <ActionButton
                  icon={Sparkles}
                  tone="primary"
                  busy={asking}
                  label={lastDone ? "Ask again" : "Ask Muse"}
                  onClick={ask}
                  disabled={asking || current || analysis === undefined}
                  title={
                    current
                      ? `Nothing has changed since Muse analyzed this ${kind}. Change it to ask again.`
                      : undefined
                  }
                />
              )}
            </>
          }
        />
      }
    >
      <div className="muse-analysis">
        {analysis === undefined ? (
          <p className="muse-analysis-muted">Loading…</p>
        ) : waiting ? (
          <p className="muse-analysis-muted" role="status">
            {STATUS_TEXT[analysis.status]} Asked {ago(analysis.requestedAt)}.
          </p>
        ) : analysis?.status === "failed" ? (
          <p className="muse-analysis-error" role="alert">
            {analysis.error || `Muse couldn't analyze this ${kind}.`} Ask again
            to retry.
          </p>
        ) : analysis?.status === "cancelled" ? (
          <p className="muse-analysis-muted" role="status">
            Request cancelled. Ask Muse to start over.
          </p>
        ) : null}
        {analysis !== undefined &&
          (lastDone ? (
            <>
              <p className="muse-analysis-muted">
                Analyzed {when(lastDone.completedAt)}
              </p>
              {lastDone.summary && (
                <p className="muse-analysis-summary">{lastDone.summary}</p>
              )}
              <MuseAnalysisText text={lastDone.result} />
            </>
          ) : (
            !waiting &&
            analysis?.status !== "failed" && (
              <p className="muse-analysis-muted">
                Muse hasn't analyzed this {kind} yet. Ask Muse to look at the
                comps, the spread, buyer fit and the next step.
              </p>
            )
          ))}
        {error && (
          <p className="muse-analysis-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}
