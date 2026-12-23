// @vitest-environment node
// "Analyze with AI": the endpoint Muse polls and writes back to
// (api/_lib/museAnalysis.js, served from api/lead-webhook.js).
import { describe, it, expect } from "vitest";
import {
  CLAIM_TIMEOUT_MS,
  MAX_RESULT,
  handleMuse,
  museAuthorized,
  requestsToOffer,
} from "../../api/_lib/museAnalysis.js";

const SECRET = "s3cret-value";

// Just enough of Firestore for the endpoint: get, update, and
// where("status", "in", [...]).limit().get().
function fakeDb(data) {
  const store = structuredClone(data);
  const docRef = (col, id) => ({
    async get() {
      const value = store[col]?.[id];
      return { id, exists: Boolean(value), data: () => value };
    },
    async update(patch) {
      store[col][id] = { ...store[col][id], ...patch };
    },
  });
  return {
    store,
    collection(col) {
      return {
        doc: (id) => docRef(col, id),
        where(field, op, values) {
          return {
            limit: () => ({
              async get() {
                const docs = Object.entries(store[col] || {})
                  .filter(([, v]) => values.includes(v[field]))
                  .map(([id, v]) => ({ id, data: () => v }));
                return { docs };
              },
            }),
          };
        },
      };
    },
  };
}

function fakeRes() {
  return {
    code: 0,
    body: null,
    status(code) {
      this.code = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

function call(db, { method = "GET", muse, body, secret = SECRET } = {}) {
  process.env.MUSE_ANALYSIS_SECRET = SECRET;
  const res = fakeRes();
  return handleMuse(
    db,
    { method, query: { muse }, headers: { "x-muse-secret": secret }, body },
    res,
  ).then(() => res);
}

const base = {
  leads: { l1: { address: "1 Oak St", sellerName: "Ann" } },
  properties: { d1: { address: "2 Elm St", arv: "$250,000" } },
  analysisRequests: {
    r1: {
      kind: "lead",
      recordId: "l1",
      status: "pending",
      requestedAt: "2026-12-20T10:00:00.000Z",
    },
    r2: {
      kind: "deal",
      recordId: "d1",
      status: "pending",
      requestedAt: "2026-12-20T09:00:00.000Z",
    },
    r3: {
      kind: "deal",
      recordId: "d1",
      status: "done",
      requestedAt: "2026-12-19T09:00:00.000Z",
    },
  },
};

describe("Muse analysis endpoint", () => {
  it("needs the shared secret", async () => {
    expect(museAuthorized(SECRET, SECRET)).toBe(true);
    expect(museAuthorized("wrong", SECRET)).toBe(false);
    expect(museAuthorized(undefined, SECRET)).toBe(false);
    expect(museAuthorized(SECRET, "")).toBe(false);
    const res = await call(fakeDb(base), { muse: "pending", secret: "nope" });
    expect(res.code).toBe(401);
  });

  it("hands Muse the pending requests, oldest first, with the lead or deal, and claims them", async () => {
    const db = fakeDb(base);
    const res = await call(db, { muse: "pending" });
    expect(res.code).toBe(200);
    expect(res.body.requests.map((r) => r.id)).toEqual(["r2", "r1"]);
    expect(res.body.requests[0]).toMatchObject({
      kind: "deal",
      recordId: "d1",
      record: { id: "d1", address: "2 Elm St" },
    });
    expect(res.body.requests[1].record).toMatchObject({ sellerName: "Ann" });
    expect(db.store.analysisRequests.r1).toMatchObject({
      status: "in-progress",
      attempts: 1,
    });
    // Claimed, so the next poll doesn't hand them out again.
    const again = await call(db, { muse: "pending" });
    expect(again.body.requests).toEqual([]);
  });

  it("offers a claimed request again once Muse has sat on it too long", () => {
    const now = Date.parse("2026-12-20T12:00:00.000Z");
    const stale = new Date(now - CLAIM_TIMEOUT_MS - 1000).toISOString();
    const fresh = new Date(now - 60 * 1000).toISOString();
    const offered = requestsToOffer(
      [
        { id: "a", status: "in-progress", claimedAt: stale, requestedAt: "1" },
        { id: "b", status: "in-progress", claimedAt: fresh, requestedAt: "2" },
        { id: "c", status: "done", requestedAt: "0" },
      ],
      now,
    );
    expect(offered.map((r) => r.id)).toEqual(["a"]);
  });

  it("fails a request whose lead or deal is gone", async () => {
    const db = fakeDb({
      ...base,
      analysisRequests: {
        r9: {
          kind: "lead",
          recordId: "missing",
          status: "pending",
          requestedAt: "x",
        },
      },
    });
    const res = await call(db, { muse: "pending" });
    expect(res.body.requests).toEqual([]);
    expect(db.store.analysisRequests.r9).toMatchObject({
      status: "failed",
      error: "The lead was deleted.",
    });
  });

  it("saves Muse's result, and a failure", async () => {
    const db = fakeDb(base);
    const done = await call(db, {
      method: "POST",
      muse: "result",
      body: { id: "r1", summary: " Strong spread ", result: "ARV $250k…" },
    });
    expect(done.body).toEqual({ id: "r1", status: "done" });
    expect(db.store.analysisRequests.r1).toMatchObject({
      status: "done",
      summary: "Strong spread",
      result: "ARV $250k…",
    });

    await call(db, {
      method: "POST",
      muse: "result",
      body: { id: "r2", error: "No comps found" },
    });
    expect(db.store.analysisRequests.r2).toMatchObject({
      status: "failed",
      error: "No comps found",
    });
  });

  it("asks Muse for a verdict and saves it, known fields only", async () => {
    const db = fakeDb(base);
    const pending = await call(db, { muse: "pending" });
    expect(Object.keys(pending.body.respondWith.verdict)).toEqual([
      "bestNumber",
      "bestExit",
      "walkAway",
    ]);
    await call(db, {
      method: "POST",
      muse: "result",
      body: {
        id: "r1",
        result: "x",
        verdict: { bestNumber: " $18K-$22K ", walkAway: 22000, other: "no" },
      },
    });
    expect(db.store.analysisRequests.r1.verdict).toEqual({
      bestNumber: "$18K-$22K",
      walkAway: "$22,000",
    });
  });

  it("refuses a result for a request cancelled in the CRM", async () => {
    const db = fakeDb({
      ...base,
      analysisRequests: {
        ...base.analysisRequests,
        r1: { ...base.analysisRequests.r1, status: "cancelled" },
      },
    });
    const res = await call(db, {
      method: "POST",
      muse: "result",
      body: { id: "r1", result: "Late analysis" },
    });
    expect(res.code).toBe(409);
    expect(db.store.analysisRequests.r1.status).toBe("cancelled");
    // And it isn't offered to Muse.
    const pending = await call(db, { muse: "pending" });
    expect(pending.body.requests.map((r) => r.id)).toEqual(["r2"]);
  });

  it("refuses a missing, empty or oversized result", async () => {
    const db = fakeDb(base);
    const post = (body) => call(db, { method: "POST", muse: "result", body });
    expect((await post({ id: "nope", result: "x" })).code).toBe(404);
    expect((await post({ id: "r1", result: "  " })).code).toBe(400);
    expect(
      (await post({ id: "r1", result: "x".repeat(MAX_RESULT + 1) })).code,
    ).toBe(400);
    expect((await post({ result: "x" })).code).toBe(400);
  });
});
