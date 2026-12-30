import { describe, expect, it } from "vitest";
import { museArv } from "./verdictAnswers";
import { museArvNumber } from "../../utils/museArvShared";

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

describe("museArvNumber", () => {
  it.each([
    ["$250K", 250000],
    ["~$1.2M", 1200000],
    ["$95K-$100K", 95000],
    ["$95–100K", 95000],
    ["$95,000 to $100,000", 95000],
    ["$250,000 (as-is $180K)", 250000],
    ["250000", 250000],
    ["$210/sqft, so $250K", 250000],
    ["$210/sqft", null],
    ["Unknown", null],
    ["", null],
  ])("%s", (arv, expected) => {
    expect(museArvNumber({ verdict: { arv } })).toBe(expected);
  });
});
