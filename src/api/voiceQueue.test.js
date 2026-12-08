// @vitest-environment node
// Tests for the AI call queue (api/_lib/voice/queue.js) against a small
// in-memory Firestore stand-in; dialing itself is mocked.
import { describe, it, expect, vi, beforeEach } from "vitest";

const placeOutboundCall = vi.fn();
vi.mock("../../api/_lib/voice/outbound.js", () => ({
  placeOutboundCall: (...args) => placeOutboundCall(...args),
}));

const {
  createQueue,
  advanceQueue,
  onQueuedCallEnded,
  resumeQueue,
  QUEUE_COL,
  STALE_CALL_MS,
} = await import("../../api/_lib/voice/queue.js");

// Minimal Firestore: collection/doc/get/set/update (dotted paths),
// runTransaction and add.
function fakeDb() {
  const store = {};
  const setPath = (obj, path, value) => {
    const keys = path.split(".");
    let o = obj;
    keys.slice(0, -1).forEach((k) => (o = o[k] ??= {}));
    o[keys.at(-1)] = value;
  };
  const docRef = (col, id) => ({
    id,
    async get() {
      const data = store[col]?.[id];
      return {
        exists: Boolean(data),
        id,
        data: () => (data ? structuredClone(data) : undefined),
        ref: docRef(col, id),
      };
    },
    async set(data) {
      (store[col] ??= {})[id] = structuredClone(data);
    },
    async update(patch) {
      const doc = store[col]?.[id];
      if (!doc) throw new Error(`no doc ${col}/${id}`);
      for (const [k, v] of Object.entries(patch))
        setPath(doc, k, structuredClone(v));
    },
  });
  return {
    store,
    collection: (col) => ({
      doc: (id) => docRef(col, id),
      add: async (data) => {
        const id = Math.random().toString(36).slice(2);
        (store[col] ??= {})[id] = data;
        return docRef(col, id);
      },
    }),
    runTransaction: async (fn) =>
      fn({
        get: (ref) => ref.get(),
        update: (ref, patch) => ref.update(patch),
        set: (ref, d) => ref.set(d),
      }),
  };
}

const config = {};
let db;
beforeEach(() => {
  db = fakeDb();
  placeOutboundCall.mockReset();
  db.store.calls = {};
});

const queueOf = (id) => db.store[QUEUE_COL][id];

describe("call queue", () => {
  it("dials one lead at a time and moves on when each call ends", async () => {
    let n = 0;
    placeOutboundCall.mockImplementation(async () => ({
      placed: true,
      callRef: `call${++n}`,
    }));
    const q = await createQueue(db, { userId: "U", leadIds: ["A", "B", "C"] });

    await advanceQueue(db, config, q.id, { force: true });
    expect(placeOutboundCall).toHaveBeenCalledTimes(1);
    expect(queueOf(q.id)).toMatchObject({
      currentLeadId: "A",
      currentCallRef: "call1",
      position: 1,
    });

    // A voicemail: straight to the next lead.
    await onQueuedCallEnded(
      db,
      config,
      { id: "call1", queueId: q.id },
      { voicemail: true },
    );
    expect(queueOf(q.id).items.A.status).toBe("voicemail");
    expect(queueOf(q.id).currentLeadId).toBe("B");

    // A real conversation: next lead only after it ends.
    await onQueuedCallEnded(
      db,
      config,
      { id: "call2", queueId: q.id },
      { outcome: "qualified" },
    );
    expect(queueOf(q.id).items.B).toMatchObject({
      status: "answered",
      outcome: "qualified",
    });
    expect(queueOf(q.id).currentLeadId).toBe("C");

    await onQueuedCallEnded(
      db,
      config,
      { id: "call3", queueId: q.id },
      { failed: "no-answer" },
    );
    expect(queueOf(q.id)).toMatchObject({
      status: "completed",
      currentCallRef: null,
    });
    expect(queueOf(q.id).items.C.status).toBe("no_answer");
    expect(placeOutboundCall).toHaveBeenCalledTimes(3);
  });

  it("ignores a repeated webhook for a call it already moved past", async () => {
    let n = 0;
    placeOutboundCall.mockImplementation(async () => ({
      placed: true,
      callRef: `call${++n}`,
    }));
    const q = await createQueue(db, { userId: "U", leadIds: ["A", "B", "C"] });
    await advanceQueue(db, config, q.id, { force: true });
    await onQueuedCallEnded(
      db,
      config,
      { id: "call1", queueId: q.id },
      { outcome: "other" },
    );
    await onQueuedCallEnded(
      db,
      config,
      { id: "call1", queueId: q.id },
      { outcome: "other" },
    );
    expect(placeOutboundCall).toHaveBeenCalledTimes(2);
    expect(queueOf(q.id).currentLeadId).toBe("B");
  });

  it("skips leads the permission gate blocks", async () => {
    placeOutboundCall
      .mockResolvedValueOnce({
        placed: false,
        reasons: ["No consent"],
        codes: ["no_consent"],
      })
      .mockResolvedValueOnce({ placed: true, callRef: "call2" });
    const q = await createQueue(db, { userId: "U", leadIds: ["A", "B"] });
    await advanceQueue(db, config, q.id, { force: true });
    expect(queueOf(q.id).items.A).toMatchObject({
      status: "skipped",
      reason: "No consent",
    });
    expect(queueOf(q.id).currentLeadId).toBe("B");
  });

  it("pauses outside calling hours and retries the same lead on resume", async () => {
    placeOutboundCall.mockResolvedValueOnce({
      placed: false,
      reasons: ["Outside calling hours"],
      codes: ["outside_hours"],
    });
    const q = await createQueue(db, { userId: "U", leadIds: ["A", "B"] });
    await advanceQueue(db, config, q.id, { force: true });
    expect(queueOf(q.id)).toMatchObject({
      status: "paused",
      pauseReason: "Outside calling hours",
      position: 0,
    });

    placeOutboundCall.mockResolvedValueOnce({ placed: true, callRef: "call1" });
    await resumeQueue(db, config, { id: q.id, ...queueOf(q.id) });
    expect(placeOutboundCall.mock.calls.at(-1)[2].leadId).toBe("A");
    expect(queueOf(q.id)).toMatchObject({
      status: "running",
      currentLeadId: "A",
    });
  });

  it("doesn't dial again after being stopped", async () => {
    placeOutboundCall.mockResolvedValue({ placed: true, callRef: "call1" });
    const q = await createQueue(db, { userId: "U", leadIds: ["A", "B"] });
    await advanceQueue(db, config, q.id, { force: true });
    await db.collection(QUEUE_COL).doc(q.id).update({ status: "stopped" });
    await onQueuedCallEnded(
      db,
      config,
      { id: "call1", queueId: q.id },
      { outcome: "qualified" },
    );
    expect(placeOutboundCall).toHaveBeenCalledTimes(1);
    expect(queueOf(q.id).items.A.status).toBe("answered");
  });

  it("pauses after 3 calls in a row fail to start", async () => {
    placeOutboundCall.mockResolvedValue({
      placed: false,
      error: "401 bad key",
    });
    const q = await createQueue(db, {
      userId: "U",
      leadIds: ["A", "B", "C", "D"],
    });
    await advanceQueue(db, config, q.id, { force: true });
    expect(placeOutboundCall).toHaveBeenCalledTimes(3);
    expect(queueOf(q.id).status).toBe("paused");
    expect(queueOf(q.id).pauseReason).toMatch(/3 calls in a row/);
  });

  it("moves past a call that never reported back, but never a live one", async () => {
    placeOutboundCall.mockResolvedValueOnce({ placed: true, callRef: "call1" });
    const q = await createQueue(db, { userId: "U", leadIds: ["A", "B"] });
    await advanceQueue(db, config, q.id, { force: true });
    db.store.calls.call1 = { id: "call1" };

    expect(
      await resumeQueue(
        db,
        config,
        { id: q.id, ...queueOf(q.id) },
        { staleOnly: true },
      ),
    ).toEqual({ advanced: false });
    expect(placeOutboundCall).toHaveBeenCalledTimes(1);

    queueOf(q.id).currentCallStartedAt = new Date(
      Date.now() - STALE_CALL_MS - 1000,
    ).toISOString();
    placeOutboundCall.mockResolvedValueOnce({ placed: true, callRef: "call2" });
    await resumeQueue(
      db,
      config,
      { id: q.id, ...queueOf(q.id) },
      { staleOnly: true },
    );
    expect(queueOf(q.id).items.A.status).toBe("failed");
    expect(queueOf(q.id).currentLeadId).toBe("B");
  });
});
