import { describe, it, expect } from "vitest";
import { preserveServerFields } from "./preserveServerFields";

describe("preserveServerFields", () => {
  it("keeps the live Do Not Call flag, whatever the window saves", () => {
    const live = { id: "L1", doNotCall: true, doNotCallAt: "2026-12-01" };
    const saved = preserveServerFields(
      { id: "L1", notes: "edited", doNotCall: false },
      live,
    );
    expect(saved).toEqual({
      id: "L1",
      notes: "edited",
      doNotCall: true,
      doNotCallAt: "2026-12-01",
    });
  });
  it("doesn't add the flag when the lead has none", () => {
    expect(
      preserveServerFields({ id: "L1", doNotCall: true }, { id: "L1" }),
    ).toEqual({ id: "L1" });
  });
  it("passes through when there's no live lead", () => {
    const u = { id: "new" };
    expect(preserveServerFields(u, undefined)).toBe(u);
  });
  it("keeps live Power Dialer call fields and notes when another tab saved a call", () => {
    const loaded = { id: "L1", callCount: 0, notes: "" };
    const live = {
      id: "L1",
      callCount: 1,
      lastCalledAt: "2026-12-30T19:00:00.000Z",
      lastCallOutcome: "talked",
      phoneResults: { 3135550100: "talked" },
      notes: "Call 1 (12/30/2026): Wants $150k",
    };
    const updated = {
      id: "L1",
      callCount: 0,
      notes: "",
      arv: "200000",
    };
    expect(preserveServerFields(updated, live, loaded)).toEqual({
      id: "L1",
      callCount: 1,
      lastCalledAt: "2026-12-30T19:00:00.000Z",
      lastCallOutcome: "talked",
      phoneResults: { 3135550100: "talked" },
      notes: "Call 1 (12/30/2026): Wants $150k",
      arv: "200000",
    });
  });
  it("keeps edited notes when the user changed them in the modal", () => {
    const loaded = { id: "L1", notes: "Old note" };
    const live = { id: "L1", notes: "Old note\n\nCall 1: talked" };
    const updated = { id: "L1", notes: "My new edited note" };
    expect(preserveServerFields(updated, live, loaded).notes).toBe(
      "My new edited note",
    );
  });
  it("keeps an ARV saved while the window was open, unless one was typed", () => {
    const loaded = { id: "L1", arv: "$90,000" };
    const live = { id: "L1", arv: "$120,000" };
    expect(preserveServerFields({ ...loaded }, live, loaded).arv).toBe(
      "$120,000",
    );
    expect(
      preserveServerFields({ id: "L1", arv: "$99,000" }, live, loaded).arv,
    ).toBe("$99,000");
  });
});
