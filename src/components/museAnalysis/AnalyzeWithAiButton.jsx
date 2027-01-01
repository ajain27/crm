import { Sparkles } from "lucide-react";
import { ActionButton } from "../elements/ModalActions";
import { useMuseAnalysis } from "./useMuseAnalysis";
import { useAnalysisStatuses } from "./analysisContext";
import { museRecordIds, reportWaiting } from "./museRecordIds";
import { analysisIsCurrent } from "./museFingerprint";
import { MUSE_ANALYSIS_TEXT } from "../../constants/strings";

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
  // "Ask Muse again" in the Buyer PDF window counts too.
  const reporting = reportWaiting(useAnalysisStatuses(), record);
  const waiting =
    reporting ||
    latest?.status === "pending" ||
    latest?.status === "in-progress";
  return (
    <ActionButton
      icon={Sparkles}
      busy={waiting}
      label={
        waiting
          ? MUSE_ANALYSIS_TEXT.analyzing
          : MUSE_ANALYSIS_TEXT.analyzeWithAi
      }
      onClick={onClick}
      disabled={disabled}
      title={
        waiting
          ? MUSE_ANALYSIS_TEXT.museIsOnItClickTo
          : current
            ? MUSE_ANALYSIS_TEXT.museAlreadyAnalyzedTheAsIt(
                kind,
                kind === "listing"
                  ? MUSE_ANALYSIS_TEXT.aiAnalysisInThisWindow
                  : MUSE_ANALYSIS_TEXT.theDetailsTab,
              )
            : MUSE_ANALYSIS_TEXT.museMetasAiAgentAnalyzesThe(kind)
      }
    />
  );
}
