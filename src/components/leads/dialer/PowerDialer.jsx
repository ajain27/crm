import { useEffect, useRef, useState } from "react";
import {
  Check,
  Grip,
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
import {
  CALL_FAILED,
  DIAL_OUTCOMES,
  attemptsNote,
  finishesLead,
  formatDialed as formatPhone,
  leadOutcome,
  numbersToDial,
  outcomeLabel,
  phoneResultsOf,
} from "./dialerQueue";
import DialerKeypad from "./DialerKeypad";
import { isMissingFileError } from "../../newVersion/newVersion";
import PhoneResult from "../components/PhoneResult";
import { LEADS_TEXT } from "../../../constants/strings";

// Seconds before the next step happens on its own: logging "No answer"
// after an unanswered call, or skipping a lead the server won't dial.
export const AUTO_ADVANCE_SECONDS = 4;

// Milliseconds between key presses sent to a call: a tone (160) and its gap
// (70). The browser drops keys sent faster than that.
const KEY_TONE_MS = 240;

// Twilio's reason for a failed call, plus what to do about the usual ones.
const ERROR_HINTS = {
  20101: LEADS_TEXT.twilioRejectedTheCrmsLoginIn,
  31201: LEADS_TEXT.twilioRejectedTheCrmsLoginCheck,
  31401: LEADS_TEXT.theBrowserBlockedTheMicrophoneAllow,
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
// A lead's numbers are called one by one: after anything but a conversation
// (Did not connect too), including a call that didn't go through, the next number
// is dialed. The lead is logged once, when it's finished, with how each
// number went; so a wrong first number doesn't rate the lead bad.
//
// `queue` is fixed when the dialer opens; `getLead` returns a lead's latest
// copy (so notes added by earlier calls aren't lost); `onLog(lead,
// { outcome, notes, counted, phoneResults })` saves a call (`phoneResults`:
// how each number called went, by phoneResultKey), and may return the outcome it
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
  // The calling files are gone, e.g. a new version went live: trying again
  // can't help, refreshing the page does.
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const [blockedReasons, setBlockedReasons] = useState([]);
  const [numberIndex, setNumberIndex] = useState(0);
  const [answered, setAnswered] = useState(false);
  // The call failed, as opposed to ringing without an answer.
  const [failed, setFailed] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [muted, setMuted] = useState(false);
  const [keypadOpen, setKeypadOpen] = useState(false);
  // Keys pressed on this call's keypad.
  const [digits, setDigits] = useState("");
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
  // When the next key press may be sent.
  const nextKeyAtRef = useRef(0);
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

  // The lead on screen once it's been called: { leadId, answered, pending }.
  // Its call is counted once, however many times it's dialed again.
  // `answered` and `pending` (called, no outcome yet) are for the number
  // being called.
  const calledRef = useRef(null);
  // This lead's numbers dialed so far, and the finished calls to them:
  // [{ phone, outcome, notes }].
  const triedRef = useRef(new Set());
  const attemptsRef = useRef([]);
  // Which dial() is current: one left while it was still checking or
  // connecting (Skip) must not call after all.
  const dialRef = useRef(0);

  // Where to dial once Twilio is (re)connected.
  const resumeRef = useRef({ leadIndex: 0, numIndex: 0 });

  const entry = queue[index];
  const lead = entry ? getLead(entry.id) || entry : null;
  const numbers = lead ? numbersToDial(entry, lead) : [];
  const phone = numbers[numberIndex] || "";
  // The number to try after this one: -1 when they've all been dialed.
  const nextNumberIndex = numbers.findIndex((n) => !triedRef.current.has(n));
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
    const currentNumbers = numbersToDial(target, current);
    const number = currentNumbers[numIndex];
    triedRef.current.add(number);
    dialRef.current += 1;
    const thisDial = dialRef.current;
    const isStale = () => closedRef.current || dialRef.current !== thisDial;
    cancelCountdown();
    setIndex(leadIndex);
    setNumberIndex(numIndex);
    answeredRef.current = false;
    deviceErrorRef.current = null;
    setAnswered(false);
    setFailed(false);
    setSeconds(0);
    setMuted(false);
    setKeypadOpen(false);
    setDigits("");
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
      if (isStale()) return;
      if (!check.ok) {
        setBlockedReasons(check.reasons || []);
        setPhase("blocked");
        if (!pausedRef.current) startCountdown(() => leaveBlockedRef.current());
        return;
      }
      const call = await deviceRef.current.connect({
        params: { To: number, leadId: current.id, phone: number },
      });
      if (isStale()) {
        call.disconnect();
        return;
      }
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
          setError(callErrorText(err, LEADS_TEXT.theCallFailed));
          // A setup problem (login, microphone) would fail on every number.
          const canGoOn =
            currentNumbers.some((n) => !triedRef.current.has(n)) ||
            leadWasCalled(current.id);
          if (
            canGoOn &&
            !ERROR_HINTS[err.code] &&
            !answeredRef.current &&
            !pausedRef.current &&
            !draftRef.current
          ) {
            startCountdown(() => logRef.current(CALL_FAILED));
          }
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
      call.on("error", (err) =>
        ended(err || new Error(LEADS_TEXT.theCallFailed)),
      );
    } catch (err) {
      if (isStale()) return;
      // When Twilio refuses the connection, connect() rejects with nothing;
      // the reason came just before, as the device's error event.
      setError(
        callErrorText(
          err || deviceErrorRef.current,
          LEADS_TEXT.couldntConnectToTwilioCheckYour,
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
      prev.pending = true;
      return;
    }
    calledRef.current = {
      leadId: called.id,
      answered: wasAnswered,
      pending: true,
    };
    Promise.resolve(onCalledRef.current?.(called)).catch((err) =>
      console.error("[dialer] couldn't count the call", err),
    );
  }

  // Whether any of the lead's numbers was really called.
  function leadWasCalled(leadId) {
    return (
      calledRef.current?.leadId === leadId ||
      attemptsRef.current.some((a) => a.outcome !== CALL_FAILED)
    );
  }

  function next(fromIndex) {
    const nextIndex = fromIndex + 1;
    dialRef.current += 1;
    calledRef.current = null;
    triedRef.current = new Set();
    attemptsRef.current = [];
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

  // This number is done (`attempt`): calls the lead's next one, or waits on
  // it when paused.
  function tryNextNumber(attempt) {
    attemptsRef.current = [...attemptsRef.current, attempt];
    if (calledRef.current) {
      calledRef.current.answered = false;
      calledRef.current.pending = false;
    }
    setNotes("");
    setPendingOutcome("");
    if (pausedRef.current) {
      setNumberIndex(nextNumberIndex);
      setPhase("ready");
    } else {
      callAgain(nextNumberIndex);
    }
  }

  // Records how the call went ("" when this number wasn't called). Unless
  // that finishes the lead, its next number is dialed; else the lead is
  // saved and the next one dialed. `then`: "skip" leaves the lead's other
  // numbers, "close" also closes the dialer.
  async function log(picked, then = "next") {
    if (!lead || saving) return;
    cancelCountdown();
    setError("");
    setCrmNotice(null);
    dialRef.current += 1;
    if (callRef.current) {
      const call = callRef.current;
      callRef.current = null;
      call.disconnect();
      setPhase("ended");
    }
    const typed = notes.trim();
    const attempt = picked && { phone, outcome: picked, notes: typed };
    if (
      attempt &&
      then === "next" &&
      !finishesLead(picked) &&
      nextNumberIndex >= 0
    ) {
      tryNextNumber(attempt);
      return;
    }
    const attempts = [...attemptsRef.current, ...(attempt ? [attempt] : [])];
    // Left with numbers still to try: a wrong one doesn't make the lead bad.
    const overall = leadOutcome(attempts);
    const outcome =
      overall === "wrong_number" && nextNumberIndex >= 0
        ? "no_answer"
        : overall;
    // One call: its notes as typed. Several: how each number went.
    const callNotes =
      attempt && attempts.length === 1
        ? notes
        : [attemptsNote(attempts), attempt ? "" : typed]
            .filter(Boolean)
            .join("; ");
    setSaving(true);
    try {
      const savedAs = await onLog(lead, {
        outcome,
        notes: callNotes,
        counted: calledRef.current?.leadId === lead.id,
        phoneResults: phoneResultsOf(attempts),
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
            ? LEADS_TEXT.wasAddedToTheCrmIts(name)
            : LEADS_TEXT.wasntAddedToTheCrmSo(name),
        });
      }
    } catch (err) {
      console.error("[dialer] couldn't save the call", err);
      setError(LEADS_TEXT.couldntSaveThisCallYourNotes);
      return;
    } finally {
      setSaving(false);
    }
    if (then === "close") onClose();
    else next(index);
  }
  // The countdowns run these from an older render.
  const logRef = useRef(log);
  logRef.current = log;
  // The server won't dial this lead now: on to the next one, saving the
  // calls already made to its other numbers.
  const leaveBlockedRef = useRef(null);
  leaveBlockedRef.current = () => {
    if (!leaveCalledLead("skip")) next(index);
  };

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
          closeProtection: LEADS_TEXT.aCallIsInProgressLeave,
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
        const missing = isMissingFileError(err);
        setNeedsRefresh(missing);
        setError(
          missing
            ? LEADS_TEXT.couldntLoadTheCallingToolsMost
            : err?.message || LEADS_TEXT.couldntStartTheDialer,
        );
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

  // Calls this lead again on the same number, or another of its numbers,
  // once the call has ended (it's disabled during one). A call that failed
  // (or a dialer that couldn't start) reconnects to Twilio first. Notes
  // typed so far are kept.
  function callAgain(numIndex = numberIndex) {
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

  // Sends a keypad key to the call, for phone menus and extensions. Fast
  // presses wait their turn.
  function pressKey(key) {
    const call = callRef.current;
    if (!call) return;
    setDigits((d) => d + key);
    const now = Date.now();
    const sendAt = Math.max(now, nextKeyAtRef.current);
    nextKeyAtRef.current = sendAt + KEY_TONE_MS;
    if (sendAt === now) {
      call.sendDigits(key);
      return;
    }
    setTimeout(() => {
      if (callRef.current === call) call.sendDigits(key);
    }, sendAt - now);
  }

  function togglePause() {
    const nextPaused = !paused;
    pausedRef.current = nextPaused;
    setPaused(nextPaused);
    if (nextPaused) {
      cancelCountdown();
    } else if (phase === "ready") {
      callAgain(numberIndex);
    } else if (phase === "blocked") {
      leaveBlockedRef.current();
    }
  }

  const confirmLoseNotes = () =>
    phase === "done" ||
    !notes.trim() ||
    window.confirm(LEADS_TEXT.yourNotesForThisCallArent);

  // Logs a lead that was called when it's left, with a call nothing was
  // picked for as Talked or No answer. false when it wasn't called.
  function leaveCalledLead(then) {
    if (phase === "done" || !lead || !leadWasCalled(lead.id)) return false;
    const { pending, answered: talked } = calledRef.current || {};
    log(pending ? (talked ? "talked" : "no_answer") : "", then);
    return true;
  }

  function skip() {
    cancelCountdown();
    setCrmNotice(null);
    if (leaveCalledLead("skip")) return;
    if (!confirmLoseNotes()) return;
    if (callRef.current) {
      const call = callRef.current;
      callRef.current = null;
      call.disconnect();
    }
    next(index);
  }

  function close() {
    if (callRef.current && !window.confirm(LEADS_TEXT.hangUpAndCloseTheDialer))
      return;
    if (leaveCalledLead("close")) return;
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
      ? LEADS_TEXT.powerDialerFinished
      : LEADS_TEXT.powerDialerOf(Math.min(index + 1, total), total);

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
              label={
                needsRefresh ? LEADS_TEXT.refreshPage : LEADS_TEXT.tryAgain
              }
              tone="primary"
              onClick={() =>
                needsRefresh ? window.location.reload() : callAgain(0)
              }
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
              {sellerNameOf(lead) || LEADS_TEXT.unknownSeller}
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
              nextPhone={numbers[nextNumberIndex] || ""}
            />
            {numbers.length > 1 && (
              <ul
                className="dialer-numbers"
                aria-label={LEADS_TEXT.thisLeadsNumbers}
              >
                {numbers.map((n, i) => (
                  <li key={n} className={i === numberIndex ? "is-current" : ""}>
                    {formatPhone(n)}
                    <PhoneResult
                      phone={n}
                      results={{
                        ...lead.phoneResults,
                        ...phoneResultsOf(attemptsRef.current),
                      }}
                    />
                  </li>
                ))}
              </ul>
            )}
            {error && phase !== "error" && (
              <div className="dialer-error">{error}</div>
            )}
          </div>

          <div className="dialer-call-controls">
            {onCall ? (
              <>
                <ActionButton
                  icon={PhoneOff}
                  label={LEADS_TEXT.hangUp}
                  tone="danger"
                  onClick={hangUp}
                />
                <ActionButton
                  icon={muted ? MicOff : Mic}
                  label={muted ? LEADS_TEXT.unmute : LEADS_TEXT.mute}
                  onClick={toggleMute}
                  aria-pressed={muted}
                />
                <ActionButton
                  icon={Grip}
                  label={keypadOpen ? LEADS_TEXT.hideKeypad : LEADS_TEXT.keypad}
                  onClick={() => setKeypadOpen((open) => !open)}
                  aria-expanded={keypadOpen}
                  disabled={phase !== "connected"}
                  title={
                    phase === "connected"
                      ? LEADS_TEXT.pressNumbersForAPhoneMenu
                      : LEADS_TEXT.opensOnceTheCallIsAnswered
                  }
                />
                {/* Not while the call is live, so a stray click can't drop
                    it: hang up first. */}
                <ActionButton
                  icon={RotateCcw}
                  label={LEADS_TEXT.callAgain}
                  disabled
                  title={LEADS_TEXT.hangUpFirstToCallAgain}
                />
              </>
            ) : (
              ["ended", "ready", "blocked"].includes(phase) && (
                <>
                  {phase !== "ready" && phone && (
                    <ActionButton
                      icon={RotateCcw}
                      label={LEADS_TEXT.callAgain}
                      tone="primary"
                      onClick={() => callAgain()}
                      title={LEADS_TEXT.callAgain2(formatPhone(phone))}
                    />
                  )}
                  {numbers.map(
                    (n, i) =>
                      (phase === "ready" || i !== numberIndex) && (
                        <ActionButton
                          key={n}
                          icon={Phone}
                          label={LEADS_TEXT.call2(formatPhone(n))}
                          onClick={() => callAgain(i)}
                        />
                      ),
                  )}
                </>
              )
            )}
          </div>

          {phase === "connected" && keypadOpen && (
            <DialerKeypad digits={digits} onPress={pressKey} />
          )}

          <label className="dialer-notes-label" htmlFor="dialer-notes">
            {LEADS_TEXT.notesForThisCall}
          </label>
          <textarea
            id="dialer-notes"
            ref={notesInputRef}
            className="dialer-notes"
            value={notes}
            onChange={(e) => changeNotes(e.target.value)}
            placeholder={LEADS_TEXT.eGOwnerWants150kCall}
            rows={3}
          />

          <div
            className="dialer-outcomes"
            role="group"
            aria-label={LEADS_TEXT.howDidTheCallGo}
          >
            {outcomes
              .filter((o) => !o.retired)
              .map((o) => (
                <button
                  key={o.id}
                  type="button"
                  className={`dialer-outcome dialer-outcome--${o.id}${pendingOutcome === o.id ? " is-picked" : ""}`}
                  aria-pressed={
                    o.asksNotes ? pendingOutcome === o.id : undefined
                  }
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
                {LEADS_TEXT.typeWhatWasSaidAboveThen}{" "}
                {pendingOutcome === "crm" ? LEADS_TEXT.deals : LEADS_TEXT.leads}{" "}
                {LEADS_TEXT.notes2}
              </span>
              <ActionButton
                icon={Check}
                label={
                  pendingOutcome === "crm"
                    ? LEADS_TEXT.saveAndAddToCrm
                    : LEADS_TEXT.saveAs(outcomeLabel(pendingOutcome))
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
              label={paused ? LEADS_TEXT.resume : LEADS_TEXT.pauseAfterThisCall}
              onClick={togglePause}
            />
            <ActionButton
              icon={SkipForward}
              label={LEADS_TEXT.skip}
              onClick={skip}
              disabled={saving}
              title={LEADS_TEXT.goToTheNextLeadLeaving}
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
  nextPhone,
}) {
  const number = formatPhone(phone);
  const goingOn = nextPhone
    ? LEADS_TEXT.callingTheNextNumberInS(formatPhone(nextPhone), countdown)
    : LEADS_TEXT.loggingNoAnswerAndDialingThe(countdown);
  switch (phase) {
    case "connecting":
      return (
        <span>
          <Spinner size={14} decorative /> {LEADS_TEXT.startingTheDialer}
        </span>
      );
    case "checking":
      return (
        <span>
          <Spinner size={14} decorative /> {LEADS_TEXT.checking} {number}…
        </span>
      );
    case "ringing":
      return (
        <span>
          {LEADS_TEXT.ringing} {number}…
        </span>
      );
    case "connected":
      return (
        <span className="dialer-status-live">
          {LEADS_TEXT.onTheCallWith} {number} · {formatDuration(seconds)}
        </span>
      );
    case "ended":
      if (failed && !answered)
        return (
          <span>
            {LEADS_TEXT.theCallTo} {number} {LEADS_TEXT.didntGoThrough}
            {countdown !== null && goingOn}
          </span>
        );
      return (
        <span>
          {LEADS_TEXT.callEnded}
          {answered
            ? LEADS_TEXT.after(formatDuration(seconds))
            : LEADS_TEXT.noAnswer}
          .{countdown !== null && goingOn}
          {countdown === null && LEADS_TEXT.pickHowItWent}
        </span>
      );
    case "blocked":
      return (
        <span>
          {LEADS_TEXT.notDialed} {blockedReasons.join(" ")}
          {countdown !== null && LEADS_TEXT.skippingInS(countdown)}
        </span>
      );
    case "ready":
      return <span>{LEADS_TEXT.pausedPressResumeToDialThis}</span>;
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
        {LEADS_TEXT.logged} {results.length} {LEADS_TEXT.of2} {total}{" "}
        {LEADS_TEXT.lead2}
        {total === 1 ? "" : "s"}.
      </p>
      <ul>
        {Object.entries(counts).map(([outcome, n]) => (
          <li key={outcome}>
            {outcome === "crm" ? LEADS_TEXT.addedToCrm : outcomeLabel(outcome)}:{" "}
            {n}
          </li>
        ))}
      </ul>
    </div>
  );
}
