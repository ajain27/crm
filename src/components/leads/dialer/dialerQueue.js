import { toE164 } from "../../../utils/voiceShared";

// How a power-dialer call can end. `auto` marks the one logged on its own
// when nobody picks up. `asksNotes`: there was a conversation, so the dialer
// waits for notes before moving on. `crm` also moves the lead to the CRM.
export const DIAL_OUTCOMES = [
  { id: "no_answer", label: "No answer", auto: true },
  { id: "voicemail", label: "Left voicemail" },
  { id: "talked", label: "Talked", asksNotes: true },
  { id: "callback", label: "Call back", asksNotes: true },
  { id: "wrong_number", label: "Wrong number" },
  { id: "bad", label: "Bad lead" },
  { id: "dnc", label: "Do not call" },
  { id: "crm", label: "Add to CRM", asksNotes: true },
];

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
  const label = outcome === "crm" ? "Good lead" : outcomeLabel(outcome);
  const said = ["talked", "crm"].includes(outcome)
    ? details || label
    : [label, details].filter(Boolean).join(": ");
  return `Call ${count} (${now.toLocaleDateString("en-US")}): ${said}`;
}
