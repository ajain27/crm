import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import AnalysisPill from "./AnalysisPill";
import { AnalysisContext } from "./analysisContext";
import { analysisStatuses } from "./analysisStatuses";

const asked = (recordId, status, day) => ({
  recordId,
  status,
  requestedAt: `2027-01-0${day}T10:00:00Z`,
});

describe("the analysis pill", () => {
  const statuses = analysisStatuses([
    asked("old", "done", 1),
    asked("again", "in-progress", 2),
    asked("again", "done", 1),
    asked("failedAfter", "done", 1),
    asked("failedAfter", "failed", 2),
    asked("failed", "failed", 1),
    asked("cancelled", "cancelled", 1),
    asked("new", "pending", 1),
    asked("listing:77", "done", 1),
  ]);
  const pill = (...records) =>
    render(
      <AnalysisContext.Provider value={statuses}>
        <AnalysisPill records={records} />
      </AnalysisContext.Provider>,
    ).container.textContent;

  it("says what's being analyzed and what has been", () => {
    expect(pill({ id: "new" })).toBe("Analyzing…");
    expect(pill({ id: "again" })).toBe("Analyzing…");
    expect(pill({ id: "old" })).toBe("Analyzed");
    expect(pill({ id: "failedAfter" })).toBe("Analyzed");
    for (const id of ["failed", "cancelled", "never"]) {
      expect(pill({ id })).toBe("");
    }
  });

  it("counts an analysis from before it became a deal, and a seller's other properties", () => {
    expect(pill({ id: "d1", listingId: "77" })).toBe("Analyzed");
    expect(pill({ id: "d2", fromLead: { id: "old" } })).toBe("Analyzed");
    expect(pill({ id: "old" }, { id: "never" })).toBe("Analyzed 1 of 2");
    expect(pill({ id: "old" }, { id: "new" })).toBe("Analyzing…");
  });

  it("is waiting again while the buyer report is redone", () => {
    const redo = analysisStatuses([
      asked("old", "done", 1),
      asked("buyer:12 oak st detroit mi 48227", "pending", 2),
    ]);
    const record = {
      id: "old",
      address: "12 Oak St",
      city: "Detroit",
      state: "MI",
      zipCode: "48227",
    };
    const text = (records) =>
      render(
        <AnalysisContext.Provider value={redo}>
          <AnalysisPill records={records} />
        </AnalysisContext.Provider>,
      ).container.textContent;
    expect(text([record])).toBe("Analyzing…");
    expect(text([{ ...record, address: "14 Oak St" }])).toBe("Analyzed");
  });
});
