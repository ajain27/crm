import { toE164 } from "../../../src/utils/voiceShared.js";

export { toE164 };

// The Firestore document id used for a number in doNotCall/.
export function phoneKey(raw) {
  const e164 = toE164(raw);
  return e164 ? e164.slice(1) : "";
}

export function samePhone(a, b) {
  const ea = toE164(a);
  return Boolean(ea) && ea === toE164(b);
}

// "+14255550123" → "(425) 555-0123", the way the CRM shows numbers.
export function displayPhone(raw) {
  const e164 = toE164(raw);
  if (!e164) return String(raw || "");
  const d = e164.slice(2);
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
}
