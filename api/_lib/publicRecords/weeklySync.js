// Weekly sync orchestrator for Public Records across MI, GA, OH, OK, and WA.
// Handles deduplication, "New This Week" tagging, Firebase Admin persistence
// (when configured for automated weekly cron runs), and 7-day cadence checks.

import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import {
  TARGET_STATE_CODES,
  getIsoWeekKey,
  isStateStale,
  newPublicRecords,
} from "../../../src/utils/publicRecordsShared.js";
import { pullStatePublicRecords } from "./fetcher.js";
import { API_TEXT } from "../../../src/constants/strings.js";

const WEEKLY_INTERVAL_MS = 7 * 24 * 60 * 60 * 1000;
const RECORDS_COLLECTION = "publicRecords";
const DELETED_COLLECTION = "publicRecordsDeleted";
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

// The states last pulled a week ago or never, for the daily cron. A refresh on
// the page counts as that state's pull.
export async function statesDueForSync(now = new Date(), db = tryInitAdmin()) {
  if (!db) return [];
  const snap = await db.collection(META_COLLECTION).get();
  const meta = Object.fromEntries(snap.docs.map((d) => [d.id, d.data()]));
  return TARGET_STATE_CODES.filter((code) => isStateStale(meta[code], now));
}

// Saves the records of one state's pull that aren't saved yet and that nobody
// deleted. The saved ones stay as they are, with their notes, phones and calls.
export async function persistStateRecordsAdmin(db, pullResult) {
  const { state, pulledAt, pullWeek, records, sources } = pullResult;
  const ofState = async (name) => {
    const snap = await db.collection(name).where("state", "==", state).get();
    return snap.docs.map((d) => ({ ...d.data(), id: d.id }));
  };
  // In this order: one deleted in between is then in at least one of them.
  const existing = await ofState(RECORDS_COLLECTION);
  const deleted = await ofState(DELETED_COLLECTION);

  const added = newPublicRecords([...existing, ...deleted], records).map(
    (rec) => ({
      ...rec,
      firstSeenAt: pulledAt,
      lastSeenAt: pulledAt,
      pullWeek,
      notes: "",
      sentToLeads: false,
      sentToCrm: false,
    }),
  );
  const batchSize = 400;
  for (let i = 0; i < added.length; i += batchSize) {
    const batch = db.batch();
    for (const rec of added.slice(i, i + batchSize)) {
      batch.set(db.collection(RECORDS_COLLECTION).doc(rec.id), rec);
    }
    await batch.commit();
  }

  const byCategory = {
    tax_delinquent: 0,
    probate: 0,
    vacant: 0,
    distressed: 0,
  };
  for (const r of records) {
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
    newThisPull: added.length,
    byCategory,
    sources,
  };

  await db
    .collection(META_COLLECTION)
    .doc(state)
    .set(stateMeta, { merge: true });

  return {
    ...pullResult,
    newCount: added.length,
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
        error: err.message || API_TEXT.pullFailed,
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
