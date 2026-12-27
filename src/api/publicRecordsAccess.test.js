import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  users: {},
  syncState: vi.fn(),
  syncAll: vi.fn(),
  skipTrace: vi.fn(),
}));

vi.mock("../../api/_lib/voice/admin.js", () => ({
  COL: { users: "users" },
  getDb: () => ({
    collection: () => ({
      doc: (id) => ({
        get: async () => ({
          exists: Boolean(mocks.users[id]),
          data: () => mocks.users[id],
        }),
      }),
    }),
  }),
}));
vi.mock("../../api/_lib/publicRecords/weeklySync.js", () => ({
  syncStatePublicRecords: mocks.syncState,
  runWeeklyPublicRecordsSync: mocks.syncAll,
}));
vi.mock("../../api/_lib/publicRecords/skipTrace.js", () => ({
  skipTraceRecord: mocks.skipTrace,
}));

const { handlePublicRecordsRequest } =
  await import("../../api/_lib/publicRecords/handler.js");
const { isPublicFeedUrl } =
  await import("../../api/_lib/publicRecords/access.js");

async function call(req) {
  const res = {
    setHeader() {},
    status(code) {
      this.code = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
    end() {
      return this;
    },
  };
  await handlePublicRecordsRequest({ headers: {}, ...req }, res);
  return res;
}
const post = (body) => call({ method: "POST", body });

describe("who can use /api/public-records", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.users = { u1: {}, off: { active: false }, ppc: { role: "ppc" } };
    mocks.syncState.mockResolvedValue({ records: [] });
    mocks.syncAll.mockResolvedValue({ results: {}, globalMeta: {} });
    mocks.skipTrace.mockResolvedValue({ status: "found" });
  });
  afterEach(() => vi.unstubAllEnvs());

  it.each([undefined, "nobody", "off", "ppc", "a/b", { id: "u1" }])(
    "refuses pulls and phone lookups for %s",
    async (userId) => {
      for (const body of [
        { action: "pull-state", state: "MI" },
        { action: "pull-all" },
        { action: "skip-trace", record: { id: "r" } },
        { action: "skip-trace", records: [{ id: "r" }] },
      ]) {
        expect((await post({ ...body, userId })).code).toBe(403);
      }
      expect(mocks.syncState).not.toHaveBeenCalled();
      expect(mocks.syncAll).not.toHaveBeenCalled();
      expect(mocks.skipTrace).not.toHaveBeenCalled();
    },
  );

  it("pulls for an active user without saving, and drops unsafe feeds", async () => {
    const good = { state: "MI", url: "https://data.example.gov/x.json" };
    const customFeeds = [good, { state: "MI", url: "http://127.0.0.1/x" }];
    const options = { customFeeds: [good], persist: false };
    const one = await post({
      action: "pull-state",
      state: "MI",
      customFeeds,
      userId: "u1",
    });
    expect(one.code).toBe(200);
    expect(mocks.syncState).toHaveBeenCalledWith("MI", options);
    await post({ action: "pull-all", customFeeds, userId: "u1" });
    expect(mocks.syncAll).toHaveBeenCalledWith(options);
  });

  it("runs the scheduled pull only with the secret", async () => {
    const req = { method: "GET", url: "/api/public-records?cron=1" };
    vi.stubEnv("CRON_SECRET", "");
    expect((await call(req)).code).toBe(401);
    vi.stubEnv("CRON_SECRET", "s3");
    expect((await call(req)).code).toBe(401);
    expect(mocks.syncAll).not.toHaveBeenCalled();
    const headers = { authorization: "Bearer s3" };
    expect((await call({ ...req, headers })).code).toBe(200);
  });

  it("only accepts public https feed addresses", () => {
    expect(isPublicFeedUrl("https://data.example.gov/r/a.json")).toBe(true);
    for (const url of [
      "http://data.example.gov/a",
      "https://169.254.169.254/a",
      "https://2130706433/a",
      "https://[::1]/a",
      "https://localhost/a",
      "https://db.internal/a",
      "https://data.example.gov:8080/a",
      "https://me:pw@data.example.gov/a",
      "nope",
    ]) {
      expect(isPublicFeedUrl(url)).toBe(false);
    }
  });
});
