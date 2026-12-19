import { useEffect, useRef, useState } from "react";
import {
  Check,
  Mic,
  MicOff,
  Pause,
  Phone,
  PhoneOff,
  Play,
  RotateCcw,
  SkipForward,
  X,
} from "lucide-react";
import Modal from "../../modal/Modal";
import Spinner from "../../elements/Spinner";
import { ActionButton } from "../../elements/ModalActions";
import { checkDial, fetchDialerToken } from "../../../services/dialerService";
import { leadAddress, sellerNameOf } from "../leadUtils";
import { DIAL_OUTCOMES, dialableNumbers, outcomeLabel } from "./dialerQueue";

// Seconds before the next step happens on its own: logging "No answer"
// after an unanswered call, or skipping a lead the server won't dial.
export const AUTO_ADVANCE_SECONDS = 4;

const formatPhone = (e164) =>
  e164 ? `(${e164.slice(2, 5)}) ${e164.slice(5, 8)}-${e164.slice(8)}` : "";

// Twilio's reason for a failed call, plus what to do about the usual ones.
const ERROR_HINTS = {
  20101:
    "Twilio rejected the CRM's login. In Vercel, check that TWILIO_ACCOUNT_SID, TWILIO_API_KEY_SID and TWILIO_API_KEY_SECRET are right and from the same account, then redeploy.",
  31201:
    "Twilio rejected the CRM's login. Check the Twilio settings in Vercel, then redeploy.",
  31401:
    "The browser blocked the microphone. Allow it for this site, then call again.",
};

function callErrorText(err, fallback) {
  const message = err?.message || fallback;
  const hint = ERROR_HINTS[err?.code];
  return hint ? `${hint} (${message})` : message;
}

const formatDuration = (s) =>
  `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

// Calls the queued leads one after another through Twilio, from this page:
// you talk through the computer's microphone and speakers (a headset works
// best). After each call you pick how it went and it's logged on the lead,
// with the notes you typed (it waits for them after a conversation);
// an unanswered call is logged as "No answer" on its own, and the next lead
// is dialed straight away unless you pause.
//
// `queue` is fixed when the dialer opens; `getLead` returns a lead's latest
// copy (so notes added by earlier calls aren't lost); `onLog(lead,
// { outcome, notes, counted })` saves a call, and may return the outcome it
// was saved as when that's different (a lead that couldn't be added to the
// CRM). `onCalled(lead)`, optional, counts the call as soon as it's made
// (answered, or rang out): `counted` then tells onLog it's counted already.
// Leaving a lead that was called without picking how it went (Skip, or
// closing the dialer) still logs it, with the notes: Talked when it was
// answered, else No answer.
// `outcomes` (optional) narrows the choices, e.g. for CRM deals, which
// can't be added to the CRM or marked as bad leads.
export default function PowerDialer({
  queue,
  outcomes = DIAL_OUTCOMES,
  currentUser,
  getLead,
  onLog,
  onCalled,
  onClose,
}) {
  const [index, setIndex] = useState(0);
  // connecting | checking | ringing | connected | ended | blocked | ready |
  // done | error
  const [phase, setPhase] = useState("connecting");
  const [error, setError] = useState("");
  const [blockedReasons, setBlockedReasons] = useState([]);
  const [numberIndex, setNumberIndex] = useState(0);
  const [answered, setAnswered] = useState(false);
  // The call failed, as opposed to ringing without an answer.
  const [failed, setFailed] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [muted, setMuted] = useState(false);
  const [notes, setNotes] = useState("");
  const [paused, setPaused] = useState(false);
  const [countdown, setCountdown] = useState(null);
  const [saving, setSaving] = useState(false);
  // An outcome picked before any notes were typed, waiting for them.
  const [pendingOutcome, setPendingOutcome] = useState("");
  const [results, setResults] = useState([]);
  // What became of the last lead sent to the CRM, shown on the next one:
  // { added, text }.
  const [crmNotice, setCrmNotice] = useState(null);
  // Bumped to set Twilio up again (and redial) after a failure.
  const [setupAttempt, setSetupAttempt] = useState(0);

  const deviceRef = useRef(null);
  const callRef = useRef(null);
  const pausedRef = useRef(false);
  const closedRef = useRef(false);
  const answeredRef = useRef(false);
  const deviceErrorRef = useRef(null);
  const notesInputRef = useRef(null);
  // Whether an unanswered call must wait: notes or an outcome are started.
  const draftRef = useRef(false);
  draftRef.current = Boolean(notes.trim() || pendingOutcome);
  const getLeadRef = useRef(getLead);
  getLeadRef.current = getLead;
  const onCalledRef = useRef(onCalled);
  onCalledRef.current = onCalled;
  // What happens when the countdown runs out.
  const countdownActionRef = useRef(null);

  // The lead on screen once it's been called: { leadId, answered }. Its
  // call is counted once, however many times it's dialed again.
  const calledRef = useRef(null);

  // Where to dial once Twilio is (re)connected.
  const resumeRef = useRef({ leadIndex: 0, numIndex: 0 });

  const entry = queue[index];
  const lead = entry ? getLead(entry.id) || entry : null;
  const numbers = lead ? dialableNumbers(lead) : [];
  const phone = numbers[numberIndex] || "";
  const onCall = ["ringing", "connected"].includes(phase);

  function startCountdown(action) {
    countdownActionRef.current = action;
    setCountdown(AUTO_ADVANCE_SECONDS);
  }

  function cancelCountdown() {
    countdownActionRef.current = null;
    setCountdown(null);
  }

  useEffect(() => {
    if (countdown === null) return undefined;
    if (countdown <= 0) {
      const action = countdownActionRef.current;
      cancelCountdown();
      action?.();
      return undefined;
    }
    const t = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown]);

  useEffect(() => {
    if (phase !== "connected") return undefined;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [phase]);

  async function dial(leadIndex, numIndex = 0) {
    const target = queue[leadIndex];
    if (!target || closedRef.current) return;
    const current = getLeadRef.current(target.id) || target;
    const number = dialableNumbers(current)[numIndex];
    cancelCountdown();
    setIndex(leadIndex);
    setNumberIndex(numIndex);
    answeredRef.current = false;
    deviceErrorRef.current = null;
    setAnswered(false);
    setFailed(false);
    setSeconds(0);
    setMuted(false);
    setError("");
    setPendingOutcome("");
    setBlockedReasons([]);
    setPhase("checking");

    try {
      const check = await checkDial({
        userId: currentUser.id,
        leadId: current.id,
        phone: number,
      });
      if (closedRef.current) return;
      if (!check.ok) {
        setBlockedReasons(check.reasons || []);
        setPhase("blocked");
        if (!pausedRef.current) startCountdown(() => next(leadIndex));
        return;
      }
      const call = await deviceRef.current.connect({
        params: { To: number, leadId: current.id, phone: number },
      });
      callRef.current = call;
      setPhase("ringing");
      call.on("accept", () => {
        answeredRef.current = true;
        setAnswered(true);
        setPhase("connected");
        markCalled(current, true);
      });
      // A failed call is never logged on its own: nobody was called, and a
      // setup problem would mark the whole queue "No answer".
      const ended = (err) => {
        if (callRef.current !== call) return;
        callRef.current = null;
        setPhase("ended");
        if (!err) markCalled(current, answeredRef.current);
        if (err) {
          setFailed(true);
          setError(callErrorText(err, "The call failed."));
        } else if (
          !answeredRef.current &&
          !pausedRef.current &&
          !draftRef.current
        ) {
          startCountdown(() => logRef.current("no_answer"));
        }
      };
      call.on("disconnect", () => ended());
      call.on("cancel", () => ended());
      call.on("reject", () => ended());
      call.on("error", (err) => ended(err || new Error("The call failed.")));
    } catch (err) {
      if (closedRef.current) return;
      // When Twilio refuses the connection, connect() rejects with nothing;
      // the reason came just before, as the device's error event.
      setError(
        callErrorText(
          err || deviceErrorRef.current,
          "Couldn't connect to Twilio. Check your internet connection and try again.",
        ),
      );
      setFailed(true);
      setPhase("ended");
    }
  }

  // A call was made to `called` (answered or not): counted straight away,
  // once per lead.
  function markCalled(called, wasAnswered) {
    const prev = calledRef.current;
    if (prev?.leadId === called.id) {
      if (wasAnswered) prev.answered = true;
      return;
    }
    calledRef.current = { leadId: called.id, answered: wasAnswered };
    Promise.resolve(onCalledRef.current?.(called)).catch((err) =>
      console.error("[dialer] couldn't count the call", err),
    );
  }

  function next(fromIndex) {
    const nextIndex = fromIndex + 1;
    calledRef.current = null;
    setNotes("");
    setPendingOutcome("");
    setError("");
    if (nextIndex >= queue.length) {
      setIndex(nextIndex);
      setPhase("done");
      return;
    }
    if (pausedRef.current) {
      setIndex(nextIndex);
      setNumberIndex(0);
      setPhase("ready");
      return;
    }
    dial(nextIndex);
  }

  // With a conversation to write down and nothing typed yet, waits for the
  // notes (the call stays up); anything else is logged straight away.
  function pickOutcome({ id, asksNotes }) {
    if (asksNotes && !notes.trim()) {
      cancelCountdown();
      setPendingOutcome(id);
      notesInputRef.current?.focus();
      return;
    }
    log(id);
  }

  // Saves the call, then moves to the next lead (`then` "close": closes
  // the dialer instead).
  async function log(outcome, then = "next") {
    if (!lead || saving) return;
    cancelCountdown();
    setError("");
    setCrmNotice(null);
    if (callRef.current) {
      const call = callRef.current;
      callRef.current = null;
      call.disconnect();
      setPhase("ended");
    }
    setSaving(true);
    try {
      const savedAs = await onLog(lead, {
        outcome,
        notes,
        counted: calledRef.current?.leadId === lead.id,
      });
      setResults((prev) => [
        ...prev,
        { leadId: lead.id, outcome: savedAs || outcome },
      ]);
      if (outcome === "crm") {
        const name = sellerNameOf(lead) || leadAddress(lead) || "The lead";
        const added = (savedAs || outcome) === "crm";
        setCrmNotice({
          added,
          text: added
            ? `${name} was added to the CRM. It's on the Dashboard now.`
            : `${name} wasn't added to the CRM, so the call was saved as Talked.`,
        });
      }
    } catch (err) {
      console.error("[dialer] couldn't save the call", err);
      setError(
        "Couldn't save this call. Your notes are still here: try again.",
      );
      return;
    } finally {
      setSaving(false);
    }
    if (then === "close") onClose();
    else next(index);
  }
  // The no-answer countdown runs log from an older render.
  const logRef = useRef(log);
  logRef.current = log;

  // Sets up Twilio, then dials the first lead (or, when trying again, the
  // lead and number it was on).
  useEffect(() => {
    closedRef.current = false;
    // This run's own flag: if the effect is cleaned up and run again, the
    // first run's setup must not dial too.
    let cancelled = false;
    let device = null;
    (async () => {
      try {
        const [{ Device }, token] = await Promise.all([
          import("@twilio/voice-sdk"),
          fetchDialerToken(currentUser.id),
        ]);
        if (cancelled) return;
        device = new Device(token, {
          codecPreferences: ["opus", "pcmu"],
          closeProtection: "A call is in progress. Leave anyway?",
        });
        device.on("tokenWillExpire", async () => {
          try {
            device.updateToken(await fetchDialerToken(currentUser.id));
          } catch (err) {
            console.warn("[dialer] token refresh failed", err);
          }
        });
        device.on("error", (err) => {
          console.error("[dialer] Twilio error", err);
          deviceErrorRef.current = err;
          setError(callErrorText(err, String(err)));
        });
        deviceRef.current = device;
        const { leadIndex, numIndex } = resumeRef.current;
        dial(leadIndex, numIndex);
      } catch (err) {
        if (cancelled) return;
        setError(err?.message || "Couldn't start the dialer.");
        setPhase("error");
      }
    })();
    return () => {
      cancelled = true;
      closedRef.current = true;
      callRef.current = null;
      device?.disconnectAll?.();
      device?.destroy?.();
      deviceRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setupAttempt]);

  // Calls this lead again on the same number, or another of its numbers. A
  // call that failed (or a dialer that couldn't start) reconnects to Twilio
  // first. Notes typed so far are kept. During a call (a bad line, or it
  // dropped without the dialer noticing) it hangs up first, without logging.
  function callAgain(numIndex = numberIndex) {
    if (callRef.current) {
      const call = callRef.current;
      // Cleared first so its disconnect isn't taken as an unanswered call.
      callRef.current = null;
      call.disconnect();
    }
    if (phase === "error" || failed) {
      resumeRef.current = { leadIndex: index, numIndex };
      setError("");
      setPhase("connecting");
      setSetupAttempt((n) => n + 1);
      return;
    }
    dial(index, numIndex);
  }

  function hangUp() {
    callRef.current?.disconnect();
  }

  function toggleMute() {
    const nextMuted = !muted;
    callRef.current?.mute(nextMuted);
    setMuted(nextMuted);
  }

  function togglePause() {
    const nextPaused = !paused;
    pausedRef.current = nextPaused;
    setPaused(nextPaused);
    if (nextPaused) {
      cancelCountdown();
    } else if (phase === "ready") {
      dial(index);
    } else if (phase === "blocked") {
      next(index);
    }
  }

  const confirmLoseNotes = () =>
    phase === "done" ||
    !notes.trim() ||
    window.confirm("Your notes for this call aren't saved. Leave them?");

  // How a lead that was called, but with nothing picked, is logged when
  // it's left: "" when it wasn't called (nothing to log).
  function outcomeOnLeaving() {
    if (phase === "done" || !lead || calledRef.current?.leadId !== lead.id)
      return "";
    return calledRef.current.answered ? "talked" : "no_answer";
  }

  function skip() {
    cancelCountdown();
    setCrmNotice(null);
    const outcome = outcomeOnLeaving();
    if (outcome) {
      log(outcome);
      return;
    }
    if (!confirmLoseNotes()) return;
    if (callRef.current) {
      const call = callRef.current;
      callRef.current = null;
      call.disconnect();
    }
    next(index);
  }

  function close() {
    if (callRef.current && !window.confirm("Hang up and close the dialer?"))
      return;
    const outcome = outcomeOnLeaving();
    if (outcome) {
      log(outcome, "close");
      return;
    }
    if (!confirmLoseNotes()) return;
    onClose();
  }

  // Typing notes stops "No answer" from being logged on its own.
  function changeNotes(value) {
    if (countdown !== null) cancelCountdown();
    setNotes(value);
  }

  const total = queue.length;
  const title =
    phase === "done"
      ? "Power Dialer: finished"
      : `Power Dialer: ${Math.min(index + 1, total)} of ${total}`;

  return (
    <Modal
      isOpen
      onClose={close}
      title={title}
      className="dialer-modal"
      closeOnOverlayClick={false}
      style={{ width: "min(640px, 96vw)", maxWidth: "min(640px, 96vw)" }}
    >
      {phase === "error" && (
        <div className="dialer-body">
          <div className="dialer-error" role="alert">
            {error}
          </div>
          <div className="dialer-call-controls">
            <ActionButton
              icon={RotateCcw}
              label="Try again"
              tone="primary"
              onClick={() => callAgain(0)}
            />
          </div>
        </div>
      )}

      {phase === "done" && <DialerSummary results={results} total={total} />}

      {lead && phase !== "done" && phase !== "error" && (
        <div className="dialer-body">
          {crmNotice && (
            <div
              className={`dialer-crm-notice${crmNotice.added ? "" : " is-not-added"}`}
              role="status"
            >
              {crmNotice.added ? <Check size={16} /> : <X size={16} />}
              {crmNotice.text}
            </div>
          )}
          <div className="dialer-lead">
            <div className="dialer-lead-name">
              {sellerNameOf(lead) || "Unknown seller"}
            </div>
            <div className="dialer-lead-address">{leadAddress(lead)}</div>
            {lead.notes && (
              <div className="dialer-lead-notes">{lead.notes}</div>
            )}
          </div>

          <div className="dialer-status" aria-live="polite">
            <DialerStatus
              phase={phase}
              phone={phone}
              seconds={seconds}
              answered={answered}
              failed={failed}
              countdown={countdown}
              blockedReasons={blockedReasons}
            />
            {error && phase !== "error" && (
              <div className="dialer-error">{error}</div>
            )}
          </div>

          <div className="dialer-call-controls">
            {onCall ? (
              <>
                <ActionButton
                  icon={PhoneOff}
                  label="Hang up"
                  tone="danger"
                  onClick={hangUp}
                />
                <ActionButton
                  icon={muted ? MicOff : Mic}
                  label={muted ? "Unmute" : "Mute"}
                  onClick={toggleMute}
                  aria-pressed={muted}
                />
                <ActionButton
                  icon={RotateCcw}
                  label="Call again"
                  onClick={() => callAgain()}
                  title={`Hang up and call ${formatPhone(phone)} again`}
                />
              </>
            ) : (
              ["ended", "ready", "blocked"].includes(phase) && (
                <>
                  {phase !== "ready" && phone && (
                    <ActionButton
                      icon={RotateCcw}
                      label="Call again"
                      tone="primary"
                      onClick={() => callAgain()}
                      title={`Call ${formatPhone(phone)} again`}
                    />
                  )}
                  {numbers.map(
                    (n, i) =>
                      (phase === "ready" || i !== numberIndex) && (
                        <ActionButton
                          key={n}
                          icon={Phone}
                          label={`Call ${formatPhone(n)}`}
                          onClick={() => callAgain(i)}
                        />
                      ),
                  )}
                </>
              )
            )}
          </div>

          <label className="dialer-notes-label" htmlFor="dialer-notes">
            Notes for this call
          </label>
          <textarea
            id="dialer-notes"
            ref={notesInputRef}
            className="dialer-notes"
            value={notes}
            onChange={(e) => changeNotes(e.target.value)}
            placeholder="e.g. Owner, wants $150k, call back next week"
            rows={3}
          />

          <div
            className="dialer-outcomes"
            role="group"
            aria-label="How did the call go?"
          >
            {outcomes.map((o) => (
              <button
                key={o.id}
                type="button"
                className={`dialer-outcome dialer-outcome--${o.id}${pendingOutcome === o.id ? " is-picked" : ""}`}
                aria-pressed={o.asksNotes ? pendingOutcome === o.id : undefined}
                disabled={
                  saving ||
                  ["connecting", "checking", "blocked"].includes(phase)
                }
                onClick={() => pickOutcome(o)}
              >
                {o.label}
              </button>
            ))}
          </div>

          {pendingOutcome && (
            <div className="dialer-pending" role="status">
              <span>
                Type what was said above, then save. It goes in the{" "}
                {pendingOutcome === "crm" ? "deal's" : "lead's"} notes.
              </span>
              <ActionButton
                icon={Check}
                label={
                  pendingOutcome === "crm"
                    ? "Save and add to CRM"
                    : `Save as ${outcomeLabel(pendingOutcome)}`
                }
                tone="primary"
                onClick={() => log(pendingOutcome)}
                disabled={saving}
              />
            </div>
          )}

          <div className="dialer-footer">
            <ActionButton
              icon={paused ? Play : Pause}
              label={paused ? "Resume" : "Pause after this call"}
              onClick={togglePause}
            />
            <ActionButton
              icon={SkipForward}
              label="Skip"
              onClick={skip}
              disabled={saving}
            />
            {saving && <Spinner size={14} decorative />}
          </div>
        </div>
      )}
    </Modal>
  );
}

function DialerStatus({
  phase,
  phone,
  seconds,
  answered,
  failed,
  countdown,
  blockedReasons,
}) {
  const number = formatPhone(phone);
  switch (phase) {
    case "connecting":
      return (
        <span>
          <Spinner size={14} decorative /> Starting the dialer…
        </span>
      );
    case "checking":
      return (
        <span>
          <Spinner size={14} decorative /> Checking {number}…
        </span>
      );
    case "ringing":
      return <span>Ringing {number}…</span>;
    case "connected":
      return (
        <span className="dialer-status-live">
          On the call with {number} · {formatDuration(seconds)}
        </span>
      );
    case "ended":
      if (failed && !answered)
        return <span>The call to {number} didn't go through.</span>;
      return (
        <span>
          Call ended
          {answered ? ` after ${formatDuration(seconds)}` : ": no answer"}.
          {countdown !== null &&
            ` Logging "No answer" and dialing the next lead in ${countdown}s.`}
          {countdown === null && " Pick how it went."}
        </span>
      );
    case "blocked":
      return (
        <span>
          Not dialed: {blockedReasons.join(" ")}
          {countdown !== null && ` Skipping in ${countdown}s.`}
        </span>
      );
    case "ready":
      return <span>Paused. Press Resume to dial this lead.</span>;
    default:
      return null;
  }
}

function DialerSummary({ results, total }) {
  const counts = results.reduce((acc, r) => {
    acc[r.outcome] = (acc[r.outcome] || 0) + 1;
    return acc;
  }, {});
  return (
    <div className="dialer-summary">
      <p>
        Logged {results.length} of {total} lead{total === 1 ? "" : "s"}.
      </p>
      <ul>
        {Object.entries(counts).map(([outcome, n]) => (
          <li key={outcome}>
            {outcome === "crm" ? "Added to CRM" : outcomeLabel(outcome)}: {n}
          </li>
        ))}
      </ul>
    </div>
  );
}
