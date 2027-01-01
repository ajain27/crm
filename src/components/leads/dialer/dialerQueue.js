import { toE164 } from "../../../utils/voiceShared";
import { LEADS_TEXT } from "../../../constants/strings.js";

// How a power-dialer call can end. `auto` marks the one logged on its own
// when nobody picks up. `asksNotes`: there was a conversation, so the dialer
// waits for notes before moving on. `crm` also moves the lead to the CRM.
// `retired`: no longer a button, kept so calls saved with it still show.
export const DIAL_OUTCOMES = [
  { id: "no_answer", label: LEADS_TEXT.noAnswer2, auto: true },
  { id: "no_connect", label: LEADS_TEXT.didNotConnect },
  { id: "voicemail", label: LEADS_TEXT.leftVoicemail },
  { id: "talked", label: LEADS_TEXT.talked, asksNotes: true },
  {
    id: "callback",
    label: LEADS_TEXT.callBack,
    asksNotes: true,
    retired: true,
  },
  { id: "wrong_number", label: LEADS_TEXT.wrongNumber },
  { id: "bad", label: LEADS_TEXT.badLead, retired: true },
  { id: "dnc", label: LEADS_TEXT.doNotCall, retired: true },
  { id: "crm", label: LEADS_TEXT.addToCrm, asksNotes: true },
];

// For calls to people who aren't leads: no lead to rate or add to the CRM.
export const CONTACT_OUTCOMES = DIAL_OUTCOMES.filter(
  (o) => !["crm", "bad"].includes(o.id),
);

export const outcomeLabel = (id) =>
  DIAL_OUTCOMES.find((o) => o.id === id)?.label || id;

// A lead's own numbers that can be dialed, primary first (`phones`: any
// more, as county records have).
export function dialableNumbers(lead) {
  return [
    ...new Set(
      [lead?.phone, lead?.phone2, ...(lead?.phones || [])]
        .map(toE164)
        .filter(Boolean),
    ),
  ];
}

// The numbers in the order they're called: the one clicked (the queue
// entry's `dialFirst`) before the lead's others.
export function numbersToDial(entry, lead) {
  const numbers = dialableNumbers(lead);
  const first = toE164(entry?.dialFirst);
  return numbers.includes(first)
    ? [first, ...numbers.filter((n) => n !== first)]
    : numbers;
}

// The dialer's queue for one lead, starting with `phone` when a number was
// clicked: { queue }, or { problem } saying why it can't be called.
export function dialOne(lead, phone) {
  if (lead.doNotCall) return { problem: LEADS_TEXT.thisLeadIsMarkedDoNot };
  const numbers = dialableNumbers(lead);
  if (!numbers.length || (phone && !numbers.includes(toE164(phone))))
    return {
      problem: LEADS_TEXT.cantBeDialedCheckThatIts(
        phone || LEADS_TEXT.thisLeadsNumber,
      ),
    };
  return { queue: [phone ? { ...lead, dialFirst: phone } : lead] };
}

// Outcomes that finish the lead: the seller was reached, or asked not to be
// called. After any other, the dialer tries the lead's next number.
const FINAL_OUTCOMES = ["talked", "callback", "crm", "dnc"];
export const finishesLead = (outcome) => FINAL_OUTCOMES.includes(outcome);

// A number whose call never went through (not one you can pick).
export const CALL_FAILED = "failed";

// How the whole lead went, from its calls ({ phone, outcome, notes }, in
// order): the one that finished it, else a voicemail, an unanswered call or
// one that did not connect (it's worth calling again), else bad or wrong when every number was.
export function leadOutcome(attempts) {
  const outcomes = attempts
    .map((a) => a.outcome)
    .filter((o) => o !== CALL_FAILED);
  return (
    outcomes.find(finishesLead) ||
    ["voicemail", "no_answer", "no_connect", "bad", "wrong_number"].find((o) =>
      outcomes.includes(o),
    ) ||
    "no_answer"
  );
}

export const formatDialed = (e164) =>
  e164 ? `(${e164.slice(2, 5)}) ${e164.slice(5, 8)}-${e164.slice(8)}` : "";

// How the last call to each number went, saved on the lead, deal or record
// as `phoneResults`: { "2065550123": "wrong_number" }.
export const phoneResultKey = (phone) =>
  String(phone || "")
    .replace(/\D/g, "")
    .slice(-10);

export const phoneResultsOf = (attempts) =>
  Object.fromEntries(attempts.map((a) => [phoneResultKey(a.phone), a.outcome]));

export function phoneResultLabel(outcome) {
  if (outcome === CALL_FAILED) return LEADS_TEXT.didNotConnect;
  if (outcome === "crm") return "Good lead";
  return DIAL_OUTCOMES.find((o) => o.id === outcome)?.label || "";
}

// "(206) 555-0123 wrong number; (206) 555-0177 talked: wants $150k"
export function attemptsNote(attempts) {
  return attempts
    .map(({ phone, outcome, notes }) => {
      const said =
        outcome === CALL_FAILED
          ? "didn't go through"
          : outcome === "crm"
            ? "good lead"
            : outcomeLabel(outcome).toLowerCase();
      return `${formatDialed(phone)} ${said}${notes ? `: ${notes}` : ""}`;
    })
    .join("; ");
}

// The leads to dial, in order: one per phone number (a seller's properties
// share one), leaving out leads with no valid number or marked Do Not Call.
export function buildDialQueue(leads) {
  const seen = new Set();
  const queue = [];
  let noPhone = 0;
  let doNotCall = 0;
  for (const lead of leads) {
    if (lead.doNotCall) {
      doNotCall += 1;
      continue;
    }
    const numbers = dialableNumbers(lead);
    if (!numbers.length) {
      noPhone += 1;
      continue;
    }
    if (numbers.some((n) => seen.has(n))) continue;
    numbers.forEach((n) => seen.add(n));
    queue.push(lead);
  }
  return { queue, noPhone, doNotCall };
}

// "Call 2 (12/16/2026): wants $150k", added to the lead's notes: what was
// typed, after the outcome when that says more than that you talked.
export function callNoteLine({ count, outcome, notes, now = new Date() }) {
  const details = String(notes || "").trim();
  const label = outcome === "crm" ? LEADS_TEXT.goodLead : outcomeLabel(outcome);
  const said = ["talked", "crm"].includes(outcome)
    ? details || label
    : [label, details].filter(Boolean).join(": ");
  return `Call ${count} (${now.toLocaleDateString("en-US")}): ${said}`;
}
