import { useEffect, useRef, useState } from "react";
import { FileText } from "lucide-react";
import { ActionButton } from "../../elements/ModalActions";
import { requestMuseAnalysis } from "../../../firebase/museAnalysisStore";
import { useAnalysisStatuses } from "../analysisContext";
import { buyerReportAddress, museRecordIds } from "../museRecordIds";
import {
  requestBuyerReport,
  subscribeBuyerReport,
} from "../../../firebase/buyerReportStore";
import { museVerdict } from "../verdictAnswers";
import BuyerReportModal from "./BuyerReportModal";
import { MUSE_ANALYSIS_TEXT } from "../../../constants/strings";

const isWaiting = (r) => r?.status === "pending" || r?.status === "in-progress";

// "Buyer PDF" beside an AI analysis: the report to send to end buyers.
// Without one it asks Muse; once Muse answers, it opens the report to look
// over and download. While `autoAsk`, it asks by itself (once) when the
// property has none yet; raising `askAgain` (a count) asks for a fresh one.
export default function BuyerReportButton({
  record,
  // "lead", "deal" or "listing": what "Ask Muse again" has analyzed again.
  kind,
  userId,
  autoAsk = false,
  askAgain = 0,
  // No finished analysis yet, so there is nothing to make a PDF of.
  disabled = false,
  // The property's AI analysis, to check the buyer's range against its best
  // number. Only for the user: none of it goes in the report.
  analysis,
}) {
  const address = buyerReportAddress(record);
  const [state, setState] = useState({ loading: true });
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const autoAsked = useRef(false);
  const { loading, latest, lastDone } = state;
  const waiting = isWaiting(latest);
  const report = lastDone?.buyerReport;
  const statuses = useAnalysisStatuses();
  const analyzing = museRecordIds(record).some(
    (id) => statuses[id] === "waiting",
  );

  // `both`: "Ask Muse again" does what "Analyze again" does, the analysis
  // (and so the best number) along with the report.
  async function ask(both = false) {
    setAsking(true);
    setError("");
    try {
      await Promise.all([
        !waiting && requestBuyerReport(address, userId),
        both &&
          kind &&
          !analyzing &&
          requestMuseAnalysis(record, kind, userId, analysis?.userNotes),
      ]);
    } catch (err) {
      console.error("Couldn't ask Muse for the buyer report", err);
      setError(MUSE_ANALYSIS_TEXT.couldntSendTheRequestToMuse);
    } finally {
      setAsking(false);
    }
  }

  useEffect(() => {
    setState({ loading: true });
    setOpen(false);
    if (!address) return undefined;
    autoAsked.current = false;
    return subscribeBuyerReport(address, (newest, done, err) => {
      setState({
        loading: false,
        latest: newest,
        lastDone: done,
        failedToLoad: Boolean(err),
      });
    });
    // Once per property.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [address]);

  useEffect(() => {
    // Only when it's sure there's none.
    if (!autoAsk || autoAsked.current || !address) return;
    if (loading || latest || state.failedToLoad) return;
    autoAsked.current = true;
    ask();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoAsk, address, state]);

  const askedAgain = useRef(askAgain);
  useEffect(() => {
    if (askAgain === askedAgain.current) return;
    askedAgain.current = askAgain;
    if (!address || loading || waiting) return;
    autoAsked.current = true;
    ask();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [askAgain]);

  if (!address) return null;
  const failed = latest?.status === "failed" ? latest.error : "";
  const working = waiting || asking;
  return (
    <>
      <ActionButton
        icon={FileText}
        label={
          report || (disabled && !working)
            ? MUSE_ANALYSIS_TEXT.buyerPdf
            : working
              ? MUSE_ANALYSIS_TEXT.makingBuyerPdf
              : failed || error
                ? MUSE_ANALYSIS_TEXT.retryBuyerPdf
                : MUSE_ANALYSIS_TEXT.makeBuyerPdf
        }
        busy={!report && working}
        disabled={disabled || loading || (!report && working)}
        onClick={report ? () => setOpen(true) : () => ask()}
        title={
          disabled
            ? MUSE_ANALYSIS_TEXT.buyerPdfAfterAnalysis
            : report
              ? MUSE_ANALYSIS_TEXT.theReportToSendToEnd
              : working
                ? MUSE_ANALYSIS_TEXT.museIsResearchingItFromThe
                : failed || error || MUSE_ANALYSIS_TEXT.haveMuseWriteAReportOn
        }
      />
      {!report && (failed || error) && (
        <span className="br-button-error" role="alert">
          {error || MUSE_ANALYSIS_TEXT.buyerPdf2(failed)}
        </span>
      )}
      {open && report && (
        <BuyerReportModal
          // A newer report, or best number, starts from its own prices.
          key={`${lastDone.id} ${museVerdict(analysis)?.bestNumber}`}
          report={report}
          bestNumber={museVerdict(analysis)?.bestNumber}
          address={address}
          completedAt={lastDone.completedAt}
          onRefresh={() => ask(true)}
          refreshing={working || analyzing}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
