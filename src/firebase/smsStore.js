// Firestore real-time reader for two-way SMS messages (`smsMessages`).
// Lazy collection helper keeps unit tests that mock firebase safe at import time.

import {
  collection,
  doc,
  onSnapshot,
  query,
  setDoc,
  where,
} from "firebase/firestore";
import { db } from "./firestoreService";
import { normalizeSmsPhones } from "../utils/smsShared";

const smsCol = () => collection(db, "smsMessages");

// Subscribes to all SMS messages matching any of the given phone numbers.
// Returns an unsubscribe function.
export function subscribeToSmsThread(phones, onChange, onError) {
  const normalized = normalizeSmsPhones(phones);
  const keys = normalized.map((p) => p.key).slice(0, 10);
  if (!keys.length) {
    onChange?.([]);
    return () => {};
  }

  const q =
    keys.length === 1
      ? query(smsCol(), where("threadKey", "==", keys[0]))
      : query(smsCol(), where("threadKey", "in", keys));

  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({ ...d.data(), id: d.id }))
        .sort((a, b) =>
          String(a.createdAt || "").localeCompare(String(b.createdAt || "")),
        );
      onChange?.(items);
    },
    (err) => onError?.(err),
  );
}

// Subscribes to newly arriving inbound SMS messages across the whole CRM.
// Skips the initial snapshot so only messages received after opening the app notify.
export function subscribeToIncomingSms(onMessage, onError) {
  let initialized = false;
  const seen = new Set();
  try {
    const q = query(smsCol(), where("direction", "==", "inbound"));
    return onSnapshot(
      q,
      (snap) => {
        if (!initialized) {
          snap.docs.forEach((d) => seen.add(d.id));
          initialized = true;
          return;
        }
        for (const change of snap.docChanges()) {
          if (change.type !== "added") continue;
          if (seen.has(change.doc.id)) continue;
          seen.add(change.doc.id);
          onMessage?.({ ...change.doc.data(), id: change.doc.id });
        }
      },
      (err) => onError?.(err),
    );
  } catch (err) {
    onError?.(err);
    return () => {};
  }
}

// A live query's messages; an error leaves what was there.
function subscribeToMessages(filter, onChange) {
  try {
    return onSnapshot(
      query(smsCol(), filter),
      (snap) => onChange(snap.docs.map((d) => ({ ...d.data(), id: d.id }))),
      (err) => console.error("Couldn't load the text messages", err),
    );
  } catch (err) {
    console.error("Couldn't load the text messages", err);
    return () => {};
  }
}

// Every reply received.
export const subscribeToInboundSms = (onChange) =>
  subscribeToMessages(where("direction", "==", "inbound"), onChange);

// Every text sent about a listed home (On Market Deals and its Sniper).
export const subscribeToListingSms = (onChange) =>
  subscribeToMessages(
    where("recordType", "in", ["on-market", "sniper"]),
    onChange,
  );

// Up to when the user read each conversation: { [phone key]: ISO time }, in
// one document per user.
export function subscribeToSmsReads(userId, onChange) {
  try {
    return onSnapshot(
      doc(db, "smsReads", userId),
      (snap) => onChange(snap.data()?.threads || {}),
      (err) => {
        console.error("Couldn't load which messages were read", err);
        onChange({});
      },
    );
  } catch (err) {
    console.error("Couldn't load which messages were read", err);
    return () => {};
  }
}

export async function saveSmsThreadRead(userId, key, upTo) {
  await setDoc(
    doc(db, "smsReads", userId),
    { userId, threads: { [key]: upTo } },
    { merge: true },
  );
}
