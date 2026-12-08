// @vitest-environment node
// Tests for the voice agent's pure logic in api/_lib/voice/ (scoring, the
// outbound permission gate, the CRM field policy, slots, signatures).
import { describe, it, expect } from "vitest";
import { createHmac } from "crypto";
import { validateScore } from "../../api/_lib/voice/scoring.js";
import { evaluateEligibility } from "../../api/_lib/voice/eligibility.js";
import {
  motivationOption,
  occupantOption,
  planLeadUpdate,
  sameStreet,
  urgencyOption,
  money,
} from "../../api/_lib/voice/crm.js";
import { toE164 } from "../../api/_lib/voice/phone.js";
import { candidateSlots } from "../../api/_lib/voice/calendar.js";
import {
  isoInZone,
  timezoneForAddress,
  zonedParts,
} from "../../api/_lib/voice/time.js";
import { verifyWebhookSignature } from "../../api/_lib/voice/elevenlabs.js";
import { voiceConfig } from "../../api/_lib/voice/config.js";
import {
  extractedValues,
  transcriptText,
} from "../../api/_lib/voice/postCall.js";
import { TOOL_DEFS, toolConfig } from "../../api/_lib/voice/toolDefs.js";

describe("validateScore", () => {
  it("recomputes the spec's example as 87 HOT", () => {
    const s = validateScore({
      motivation_score: 27,
      timeline_score: 25,
      price_score: 20,
      property_score: 15,
      total_score: 87,
      lead_temperature: "hot",
    });
    expect(s.total).toBe(87);
    expect(s.temperature).toBe("hot");
    expect(s.recommendedAction).toBe("immediate_callback");
    expect(s.adjusted).toEqual([]);
  });
  it("clamps components and overrides a wrong total and label", () => {
    const s = validateScore({
      motivation_score: 99,
      timeline_score: -4,
      price_score: "10",
      property_score: 5,
      total_score: 100,
      lead_temperature: "hot",
    });
    expect(s.components).toEqual({
      motivation: 30,
      timeline: 0,
      price: 10,
      property: 5,
    });
    expect(s.total).toBe(45);
    expect(s.temperature).toBe("cold");
    expect(s.adjusted.join(" ")).toMatch(/total 100 → 45/);
  });
  it("never disqualifies a warm lead", () => {
    const s = validateScore({
      motivation_score: 15,
      timeline_score: 20,
      price_score: 15,
      property_score: 10,
      recommended_action: "disqualify",
    });
    expect(s.temperature).toBe("warm");
    expect(s.recommendedAction).toBe("schedule_followup");
  });
});

describe("evaluateEligibility", () => {
  const config = { ...voiceConfig({}), outboundEnabled: true };
  const lead = {
    id: "L1",
    userId: "U1",
    phone: "(425) 555-0123",
    address: "123 Main St, Everett, WA 98201",
  };
  const consent = [
    {
      id: "c1",
      aiVoiceConsent: true,
      consentTimestamp: "2026-11-01T00:00:00Z",
    },
  ];
  // 11am Pacific.
  const now = new Date("2026-12-02T19:00:00Z");

  it("allows a consented lead inside calling hours", () => {
    const r = evaluateEligibility({
      config,
      lead,
      userId: "U1",
      consentEvents: consent,
      recentCalls: [],
      now,
    });
    expect(r.eligible).toBe(true);
    expect(r.phone).toBe("+14255550123");
  });
  it("blocks without consent, on DNC, at night and when switched off", () => {
    const r = evaluateEligibility({
      config: { ...config, outboundEnabled: false },
      lead: { ...lead, doNotCall: true },
      userId: "U1",
      consentEvents: [{ aiVoiceConsent: true, revokedAt: "2026-11-02" }],
      recentCalls: [],
      now: new Date("2026-12-02T06:00:00Z"), // 10pm Pacific
    });
    expect(r.eligible).toBe(false);
    expect(r.reasons.join(" ")).toMatch(/switched off/);
    expect(r.reasons.join(" ")).toMatch(/Do Not Call/);
    expect(r.reasons.join(" ")).toMatch(/No recorded consent/);
    expect(r.reasons.join(" ")).toMatch(/Outside calling hours/);
  });
  it("enforces spacing and attempt limits", () => {
    const calls = [
      {
        direction: "outbound",
        status: "completed",
        createdAt: "2026-12-02T10:00:00Z",
      },
      {
        direction: "outbound",
        status: "completed",
        createdAt: "2026-11-25T10:00:00Z",
      },
      {
        direction: "outbound",
        status: "completed",
        createdAt: "2026-11-20T10:00:00Z",
      },
    ];
    const r = evaluateEligibility({
      config,
      lead,
      userId: "U1",
      consentEvents: consent,
      recentCalls: calls,
      now,
    });
    expect(r.reasons.join(" ")).toMatch(/Attempt limit/);
    expect(r.reasons.join(" ")).toMatch(/Too soon/);
  });
  it("blocks another user's lead", () => {
    const r = evaluateEligibility({
      config,
      lead,
      userId: "U2",
      consentEvents: consent,
      recentCalls: [],
      now,
    });
    expect(r.reasons.join(" ")).toMatch(/another user/);
  });
});

describe("planLeadUpdate (field policy)", () => {
  const ctx = { callRef: "c2", at: "2026-12-02T19:00:00Z" };
  it("fills empty fields and records the source", () => {
    const { patch, conflicts } = planLeadUpdate(
      { askingPrice: "" },
      { askingPrice: "$350,000" },
      ctx,
    );
    expect(patch.askingPrice).toBe("$350,000");
    expect(patch["aiFieldSources.askingPrice"]).toMatchObject({
      source: "ai_voice",
      callRef: "c2",
    });
    expect(conflicts).toEqual([]);
  });
  it("never overwrites a value a person entered", () => {
    const { patch, conflicts } = planLeadUpdate(
      { askingPrice: "$300,000" },
      { askingPrice: "$350,000" },
      ctx,
    );
    expect(patch).toEqual({});
    expect(conflicts[0]).toMatchObject({
      field: "askingPrice",
      crmValue: "$300,000",
      aiValue: "$350,000",
    });
  });
  it("refreshes its own earlier value only with newer info", () => {
    const lead = {
      askingPrice: "$300,000",
      aiFieldSources: {
        askingPrice: { source: "ai_voice", at: "2026-12-01T00:00:00Z" },
      },
    };
    expect(
      planLeadUpdate(lead, { askingPrice: "$350,000" }, ctx).patch.askingPrice,
    ).toBe("$350,000");
    const older = { callRef: "c0", at: "2026-11-01T00:00:00Z" };
    expect(
      planLeadUpdate(lead, { askingPrice: "$350,000" }, older).patch,
    ).toEqual({});
  });
  it("handles nested aiVoice fields", () => {
    const { patch } = planLeadUpdate(
      {},
      { "aiVoice.property.bedrooms": 3 },
      ctx,
    );
    expect(patch["aiVoice.property.bedrooms"]).toBe(3);
    expect(patch["aiFieldSources.aiVoice__property__bedrooms"]).toBeTruthy();
  });
});

describe("CRM option mapping", () => {
  it("maps occupancy, timeline and motivation onto the lead's options", () => {
    expect(occupantOption("tenant_occupied")).toBe("Tenant");
    expect(occupantOption("vacant")).toBe("Vacant");
    expect(urgencyOption("within_7_days")).toBe("ASAP");
    expect(urgencyOption("within_30_days")).toBe("Within 30 days");
    expect(urgencyOption("within_90_days")).toBe("1–3 months");
    expect(urgencyOption("more_than_90_days")).toBe("3–6 months");
    expect(urgencyOption("I don't know")).toBe("Just exploring");
    expect(motivationOption("inherited_property")).toBe("Inherited / Probate");
    expect(motivationOption("tired of being a landlord")).toBe(
      "Tired Landlord",
    );
    expect(money(350000)).toBe("$350,000");
    expect(money("")).toBe("");
  });
  it("matches street lines loosely", () => {
    expect(
      sameStreet("123 Main Street, Everett, WA 98201", "123 main st"),
    ).toBe(true);
    expect(sameStreet("123 Main St", "125 Main St")).toBe(false);
  });
  it("normalizes US phones", () => {
    expect(toE164("(425) 555-0123")).toBe("+14255550123");
    expect(toE164("1-425-555-0123")).toBe("+14255550123");
    expect(toE164("555-0123")).toBe("");
  });
});

describe("time and slots", () => {
  it("finds the seller's zone from the address", () => {
    expect(timezoneForAddress("1 A St, Everett, WA 98201", "X")).toBe(
      "America/Los_Angeles",
    );
    expect(timezoneForAddress("1 A St, Austin, TX", "X")).toBe(
      "America/Chicago",
    );
    expect(timezoneForAddress("no state here", "X")).toBe("X");
  });
  it("offers weekday business-hour slots in the business zone", () => {
    const config = voiceConfig({});
    // Wed Dec 2 2026, 11:00 Pacific.
    const slots = candidateSlots(config, new Date("2026-12-02T19:00:00Z"));
    expect(slots.length).toBeGreaterThan(20);
    for (const s of slots) {
      const p = zonedParts(s, config.timezone);
      expect(p.weekday).toBeGreaterThanOrEqual(1);
      expect(p.weekday).toBeLessThanOrEqual(5);
      expect(p.hour).toBeGreaterThanOrEqual(10);
      expect(p.hour).toBeLessThan(17);
    }
    // Two hours' notice: the first slot today is 1:00 PM.
    expect(isoInZone(slots[0], config.timezone)).toBe(
      "2026-12-02T13:00:00-08:00",
    );
  });
});

describe("verifyWebhookSignature", () => {
  const secret = "whsec_test";
  const body = '{"type":"post_call_transcription","data":{}}';
  const t = Math.floor(Date.now() / 1000);
  const sig = (ts, b) =>
    `t=${ts},v0=` +
    createHmac("sha256", secret).update(`${ts}.${b}`).digest("hex");
  it("accepts a valid signature", () => {
    expect(verifyWebhookSignature(body, sig(t, body), secret)).toBe(true);
  });
  it("rejects a changed body, a wrong secret and an old timestamp", () => {
    expect(verifyWebhookSignature(body + " ", sig(t, body), secret)).toBe(
      false,
    );
    expect(verifyWebhookSignature(body, sig(t, body), "other")).toBe(false);
    expect(verifyWebhookSignature(body, sig(t - 3600, body), secret)).toBe(
      false,
    );
    expect(verifyWebhookSignature(body, undefined, secret)).toBe(false);
  });
});

describe("post-call helpers and tool contract", () => {
  it("formats the transcript and extraction", () => {
    expect(
      transcriptText([
        { role: "agent", message: "Hi" },
        { role: "user", message: "Hello" },
        { role: "user" },
      ]),
    ).toBe("Alex: Hi\nSeller: Hello");
    expect(
      extractedValues({ asking_price: { value: 350000, rationale: "" } }),
    ).toEqual({ asking_price: 350000 });
  });
  it("defines all 12 functions, each bound to call_ref with the secret header", () => {
    expect(TOOL_DEFS.map((d) => d.name)).toHaveLength(12);
    const cfg = toolConfig(TOOL_DEFS[0], {
      baseUrl: "https://x.app/",
      secret: "s",
    });
    expect(cfg.api_schema.url).toBe(
      "https://x.app/api/voice?action=tool&name=lookup_seller",
    );
    expect(cfg.api_schema.request_headers).toEqual({ "X-Agent-Secret": "s" });
    expect(cfg.api_schema.request_body_schema.properties.call_ref).toEqual({
      type: "string",
      dynamic_variable: "call_ref",
    });
  });
});
