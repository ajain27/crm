import { describe, it, expect, vi } from "vitest";
import {
  isStopMessage,
  normalizeSmsPhones,
  smsThreadKey,
} from "../utils/smsShared";
import { recordIncomingSms, sendSmsMessage } from "../../api/_lib/voice/sms";

describe("smsShared", () => {
  it("normalizes US phone numbers to a 10-digit threadKey", () => {
    expect(smsThreadKey("+1 (313) 555-0199")).toBe("3135550199");
    expect(smsThreadKey("313-555-0199")).toBe("3135550199");
    expect(smsThreadKey("13135550199")).toBe("3135550199");
    expect(smsThreadKey("")).toBe("");
  });

  it("deduplicates phone options by threadKey", () => {
    expect(
      normalizeSmsPhones(["(313) 555-0199", "+13135550199", "206-555-0100"]),
    ).toEqual([
      { key: "3135550199", number: "(313) 555-0199" },
      { key: "2065550100", number: "206-555-0100" },
    ]);
  });

  it("detects STOP opt-out keywords case-insensitively", () => {
    expect(isStopMessage("STOP")).toBe(true);
    expect(isStopMessage("stop.")).toBe(true);
    expect(isStopMessage("Unsubscribe!")).toBe(true);
    expect(isStopMessage("Please stop calling me later")).toBe(false);
  });
});

describe("sms server helpers", () => {
  it("blocks sending to a number on the Do Not Call list", async () => {
    const db = {
      collection: (name) => ({
        doc: () => ({
          get: async () =>
            name === "doNotCall"
              ? { exists: true, data: () => ({}) }
              : { exists: false },
        }),
      }),
    };
    const res = await sendSmsMessage(
      db,
      { accountSid: "AC123", authToken: "tok", from: "+12184007188" },
      { userId: "u1", to: "(313) 555-0199", body: "Hello" },
    );
    expect(res.ok).toBe(false);
    expect(res.status).toBe(403);
    expect(res.error).toMatch(/Do Not Call/i);
  });

  it("records incoming SMS and adds STOP replies to doNotCall", async () => {
    const sets = [];
    const db = {
      collection: (name) => ({
        doc: (id) => ({
          id: id || "auto-id",
          set: async (data) => sets.push({ name, id, data }),
        }),
      }),
    };
    const saved = await recordIncomingSms(db, {
      From: "+13135550199",
      To: "+12184007188",
      Body: "STOP",
      MessageSid: "SM123",
    });

    expect(saved.direction).toBe("inbound");
    expect(saved.threadKey).toBe("3135550199");
    expect(sets.some((s) => s.name === "doNotCall")).toBe(true);
    expect(sets.some((s) => s.name === "smsMessages" && s.id === "SM123")).toBe(
      true,
    );
  });
});
