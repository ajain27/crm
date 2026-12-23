import { describe, expect, it } from "vitest";
import { museArv } from "./verdictAnswers";

describe("museArv", () => {
  it("uses the ARV Muse sent", () => {
    expect(museArv({ verdict: { arv: "$250K" }, result: "ARV: $1" })).toBe(
      "$250K",
    );
  });

  it.each([
    ["- ARV: $95,000 as it sits", "$95,000"],
    ["**ARV:** ~$95K-$100K", "$95K-$100K"],
    ["ARV (renovated) is around $375–400K", "$375–400K"],
    ["70% of ARV = $70K. ARV: $100K", "$100K"],
    ["70% ARV: $70K", ""],
    ["ARV: $210/sqft", ""],
    ["Asking $185K, no comps", ""],
  ])("reads it from the write-up: %s", (result, arv) => {
    expect(museArv({ result })).toBe(arv);
  });

  it("is blank without an analysis", () => {
    expect(museArv(null)).toBe("");
  });
});
