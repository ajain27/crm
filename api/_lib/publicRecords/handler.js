// HTTP handler for /api/public-records.
// Mounted through api/market-listings.js (via vercel.json rewrite) so we stay
// within Vercel Hobby's 12-serverless-function cap, and directly in dev-api.mjs.

import { TARGET_STATE_CODES } from "../../../src/utils/publicRecordsShared.js";
import { STATE_PUBLIC_SOURCES } from "./sources.js";
import { skipTraceRecord } from "./skipTrace.js";
import {
  crmUserCanUsePublicRecords,
  hasCronSecret,
  safeCustomFeeds,
} from "./access.js";
import {
  runWeeklyPublicRecordsSync,
  syncStatePublicRecords,
} from "./weeklySync.js";

const MAX_BATCH_SKIP_TRACE = 100;

export async function handlePublicRecordsRequest(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (req.method === "OPTIONS") return res.status(200).end();

  // GET ?cron=1 — triggers weekly sync across all 5 states (always needs CRON_SECRET).
  if (req.method === "GET") {
    const url = new URL(req.url || "/api/public-records", "http://localhost");
    if (url.searchParams.get("cron") === "1") {
      if (!hasCronSecret(req)) {
        return res.status(401).json({ error: "Unauthorized" });
      }
      try {
        const summary = await runWeeklyPublicRecordsSync();
        // Omit giant raw record arrays in cron summary response
        const compactResults = Object.fromEntries(
          Object.entries(summary.results).map(([st, r]) => [
            st,
            {
              ok: r.ok,
              fetchedCount: r.fetchedCount,
              newCount: r.newCount,
              error: r.error || null,
            },
          ]),
        );
        return res.status(200).json({
          ok: true,
          pullWeek: summary.pullWeek,
          totalFetched: summary.totalFetched,
          totalNew: summary.totalNew,
          nextScheduledRunAt: summary.globalMeta.nextScheduledRunAt,
          states: compactResults,
        });
      } catch (err) {
        console.error("public-records cron error:", err);
        return res.status(500).json({
          error: err.message || "Weekly public records sync failed.",
        });
      }
    }

    return res.status(200).json({
      states: TARGET_STATE_CODES,
      sources: STATE_PUBLIC_SOURCES,
    });
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const action = String(
    req.body?.publicRecordsAction || req.body?.action || "",
  ).trim();

  if (action === "sources") {
    return res.status(200).json({
      states: TARGET_STATE_CODES,
      sources: STATE_PUBLIC_SOURCES,
    });
  }

  // Everything below spends credits or fetches feeds: signed-in users only.
  try {
    if (!(await crmUserCanUsePublicRecords(req.body?.userId))) {
      return res
        .status(403)
        .json({ error: "Log in to the CRM to use Public Records." });
    }
  } catch (err) {
    console.error("public-records account check error:", err);
    return res.status(500).json({ error: "Couldn't check your account." });
  }

  // Pulls asked for by the page are returned, not saved (persist: false): the
  // page saves them. Only the scheduled job writes from the server.
  if (action === "pull-state") {
    const state = String(req.body?.state || "")
      .trim()
      .toUpperCase();
    if (!TARGET_STATE_CODES.includes(state)) {
      return res.status(400).json({
        error: `Choose one of the supported states: ${TARGET_STATE_CODES.join(", ")}.`,
      });
    }
    const customFeeds = safeCustomFeeds(req.body?.customFeeds);
    try {
      const result = await syncStatePublicRecords(state, {
        customFeeds,
        persist: false,
      });
      return res.status(200).json(result);
    } catch (err) {
      console.error("public-records pull-state error:", err);
      return res.status(502).json({
        error: err.message || `Failed to pull public records for ${state}.`,
      });
    }
  }

  if (action === "pull-all") {
    const customFeeds = safeCustomFeeds(req.body?.customFeeds);
    try {
      const summary = await runWeeklyPublicRecordsSync({
        customFeeds,
        persist: false,
      });
      return res.status(200).json(summary);
    } catch (err) {
      console.error("public-records pull-all error:", err);
      return res.status(502).json({
        error: err.message || "Failed to pull public records for all states.",
      });
    }
  }

  if (action === "skip-trace") {
    const single = req.body?.record;
    const batch = Array.isArray(req.body?.records) ? req.body.records : null;

    if (single && typeof single === "object") {
      try {
        const result = await skipTraceRecord(single, process.env);
        return res
          .status(200)
          .json({ id: single.id || null, skipTrace: result });
      } catch (err) {
        console.error("public-records skip-trace error:", err);
        return res.status(502).json({
          error: err.message || "Skip trace lookup failed.",
        });
      }
    }

    if (batch && batch.length > 0) {
      const slice = batch.slice(0, MAX_BATCH_SKIP_TRACE);
      try {
        const results = await Promise.all(
          slice.map(async (rec) => ({
            id: rec.id,
            skipTrace: await skipTraceRecord(rec, process.env),
          })),
        );
        return res.status(200).json({ results });
      } catch (err) {
        console.error("public-records batch skip-trace error:", err);
        return res.status(502).json({
          error: err.message || "Batch skip trace failed.",
        });
      }
    }

    return res.status(400).json({
      error: "Provide a record or records array to skip trace.",
    });
  }

  return res.status(400).json({
    error: `Unknown public records action: "${action}".`,
  });
}
