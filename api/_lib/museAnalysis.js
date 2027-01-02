import { timingSafeEqual } from "crypto";
import { museArvNumber } from "../../src/utils/museArvShared.js";
import { cleanUserNotes } from "../../src/utils/museNotesShared.js";
import { arvPatch } from "./museRecordArv.js";
import {
  BUYER_REPORT_GUIDE,
  buyerReportTask,
  cleanBuyerReport,
} from "./museBuyerReport.js";
import { COMPS_GUIDE, cleanComps, compsTask } from "./museComps.js";

// "Analyze with AI": Muse (Meta's AI agent) analyzes leads and deals for
// the CRM.
//
// The CRM writes a request to Firestore (analysisRequests, from the
// browser: see src/firebase/museAnalysisStore.js). Muse polls this
// endpoint for requests, analyzes each lead or deal, and posts its result
// back; the lead or deal window shows it as soon as it lands. Served from
// api/lead-webhook.js (Vercel's plan allows only 12 functions):
//
//   GET  /api/lead-webhook?muse=pending   → { respondWith, requests: [{ id, kind,
//        recordId, requestedAt, record }] }: kind "lead" or "deal", record
//        the lead or deal itself. At most 10, each claimed ("in-progress")
//   POST /api/lead-webhook?muse=result    { id, verdict, summary, result } → done,
//        or { id, error } → failed. The analysis's ARV is saved on the lead
//        or deal, in place of a different one
//
// "Run comps" asks the same way with kind "comps": record is the property
// asked about ({ address, ... }), carried by the request itself, and the
// request has its own `task` and `respondWith` (see museComps.js); Muse
// answers { id, comps }.
//
// An On Market Deals home is kind "listing": it isn't in Firestore, so the
// request carries it (`record`), with its own `task`. Muse answers it like a
// lead or deal.
//
// Notes the user typed for Muse go with a lead, deal or listing request as
// `userNotes`, and its `task` says to weigh them. Without any, neither changes.
//
// The end-buyer report is kind "buyer-report": record is the address and
// nothing else, with its own `task` and `respondWith` (see
// museBuyerReport.js); Muse answers { id, buyerReport }.
//
// Both need the header x-muse-secret: MUSE_ANALYSIS_SECRET.

export const MUSE_COLLECTION = "analysisRequests";
export const MUSE_STATUS_ID = "muse-status";
// Where each kind of record lives.
export const MUSE_SOURCES = { lead: "leads", deal: "properties" };
export const LISTING_TASK =
  "Analyze record, a home listed for sale on the open market, as a wholesale or investment purchase. The seller is represented by a listing agent and record.askingPrice is the list price. Cover the comps and ARV (record.comps, when there, are ones the CRM already found: check them), the spread against the asking price, what the days on market and the listing's wording say about how motivated the seller is, buyer fit, the best exit strategy, the best number to offer, the walk-away number and the next step with the agent. Answer with verdict, summary and result, as for a lead or deal.";
export const ANALYSIS_TASK =
  "Analyze record as usual, and answer with verdict, summary and result.";
export const USER_NOTES_TASK =
  "userNotes is what the user asked you to consider for this analysis. Take it into account in the repairs, ARV, exit, verdict and every number it affects. Where it differs from record, go by userNotes. If the comps or public sources contradict it, say so. Say in result how it changed the analysis.";
const BATCH = 10;
// A request Muse claimed but never answered is offered again after this.
export const CLAIM_TIMEOUT_MS = 30 * 60 * 1000;
export const MAX_SUMMARY = 500;
export const MAX_VERDICT = 160;
// The answers highlighted above the analysis, and what Muse is told about
// each with every batch of requests.
export const VERDICT_GUIDE = {
  arv: "The after-repair value (a vacant lot: the lot's value): one number, not a range, e.g. \"$250K\". The CRM saves it as the record's ARV",
  bestNumber:
    "The price to put the property under contract at. The contract is assigned to an end buyer who must pay MORE than this and still make money, so first work out the most that buyer can pay (a flipper: at least 10% of the ARV left after repairs, closing, hard money, holding and 8% selling costs; a landlord: at least a 7% yearly return on everything put in, after expenses), then stay below it. Don't assume how big the assignment fee is: the user sets their own on each deal. Say in result the most the end buyer can pay. Never above that, even when the seller wants more: say then that the deal doesn't work at the seller's price. E.g. \"$18K-$22K\"",
  bestExit: "The one best exit strategy, in a few words, e.g. \"Cash assignment\"",
  walkAway:
    "The most to pay the seller, still under what the end buyer can pay: one number to walk away above, e.g. \"$22K\"",
};
export const MAX_RESULT = 20000;

export function museAuthorized(header, secret = process.env.MUSE_ANALYSIS_SECRET) {
  if (!secret || typeof header !== "string") return false;
  const a = Buffer.from(header);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

// Which requests Muse should get now: pending ones, and ones it claimed
// over CLAIM_TIMEOUT_MS ago without answering. Oldest first.
export function requestsToOffer(requests, now = Date.now()) {
  return requests
    .filter(
      (r) =>
        r.status === "pending" ||
        (r.status === "in-progress" &&
          now - Date.parse(r.claimedAt || 0) > CLAIM_TIMEOUT_MS),
    )
    .sort((a, b) => String(a.requestedAt).localeCompare(String(b.requestedAt)))
    .slice(0, BATCH);
}

// Muse's verdict, cleaned: known fields only, as short text.
function cleanVerdict(verdict) {
  const out = {};
  for (const key of Object.keys(VERDICT_GUIDE)) {
    const value = verdict?.[key];
    const text =
      typeof value === "number" && Number.isFinite(value)
        ? `$${value.toLocaleString("en-US")}`
        : typeof value === "string"
          ? value.trim().slice(0, MAX_VERDICT)
          : "";
    if (text) out[key] = text;
  }
  return out;
}

// What a request adds when the user typed notes for Muse; nothing otherwise.
function withUserNotes(request, task) {
  const userNotes = cleanUserNotes(request.userNotes);
  if (!userNotes) return task ? { task } : {};
  return { task: `${task || ANALYSIS_TASK} ${USER_NOTES_TASK}`, userNotes };
}

// Notes that Muse checked in, so the CRM can say whether it's still
// polling. Kept beside the requests (its status keeps it out of theirs);
// failing to note it doesn't hold up the poll.
async function noteCheckIn(db) {
  try {
    await db
      .collection(MUSE_COLLECTION)
      .doc(MUSE_STATUS_ID)
      .set({ status: "check-in", lastPollAt: new Date().toISOString() });
  } catch (err) {
    console.warn("Couldn't note Muse's check-in:", err.message);
  }
}

// The lead or deal a request is about (null when it's gone). Adding a lead
// to the CRM deletes the lead, so its request goes on with the deal.
async function requestedRecord(db, { kind, recordId }) {
  const source = MUSE_SOURCES[kind];
  if (!source) return null;
  const snap = await db.collection(source).doc(String(recordId)).get();
  if (snap.exists) return { kind, record: { id: snap.id, ...snap.data() } };
  if (kind !== "lead") return null;
  const { docs } = await db
    .collection(MUSE_SOURCES.deal)
    .where("fromLead.id", "==", String(recordId))
    .limit(1)
    .get();
  return docs[0]
    ? { kind: "deal", record: { id: docs[0].id, ...docs[0].data() } }
    : null;
}

// Saves the analysis's ARV on its lead or deal, in place of a different one.
// The analysis is already saved, so failing here doesn't fail Muse's answer.
async function saveArv(db, request, analysis) {
  const arv = museArvNumber(analysis);
  if (!arv) return;
  try {
    const found = await requestedRecord(db, request);
    const patch = found && arvPatch(found, arv);
    if (!patch) return;
    await db
      .collection(MUSE_SOURCES[found.kind])
      .doc(found.record.id)
      .update(patch);
  } catch (err) {
    console.error("Couldn't save the AI analysis's ARV:", err.message);
  }
}

async function pending(db, res) {
  await noteCheckIn(db);
  const snap = await db
    .collection(MUSE_COLLECTION)
    .where("status", "in", ["pending", "in-progress"])
    .limit(200)
    .get();
  const offered = requestsToOffer(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  const requests = [];
  for (const request of offered) {
    const ref = db.collection(MUSE_COLLECTION).doc(request.id);
    const claim = {
      status: "in-progress",
      claimedAt: new Date().toISOString(),
      attempts: (Number(request.attempts) || 0) + 1,
    };
    if (request.kind === "comps") {
      await ref.update(claim);
      requests.push({
        id: request.id,
        kind: "comps",
        recordId: request.recordId,
        requestedAt: request.requestedAt,
        task: compsTask(request.property),
        respondWith: COMPS_GUIDE,
        record: { ...request.property, address: request.address },
      });
      continue;
    }
    if (request.kind === "buyer-report") {
      await ref.update(claim);
      requests.push({
        id: request.id,
        kind: "buyer-report",
        recordId: request.recordId,
        requestedAt: request.requestedAt,
        task: buyerReportTask(),
        respondWith: BUYER_REPORT_GUIDE,
        record: { address: request.address },
      });
      continue;
    }
    if (request.kind === "listing" && request.record) {
      await ref.update(claim);
      requests.push({
        id: request.id,
        kind: "listing",
        recordId: request.recordId,
        requestedAt: request.requestedAt,
        ...withUserNotes(request, LISTING_TASK),
        record: request.record,
      });
      continue;
    }
    const found = await requestedRecord(db, request);
    if (!found) {
      await ref.update({
        status: "failed",
        error: MUSE_SOURCES[request.kind]
          ? `The ${request.kind} was deleted.`
          : "Unknown kind of record.",
        completedAt: new Date().toISOString(),
      });
      continue;
    }
    await ref.update(claim);
    requests.push({
      id: request.id,
      kind: found.kind,
      recordId: found.record.id,
      requestedAt: request.requestedAt,
      ...withUserNotes(request),
      record: found.record,
    });
  }
  return res.status(200).json({
    respondWith: {
      id: "The request's id",
      verdict: VERDICT_GUIDE,
      summary: "One-line verdict",
      result: "The full analysis, plain text with line breaks",
      vacantLots:
        "For a vacant lot, value the lot at 10% of the average sold price of new-construction homes in the area, and run every number from that lot value, with no repairs",
    },
    requests,
  });
}

async function result(db, body, res) {
  const id = String(body?.id || "");
  if (!id) return res.status(400).json({ error: "id is required" });
  const ref = db.collection(MUSE_COLLECTION).doc(id);
  const snap = await ref.get();
  if (!snap.exists) return res.status(404).json({ error: "No such request" });
  if (snap.data().status === "cancelled") {
    return res.status(409).json({ error: "The request was cancelled in the CRM" });
  }

  const now = new Date().toISOString();
  if (body.error !== undefined) {
    await ref.update({
      status: "failed",
      error: String(body.error || "Muse couldn't analyze this.").slice(0, MAX_SUMMARY),
      completedAt: now,
    });
    return res.status(200).json({ id, status: "failed" });
  }
  const request = snap.data();
  if (request.kind === "buyer-report") {
    const { report, error } = cleanBuyerReport(
      body.buyerReport,
      request.address,
    );
    if (error) {
      await ref.update({ refused: { error, at: now } });
      return res.status(400).json({ error });
    }
    await ref.update({
      status: "done",
      buyerReport: report,
      error: null,
      refused: null,
      completedAt: now,
    });
    return res.status(200).json({ id, status: "done" });
  }
  if (request.kind === "comps") {
    const { comps, error } = cleanComps(
      body.comps,
      request.address,
      request.property,
    );
    if (error) {
      // Shown in the comps window while Muse fixes it.
      await ref.update({ refused: { error, at: now } });
      return res.status(400).json({ error });
    }
    await ref.update({
      status: "done",
      comps,
      error: null,
      refused: null,
      completedAt: now,
    });
    return res.status(200).json({ id, status: "done" });
  }
  const text = typeof body.result === "string" ? body.result.trim() : "";
  if (!text) return res.status(400).json({ error: "result (text) is required" });
  if (text.length > MAX_RESULT) {
    return res.status(400).json({ error: `result is over ${MAX_RESULT} characters` });
  }
  const verdict = cleanVerdict(body.verdict);
  await ref.update({
    status: "done",
    summary: typeof body.summary === "string" ? body.summary.trim().slice(0, MAX_SUMMARY) : "",
    verdict,
    result: text,
    error: null,
    completedAt: now,
  });
  await saveArv(db, request, { verdict, result: text });
  return res.status(200).json({ id, status: "done" });
}

export async function handleMuse(db, req, res) {
  if (!museAuthorized(req.headers["x-muse-secret"])) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  const route = String(req.query?.muse || "");
  if (route === "pending" && req.method === "GET") return pending(db, res);
  if (route === "result" && req.method === "POST") return result(db, req.body, res);
  return res.status(404).json({ error: "Use GET ?muse=pending or POST ?muse=result" });
}
