import {
  collection,
  doc,
  onSnapshot,
  query,
  setDoc,
  where,
} from "firebase/firestore";
import { db } from "./firestoreService";
import { APP_TEXT } from "../constants/strings.js";

// What the user wrote about On Market Deals homes, one document per user
// and home: { userId, listingId, address, notes, outcome (how the last call
// went, see LISTING_OUTCOMES), outcomeAt, talkResult (see TALK_RESULTS),
// followUpDate ("2027-01-05"), contacts (who lists it, kept when it was
// opened, for the search box), agent (the details the user typed: { name,
// phones, email }), updatedAt }.

// The user's notes by listing id, live.
export function subscribeListingNotes(userId, onData) {
  if (!userId) return () => {};
  return onSnapshot(
    query(collection(db, "listingNotes"), where("userId", "==", userId)),
    (snap) =>
      onData(
        Object.fromEntries(
          snap.docs.map((d) => [d.data().listingId, d.data()]),
        ),
      ),
    (err) => console.error("Couldn't load the listing notes", err),
  );
}

// Saves only what `patch` has: { notes }, { contacts }, or the call result's
// fields.
export async function saveListingNotes(userId, listingId, address, patch) {
  if (!userId) throw new Error(APP_TEXT.signInToSaveNotes);
  await setDoc(
    doc(db, "listingNotes", `${userId}_${listingId}`),
    {
      ...patch,
      userId,
      listingId: String(listingId),
      address: address || "",
      updatedAt: new Date().toISOString(),
    },
    { merge: true },
  );
}
