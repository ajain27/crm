import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { db } from "./firestoreService";
import { toE164 } from "../utils/voiceShared";

// Reads of the AI voice agent's records (written by api/voice.js), plus the
// few things a person sets from the CRM: consent, task status and live
// transfer availability. Queries are single-field so no composite indexes
// are needed; sorting happens here.

const byNewest = (field) => (a, b) =>
  String(b[field] || "").localeCompare(String(a[field] || ""));

function listen(q, sortField, onData) {
  return onSnapshot(
    q,
    (snap) =>
      onData(
        snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort(byNewest(sortField)),
      ),
    (err) => {
      console.error("voice agent listener failed:", err);
      onData([]);
    },
  );
}

// The lead as it is now (the lead window holds the copy it opened with).
export function subscribeLead(leadId, onData) {
  return onSnapshot(
    doc(db, "leads", leadId),
    (snap) => snap.exists() && onData({ id: snap.id, ...snap.data() }),
    () => {},
  );
}

export function subscribeLeadCalls(leadId, onData) {
  return listen(
    query(collection(db, "calls"), where("leadIds", "array-contains", leadId)),
    "createdAt",
    onData,
  );
}

export function subscribeUserCalls(userId, onData) {
  return listen(
    query(collection(db, "calls"), where("userId", "==", userId)),
    "createdAt",
    onData,
  );
}

export function subscribeFollowupTasks(userId, onData) {
  return listen(
    query(collection(db, "followupTasks"), where("userId", "==", userId)),
    "dueAt",
    onData,
  );
}

export function subscribeAppointments(userId, onData) {
  return listen(
    query(collection(db, "appointments"), where("userId", "==", userId)),
    "startAt",
    onData,
  );
}

export function subscribeConsent(phone, onData) {
  const e164 = toE164(phone);
  if (!e164) {
    onData([]);
    return () => {};
  }
  return listen(
    query(collection(db, "consentEvents"), where("phone", "==", e164)),
    "consentTimestamp",
    onData,
  );
}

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

// A consent record is evidence, kept separately from the lead: who gave
// what permission, when, how, and on what proof.
export async function recordConsent({
  lead,
  userId,
  consentSource,
  consentTimestamp,
  aiVoiceConsent,
  recordingConsent,
  telemarketingConsent,
  evidence,
}) {
  const phone = toE164(lead.phone);
  if (!phone) throw new Error("The lead needs a valid US phone number first.");
  await addDoc(collection(db, "consentEvents"), {
    leadId: lead.id,
    sellerId: lead.id,
    userId,
    phone,
    channel: "voice",
    aiVoiceConsent: Boolean(aiVoiceConsent),
    recordingConsent: Boolean(recordingConsent),
    telemarketingConsent: Boolean(telemarketingConsent),
    consentSource,
    consentTimestamp,
    consentEvidenceRef: evidence || "",
    recipient: "You Win Estates LLC",
    revokedAt: null,
    recordedBy: userId,
    createdAt: new Date().toISOString(),
  });
}

export async function revokeConsent(consentId, userId) {
  await updateDoc(doc(db, "consentEvents", consentId), {
    revokedAt: new Date().toISOString(),
    revokedBy: userId,
  });
}

// Adds the number to Do Not Call. There is deliberately no way to remove it
// from the CRM.
export async function addToDoNotCall(lead, userId) {
  const phone = toE164(lead.phone);
  if (!phone) throw new Error("No valid phone number.");
  const now = new Date().toISOString();
  await setDoc(
    doc(db, "doNotCall", phone.slice(1)),
    {
      phone,
      doNotCall: true,
      reason: "Added from the CRM",
      source: "crm_user",
      addedBy: userId,
      createdAt: now,
    },
    { merge: true },
  );
  await updateDoc(doc(db, "leads", lead.id), {
    doNotCall: true,
    doNotCallAt: now,
    doNotCallReason: "Added from the CRM",
  });
}

export async function setTaskStatus(id, status, userId) {
  await updateDoc(doc(db, "followupTasks", id), {
    status,
    statusChangedAt: new Date().toISOString(),
    statusChangedBy: userId,
  });
}

export async function setAppointmentStatus(id, status, userId) {
  await updateDoc(doc(db, "appointments", id), {
    status,
    statusChangedAt: new Date().toISOString(),
    statusChangedBy: userId,
  });
}

export function subscribeAgentStatus(userId, onData) {
  return onSnapshot(
    doc(db, "voiceAgentStatus", userId),
    (snap) => onData(snap.exists() ? snap.data() : {}),
    () => onData({}),
  );
}

export async function setHumanAvailable(userId, humanAvailable) {
  await setDoc(
    doc(db, "voiceAgentStatus", userId),
    { humanAvailable, updatedAt: new Date().toISOString() },
    { merge: true },
  );
}

// The user's newest call queue (running, paused or just finished).
export function subscribeLatestQueue(userId, onData) {
  return onSnapshot(
    query(collection(db, "callQueues"), where("userId", "==", userId)),
    (snap) => {
      const queues = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
      onData(queues[0] || null);
    },
    () => onData(null),
  );
}
