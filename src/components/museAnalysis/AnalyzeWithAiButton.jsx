import { Sparkles } from "lucide-react";
import { ActionButton } from "../elements/ModalActions";
import { useMuseAnalysis } from "./useMuseAnalysis";
import { museRecordIds } from "./museRecordIds";
import { analysisIsCurrent } from "./museFingerprint";

// "Analyze with AI" in a lead, deal or On Market listing window. Always on: clicking asks Muse
// again even when nothing changed since its last analysis.
// Spins while Muse has a request; clicking then shows how it's going.
export default function AnalyzeWithAiButton({
  record,
  kind,
  onClick,
  disabled,
}) {
  const { latest, lastDone } = useMuseAnalysis(museRecordIds(record));
  const current = analysisIsCurrent(lastDone, record);
  const waiting =
    latest?.status === "pending" || latest?.status === "in-progress";
  return (
    <ActionButton
      icon={Sparkles}
      busy={waiting}
      label={waiting ? "Analyzing…" : "Analyze with AI"}
      onClick={onClick}
      disabled={disabled}
      title={
        waiting
          ? "Muse is on it: click to see how it's going, or to cancel"
          : current
            ? `Muse already analyzed the ${kind} as it is now (see ${kind === "listing" ? "AI Analysis in this window" : "the Details tab"}). Click to analyze it again.`
            : `Muse (Meta's AI agent) analyzes the ${kind}: comps, spread, buyer fit, next step`
      }
    />
  );
}
