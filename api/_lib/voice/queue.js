import { randomUUID } from "crypto";
import { COL, audit } from "./admin.js";
import { placeOutboundCall } from "./outbound.js";

// A call queue: the user selects leads and starts it once; leads are dialed
// one at a time. When a call ends — voicemail, no answer, or a full
// conversation — the post-call webhook advances the queue to the next lead.
// Only one call is ever live per queue, and every lead still goes through
// the full outbound permission gate.

export const QUEUE_COL = "callQueues";
export const MAX_QUEUE_SIZE = 200;
// The agent's calls are capped at 15 minutes; a call with no result after
// this long lost its webhook, and the queue may move past it.
export const STALE_CALL_MS = 20 * 60 * 1000;
const LOCK_MS = 60 * 1000;
const MAX_CONSECUTIVE_FAILURES = 3;
// These stop the whole queue (resume later) instead of skipping a lead.
const PAUSE_CODES = ["disabled", "outside_hours"];

const now = () => new Date().toISOString();

// How a finished call is shown in the queue.
export function queueResultFor(call, { outcome, failed, voicemail } = {}) {
  if (voicemail || outcome === "voicemail") return { status: "voicemail", callRef: call.id };
  if (failed) return { status: "no_answer", callRef: call.id, reason: failed };
  return { status: "answered", callRef: call.id, outcome: outcome || "" };
}

export async function createQueue(db, { userId, leadIds }) {
  const id = randomUUID();
  const queue = {
    id,
    userId,
    leadIds,
    position: 0,
    status: "running",
    pauseReason: "",
    currentCallRef: null,
    currentLeadId: null,
    currentCallStartedAt: null,
    items: Object.fromEntries(leadIds.map((l) => [l, { status: "pending" }])),
    consecutiveFailures: 0,
    advancingAt: null,
    createdAt: now(),
    updatedAt: now(),
  };
  await db.collection(QUEUE_COL).doc(id).set(queue);
  return queue;
}

// Claims the queue for one advance. `afterCallRef`: the call that just ended
// (ignored unless it's the queue's current call, so repeated webhooks don't
// dial twice). `result`: how that call went.
async function claim(db, queueId, { afterCallRef, result, force }) {
  const ref = db.collection(QUEUE_COL).doc(queueId);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return null;
    const q = snap.data();
    const patch = { updatedAt: now() };
    if (afterCallRef) {
      if (q.currentCallRef !== afterCallRef) return null;
      patch[`items.${q.currentLeadId}`] = { ...(q.items?.[q.currentLeadId] || {}), ...result };
      patch.currentCallRef = null;
      patch.currentLeadId = null;
      patch.currentCallStartedAt = null;
    } else if (q.currentCallRef && !force) {
      return null;
    }
    const lockedBy = q.advancingAt && Date.now() - Date.parse(q.advancingAt) < LOCK_MS;
    const willDial = q.status === "running" && !lockedBy;
    if (willDial) patch.advancingAt = now();
    tx.update(ref, patch);
    return willDial ? { ...q, ...patch } : null;
  });
}

// Dials the next eligible lead, skipping the ones the gate blocks.
export async function advanceQueue(db, config, queueId, { afterCallRef = null, result = null, force = false } = {}) {
  const q = await claim(db, queueId, { afterCallRef, result, force });
  if (!q) return { advanced: false };
  const ref = db.collection(QUEUE_COL).doc(queueId);
  let position = q.position;
  let failures = q.consecutiveFailures || 0;

  try {
    while (position < q.leadIds.length) {
      const leadId = q.leadIds[position];
      position += 1;
      // A person may have stopped the queue meanwhile.
      const live = (await ref.get()).data();
      if (live.status !== "running") {
        await ref.update({ position: position - 1, advancingAt: null, updatedAt: now() });
        return { advanced: false, status: live.status };
      }

      const r = await placeOutboundCall(db, config, { leadId, userId: q.userId, queueId });
      if (r.placed) {
        await ref.update({
          position,
          currentCallRef: r.callRef,
          currentLeadId: leadId,
          currentCallStartedAt: now(),
          [`items.${leadId}`]: { status: "calling", callRef: r.callRef },
          consecutiveFailures: 0,
          advancingAt: null,
          updatedAt: now(),
        });
        return { advanced: true, callRef: r.callRef, leadId };
      }
      const pauseCode = r.codes?.find((c) => PAUSE_CODES.includes(c));
      if (pauseCode) {
        await ref.update({
          status: "paused",
          pauseReason: r.reasons.find((_, i) => r.codes[i] === pauseCode) || r.reasons[0],
          position: position - 1, // this lead is tried again on resume
          advancingAt: null,
          updatedAt: now(),
        });
        return { advanced: false, status: "paused" };
      }
      if (r.error) {
        failures += 1;
        await ref.update({ [`items.${leadId}`]: { status: "failed", reason: r.error, callRef: r.callRef || null }, consecutiveFailures: failures });
        if (failures >= MAX_CONSECUTIVE_FAILURES) {
          await ref.update({
            status: "paused",
            pauseReason: `${failures} calls in a row failed to start: ${r.error}`,
            position,
            advancingAt: null,
            updatedAt: now(),
          });
          return { advanced: false, status: "paused" };
        }
        continue;
      }
      await ref.update({ [`items.${leadId}`]: { status: "skipped", reason: r.reasons.join(" ") } });
    }
    await ref.update({ position, status: "completed", completedAt: now(), advancingAt: null, updatedAt: now() });
    await audit(db, { actor: q.userId, tool: "call_queue_completed", queueId });
    return { advanced: false, status: "completed" };
  } catch (err) {
    await ref.update({ position, advancingAt: null, updatedAt: now() }).catch(() => {});
    throw err;
  }
}

// Called when a queued call has ended (from the post-call webhook).
export async function onQueuedCallEnded(db, config, call, resultInfo) {
  if (!call?.queueId) return null;
  try {
    return await advanceQueue(db, config, call.queueId, {
      afterCallRef: call.id,
      result: queueResultFor(call, resultInfo),
    });
  } catch (err) {
    console.error("call queue advance failed:", err);
    return null;
  }
}

// Resume a paused queue, or move past a current call that never reported
// back. `staleOnly`: only act if the current call is stale (used by the
// page's background check, so it never interrupts a live call).
export async function resumeQueue(db, config, queue, { staleOnly = false } = {}) {
  const ref = db.collection(QUEUE_COL).doc(queue.id);
  if (["stopped", "completed"].includes(queue.status)) return { error: `This queue is ${queue.status}.` };

  if (queue.currentCallRef) {
    const startedAt = Date.parse(queue.currentCallStartedAt || queue.updatedAt);
    if (Date.now() - startedAt < STALE_CALL_MS) {
      return staleOnly ? { advanced: false } : { error: "A call is still in progress; the next lead is dialed when it ends." };
    }
    await db.collection(COL.calls).doc(queue.currentCallRef).update({ status: "failed", failureReason: "No result from ElevenLabs (stale)" }).catch(() => {});
    await ref.update({ status: "running", pauseReason: "", updatedAt: now() });
    return advanceQueue(db, config, queue.id, {
      afterCallRef: queue.currentCallRef,
      result: { status: "failed", callRef: queue.currentCallRef, reason: "No result received" },
    });
  }
  if (staleOnly) return { advanced: false };
  await ref.update({ status: "running", pauseReason: "", consecutiveFailures: 0, updatedAt: now() });
  return advanceQueue(db, config, queue.id, { force: true });
}
