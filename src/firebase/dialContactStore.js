import {
  arrayUnion,
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  runTransaction,
  setDoc,
  where,
} from "firebase/firestore";
import { db } from "./firestoreService";
import { pendingCallsOf } from "../utils/dialContactShared";

// People called through the power dialer who aren't a lead, deal or record,
// one document per user and number (`<userId>_<E.164 digits>`): { userId,
// phone, name, address, state, source, notes, callCount, phoneResults,
// lastCalledAt, pendingCalls }. The dialer's server only dials numbers it
// finds saved, so this is written before the call; it also keeps the call
// notes. `pendingCalls`: calls about a listed home waiting for its deal (see
// useCallNotesToDeals).
export async function openDialContact(userId, contact) {
  const id = `${userId}_${contact.phone.replace(/\D/g, "")}`;
  const ref = doc(db, "dialContacts", id);
  const snap = await getDoc(ref);
  const before = snap.exists() ? snap.data() : {};
  const saved = {
    ...before,
    // Before `address` changes to the home this call is about.
    pendingCalls: pendingCallsOf(before),
    ...contact,
    userId,
  };
  await setDoc(ref, saved);
  return { ...saved, id };
}

// `pendingCall` ({ address, line, outcome, at }), optional: a call to put on the home's
// deal.
export async function saveDialContactCall(id, patch, pendingCall) {
  await setDoc(
    doc(db, "dialContacts", id),
    {
      ...patch,
      ...(pendingCall ? { pendingCalls: arrayUnion(pendingCall) } : {}),
    },
    { merge: true },
  );
}

export function subscribeDialContacts(userId, onData, onError) {
  return onSnapshot(
    query(collection(db, "dialContacts"), where("userId", "==", userId)),
    (snap) => onData(snap.docs.map((d) => ({ ...d.data(), id: d.id }))),
    onError,
  );
}

// Puts a pending call at the top of the deal's notes and takes it off the
// contact, together, so it's added once however many tabs are open.
export async function moveCallToDeal(contactId, dealId, call) {
  const contactRef = doc(db, "dialContacts", contactId);
  const dealRef = doc(db, "properties", dealId);
  await runTransaction(db, async (tx) => {
    const contact = await tx.get(contactRef);
    const deal = await tx.get(dealRef);
    if (!contact.exists() || !deal.exists()) return;
    const isIt = (c) => c.address === call.address && c.line === call.line;
    const pending = pendingCallsOf(contact.data());
    if (!pending.some(isIt)) return;
    const notes = deal.data().notes || "";
    if (!notes.includes(call.line)) {
      tx.update(dealRef, {
        notes: [call.line, notes].filter(Boolean).join("\n\n"),
      });
    }
    tx.update(contactRef, { pendingCalls: pending.filter((c) => !isIt(c)) });
  });
}
