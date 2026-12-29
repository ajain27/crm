// @vitest-environment node
// The power dialer's server checks (api/_lib/voice/dialer.js).
import { describe, it, expect } from "vitest";
import twilio from "twilio";
import {
  countyRecordAsLead,
  dealAsLead,
  dialTwiml,
  dialContactAsLead,
  dialerConfig,
  dialerToken,
  evaluateDial,
  hedgeFundAsLead,
  isDialerConfigured,
  parseTwilioBody,
  twilioSignatureValid,
  twimlUrl,
  userIdFromClient,
} from "../../api/_lib/voice/dialer.js";

const config = dialerConfig({
  TWILIO_ACCOUNT_SID: "AC" + "1".repeat(32),
  TWILIO_AUTH_TOKEN: "auth-token",
  TWILIO_API_KEY_SID: "SK" + "2".repeat(32),
  TWILIO_API_KEY_SECRET: "key-secret",
  TWILIO_TWIML_APP_SID: "AP" + "3".repeat(32),
  DIALER_CALLER_ID: "(425) 555-0100",
  VOICE_PUBLIC_BASE_URL: "https://crm.example.com/",
});

const lead = {
  id: "l1",
  userId: "u1",
  phone: "206-555-0123",
  phone2: "(509) 555-0199",
  address: "1 Main St, Seattle, WA 98101",
};
// 11:00 in Seattle.
const noon = new Date("2026-12-16T19:00:00Z");

describe("power dialer config", () => {
  it("is configured with every variable, and normalizes the caller ID", () => {
    expect(isDialerConfigured(config)).toBe(true);
    expect(config.callerId).toBe("+14255550100");
    expect(twimlUrl(config)).toBe(
      "https://crm.example.com/api/voice?action=dialer-twiml",
    );
    expect(isDialerConfigured(dialerConfig({}))).toBe(false);
    expect(
      dialerConfig({ TWILIO_API_KEY_SECRET: " key-secret\n" }).apiKeySecret,
    ).toBe("key-secret");
  });
});

describe("evaluateDial", () => {
  const base = { config, lead, userId: "u1", now: noon };

  it("allows the lead's own numbers inside calling hours", () => {
    expect(evaluateDial({ ...base, phone: lead.phone })).toMatchObject({
      ok: true,
      phone: "+12065550123",
      timezone: "America/Los_Angeles",
    });
    expect(evaluateDial({ ...base, phone: lead.phone2 }).ok).toBe(true);
  });

  it("refuses numbers that aren't on the lead", () => {
    const r = evaluateDial({ ...base, phone: "900-555-0000" });
    expect(r.ok).toBe(false);
    expect(r.reasons.join(" ")).toMatch(/isn't on this lead/);
  });

  it("refuses another user's lead, Do Not Call, and bad numbers", () => {
    expect(evaluateDial({ ...base, userId: "u2", phone: lead.phone }).ok).toBe(
      false,
    );
    expect(
      evaluateDial({
        ...base,
        lead: { ...lead, doNotCall: true },
        phone: lead.phone,
      }).reasons,
    ).toContain("The number is on the Do Not Call list.");
    expect(
      evaluateDial({ ...base, phone: lead.phone, dncRecord: { phone: "x" } })
        .ok,
    ).toBe(false);
    expect(evaluateDial({ ...base, phone: "12345" }).ok).toBe(false);
    expect(evaluateDial({ ...base, lead: null, phone: lead.phone }).ok).toBe(
      false,
    );
  });

  it("refuses outside the seller's calling hours", () => {
    // 21:00 in Seattle.
    const late = new Date("2026-12-17T05:00:00Z");
    const r = evaluateDial({ ...base, phone: lead.phone, now: late });
    expect(r.ok).toBe(false);
    expect(r.reasons[0]).toMatch(/Outside calling hours/);
  });
});

describe("county records", () => {
  const list = {
    userId: "u1",
    columns: ["Owner", "Situs State", "Phone 1", "Fax", "Mobile"],
    deletedRows: [3],
  };
  const rows = [
    ["Ann", "Texas", "(214) 555-0100; 469-555-0123", "214-555-0199", ""],
  ];

  it("allows only the record's own phone-column numbers, in its state's hours", () => {
    const record = countyRecordAsLead(list, rows, 0);
    expect(record).toMatchObject({ userId: "u1", address: ", TX" });
    const base = { config, lead: record, userId: "u1", now: noon };
    expect(evaluateDial({ ...base, phone: "4695550123" })).toMatchObject({
      ok: true,
      timezone: "America/Chicago",
    });
    expect(evaluateDial({ ...base, phone: "2145550199" }).reasons).toContain(
      "That number isn't on this lead.",
    );
    expect(
      evaluateDial({ ...base, userId: "u2", phone: "2145550100" }).ok,
    ).toBe(false);
  });

  it("finds no record that was deleted or isn't there", () => {
    expect(countyRecordAsLead(list, rows, 3)).toBeNull();
    expect(countyRecordAsLead(list, rows, 1)).toBeNull();
    expect(countyRecordAsLead(null, rows, 0)).toBeNull();
  });
});

describe("CRM deals", () => {
  const deal = {
    userId: "u1",
    address: "1 Main St",
    city: "Austin",
    state: "TX",
    zipCode: "78701",
    sellerPhone: "",
    agentPhone: "512-555-0199",
    sellerPhones: ["(512) 555-0123"],
  };

  it("allows the numbers the Dashboard shows, in the deal's state's hours", () => {
    const asLead = dealAsLead(deal);
    const base = { config, lead: asLead, userId: "u1", now: noon };
    expect(evaluateDial({ ...base, phone: "5125550199" })).toMatchObject({
      ok: true,
      timezone: "America/Chicago",
    });
    expect(evaluateDial({ ...base, phone: "512-555-0123" }).ok).toBe(true);
    expect(evaluateDial({ ...base, phone: "2065550123" }).reasons).toContain(
      "That number isn't on this lead.",
    );
    expect(
      evaluateDial({ ...base, userId: "u2", phone: "5125550199" }).ok,
    ).toBe(false);
  });

  it("refuses a deal marked Do Not Call, and finds no deal that isn't there", () => {
    const asLead = dealAsLead({ ...deal, doNotCall: true });
    expect(
      evaluateDial({
        config,
        lead: asLead,
        userId: "u1",
        phone: "5125550199",
        now: noon,
      }).reasons,
    ).toContain("The number is on the Do Not Call list.");
    expect(dealAsLead(null)).toBeNull();
  });
});

describe("calling hedge funds", () => {
  const check = (fund) =>
    evaluateDial({
      config,
      lead: hedgeFundAsLead({ phone: "404-555-0123", ...fund }, "u1"),
      userId: "u1",
      phone: "4045550123",
      now: noon,
    });

  it("uses the address's time zone, or the fund's state when it has none", () => {
    expect(check({ address: "Austin, TX (HQ)", states: ["GA"] })).toMatchObject(
      { ok: true, timezone: "America/Chicago" },
    );
    expect(
      check({ address: "", markets: "Atlanta, GA & Southeast", states: ["GA"] })
        .timezone,
    ).toBe("America/New_York");
    expect(check({ address: "Ohio / Midwest", states: ["OH"] }).timezone).toBe(
      "America/New_York",
    );
  });
});

describe("contacts who aren't leads", () => {
  const check = (contact, extra = {}) =>
    evaluateDial({
      config,
      lead: dialContactAsLead(
        contact && { userId: "u1", phone: "+17065636512", ...contact },
      ),
      userId: "u1",
      phone: "706-563-6512",
      now: new Date("2026-06-16T18:00:00Z"),
      ...extra,
    });

  it("dials the saved number only, for the user who saved it", () => {
    expect(check({ address: "123 Cedar St, Butler, GA 31006" })).toMatchObject({
      ok: true,
      timezone: "America/New_York",
    });
    expect(check({ address: "" }, { userId: "u2" }).ok).toBe(false);
    expect(check({ address: "" }, { phone: "2065550123" }).ok).toBe(false);
    expect(check({ address: "" }, { dncRecord: {} }).ok).toBe(false);
    expect(check(null).ok).toBe(false);
  });

  it("uses the contact's state when the address has none", () => {
    expect(check({ address: "", state: "TX" }).timezone).toBe(
      "America/Chicago",
    );
  });
});

describe("TwiML and Twilio requests", () => {
  it("dials the number with the caller ID, or says why not", () => {
    const xml = dialTwiml(config, { ok: true, phone: "+12065550123" });
    expect(xml).toContain('callerId="+14255550100"');
    expect(xml).toContain('answerOnBridge="true"');
    expect(xml).toContain("<Number>+12065550123</Number>");

    const blocked = dialTwiml(config, { ok: false, reasons: ["Nope."] });
    expect(blocked).toContain("Call blocked. Nope.");
    expect(blocked).toContain("<Hangup/>");
    expect(blocked).not.toContain("<Dial");
  });

  it("reads the user from the browser client's identity", () => {
    expect(userIdFromClient("client:crm-abc123")).toBe("abc123");
    expect(userIdFromClient("+12065550123")).toBe("");
    expect(userIdFromClient("client:someone")).toBe("");
  });

  it("parses Twilio's form posts and JSON", () => {
    expect(parseTwilioBody("From=client%3Acrm-u1&leadId=l1")).toEqual({
      From: "client:crm-u1",
      leadId: "l1",
    });
    expect(parseTwilioBody('{"a":1}')).toEqual({ a: 1 });
    expect(parseTwilioBody("", { b: 2 })).toEqual({ b: 2 });
  });

  it("accepts only requests signed by Twilio", () => {
    const params = {
      From: "client:crm-u1",
      leadId: "l1",
      phone: "+12065550123",
    };
    const signature = twilio.getExpectedTwilioSignature(
      "auth-token",
      twimlUrl(config),
      params,
    );
    expect(twilioSignatureValid(config, signature, params)).toBe(true);
    expect(
      twilioSignatureValid(config, signature, {
        ...params,
        phone: "+19005550000",
      }),
    ).toBe(false);
    expect(twilioSignatureValid(config, "", params)).toBe(false);
  });

  it("issues a token that can only place calls through the app", () => {
    const token = dialerToken(config, "u1");
    const payload = JSON.parse(
      Buffer.from(token.split(".")[1], "base64url").toString("utf8"),
    );
    expect(payload.grants.identity).toBe("crm-u1");
    expect(payload.grants.voice.outgoing.application_sid).toBe(
      config.twimlAppSid,
    );
    expect(payload.grants.voice.incoming).toBeUndefined();
    expect(payload.exp - payload.iat).toBe(3600);
  });
});
