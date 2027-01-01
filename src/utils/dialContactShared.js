// Shared by the browser and the power dialer's API (api/_lib/voice/). A
// "dial contact" is someone called through the power dialer who isn't a
// lead, deal or record: a listing's agent, a buyer, a title company…

export const DIAL_CONTACT_PREFIX = "contact:";

export const dialContactId = (docId) => `${DIAL_CONTACT_PREFIX}${docId}`;

export function parseDialContactId(id) {
  const s = String(id || "");
  return s.startsWith(DIAL_CONTACT_PREFIX)
    ? s.slice(DIAL_CONTACT_PREFIX.length)
    : null;
}

// Where calls about a home for sale are made from; only those go on deals.
export const LISTING_SOURCE = "On Market Deals";

// The calls about a listed home that aren't on a Dashboard deal's notes yet:
// [{ address, line, outcome, at }] (older ones have only the first two). A contact saved before these were kept has only its
// call log, so its last call stands for them.
export function pendingCallsOf(contact) {
  if (Array.isArray(contact?.pendingCalls)) return contact.pendingCalls;
  if (contact?.source !== LISTING_SOURCE || !contact.address) return [];
  const last = String(contact.notes || "")
    .split(/\n(?=Call \d+ \()/)
    .pop()
    .trim();
  return last
    ? [{ address: contact.address, line: dealCallLine(contact.name, last) }]
    : [];
}

// "Call 2 (12/31/2026): …" as a deal's notes say it: the count is the
// agent's, not the deal's, so it names who was called instead.
export const dealCallLine = (name, line) =>
  line.replace(/^Call \d+ \(/, () => `Call to ${name || "the agent"} (`);
