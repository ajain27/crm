// @vitest-environment node
// The end-buyer report Muse answers (api/_lib/museBuyerReport.js).
import { describe, expect, it } from "vitest";
import {
  BUYER_REPORT_GUIDE,
  buyerReportTask,
  cleanBuyerReport,
  forBuyers,
} from "../../api/_lib/museBuyerReport.js";
import { handleMuse } from "../../api/_lib/museAnalysis.js";
import {
  buyerNumbers,
  dealRating,
  priceLimits,
  rentalNumbers,
} from "../utils/buyerReportShared.js";

const ADDRESS = "9534 Littlefield St, Detroit, MI 48227";
const sale = (n, extra = {}) => ({
  address: `${n} Littlefield St, Detroit, MI 48227`,
  status: "sold",
  price: 200000,
  date: "2026-10-01",
  url: `https://www.redfin.com/home/${n}`,
  ...extra,
});
const answer = (extra = {}) => ({
  arv: 200000,
  rent: 1600,
  summary: "Three renovated sales nearby.",
  comps: [sale(9500), sale(9600)],
  headline: "Brick two-family with room to add value",
  overview: "A solid two-family. The seller wants $70K. Demand is steady.",
  repairs: { total: 50000, items: [{ item: "Roof", cost: 50000 }] },
  buyRange: { low: 60000, high: 80000 },
  holdMonths: 6,
  monthlyCosts: 300,
  hardMoney: { ratePercent: 12, points: 2, ltcPercent: 90 },
  highlights: ["Under market", "Great assignment opportunity"],
  risks: ["Verify the roof"],
  ...extra,
});

describe("the buyer's numbers", () => {
  it("count closing, hard money, holding and selling costs", () => {
    const { report } = cleanBuyerReport(answer(), ADDRESS);
    const n = buyerNumbers(report, 80000);
    // Loan 72,000 + 50,000; 2 points; 1% a month for 6 months.
    expect(n.loan).toBe(122000);
    expect(n.points).toBeCloseTo(2440);
    expect(n.interest).toBeCloseTo(7320);
    expect(n.holding).toBe(1800);
    expect(n.sellingCosts).toBe(16000);
    expect(n.profit).toBeCloseTo(200000 - 159160);
    // 10% down, closing, points, interest and holding.
    expect(n.cashNeeded).toBeCloseTo(8000 + 1600 + 2440 + 7320 + 1800);
    expect(buyerNumbers(report, 60000).profit).toBeGreaterThan(n.profit);
    expect(dealRating(report).tone).toBe("strong");
    const { good, limit } = priceLimits(report);
    expect(buyerNumbers(report, good).margin).toBeCloseTo(0.1, 2);
    expect(buyerNumbers(report, limit).profit).toBeGreaterThanOrEqual(0);
    expect(buyerNumbers(report, limit + 100).profit).toBeLessThan(0);
  });
});

describe("cleanBuyerReport", () => {
  it("keeps nothing meant for the wholesaler", () => {
    const { report } = cleanBuyerReport(answer(), ADDRESS);
    expect(report.overview).toBe("A solid two-family. Demand is steady.");
    expect(report.highlights).toEqual(["Under market"]);
    for (const line of [
      "Contract at $18K.",
      "Walk away above $22K.",
      "The asking price is $69,900.",
      "Listed at $69,900.",
      "Our fee is $10K.",
      "Good wholesale deal.",
    ]) {
      expect(forBuyers(line, 200)).toBe("");
    }
    const fine = "It's a seller's market. Roof was replaced in 2019.";
    expect(forBuyers(fine, 200)).toBe(fine);
  });

  it("leaves the property itself out of the comps", () => {
    const own = sale(9534, { status: "active", price: 69900 });
    const { report } = cleanBuyerReport(
      answer({ comps: [own, sale(9500)] }),
      ADDRESS,
    );
    expect(report.comps.map((c) => c.price)).toEqual([200000]);
    expect(cleanBuyerReport(answer({ comps: [own] }), ADDRESS).error).toMatch(
      /at least one/,
    );
  });

  it("tells Muse what to fix", () => {
    const error = (extra) => cleanBuyerReport(answer(extra), ADDRESS).error;
    expect(error({ buyRange: { low: 150000, high: 160000 } })).toMatch(
      /loses the buyer money/,
    );
    expect(error({ buyRange: { low: 90000, high: 80000 } })).toMatch(/low/);
    expect(error({ repairs: {} })).toMatch(/repairs\.total/);
    expect(error({ holdMonths: null })).toMatch(/holdMonths/);
    expect(error({ overview: "The seller is motivated." })).toMatch(/overview/);
    expect(cleanBuyerReport(null, ADDRESS).error).toMatch(/buyerReport/);
  });

  it("prices a landlord's deal on its rent", () => {
    const rental = {
      strategy: "rental",
      arv: 365000,
      rent: 3530,
      operatingCosts: 1300,
      repairs: { total: 15000 },
      holdMonths: 4,
      monthlyCosts: 900,
      buyRange: { low: 310000, high: 325000 },
    };
    const clean = (extra) =>
      cleanBuyerReport(answer({ ...rental, ...extra }), ADDRESS);
    const { report } = clean();
    const n = rentalNumbers(report, 325000);
    // 325,000 + 15,000 + 2% + points and 4 months' interest on 307,500 + holding.
    expect(n.totalCost).toBeCloseTo(
      325000 + 15000 + 6500 + 6150 + 12300 + 3600,
    );
    expect(n.income).toBe(26760);
    expect(dealRating(report).tone).toBe("good");
    const { good, limit } = priceLimits(report);
    expect(rentalNumbers(report, good).yearlyReturn).toBeCloseTo(0.07, 4);
    // 5% would allow more than it's worth, so the value less repairs caps it.
    expect(limit).toBe(350000);
    expect(clean({ buyRange: { low: 310000, high: 351000 } }).error).toMatch(
      /more than the ARV/,
    );
    // The same price loses a flipper money.
    expect(clean({ strategy: "flip" }).error).toMatch(/loses the buyer money/);
    expect(clean({ buyRange: { low: 5e5, high: 6e5 } }).error).toMatch(
      /too much for a landlord/,
    );
    expect(clean({ operatingCosts: 200 }).error).toMatch(/operatingCosts/);
    expect(clean({ rent: null }).error).toMatch(/rent/);
  });

  it("drops repair items that don't add up, and odd loan terms", () => {
    const { report } = cleanBuyerReport(
      answer({
        repairs: { total: 50000, items: [{ item: "Roof", cost: 9000 }] },
        hardMoney: { ratePercent: 99 },
      }),
      ADDRESS,
    );
    expect(report.repairs).toEqual({ total: 50000, items: [] });
    expect(report.hardMoney).toEqual({
      ratePercent: 12,
      points: 2,
      ltcPercent: 90,
    });
  });
});

describe("a buyer-report request", () => {
  const SECRET = "s";
  const call = async (doc, { method, muse, body }) => {
    process.env.MUSE_ANALYSIS_SECRET = SECRET;
    const ref = {
      get: async () => ({ exists: true, data: () => doc }),
      set: async () => {},
      update: async (patch) => Object.assign(doc, patch),
    };
    const db = {
      collection: () => ({
        doc: () => ref,
        where: () => ({
          limit: () => ({
            get: async () => ({ docs: [{ id: "b1", data: () => doc }] }),
          }),
        }),
      }),
    };
    const res = {
      status(code) {
        this.code = code;
        return this;
      },
      json(b) {
        this.body = b;
        return this;
      },
    };
    await handleMuse(
      db,
      { method, query: { muse }, headers: { "x-muse-secret": SECRET }, body },
      res,
    );
    return res;
  };

  it("sends Muse the address and nothing else, and saves its answer", async () => {
    const doc = {
      kind: "buyer-report",
      recordId: "buyer:x",
      address: ADDRESS,
      notes: "Caller says she'd take 40k",
      status: "pending",
    };
    const { body } = await call(doc, { method: "GET", muse: "pending" });
    expect(body.requests[0].record).toEqual({ address: ADDRESS });
    expect(body.requests[0].respondWith).toEqual(BUYER_REPORT_GUIDE);
    expect(body.requests[0].task).toBe(buyerReportTask());
    expect(JSON.stringify(body)).not.toMatch(/40k/);

    const post = (buyerReport) =>
      call(doc, {
        method: "POST",
        muse: "result",
        body: { id: "b1", buyerReport },
      });
    expect((await post(answer({ holdMonths: 0 }))).code).toBe(400);
    expect(doc).toMatchObject({ status: "in-progress" });
    expect((await post(answer())).code).toBe(200);
    expect(doc).toMatchObject({ status: "done", buyerReport: { arv: 200000 } });
  });
});
