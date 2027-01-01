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

// Comps the user saved on On Market Deals homes, one document per user and
// home, so they show on any device: { userId, listingId, address, result
// (see compsResultToSave), summary, arv, savedAt }. `arv` is the ARV the
// user chose with Use ARV (null until then).

// The user's saved comps by listing id, live.
export function subscribeListingComps(userId, onData) {
  if (!userId) return () => {};
  return onSnapshot(
    query(collection(db, "listingComps"), where("userId", "==", userId)),
    (snap) =>
      onData(
        Object.fromEntries(
          snap.docs.map((d) => [d.data().listingId, d.data()]),
        ),
      ),
    (err) => console.error("Couldn't load the saved listing comps", err),
  );
}

export async function saveListingComps(
  userId,
  listingId,
  { address, result, summary, arv },
) {
  if (!userId) throw new Error(APP_TEXT.signInToSaveComps);
  await setDoc(doc(db, "listingComps", `${userId}_${listingId}`), {
    userId,
    listingId: String(listingId),
    address: address || "",
    // Firestore refuses undefined values.
    result: JSON.parse(JSON.stringify(result)),
    summary: summary || "",
    arv: arv ?? null,
    savedAt: new Date().toISOString(),
  });
}
