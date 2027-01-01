import { useEffect, useRef, useState } from "react";
import { todayStr } from "../leads/leadUtils";
import {
  CALLED,
  CALLED_RESULTS,
  FOLLOW_UP,
  LISTING_OUTCOMES,
  TALK_RESULTS,
  afterCall,
  isCalled,
  listingOutcomeLabel,
} from "./listingCalls";
import { ON_MARKET_DEALS_TEXT } from "../../constants/strings";

const SAVE_AFTER_MS = 800;

// The day to follow up, saved once it's a whole date from today on.
function FollowUpDate({ date, onPick }) {
  const [value, setValue] = useState(date);
  useEffect(() => setValue(date), [date]);
  const today = todayStr();
  const past = value !== date && value !== "" && value < today;
  return (
    <div>
      <label className="omd-notes-field">
        <span>{ON_MARKET_DEALS_TEXT.followUpDate}</span>
        <input
          type="date"
          value={value}
          min={today}
          onChange={(e) => {
            const day = e.target.value;
            setValue(day);
            if (!day || day >= today) onPick(day);
          }}
        />
      </label>
      {past && (
        <span className="omd-over omd-notes-problem" role="alert">
          {ON_MARKET_DEALS_TEXT.pickTodayOrLater}
        </span>
      )}
    </div>
  );
}

// The user's own notes on a home, saved as they're typed, with how the last
// call went, when to follow up, and the power dialer's calls about it.
// `notesState`: { notes, call (see callState), calls, onDeal (its notes are on its deal now), onType(text),
// save(patch) }.
export default function ListingNotes({ notesState }) {
  const { notes, call, calls, onDeal, onType, save } = notesState;
  const { outcome, talkResult, followUpDate } = call;
  const [text, setText] = useState(notes);
  const [status, setStatus] = useState(""); // "" | saving | saved | error
  // The text not saved yet; null when there is none.
  const unsaved = useRef(null);
  const timer = useRef(null);
  const latest = useRef(save);
  latest.current = save;

  async function run(patch) {
    setStatus("saving");
    try {
      await latest.current(patch);
      setStatus("saved");
    } catch (err) {
      console.error("Couldn't save the listing's notes", err);
      if ("notes" in patch) unsaved.current ??= patch.notes;
      setStatus("error");
    }
  }

  function flush(trim) {
    clearTimeout(timer.current);
    if (unsaved.current === null) return;
    const value = trim ? unsaved.current.trim() : unsaved.current;
    unsaved.current = null;
    run({ notes: value });
  }
  const flushRef = useRef(flush);
  flushRef.current = flush;

  // Closing the window saves what's left.
  useEffect(() => () => flushRef.current(true), []);

  // Changed on another device, while nothing is being typed here.
  useEffect(() => {
    if (unsaved.current === null) setText(notes);
  }, [notes]);

  function handleChange(e) {
    const { value } = e.target;
    setText(value);
    onType(value);
    unsaved.current = value;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => flushRef.current(false), SAVE_AFTER_MS);
  }

  function handleBlur(e) {
    const { value } = e.target;
    if (unsaved.current === null && value === value.trim()) return;
    unsaved.current = value;
    setText(value.trim());
    flush(true);
  }

  const saveCall = (next) =>
    run({ ...call, ...next, outcomeAt: new Date().toISOString() });

  // The dialer may have logged an outcome the list doesn't offer.
  const called = isCalled(outcome);
  const options =
    called || LISTING_OUTCOMES.some((o) => o.id === outcome)
      ? LISTING_OUTCOMES
      : [
          ...LISTING_OUTCOMES,
          ...(outcome
            ? [{ id: outcome, label: listingOutcomeLabel(outcome) }]
            : []),
        ];

  return (
    <section className="omd-modal-card omd-notes">
      <div className="omd-notes-head">
        <h3 className="omd-modal-heading">{ON_MARKET_DEALS_TEXT.notes}</h3>
        {!onDeal && (
          <span
            className={status === "error" ? "omd-over" : "omd-muted"}
            role={status === "error" ? "alert" : "status"}
          >
            {
              {
                saving: ON_MARKET_DEALS_TEXT.savingNotes,
                saved: ON_MARKET_DEALS_TEXT.notesSaved,
                error: ON_MARKET_DEALS_TEXT.couldntSaveTheNotes,
              }[status]
            }
          </span>
        )}
      </div>
      {onDeal ? (
        <p className="omd-muted">{ON_MARKET_DEALS_TEXT.notesAreOnTheDeal}</p>
      ) : (
        <>
          <div className="omd-notes-fields">
            <label className="omd-notes-field">
              <span>{ON_MARKET_DEALS_TEXT.callResult}</span>
              <select
                value={called ? CALLED : outcome}
                onChange={(e) => saveCall(afterCall(call, e.target.value))}
              >
                <option value="">{ON_MARKET_DEALS_TEXT.notCalledYet}</option>
                {options.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            {called && (
              <label className="omd-notes-field">
                <span>{ON_MARKET_DEALS_TEXT.talkResult}</span>
                <select
                  value={outcome === CALLED ? "" : outcome}
                  onChange={(e) =>
                    saveCall(afterCall(call, e.target.value || CALLED))
                  }
                >
                  <option value="">{ON_MARKET_DEALS_TEXT.chooseOne}</option>
                  {CALLED_RESULTS.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {outcome === "talked" && (
              <label className="omd-notes-field">
                <span>{ON_MARKET_DEALS_TEXT.talkResult}</span>
                <select
                  value={talkResult}
                  onChange={(e) =>
                    saveCall({ talkResult: e.target.value, followUpDate: "" })
                  }
                >
                  <option value="">{ON_MARKET_DEALS_TEXT.chooseOne}</option>
                  {TALK_RESULTS.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {(talkResult === FOLLOW_UP || followUpDate) && (
              <FollowUpDate
                date={followUpDate}
                onPick={(day) => saveCall({ followUpDate: day })}
              />
            )}
          </div>
          <textarea
            className="omd-notes-input"
            value={text}
            onChange={handleChange}
            onBlur={handleBlur}
            placeholder={ON_MARKET_DEALS_TEXT.addNotesAboutThisHome}
            aria-label={ON_MARKET_DEALS_TEXT.notes}
            rows={4}
          />
          {calls.length > 0 && (
            <div className="omd-notes-calls">
              <span className="omd-muted">
                {ON_MARKET_DEALS_TEXT.fromThePowerDialer}
              </span>
              {calls.map((c) => (
                <p key={`${c.at}-${c.line}`}>{c.line}</p>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
