import { describe, it, expect } from "vitest";
import {
  attemptsNote,
  buildDialQueue,
  callNoteLine,
  dialOne,
  dialableNumbers,
  numbersToDial,
  leadOutcome,
} from "./dialerQueue";

describe("dialableNumbers", () => {
  it("lists the lead's valid numbers once, primary first", () => {
    expect(
      dialableNumbers({ phone: "206-555-0123", phone2: "(206) 555-0123" }),
    ).toEqual(["+12065550123"]);
    expect(dialableNumbers({ phone: "123", phone2: "509 555 0199" })).toEqual([
      "+15095550199",
    ]);
    expect(
      dialableNumbers({ phone: "206-555-0123", phones: ["425 555 0111"] }),
    ).toEqual(["+12065550123", "+14255550111"]);
  });
});

describe("buildDialQueue", () => {
  it("leaves out Do Not Call, missing numbers and repeated numbers", () => {
    const { queue, noPhone, doNotCall } = buildDialQueue([
      { id: "a", phone: "206-555-0123" },
      { id: "b", phone: "206-555-0123" },
      { id: "c", phone: "" },
      { id: "d", phone: "509-555-0199", doNotCall: true },
      { id: "e", phone: "", phone2: "425-555-0111" },
    ]);
    expect(queue.map((l) => l.id)).toEqual(["a", "e"]);
    expect(noPhone).toBe(1);
    expect(doNotCall).toBe(1);
  });
});

describe("callNoteLine", () => {
  const now = new Date(2026, 11, 16);
  it("records the call number, date, outcome and notes", () => {
    expect(
      callNoteLine({
        count: 2,
        outcome: "talked",
        notes: " wants $150k ",
        now,
      }),
    ).toBe("Call 2 (12/16/2026): wants $150k");
    expect(callNoteLine({ count: 1, outcome: "talked", now })).toBe(
      "Call 1 (12/16/2026): Talked",
    );
    expect(callNoteLine({ count: 1, outcome: "crm", now })).toBe(
      "Call 1 (12/16/2026): Good lead",
    );
    expect(
      callNoteLine({ count: 1, outcome: "callback", notes: "Monday", now }),
    ).toBe("Call 1 (12/16/2026): Call back: Monday");
    expect(callNoteLine({ count: 1, outcome: "no_answer", now })).toBe(
      "Call 1 (12/16/2026): No answer",
    );
  });
});

describe("a lead called on several numbers", () => {
  const as = (...outcomes) =>
    leadOutcome(outcomes.map((outcome) => ({ outcome })));

  it("goes by the conversation, and is bad only when every number was", () => {
    expect(as("wrong_number", "talked")).toBe("talked");
    expect(as("no_answer", "dnc")).toBe("dnc");
    expect(as("wrong_number", "no_answer")).toBe("no_answer");
    expect(as("no_answer", "voicemail", "bad")).toBe("voicemail");
    expect(as("wrong_number", "failed", "wrong_number")).toBe("wrong_number");
    expect(as("wrong_number", "bad")).toBe("bad");
  });

  it("notes how each number went", () => {
    expect(
      attemptsNote([
        { phone: "+12065550123", outcome: "wrong_number", notes: "" },
        { phone: "+12065550177", outcome: "talked", notes: "wants $150k" },
      ]),
    ).toBe("(206) 555-0123 wrong number; (206) 555-0177 talked: wants $150k");
  });
});

describe("dialOne", () => {
  const lead = { id: "a", phone: "206-555-0123", phone2: "509-555-0199" };

  it("starts with the number clicked, then the lead's others", () => {
    const { queue } = dialOne(lead, "509-555-0199");
    expect(numbersToDial(queue[0], lead)).toEqual([
      "+15095550199",
      "+12065550123",
    ]);
    expect(numbersToDial(dialOne(lead).queue[0], lead)[0]).toBe("+12065550123");
  });

  it("never calls a different number than the one clicked, or Do Not Call", () => {
    expect(dialOne(lead, "303-555-0100").problem).toMatch(/can't be dialed/);
    expect(dialOne({ ...lead, doNotCall: true }).problem).toMatch(/Do Not/);
  });
});
