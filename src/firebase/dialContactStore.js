import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "./firestoreService";

// People called through the power dialer who aren't a lead, deal or record,
// one document per user and number (`<userId>_<E.164 digits>`): { userId,
// phone, name, address, state, source, notes, callCount, phoneResults,
// lastCalledAt }. The dialer's server only dials numbers it finds saved, so
// this is written before the call; it also keeps the call notes.
export async function openDialContact(userId, contact) {
  const id = `${userId}_${contact.phone.replace(/\D/g, "")}`;
  const ref = doc(db, "dialContacts", id);
  const snap = await getDoc(ref);
  const saved = { ...(snap.exists() ? snap.data() : {}), ...contact, userId };
  await setDoc(ref, saved);
  return { ...saved, id };
}

export async function saveDialContactCall(id, patch) {
  await setDoc(doc(db, "dialContacts", id), patch, { merge: true });
}
