import {
  collection,
  doc,
  onSnapshot,
  query,
  where,
  writeBatch,
} from "firebase/firestore";
import { db } from "./firestoreService";
import { APP_TEXT } from "../constants/strings.js";

// Homes imported into On Market Deals from Redfin CSV files, one document
// per user and home (`<userId>_<listing id>`): the listing (see
// onMarketDeals/redfinImport.js) with userId, importedAt and updatedAt.

// Firestore takes up to 500 writes in one batch.
const BATCH_SIZE = 400;

const listingDoc = (userId, id) =>
  doc(db, "importedListings", `${userId}_${id}`);

// The user's imported homes, live.
export function subscribeImportedListings(userId, onData, onError) {
  if (!userId) return () => {};
  return onSnapshot(
    query(collection(db, "importedListings"), where("userId", "==", userId)),
    (snap) => onData(snap.docs.map((d) => d.data())),
    (err) => {
      console.error("Couldn't load the imported listings", err);
      onError?.(err);
    },
  );
}

async function inBatches(items, write) {
  for (let i = 0; i < items.length; i += BATCH_SIZE) {
    const batch = writeBatch(db);
    items.slice(i, i + BATCH_SIZE).forEach((item) => write(batch, item));
    await batch.commit();
  }
}

// Adds the homes; ones imported before are replaced with the file's newer
// facts and keep the date they were first imported (`importedAt`).
export async function saveImportedListings(userId, listings) {
  if (!userId) throw new Error(APP_TEXT.signInToImportHomes);
  const now = new Date().toISOString();
  await inBatches(listings, (batch, l) =>
    batch.set(listingDoc(userId, l.id), {
      ...l,
      userId,
      importedAt: l.importedAt || now,
      updatedAt: now,
    }),
  );
}

export async function deleteImportedListings(userId, ids) {
  await inBatches(ids, (batch, id) => batch.delete(listingDoc(userId, id)));
}
