import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fetchLeads from "../../api/_lib/wpLeads/fetchLeads.js";
import {
  WEBHOOK_LEAD_FIELDS,
  WP_LEAD_FIELDS,
} from "../constants/wordpressLeads.js";

async function run(pages) {
  const urls = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url) => {
      urls.push(String(url));
      return {
        ok: true,
        status: 200,
        headers: new Headers({ "x-wp-totalpages": "1" }),
        json: async () => pages,
      };
    }),
  );
  const res = {
    setHeader: vi.fn(),
    status: vi.fn(() => res),
    json: vi.fn((body) => {
      res.body = body;
      return res;
    }),
  };
  await fetchLeads({ method: "GET" }, res);
  return { body: res.body, urls };
}

describe("WordPress leads", () => {
  beforeEach(() => vi.stubEnv("WORDPRESS_SITE_URL", "https://site.test/"));
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("reads a lead whatever the form calls its fields", async () => {
    const { body, urls } = await run({
      data: [
        {
          ID: "42",
          "your-name": "Pat Doe",
          Email: "pat@example.com",
          seller_phone: "3135550100",
          "Property Address": "1 Main St",
          created_at: "2026-12-30T15:00:00Z",
          message: "Call after 5",
          Condition: "Needs a roof",
          Timeline: "30 days",
          "MLS Listed": "Listed",
          "Estimated Value": "90000",
        },
      ],
    });

    expect(body.leads).toEqual([
      {
        id: "wp-lead-42",
        wpLeadId: 42,
        leadType: "residential",
        source: "Website",
        ppcSource: true,
        dealType: "Wholesale",
        address: "1 Main St",
        sellerName: "Pat Doe",
        email: "pat@example.com",
        phone: "3135550100",
        agentName: "",
        agentPhone: "",
        url: "",
        followUpDate: "",
        notes: "Call after 5\nCondition: Needs a roof\nTimeline: 30 days",
        onMarket: "Yes",
        listedPrice: "90000",
        rent: "",
        occupied: "No",
        offerStatus: "Not Sent",
        sellerAccepted: "No",
        offerPrice: "",
        dateAdded: "2026-12-30",
        dateAddedAt: "2026-12-30T15:00:00.000Z",
      },
    ]);
    expect(urls[0]).toBe(
      "https://site.test/wp-json/ywe/v1/leads?page=1&paged=1&per_page=100&perPage=100&limit=100&number=100&posts_per_page=100&all=1",
    );
  });

  it("accepts every webhook field name from WordPress too", () => {
    for (const [field, names] of Object.entries(WEBHOOK_LEAD_FIELDS)) {
      expect(WP_LEAD_FIELDS[field]).toEqual(expect.arrayContaining(names));
    }
  });
});
