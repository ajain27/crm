import { afterEach, describe, expect, it, vi } from "vitest";

const scrape = vi.hoisted(() => ({ html: vi.fn() }));
vi.mock("../../api/_lib/scraper.js", () => ({
  missingScraperKey: () => "",
  scrapeHtml: scrape.html,
}));
const { skipTraceRecord } =
  await import("../../api/_lib/publicRecords/skipTrace.js");

const record = { street: "12 Oak St", city: "Detroit", state: "MI" };
const trace = (search) => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(search));
  return skipTraceRecord(record, { SERPER_API_KEY: "k" });
};
const nothing = { ok: true, json: async () => ({ organic: [] }) };

describe("whether a skip trace finished", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("did when every service answered, even if a site wants verification", async () => {
    scrape.html.mockResolvedValue("<p>Verify you are human</p>");
    const result = await trace(nothing);
    expect(result.phones).toEqual([]);
    expect(result.lookupFinished).toBe(true);
  });

  it("didn't when the search is out of credits", async () => {
    scrape.html.mockResolvedValue("<p>No records</p>");
    const result = await trace({ ok: false, status: 400 });
    expect(result.lookupFinished).toBe(false);
    expect(result.message).toMatch(/didn't finish/);
  });

  it("didn't when the page reader is out of credits", async () => {
    scrape.html.mockRejectedValue(
      Object.assign(new Error("x"), { status: 503 }),
    );
    expect((await trace(nothing)).lookupFinished).toBe(false);
  });
});
