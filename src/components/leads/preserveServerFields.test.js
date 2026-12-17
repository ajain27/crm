import { describe, it, expect } from "vitest";
import { preserveAiFields } from "./preserveAiFields";

describe("preserveAiFields", () => {
  const live = {
    id: "L1",
    askingPrice: "$350,000",
    occupant: "Vacant",
    doNotCall: true,
    aiVoice: { leadScore: 87, leadTemperature: "hot" },
    aiFieldSources: {
      askingPrice: { source: "ai_voice" },
      occupant: { source: "ai_voice" },
      aiVoice__property__bedrooms: { source: "ai_voice" },
    },
  };
  it("keeps what the agent wrote while the window was open", () => {
    const stale = {
      id: "L1",
      askingPrice: "$350,000",
      occupant: "Vacant",
      notes: "edited",
    };
    const saved = preserveAiFields(stale, live);
    expect(saved.aiVoice.leadScore).toBe(87);
    expect(saved.doNotCall).toBe(true);
    expect(saved.notes).toBe("edited");
  });
  it("makes a field the person changed theirs", () => {
    const saved = preserveAiFields(
      { ...live, askingPrice: "$300,000", doNotCall: false },
      live,
    );
    expect(saved.doNotCall).toBe(true);
    expect(saved.aiFieldSources.askingPrice).toBeUndefined();
    expect(saved.aiFieldSources.occupant).toBeTruthy();
    expect(saved.aiFieldSources.aiVoice__property__bedrooms).toBeTruthy();
  });
  it("passes through when there's no live lead", () => {
    const u = { id: "new" };
    expect(preserveAiFields(u, undefined)).toBe(u);
  });
});
