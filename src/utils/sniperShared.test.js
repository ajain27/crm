import { describe, expect, it } from "vitest";
import {
  DEFAULT_SNIPER_CONFIG,
  SNIPER_CITIES_BY_STATE,
  buildSniperSmsMessage,
  countSentToday,
  evaluateSniperListing,
} from "./sniperShared";

describe("sniperShared", () => {
  it("excludes WA from default target states and cities", () => {
    expect(DEFAULT_SNIPER_CONFIG.states).toEqual(["MI", "GA", "OH"]);
    expect(DEFAULT_SNIPER_CONFIG.states).not.toContain("WA");
    expect(SNIPER_CITIES_BY_STATE.WA).toBeUndefined();
    expect(DEFAULT_SNIPER_CONFIG.mode).toBe("review");
    expect(DEFAULT_SNIPER_CONFIG.dailyCap).toBe(10);
    expect(DEFAULT_SNIPER_CONFIG.minDom).toBe(90);
    expect(DEFAULT_SNIPER_CONFIG.propertyType).toBe("SINGLE_FAMILY");
  });

  it("approves high-signal single-family distressed listing over 90 DOM", () => {
    const result = evaluateSniperListing({
      id: "z1",
      state: "MI",
      city: "Detroit",
      homeType: "SINGLE_FAMILY",
      daysOnMarket: 145,
      price: 85000,
      zestimate: 105000,
      yearBuilt: 1955,
      description: "Cash only fixer sold as is, motivated seller.",
      keywords: ['"cash only"', "fixer"],
      agent: { name: "Jane Doe", phone: "313-555-0199" },
    });
    expect(result.eligible).toBe(true);
    expect(result.score).toBeGreaterThanOrEqual(70);
    expect(result.rejects).toEqual([]);
    expect(result.reasons.length).toBeGreaterThan(0);
  });

  it("rejects hard-sell turnkey listings even with high DOM", () => {
    const result = evaluateSniperListing({
      id: "z2",
      state: "GA",
      city: "Atlanta",
      homeType: "SINGLE_FAMILY",
      daysOnMarket: 180,
      description:
        "Newly renovated move-in ready home! Firm on price. No wholesalers.",
    });
    expect(result.eligible).toBe(false);
    expect(result.rejects.some((r) => /newly renovated/i.test(r))).toBe(true);
    expect(result.rejects.some((r) => /no wholesalers/i.test(r))).toBe(true);
  });

  it("rejects non-single-family, <=90 DOM, and WA listings", () => {
    expect(
      evaluateSniperListing({
        id: "z3",
        state: "OH",
        homeType: "MULTI_FAMILY",
        daysOnMarket: 140,
        description: "Cash only as is fixer",
      }).eligible,
    ).toBe(false);

    expect(
      evaluateSniperListing({
        id: "z4",
        state: "MI",
        homeType: "SINGLE_FAMILY",
        daysOnMarket: 90,
        description: "Cash only as is fixer",
      }).eligible,
    ).toBe(false);

    expect(
      evaluateSniperListing({
        id: "z5",
        state: "WA",
        homeType: "SINGLE_FAMILY",
        daysOnMarket: 150,
        description: "Cash only as is fixer",
      }).eligible,
    ).toBe(false);
  });

  it("builds a natural outreach message and counts today's sends", () => {
    const msg = buildSniperSmsMessage({
      agentName: "Sarah Smith",
      street: "123 Oak St",
      daysOnMarket: 132,
      senderName: "Alex",
    });
    expect(msg).toBe(
      "Hi Sarah, I'm Alex with You Win Estates. I saw 123 Oak St has been on the market for 132 days — is the seller still open to a clean cash offer, as-is? This is my text-only number — if you'd like to call me, please call 347-450-3572.",
    );
    const today = new Date("2026-12-30T15:00:00.000Z");
    expect(
      countSentToday(
        [
          { status: "sent", sentAt: "2026-12-30T10:00:00.000Z" },
          { status: "sent", sentAt: "2026-12-29T10:00:00.000Z" },
          { status: "pending_review" },
        ],
        today,
      ),
    ).toBe(1);
  });
});
