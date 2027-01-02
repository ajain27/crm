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
// where(field, "in" | "==", …).limit().get().
function fakeDb(data) {
  const store = structuredClone(data);
  const docRef = (col, id) => ({
    async get() {
      const value = store[col]?.[id];
      return { id, exists: Boolean(value), data: () => value };
    },
    async set(value) {
      store[col] = { ...store[col], [id]: value };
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
                  .filter(([, v]) =>
                    [values]
                      .flat()
                      .includes(field.split(".").reduce((o, k) => o?.[k], v)),
                  )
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

  it("hands over an On Market listing from the request itself", async () => {
    const record = { id: "listing:9", address: "9 Elm St", askingPrice: 90000 };
    const db = fakeDb({
      analysisRequests: {
        r1: {
          kind: "listing",
          recordId: "listing:9",
          record,
          status: "pending",
          requestedAt: "2026-12-28T10:00:00.000Z",
        },
      },
    });
    const res = await call(db, { muse: "pending" });
    expect(res.body.requests[0]).toMatchObject({ kind: "listing", record });
    expect(res.body.requests[0].task).toMatch(/listed for sale/);
    expect(db.store.analysisRequests.r1.status).toBe("in-progress");
    const done = await call(db, {
      method: "POST",
      muse: "result",
      body: { id: "r1", summary: "Offer $60K", result: "Numbers" },
    });
    expect(done.code).toBe(200);
    expect(db.store.analysisRequests.r1.summary).toBe("Offer $60K");
  });

  it("passes on the notes typed for Muse, and nothing extra without any", async () => {
    const ask = (id, kind, more) => ({
      kind,
      recordId: id,
      status: "pending",
      requestedAt: "2026-12-28T10:00:00.000Z",
      ...more,
    });
    const record = { id: "listing:9", address: "9 Elm St" };
    const db = fakeDb({
      leads: { l1: { address: "1 Oak St" } },
      analysisRequests: {
        a: ask("l1", "lead", { userNotes: " Needs a roof " }),
        b: ask("l1", "lead", { userNotes: "  " }),
        c: ask("listing:9", "listing", { record, userNotes: "Tenant stays" }),
      },
    });
    const { requests } = (await call(db, { muse: "pending" })).body;
    const [a, b, c] = ["a", "b", "c"].map((id) =>
      requests.find((r) => r.id === id),
    );
    expect(a.userNotes).toBe("Needs a roof");
    expect(a.task).toMatch(/userNotes/);
    expect(b).not.toHaveProperty("userNotes");
    expect(b).not.toHaveProperty("task");
    expect(c.userNotes).toBe("Tenant stays");
    expect(c.task).toMatch(/listed for sale.*userNotes/);
  });

  it("notes when Muse checked in, without offering the note as a request", async () => {
    const db = fakeDb(base);
    await call(db, { muse: "pending", secret: "nope" });
    expect(db.store.analysisRequests["muse-status"]).toBeUndefined();
    await call(db, { muse: "pending" });
    const { lastPollAt } = db.store.analysisRequests["muse-status"];
    expect(Date.now() - Date.parse(lastPollAt)).toBeLessThan(5000);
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

  it("goes on with the deal when the lead was added to the CRM", async () => {
    const db = fakeDb({
      ...base,
      leads: {},
      properties: { d7: { address: "1 Oak St", fromLead: { id: "l1" } } },
      analysisRequests: { r1: base.analysisRequests.r1 },
    });
    const res = await call(db, { muse: "pending" });
    expect(res.body.requests[0]).toMatchObject({
      id: "r1",
      kind: "deal",
      recordId: "d7",
      record: { id: "d7", address: "1 Oak St" },
    });
    expect(db.store.analysisRequests.r1.status).toBe("in-progress");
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
      "arv",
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

  describe("the analysis's ARV", () => {
    const answer = async (db, id, body) => {
      const res = await call(db, {
        method: "POST",
        muse: "result",
        body: { id, result: "Numbers", ...body },
      });
      expect(res.code).toBe(200);
    };

    it("is saved on a lead, new or in place of a different one", async () => {
      const db = fakeDb(base);
      await answer(db, "r1", { verdict: { arv: "$95K-$100K" } });
      expect(db.store.leads.l1).toEqual({ ...base.leads.l1, arv: "$95,000" });
      await answer(db, "r1", { verdict: { arv: 120000 } });
      expect(db.store.leads.l1.arv).toBe("$120,000");
      // No ARV this time: the one there stays.
      await answer(db, "r1", { verdict: { arv: "Unknown" } });
      expect(db.store.leads.l1.arv).toBe("$120,000");
    });

    it("is saved on a deal as a number, leaving the same one alone", async () => {
      const db = fakeDb(base);
      await answer(db, "r2", { verdict: { arv: "$250K" } });
      expect(db.store.properties.d1).toEqual(base.properties.d1);
      await answer(db, "r2", { verdict: { arv: "$260K" } });
      expect(db.store.properties.d1.arv).toBe(260000);
    });

    it("moves a deal's calculated MAO, not one typed in", async () => {
      const deal = { arv: 200000, rehabCost: 30000, desiredProfit: 10000 };
      for (const [mao, expected] of [
        [100000, 135000],
        [90000, 90000],
      ]) {
        const db = fakeDb({ ...base, properties: { d1: { ...deal, mao } } });
        await answer(db, "r2", { verdict: { arv: "$250K" } });
        expect(db.store.properties.d1).toMatchObject({
          arv: 250000,
          mao: expected,
        });
      }
    });

    it("goes to the deal a lead became", async () => {
      const db = fakeDb({
        ...base,
        leads: {},
        properties: { d7: { fromLead: { id: "l1" } } },
      });
      await answer(db, "r1", { verdict: { arv: "$80K" } });
      expect(db.store.properties.d7.arv).toBe(80000);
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

  describe("comps requests", () => {
    const db = () =>
      fakeDb({
        analysisRequests: {
          c1: {
            kind: "comps",
            recordId: "comps:2212 tx 361 unit 112",
            address: "2212 TX-361 Unit 112, Port Aransas, TX 78373",
            property: { lotSize: "0.1 ac" },
            status: "pending",
            requestedAt: "2026-12-23T10:00:00.000Z",
          },
        },
      });
    const comp = {
      address: "2212 TX-361 Unit 303, Port Aransas, TX",
      status: "Active",
      price: "$368,000",
      date: "2026-12-02",
      beds: 3,
      baths: 3,
      sqft: "1,263",
      distanceMiles: 0,
      reason: "Same complex\n\nprice cut",
      url: "https://www.zillow.com/homedetails/303",
    };
    const post = (store, body) =>
      call(store, {
        method: "POST",
        muse: "result",
        body: { id: "c1", ...body },
      });

    it("go out with the property, the task and the answer wanted", async () => {
      const store = db();
      const res = await call(store, { muse: "pending" });
      expect(res.body.requests[0]).toMatchObject({
        id: "c1",
        kind: "comps",
        record: {
          address: "2212 TX-361 Unit 112, Port Aransas, TX 78373",
          lotSize: "0.1 ac",
        },
      });
      expect(res.body.requests[0].task).toMatch(/same building or complex/);
      expect(res.body.requests[0].respondWith.comps.comps).toHaveLength(1);
      expect(store.store.analysisRequests.c1.status).toBe("in-progress");
    });

    it("save Muse's comps, cleaned", async () => {
      const store = db();
      const res = await post(store, {
        comps: {
          arv: 385000,
          rent: null,
          summary: "Actives are the ceiling.",
          property: {
            beds: 3,
            sqft: 1272,
            zestimate: 380000,
            photoUrl: "https://photos.zillowstatic.com/fp/a.jpg",
            priceHistory: [
              { date: "2020-03-01", event: "Sold", price: "$300,000" },
              { date: "2015-03-01", event: "Sold", price: 200000 },
            ],
            taxHistory: [{ year: 2025, tax: 5200 }],
          },
          comps: [
            comp,
            { ...comp, status: "sold" },
            { ...comp, status: "pending", url: "javascript:alert(1)" },
          ],
        },
      });
      expect(res.body).toEqual({ id: "c1", status: "done" });
      const { comps, status } = store.store.analysisRequests.c1;
      expect(status).toBe("done");
      expect(comps).toMatchObject({
        method: "muse",
        arvEstimate: 385000,
        rentEstimate: null,
        property: { beds: 3, baths: null, sqft: 1272 },
        valueEstimates: { zestimate: 380000, average: 380000 },
        photoUrl: "https://photos.zillowstatic.com/fp/a.jpg",
        history: {
          timeline: [
            { date: "2020-03-01", kind: "sold", sources: ["Muse"] },
            { date: "2015-03-01" },
          ],
          sales: [{ change: 100000 }, {}],
          taxes: [{ year: 2025, tax: 5200 }],
        },
      });
      // Sold first.
      expect(comps.topComps.map((c) => c.status)).toEqual([
        "sold",
        "active",
        "pending",
      ]);
      expect(comps.topComps[1]).toMatchObject({
        status: "active",
        price: 368000,
        sqft: 1263,
        soldDate: null,
        statusDate: "2026-12-02",
        distance: 0,
        reason: "Same complex price cut",
        source: "Zillow",
      });
      expect(comps.topComps[0]).toMatchObject({
        soldDate: "2026-12-02",
        statusDate: null,
      });
      expect(comps.topComps[2].url).toBe("");
    });

    it("value a vacant lot at 10% of the average new build sold", async () => {
      const store = db();
      store.store.analysisRequests.c1.property = { propertyType: "Land" };
      const pending = await call(store, { muse: "pending" });
      expect(pending.body.requests[0].task).toMatch(
        /^This property is a VACANT/,
      );
      const build = {
        ...comp,
        status: "sold",
        date: "2026-10-01",
        yearBuilt: 2025,
      };
      const old = await post(store, {
        comps: { comps: [build, { ...build, yearBuilt: 1990 }] },
      });
      expect(old.code).toBe(400);
      expect(old.body.error).toMatch(/comps\[1\] isn't new construction/);

      // Muse's own ARV, and homes still for sale, don't count.
      const res = await post(store, {
        comps: {
          arv: 999999,
          comps: [
            { ...build, price: 380000 },
            { ...build, price: 420000 },
            { ...build, status: "active", price: 900000 },
          ],
        },
      });
      expect(res.code).toBe(200);
      const { comps } = store.store.analysisRequests.c1;
      expect(comps.arvEstimate).toBe(40000);
      expect(comps.lot).toEqual({
        newBuildAverage: 400000,
        newBuildCount: 2,
        share: 0.1,
      });
      expect(comps.summary).toMatch(
        /average of \$400,000.*10% of that: \$40,000/,
      );
    });

    it("go by Muse when it finds the property is a vacant lot", async () => {
      const store = db();
      await post(store, {
        comps: {
          vacantLot: true,
          comps: [{ ...comp, status: "sold", price: 300000, yearBuilt: 2026 }],
        },
      });
      expect(store.store.analysisRequests.c1.comps.arvEstimate).toBe(30000);
    });

    it("tell Muse what to fix, and stay open", async () => {
      const store = db();
      const errorFor = async (body) => {
        const res = await post(store, body);
        expect(res.code).toBe(400);
        return res.body.error;
      };
      expect(await errorFor({ result: "Just text" })).toMatch(/comps request/);
      expect(await errorFor({ comps: { arv: 1, comps: [] } })).toMatch(/empty/);
      expect(
        await errorFor({ comps: { arv: 1, comps: [{ ...comp, status: "" }] } }),
      ).toMatch(/comps\[0\]\.status/);
      expect(
        await errorFor({ comps: { arv: "$375K-$400K", comps: [comp] } }),
      ).toMatch(/arv/);
      // Listings alone aren't comps, and a sale must be checkable.
      const sold = { ...comp, status: "sold" };
      expect(await errorFor({ comps: { arv: 1, comps: [comp] } })).toMatch(
        /Send sold comps/,
      );
      expect(
        await errorFor({ comps: { arv: 1, comps: [{ ...sold, date: "" }] } }),
      ).toMatch(/date/);
      expect(
        await errorFor({ comps: { arv: 1, comps: [{ ...sold, url: "" }] } }),
      ).toMatch(/url/);
      expect(store.store.analysisRequests.c1.status).toBe("pending");
      expect(store.store.analysisRequests.c1.refused.error).toMatch(/url/);
    });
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
