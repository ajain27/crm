import { pendingCallsOf } from "../../utils/dialContactShared";
import { sameAddress } from "../leads/leadDuplicates";
import { DIAL_OUTCOMES, outcomeLabel } from "../leads/dialer/dialerQueue";
import { ON_MARKET_DEALS_TEXT } from "../../constants/strings";

const fromDialer = (id) => DIAL_OUTCOMES.find((o) => o.id === id);

const option = ({ id, label }) => ({ id, label });

// Called, but nobody was reached; CALLED_RESULTS says what happened instead.
export const CALLED = "called";

// How a call about a listed home can go: the dialer's outcomes, and the
// agent or seller saying no.
export const LISTING_OUTCOMES = [
  { id: CALLED, label: ON_MARKET_DEALS_TEXT.called },
  ...["talked", "wrong_number"].map(fromDialer),
  { id: "not_interested", label: ON_MARKET_DEALS_TEXT.notInterested },
].map(option);

// The second menu after Called. Each is saved as the outcome itself, as the
// dialer does.
export const CALLED_RESULTS = ["no_connect", "voicemail", "no_answer"]
  .map(fromDialer)
  .map(option);

export const isCalled = (outcome) =>
  outcome === CALLED || CALLED_RESULTS.some((r) => r.id === outcome);

export const listingOutcomeLabel = (id) =>
  LISTING_OUTCOMES.find((o) => o.id === id)?.label || outcomeLabel(id);

// "Called" and "Left voicemail", or just "Wrong number".
const outcomeParts = (outcome) => {
  if (!outcome) return [];
  const label = listingOutcomeLabel(outcome);
  return isCalled(outcome) && outcome !== CALLED
    ? [ON_MARKET_DEALS_TEXT.called, label]
    : [label];
};

// The power dialer's calls about the home: [{ line, outcome, at }]. They
// move to its deal's notes once it has one (see useCallNotesToDeals).
export const callsAbout = (contacts, address) =>
  contacts
    .flatMap(pendingCallsOf)
    .filter((call) => sameAddress(call.address, address))
    .sort((a, b) => (a.at || "").localeCompare(b.at || ""));

// What came of talking to them.
export const FOLLOW_UP = "follow_up";
export const TALK_RESULTS = [
  { id: "good", label: ON_MARKET_DEALS_TEXT.goodLead },
  { id: "bad", label: ON_MARKET_DEALS_TEXT.badLead },
  { id: FOLLOW_UP, label: ON_MARKET_DEALS_TEXT.followUp },
];

// How things stand after a call with this outcome: { outcome, talkResult,
// followUpDate }, from how they stood before. When nobody was reached, a
// follow-up that was planned still stands.
export const afterCall = (before, outcome) => ({
  outcome,
  talkResult: "",
  followUpDate: isCalled(outcome) ? before.followUpDate || "" : "",
});

// How the last call went: what was picked by hand, or the dialer's outcome
// when that call is newer.
export function callState(saved, calls) {
  const state = {
    outcome: saved?.outcome || "",
    talkResult: saved?.talkResult || "",
    followUpDate: saved?.followUpDate || "",
  };
  return calls
    .filter((c) => c.outcome && (c.at || "") > (saved?.outcomeAt || ""))
    .reduce((before, c) => afterCall(before, c.outcome), state);
}

// "2027-01-05" → "1/5/2027"
export function showDay(day) {
  const [year, month, date] = day.split("-").map(Number);
  return `${month}/${date}/${year}`;
}

// "Talked, good lead" or "Called, no answer, follow up 1/5/2027".
export function callStateText({ outcome, talkResult, followUpDate }) {
  const talk = TALK_RESULTS.find((t) => t.id === talkResult)?.label;
  return [
    ...outcomeParts(outcome).map((part, i) => (i ? part.toLowerCase() : part)),
    followUpDate
      ? ON_MARKET_DEALS_TEXT.followUpOn(showDay(followUpDate))
      : talk?.toLowerCase(),
  ]
    .filter(Boolean)
    .join(", ");
}

// Badge colors; the other outcomes (nobody reached) are gray.
const TONES = {
  talked: "talked",
  good: "good",
  bad: "bad",
  not_interested: "bad",
  wrong_number: "bad",
};

const dueLabel = (day, today) =>
  day === today
    ? ON_MARKET_DEALS_TEXT.followUpToday
    : ON_MARKET_DEALS_TEXT.followUpWasDue(showDay(day));

// What was picked in the home's menus, as one badge: { label: "Talked · Bad
// lead", tone }, colored by what came of it. Null until it's been called.
function callBadge({ outcome, talkResult, followUpDate }, today) {
  const talk = TALK_RESULTS.find((t) => t.id === talkResult);
  const parts = outcomeParts(outcome);
  let tone = TONES[outcome] || "none";
  if (followUpDate) {
    const due = followUpDate <= today;
    parts.push(
      due
        ? dueLabel(followUpDate, today)
        : ON_MARKET_DEALS_TEXT.followUpBadge(showDay(followUpDate)),
    );
    tone = due ? "due" : "follow-up";
  } else if (talk) {
    parts.push(talk.label);
    tone = TONES[talk.id] || "follow-up";
  }
  return parts.length ? { label: parts.join(" · "), tone } : null;
}

// A listing with how its last call went, and whether its follow-up is due:
// on its day, and after it until another call result is picked.
export function withCallState(listing, state, today) {
  const { followUpDate } = state;
  return {
    ...listing,
    callResult: callStateText(state),
    callBadge: callBadge(state, today),
    followUpDate,
    followUpDue: Boolean(followUpDate) && followUpDate <= today,
  };
}

// The homes to follow up with today first, the longest waiting on top; the
// rest stay in order.
export const dueFirst = (listings) => {
  const due = listings.filter((l) => l.followUpDue);
  return due.length
    ? [
        ...due.sort((a, b) => a.followUpDate.localeCompare(b.followUpDate)),
        ...listings.filter((l) => !l.followUpDue),
      ]
    : listings;
};

// The notes as the home's new deal starts with them.
export function listingNotesForDeal(saved) {
  if (!saved) return "";
  return [
    saved.outcome &&
      ON_MARKET_DEALS_TEXT.callResultLine(
        callStateText({ talkResult: "", followUpDate: "", ...saved }),
        new Date(saved.outcomeAt || Date.now()).toLocaleDateString("en-US"),
      ),
    saved.notes?.trim(),
  ]
    .filter(Boolean)
    .join("\n");
}
