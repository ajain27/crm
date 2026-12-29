import { describe, expect, it } from "vitest";
import { museRecordIds } from "./museRecordIds";

describe("museRecordIds", () => {
  const listingUrl = "https://www.zillow.com/homedetails/1-Oak-St/123_zpid/";

  it("adds the listing a deal came from", () => {
    expect(museRecordIds({ id: "d1", listingId: "9" })).toEqual([
      "d1",
      "listing:9",
    ]);
  });

  it("reads it from the Zillow link of deals added before it was kept", () => {
    expect(
      museRecordIds({ id: "d1", source: "On Market Deals", listingUrl }),
    ).toEqual(["d1", "listing:123"]);
  });

  it("adds the lead a deal was made from", () => {
    expect(museRecordIds({ id: "d1", fromLead: { id: "l1" } })).toEqual([
      "d1",
      "l1",
    ]);
  });

  it("is only the record's own id otherwise", () => {
    expect(museRecordIds({ id: "d1", listingUrl })).toEqual(["d1"]);
    expect(museRecordIds(null)).toEqual([]);
  });
});
