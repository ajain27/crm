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
});
