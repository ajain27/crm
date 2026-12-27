// Weekly sync orchestrator for Public Records across MI, GA, OH, OK, and WA.
// Handles deduplication, "New This Week" tagging, Firebase Admin persistence
// (when configured for automated weekly cron runs), and 7-day cadence checks.

import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import {
  TARGET_STATE_CODES,
  getIsoWeekKey,
} from "../../../src/utils/publicRecordsShared.js";
import { pullStatePublicRecords } from "./fetcher.js";

const WEEKLY_INTERVAL_MS = 7 * 24 * 60 * 60 * 1000;
const RECORDS_COLLECTION = "publicRecords";
const META_COLLECTION = "publicRecordsMeta";

function tryInitAdmin() {
  if (getApps().length) return getFirestore();
  try {
    let credential;
    if (process.env.FIREBASE_SERVICE_ACCOUNT_BASE64) {
      const json = JSON.parse(
        Buffer.from(
          process.env.FIREBASE_SERVICE_ACCOUNT_BASE64.replace(/\s/g, ""),
          "base64",
        ).toString("utf8"),
      );
      credential = cert(json);
    } else if (process.env.FIREBASE_SERVICE_ACCOUNT) {
      credential = cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT));
    } else if (
      process.env.FIREBASE_PROJECT_ID &&
      process.env.FIREBASE_CLIENT_EMAIL &&
      process.env.FIREBASE_PRIVATE_KEY
    ) {
      credential = cert({
        projectId: process.env.FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n"),
      });
    } else {
      return null;
    }
    initializeApp({ credential });
    return getFirestore();
  } catch {
    return null;
  }
}

export function nextWeeklyRunIso(fromIso = new Date().toISOString()) {
  return new Date(Date.parse(fromIso) + WEEKLY_INTERVAL_MS).toISOString();
}

// Checks whether the automated weekly sync is due (>= 7 days since last run
// or never run). Used by the daily cron hook to run automatically once a week.
export async function isWeeklySyncDue(now = new Date()) {
  const db = tryInitAdmin();
  if (!db) return false;
  const globalSnap = await db.collection(META_COLLECTION).doc("global").get();
  if (!globalSnap.exists) return true;
  const lastRunAt = globalSnap.data()?.lastRunAt;
  if (!lastRunAt) return true;
  const elapsed = now.getTime() - Date.parse(lastRunAt);
  return !Number.isFinite(elapsed) || elapsed >= WEEKLY_INTERVAL_MS;
}

// Persists pulled records for a single state to Firestore Admin, preserving
// existing firstSeenAt / skipTrace / userNotes / sentToLeads fields and
// counting genuinely new properties discovered this week.
async function persistStateRecordsAdmin(db, pullResult) {
  const { state, pulledAt, pullWeek, records, sources } = pullResult;
  const existingSnap = await db
    .collection(RECORDS_COLLECTION)
    .where("state", "==", state)
    .get();

  const existingById = new Map();
  existingSnap.forEach((docSnap) => {
    existingById.set(docSnap.id, docSnap.data());
  });

  let newCount = 0;
  let updatedCount = 0;
  const batchSize = 400;
  const mergedOut = [];

  for (let i = 0; i < records.length; i += batchSize) {
    const slice = records.slice(i, i + batchSize);
    const batch = db.batch();

    for (const rec of slice) {
      const prev = existingById.get(rec.id);
      let docData;
      if (prev) {
        updatedCount += 1;
        const mergedCategories = Array.from(
          new Set([...(prev.categories || [prev.category]), ...(rec.categories || [rec.category])]),
        );
        docData = {
          ...prev,
          ...rec,
          // Preserve historical discovery timestamp & user/skip-trace edits
          firstSeenAt: prev.firstSeenAt || rec.firstSeenAt,
          pullWeek: prev.pullWeek || rec.pullWeek,
          lastSeenAt: pulledAt,
          categories: mergedCategories,
          ownerName: prev.ownerName || rec.ownerName,
          mailingAddress: prev.mailingAddress || rec.mailingAddress,
          skipTrace: prev.skipTrace || rec.skipTrace || null,
          notes: prev.notes || "",
          sentToLeads: Boolean(prev.sentToLeads),
          sentToCrm: Boolean(prev.sentToCrm),
        };
      } else {
        newCount += 1;
        docData = {
          ...rec,
          firstSeenAt: pulledAt,
          lastSeenAt: pulledAt,
          pullWeek,
          notes: "",
          sentToLeads: false,
          sentToCrm: false,
        };
      }
      batch.set(db.collection(RECORDS_COLLECTION).doc(rec.id), docData, {
        merge: true,
      });
      mergedOut.push(docData);
    }

    await batch.commit();
  }

  const byCategory = {
    tax_delinquent: 0,
    probate: 0,
    vacant: 0,
    distressed: 0,
  };
  for (const r of mergedOut) {
    for (const cat of r.categories || [r.category]) {
      if (cat in byCategory) byCategory[cat] += 1;
    }
  }

  const stateMeta = {
    state,
    lastRunAt: pulledAt,
    nextScheduledRunAt: nextWeeklyRunIso(pulledAt),
    pullWeek,
    fetchedCount: records.length,
    newThisPull: newCount,
    updatedCount,
    byCategory,
    sources,
  };

  await db
    .collection(META_COLLECTION)
    .doc(state)
    .set(stateMeta, { merge: true });

  return {
    ...pullResult,
    records: mergedOut,
    newCount,
    updatedCount,
    persisted: true,
    meta: stateMeta,
  };
}

// Pulls one state, persisting via Firebase Admin when available.
export async function syncStatePublicRecords(
  stateCode,
  { customFeeds = [], enableDiscovery = true, persist = true } = {},
) {
  const result = await pullStatePublicRecords(stateCode, {
    customFeeds,
    enableDiscovery,
  });

  if (persist) {
    const db = tryInitAdmin();
    if (db) {
      return await persistStateRecordsAdmin(db, result);
    }
  }

  return {
    ...result,
    newCount: result.records.length,
    updatedCount: 0,
    persisted: false,
    meta: {
      state: result.state,
      lastRunAt: result.pulledAt,
      nextScheduledRunAt: nextWeeklyRunIso(result.pulledAt),
      pullWeek: result.pullWeek,
      fetchedCount: result.records.length,
      newThisPull: result.records.length,
      sources: result.sources,
    },
  };
}

// Pulls all 5 target states (MI, GA, OH, OK, WA) for the weekly sync.
export async function runWeeklyPublicRecordsSync({
  states = TARGET_STATE_CODES,
  customFeeds = [],
  persist = true,
} = {}) {
  const startedAt = new Date().toISOString();
  const pullWeek = getIsoWeekKey(startedAt);
  const results = {};
  let totalFetched = 0;
  let totalNew = 0;

  for (const code of states) {
    try {
      const stateResult = await syncStatePublicRecords(code, {
        customFeeds,
        persist,
      });
      results[code] = {
        ok: true,
        fetchedCount: stateResult.records.length,
        newCount: stateResult.newCount,
        sources: stateResult.sources,
        records: stateResult.records,
        meta: stateResult.meta,
        persisted: stateResult.persisted,
      };
      totalFetched += stateResult.records.length;
      totalNew += stateResult.newCount;
    } catch (err) {
      results[code] = {
        ok: false,
        error: err.message || "Pull failed",
        fetchedCount: 0,
        newCount: 0,
        records: [],
      };
    }
  }

  const finishedAt = new Date().toISOString();
  const globalMeta = {
    lastRunAt: finishedAt,
    nextScheduledRunAt: nextWeeklyRunIso(finishedAt),
    pullWeek,
    totalFetched,
    totalNew,
    states: Object.fromEntries(
      Object.entries(results).map(([st, r]) => [
        st,
        {
          ok: r.ok,
          fetchedCount: r.fetchedCount,
          newCount: r.newCount,
          error: r.error || null,
        },
      ]),
    ),
  };

  if (persist) {
    const db = tryInitAdmin();
    if (db) {
      await db
        .collection(META_COLLECTION)
        .doc("global")
        .set(globalMeta, { merge: true });
    }
  }

  return {
    startedAt,
    finishedAt,
    pullWeek,
    totalFetched,
    totalNew,
    globalMeta,
    results,
  };
}
