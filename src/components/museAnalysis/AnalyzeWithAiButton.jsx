import { Sparkles } from "lucide-react";
import { ActionButton } from "../elements/ModalActions";
import { useMuseAnalysis } from "./useMuseAnalysis";
import { analysisIsCurrent } from "./museFingerprint";

// "Analyze with AI" in a lead or deal window. Off once Muse has analyzed
// the record as it is now; editing and saving the record turns it back on.
// Spins while Muse has a request; clicking then shows how it's going.
export default function AnalyzeWithAiButton({
  record,
  kind,
  onClick,
  disabled,
}) {
  const { latest, lastDone } = useMuseAnalysis(record?.id);
  const current = analysisIsCurrent(lastDone, record);
  const waiting =
    latest?.status === "pending" || latest?.status === "in-progress";
  return (
    <ActionButton
      icon={Sparkles}
      busy={waiting}
      label={waiting ? "Analyzing…" : "Analyze with AI"}
      onClick={onClick}
      disabled={disabled || (current && !waiting)}
      title={
        waiting
          ? "Muse is on it: click to see how it's going, or to cancel"
          : current
            ? `Already analyzed: change the ${kind} to analyze it again. The analysis is on the Details tab.`
            : `Muse (Meta's AI agent) analyzes the ${kind}: comps, spread, buyer fit, next step`
      }
    />
  );
}
