// Firestore helpers for the Hedge Funds directory (`hedgeFunds` collection).
// Lazy collection helper keeps unit tests that mock firebase safe at import time.

import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  setDoc,
  writeBatch,
} from "firebase/firestore";
import { db } from "./firestoreService";

const hedgeFundsCol = () => collection(db, "hedgeFunds");

export async function fetchAllHedgeFunds() {
  const snap = await getDocs(hedgeFundsCol());
  return snap.docs.map((d) => ({ ...d.data(), id: d.id }));
}

export async function saveHedgeFund(fund) {
  const id = fund.id || `hf_${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  const payload = {
    ...fund,
    id,
    updatedAt: now,
    createdAt: fund.createdAt || now,
  };
  await setDoc(doc(db, "hedgeFunds", id), payload, { merge: true });
  return payload;
}

export async function deleteHedgeFundById(id) {
  await deleteDoc(doc(db, "hedgeFunds", id));
}

// Seeds any built-in directory entries that are not already in Firestore.
export async function seedMissingHedgeFunds(directoryFunds, existingIds) {
  const missing = directoryFunds.filter((f) => !existingIds.has(f.id));
  if (!missing.length) return [];

  const now = new Date().toISOString();
  const batch = writeBatch(db);
  const saved = [];
  for (const fund of missing) {
    const payload = {
      ...fund,
      createdAt: fund.createdAt || now,
      updatedAt: now,
    };
    batch.set(doc(db, "hedgeFunds", fund.id), payload, { merge: true });
    saved.push(payload);
  }
  await batch.commit();
  return saved;
}
