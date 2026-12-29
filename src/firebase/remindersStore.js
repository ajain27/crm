// Firestore helpers for Dashboard reminders (`reminders` collection).
// Lazy collection helper keeps unit tests that mock firebase safe at import time.

import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  setDoc,
  where,
} from "firebase/firestore";
import { db } from "./firestoreService";

const remindersCol = () => collection(db, "reminders");

export async function fetchReminders(userId) {
  const q = userId
    ? query(remindersCol(), where("userId", "==", userId))
    : remindersCol();
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ ...d.data(), id: d.id }));
}

export async function saveReminder(reminder) {
  const id = reminder.id || `rem_${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  const payload = {
    ...reminder,
    id,
    updatedAt: now,
    createdAt: reminder.createdAt || now,
  };
  await setDoc(doc(db, "reminders", id), payload, { merge: true });
  return payload;
}

export async function deleteReminderById(id) {
  await deleteDoc(doc(db, "reminders", id));
}
