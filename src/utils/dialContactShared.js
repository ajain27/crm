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
