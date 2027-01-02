import { useEffect, useState } from "react";
import { Sparkles, X } from "lucide-react";
import Modal from "../modal/Modal";
import ModalActions, { ActionButton } from "../elements/ModalActions";
import YweSpinner from "../loader/YweSpinner";
import {
  cancelMuseAnalysis,
  requestMuseAnalysis,
  subscribeLatestMuseAnalysis,
} from "../../firebase/museAnalysisStore";
import MuseAnalysisText from "./MuseAnalysisText";
import SpeakButton from "../elements/SpeakButton";
import MuseVerdict from "./MuseVerdict";
import MuseCheckIn from "./MuseCheckIn";
import MuseStopwatch from "./MuseStopwatch";
import { useAnalysisStatuses } from "./analysisContext";
import { museRecordIds, reportWaiting } from "./museRecordIds";
import { MAX_USER_NOTES } from "../../utils/museNotesShared";
import { readable } from "./verdictAnswers";
import BuyerReportButton from "./buyerReport/BuyerReportButton";
import "./MuseAnalysisModal.css";
import { MUSE_ANALYSIS_TEXT } from "../../constants/strings";

const STATUS_TEXT = {
  pending: MUSE_ANALYSIS_TEXT.waitingForMuseToPickThis,
  "in-progress": MUSE_ANALYSIS_TEXT.museIsAnalyzingIt,
};

const isWaiting = (request) =>
  request?.status === "pending" || request?.status === "in-progress";

function when(iso) {
  const d = iso ? new Date(iso) : null;
  return d && !isNaN(d) ? d.toLocaleString("en-US") : "";
}

// "Analyze with AI": asks Muse (Meta's AI agent) to analyze a lead, a deal
// or an On Market listing (`kind`: "lead" | "deal" | "listing"). It first
// offers a box for notes Muse should consider (optional), unless a request
// is already waiting. Muse's analysis shows, live, as soon as it lands. See src/firebase/museAnalysisStore.js and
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
  // Analyze again also gets a fresh end-buyer report.
  const [again, setAgain] = useState(0);
  // The notes box, before anything is sent to Muse.
  const [prompting, setPrompting] = useState(false);
  const [notes, setNotes] = useState("");

  const reporting = reportWaiting(useAnalysisStatuses(), record);

  useEffect(() => {
    if (!isOpen || !record?.id) return undefined;
    // Offers the notes box on the first answer only: after that, a button
    // brings it back.
    let first = true;
    setAnalysis(undefined);
    setError("");
    setPrompting(false);
    setNotes("");
    return subscribeLatestMuseAnalysis(
      museRecordIds(record),
      (latest, done, err) => {
        setAnalysis(latest);
        setLastDone(done || null);
        const opening = first;
        first = false;
        if (err) {
          // Can't tell whether Muse was already asked, so don't ask again.
          setError(MUSE_ANALYSIS_TEXT.couldntLoadThisAnalysisTryAgain);
        } else if (opening && !isWaiting(latest) && !(done && reporting)) {
          // While only its buyer report is being redone, the analysis it has
          // shows instead.
          prompt(done);
        }
      },
    );
  }, [isOpen, record?.id]);

  const waiting = isWaiting(analysis);

  // Gives up on a request Muse hasn't answered, so it can be asked again.
  async function cancel() {
    setCancelling(true);
    setError("");
    try {
      await cancelMuseAnalysis(analysis.id);
    } catch (err) {
      console.error("Couldn't cancel the Muse request", err);
      setError(MUSE_ANALYSIS_TEXT.couldntCancelTheRequestTryAgain);
    } finally {
      setCancelling(false);
    }
  }

  // Starts from the notes of the analysis there is, to keep or change.
  function prompt(done) {
    setNotes((typed) => typed || done?.userNotes || "");
    setPrompting(true);
  }

  async function ask() {
    setAsking(true);
    setError("");
    setPrompting(false);
    if (lastDone) setAgain((n) => n + 1);
    try {
      await requestMuseAnalysis(record, kind, userId, notes);
    } catch (err) {
      console.error("Couldn't ask Muse", err);
      setPrompting(true);
      setError(MUSE_ANALYSIS_TEXT.couldntSendTheRequestToMuse);
    } finally {
      setAsking(false);
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={MUSE_ANALYSIS_TEXT.analyzeWithAi}
      className="muse-analysis-modal"
      style={{ width: "min(720px, 96vw)", height: "auto" }}
      actions={
        <ModalActions
          start={
            <BuyerReportButton
              record={record}
              kind={kind}
              userId={userId}
              autoAsk={waiting}
              analysis={lastDone}
              askAgain={again}
              disabled={!lastDone}
            />
          }
          end={
            <>
              <ActionButton
                label={MUSE_ANALYSIS_TEXT.close}
                onClick={onClose}
              />
              {waiting ? (
                <ActionButton
                  icon={X}
                  tone="danger"
                  busy={cancelling}
                  label={MUSE_ANALYSIS_TEXT.cancelRequest}
                  onClick={cancel}
                  disabled={cancelling}
                  title={MUSE_ANALYSIS_TEXT.stopWaitingForMuseSoYou}
                />
              ) : (
                <ActionButton
                  icon={Sparkles}
                  tone="primary"
                  busy={asking}
                  label={
                    prompting && !lastDone
                      ? MUSE_ANALYSIS_TEXT.startAnalysis
                      : lastDone
                        ? MUSE_ANALYSIS_TEXT.analyzeAgain
                        : MUSE_ANALYSIS_TEXT.tryAgain
                  }
                  onClick={prompting ? ask : () => prompt(lastDone)}
                  disabled={asking || analysis === undefined}
                />
              )}
            </>
          }
        />
      }
    >
      <div className="muse-analysis">
        {waiting ? (
          <>
            <div className="muse-analysis-working">
              <YweSpinner label={STATUS_TEXT[analysis.status]} />
            </div>
            <MuseStopwatch since={analysis.requestedAt} />
            {analysis.status === "pending" && <MuseCheckIn />}
          </>
        ) : asking || (analysis === undefined && !error) ? (
          <div className="muse-analysis-working">
            <YweSpinner label={MUSE_ANALYSIS_TEXT.sendingThisToMuse(kind)} />
          </div>
        ) : analysis?.status === "failed" ? (
          <p className="muse-analysis-error" role="alert">
            {analysis.error || MUSE_ANALYSIS_TEXT.museCouldntAnalyzeThis(kind)}
          </p>
        ) : analysis?.status === "cancelled" ? (
          <p className="muse-analysis-muted" role="status">
            {MUSE_ANALYSIS_TEXT.requestCancelled}
          </p>
        ) : null}
        {prompting && !waiting && (
          <label className="muse-analysis-notes">
            <span>{MUSE_ANALYSIS_TEXT.notesForMuse}</span>
            <textarea
              rows={4}
              maxLength={MAX_USER_NOTES}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              onBlur={() => setNotes((typed) => typed.trim())}
              placeholder={MUSE_ANALYSIS_TEXT.notesForMusePlaceholder}
            />
            <small>{MUSE_ANALYSIS_TEXT.notesForMuseHint}</small>
          </label>
        )}
        {analysis !== undefined && lastDone && (
          <>
            <div className="muse-analysis-when-row">
              <p className="muse-analysis-muted">
                {MUSE_ANALYSIS_TEXT.analyzed} {when(lastDone.completedAt)}
              </p>
              <SpeakButton
                text={readable(lastDone)}
                label={MUSE_ANALYSIS_TEXT.readTheAnalysisAloud}
              />
            </div>
            {lastDone.userNotes && (
              <p className="muse-analysis-muted muse-analysis-considered">
                {MUSE_ANALYSIS_TEXT.notesConsidered(lastDone.userNotes)}
              </p>
            )}
            <MuseVerdict analysis={lastDone} />
            {lastDone.summary && (
              <p className="muse-analysis-summary">{lastDone.summary}</p>
            )}
            <MuseAnalysisText
              text={lastDone.result}
              address={record?.address}
            />
          </>
        )}
        {error && (
          <p className="muse-analysis-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}
