import { Sparkles } from "lucide-react";
import { ActionButton } from "../elements/ModalActions";
import { useMuseAnalysis } from "./useMuseAnalysis";
import { analysisIsCurrent } from "./museFingerprint";

// "Analyze with AI" in a lead or deal window. Off once Muse has analyzed
// the record as it is now; editing and saving the record turns it back on.
export default function AnalyzeWithAiButton({
  record,
  kind,
  onClick,
  disabled,
}) {
  const { lastDone } = useMuseAnalysis(record?.id);
  const current = analysisIsCurrent(lastDone, record);
  return (
    <ActionButton
      icon={Sparkles}
      label="Analyze with AI"
      onClick={onClick}
      disabled={disabled || current}
      title={
        current
          ? `Already analyzed: change the ${kind} to analyze it again. The analysis is on the Details tab.`
          : `Muse (Meta's AI agent) analyzes the ${kind}: comps, spread, buyer fit, next step`
      }
    />
  );
}
