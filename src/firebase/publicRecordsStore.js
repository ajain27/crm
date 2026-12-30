// Firestore client store for Public Records (MI, GA, OH, OK, WA).
// Records live in `publicRecords` (one doc per property, keyed deterministically
// by state + address/parcel) and weekly sync state lives in `publicRecordsMeta`.
// `publicRecordsDeleted` remembers the deleted ones, so no pull adds them again.

import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { db } from "./firestoreService";
import {
  TARGET_STATE_CODES,
  getIsoWeekKey,
  newPublicRecords,
  withRealCity,
} from "../utils/publicRecordsShared";

const recordsCol = () => collection(db, "publicRecords");
const deletedCol = () => collection(db, "publicRecordsDeleted");
const metaCol = () => collection(db, "publicRecordsMeta");
const settingsCol = () => collection(db, "publicRecordsSettings");

const WEEKLY_INTERVAL_MS = 7 * 24 * 60 * 60 * 1000;

export async function fetchPublicRecordsByState(stateCode) {
  const state = String(stateCode || "").toUpperCase();
  const snap = await getDocs(query(recordsCol(), where("state", "==", state)));
  return snap.docs.map((d) => withRealCity({ id: d.id, ...d.data() }));
}

export async function fetchAllPublicRecords() {
  const snap = await getDocs(recordsCol());
  return snap.docs.map((d) => withRealCity({ id: d.id, ...d.data() }));
}

// Live subscription to public records across tabs and windows.
export function subscribeToPublicRecords(onData, onError) {
  return onSnapshot(
    recordsCol(),
    (snap) =>
      onData(snap.docs.map((d) => withRealCity({ id: d.id, ...d.data() }))),
    onError ?? (() => {}),
  );
}

export async function fetchPublicRecordsMeta() {
  const snap = await getDocs(metaCol());
  const byId = {};
  snap.docs.forEach((d) => {
    byId[d.id] = { id: d.id, ...d.data() };
  });
  return byId;
}

// Upserts CSV-imported records into Firestore client-side,
// preserving existing firstSeenAt, skipTrace, notes, and CRM flags.
export async function upsertPublicRecords(
  stateCode,
  incomingRecords,
  existingRecords = [],
) {
  const state = String(stateCode || "").toUpperCase();
  const existingById = new Map(existingRecords.map((r) => [r.id, r]));
  const nowIso = new Date().toISOString();
  const pullWeek = getIsoWeekKey(nowIso);

  let newCount = 0;
  let updatedCount = 0;
  const merged = [];

  for (let i = 0; i < incomingRecords.length; i += 400) {
    const slice = incomingRecords.slice(i, i + 400);
    const batch = writeBatch(db);

    for (const rec of slice) {
      if (!rec?.id) continue;
      const prev = existingById.get(rec.id);
      let docData;
      if (prev) {
        updatedCount += 1;
        const mergedCategories = Array.from(
          new Set([
            ...(prev.categories || [prev.category]),
            ...(rec.categories || [rec.category]),
          ]),
        ).filter(Boolean);
        docData = {
          ...prev,
          ...rec,
          state,
          firstSeenAt: prev.firstSeenAt || rec.firstSeenAt || nowIso,
          pullWeek: prev.pullWeek || rec.pullWeek || pullWeek,
          lastSeenAt: rec.lastSeenAt || nowIso,
          categories: mergedCategories,
          ownerName: prev.ownerName || rec.ownerName || "",
          mailingAddress: prev.mailingAddress || rec.mailingAddress || "",
          skipTrace: prev.skipTrace || rec.skipTrace || null,
          notes: prev.notes || "",
          sentToLeads: Boolean(prev.sentToLeads),
          sentToCrm: Boolean(prev.sentToCrm),
        };
      } else {
        newCount += 1;
        docData = {
          ...rec,
          state,
          firstSeenAt: rec.firstSeenAt || nowIso,
          lastSeenAt: rec.lastSeenAt || nowIso,
          pullWeek: rec.pullWeek || pullWeek,
          notes: rec.notes || "",
          sentToLeads: Boolean(rec.sentToLeads),
          sentToCrm: Boolean(rec.sentToCrm),
        };
      }
      batch.set(doc(recordsCol(), rec.id), docData, { merge: true });
      merged.push(docData);
    }

    await batch.commit();
  }

  return { merged, newCount, updatedCount };
}

// Saves the pulled records that aren't saved yet and weren't deleted before;
// the saved ones stay exactly as they are.
export async function addNewPublicRecords(stateCode, incoming, existing) {
  const state = String(stateCode || "").toUpperCase();
  const snap = await getDocs(query(deletedCol(), where("state", "==", state)));
  const deleted = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
  const { merged } = await upsertPublicRecords(
    stateCode,
    newPublicRecords([...existing, ...deleted], incoming),
  );
  return merged;
}

export async function savePublicRecordsStateMeta(stateCode, meta) {
  const state = String(stateCode || "").toUpperCase();
  const nowIso = meta?.lastRunAt || new Date().toISOString();
  const payload = {
    ...meta,
    state,
    lastRunAt: nowIso,
    nextScheduledRunAt:
      meta?.nextScheduledRunAt ||
      new Date(Date.parse(nowIso) + WEEKLY_INTERVAL_MS).toISOString(),
  };
  await setDoc(doc(metaCol(), state), payload, { merge: true });
  return payload;
}

export async function savePublicRecordsGlobalMeta(meta) {
  const nowIso = meta?.lastRunAt || new Date().toISOString();
  const payload = {
    ...meta,
    lastRunAt: nowIso,
    nextScheduledRunAt:
      meta?.nextScheduledRunAt ||
      new Date(Date.parse(nowIso) + WEEKLY_INTERVAL_MS).toISOString(),
  };
  await setDoc(doc(metaCol(), "global"), payload, { merge: true });
  return payload;
}

export async function updatePublicRecord(recordId, patch) {
  await updateDoc(doc(recordsCol(), recordId), patch);
}

// Deletes records and remembers them, together, so a pull can't add them back.
export async function deletePublicRecords(records) {
  const deletedAt = new Date().toISOString();
  // Two writes per record; Firestore takes 500 per batch.
  for (let i = 0; i < records.length; i += 200) {
    const batch = writeBatch(db);
    for (const r of records.slice(i, i + 200)) {
      batch.delete(doc(recordsCol(), r.id));
      batch.set(doc(deletedCol(), r.id), {
        state: String(r.state || "").toUpperCase(),
        street: r.street || "",
        city: r.city || "",
        parcelId: r.parcelId || "",
        deletedAt,
      });
    }
    await batch.commit();
  }
}

// Per-user custom government API feed URLs (extra county ArcGIS/Socrata endpoints).
export async function fetchPublicRecordsSettings(userId) {
  if (!userId) {
    return {
      customFeeds: [],
      autoPullWeekly: true,
      enabledStates: [...TARGET_STATE_CODES],
    };
  }
  const snap = await getDoc(doc(settingsCol(), userId));
  if (!snap.exists()) {
    return {
      customFeeds: [],
      autoPullWeekly: true,
      enabledStates: [...TARGET_STATE_CODES],
    };
  }
  const data = snap.data();
  const savedStates = Array.isArray(data.enabledStates)
    ? data.enabledStates
        .map((s) =>
          String(s || "")
            .trim()
            .toUpperCase(),
        )
        .filter((s) => /^[A-Z]{2}$/.test(s))
    : [];
  return {
    customFeeds: Array.isArray(data.customFeeds) ? data.customFeeds : [],
    autoPullWeekly: data.autoPullWeekly !== false,
    enabledStates:
      savedStates.length > 0 ? savedStates : [...TARGET_STATE_CODES],
  };
}

export async function savePublicRecordsSettings(userId, settings) {
  if (!userId) return;
  await setDoc(doc(settingsCol(), userId), settings, { merge: true });
}

export { TARGET_STATE_CODES };
