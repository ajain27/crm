import { toE164 } from "../../../src/utils/voiceShared.js";

export { toE164 };

// The Firestore document id used for a number in doNotCall/.
export function phoneKey(raw) {
  const e164 = toE164(raw);
  return e164 ? e164.slice(1) : "";
}
