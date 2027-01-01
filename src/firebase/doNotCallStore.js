import { doc, onSnapshot, setDoc, updateDoc } from "firebase/firestore";
import { db } from "./firestoreService";
import { toE164 } from "../utils/voiceShared";
import { APP_TEXT } from "../constants/strings.js";

// The Do Not Call list: one document per number (its E.164 digits), which
// the power dialer's server checks before every call. Numbers can be added
// from the CRM but deliberately not removed.

// The list's entry for `phone` (null when it isn't on the list).
export function subscribeDoNotCall(phone, onData) {
  const e164 = toE164(phone);
  if (!e164) {
    onData(null);
    return () => {};
  }
  return onSnapshot(
    doc(db, "doNotCall", e164.slice(1)),
    (snap) => onData(snap.exists() ? snap.data() : null),
    () => onData(null),
  );
}

// Adds every valid number in `phones` to the list.
export async function addNumbersToDoNotCall(phones, userId) {
  const numbers = [...new Set(phones.map(toE164).filter(Boolean))];
  const now = new Date().toISOString();
  await Promise.all(
    numbers.map((phone) =>
      setDoc(
        doc(db, "doNotCall", phone.slice(1)),
        {
          phone,
          doNotCall: true,
          reason: APP_TEXT.addedFromTheCrm,
          source: "crm_user",
          addedBy: userId,
          createdAt: now,
        },
        { merge: true },
      ),
    ),
  );
  return numbers;
}

// Adds the lead's numbers to the list and marks the lead.
export async function addToDoNotCall(lead, userId) {
  const numbers = await addNumbersToDoNotCall(
    [lead.phone, lead.phone2],
    userId,
  );
  if (!numbers.length) throw new Error(APP_TEXT.noValidPhoneNumber);
  await updateDoc(doc(db, "leads", lead.id), {
    doNotCall: true,
    doNotCallAt: new Date().toISOString(),
    doNotCallReason: APP_TEXT.addedFromTheCrm,
  });
}
