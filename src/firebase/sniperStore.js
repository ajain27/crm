// Firestore store for On Market Sniper config and review/outreach queue.

import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { db } from "./firestoreService";
import { DEFAULT_SNIPER_CONFIG } from "../utils/sniperShared";

const configCol = () => collection(db, "sniperConfig");
const queueCol = () => collection(db, "sniperQueue");

export async function fetchSniperConfig(userId) {
  if (!userId) return { ...DEFAULT_SNIPER_CONFIG };
  const snap = await getDoc(doc(configCol(), String(userId)));
  if (!snap.exists()) return { ...DEFAULT_SNIPER_CONFIG };
  return { ...DEFAULT_SNIPER_CONFIG, ...snap.data() };
}

export async function saveSniperConfig(userId, config) {
  if (!userId) return config;
  const payload = {
    ...DEFAULT_SNIPER_CONFIG,
    ...config,
    userId: String(userId),
    updatedAt: new Date().toISOString(),
  };
  await setDoc(doc(configCol(), String(userId)), payload, { merge: true });
  return payload;
}

export function subscribeToSniperQueue(userId, onData, onError) {
  if (!userId) {
    onData([]);
    return () => {};
  }
  const q = query(queueCol(), where("userId", "==", String(userId)));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (Number(b.score) || 0) - (Number(a.score) || 0));
      onData(items);
    },
    onError ?? (() => {}),
  );
}

export async function upsertSniperQueueItem(userId, item) {
  if (!userId || !item?.listingId) return null;
  const docId = `${userId}_${String(item.listingId).replace(/[^a-zA-Z0-9_-]/g, "_")}`;
  const payload = {
    ...item,
    id: docId,
    userId: String(userId),
    updatedAt: new Date().toISOString(),
  };
  await setDoc(doc(queueCol(), docId), payload, { merge: true });
  return payload;
}

// Writes many sniper queue items in batched commits instead of one request
// per listing (prevents flooding Firestore's Write/channel stream).
export async function batchUpsertSniperQueueItems(userId, items = []) {
  if (!userId || !items.length) return [];
  const now = new Date().toISOString();
  const saved = [];
  for (let i = 0; i < items.length; i += 400) {
    const slice = items.slice(i, i + 400);
    const batch = writeBatch(db);
    for (const item of slice) {
      if (!item?.listingId) continue;
      const docId = `${userId}_${String(item.listingId).replace(/[^a-zA-Z0-9_-]/g, "_")}`;
      const payload = {
        ...item,
        id: docId,
        userId: String(userId),
        updatedAt: now,
      };
      batch.set(doc(queueCol(), docId), payload, { merge: true });
      saved.push(payload);
    }
    await batch.commit();
  }
  return saved;
}

export async function updateSniperQueueItem(itemId, patch) {
  if (!itemId) return;
  await updateDoc(doc(queueCol(), String(itemId)), {
    ...patch,
    updatedAt: new Date().toISOString(),
  });
}

export async function deleteSniperQueueItem(itemId) {
  if (!itemId) return;
  await deleteDoc(doc(queueCol(), String(itemId)));
}
