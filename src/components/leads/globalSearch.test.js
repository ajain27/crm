import { describe, it, expect } from "vitest";
import { matchesQuery, searchCountyRecords, searchLeads } from "./globalSearch";

describe("globalSearch", () => {
  it("matches every word, in any field, ignoring case", () => {
    expect(matchesQuery(["Leah Holben", "Allen Park"], "leah allen")).toBe(
      true,
    );
    expect(matchesQuery(["Leah Holben", "Allen Park"], "leah dearborn")).toBe(
      false,
    );
    expect(matchesQuery(["Leah"], "  ")).toBe(false);
  });

  it("matches phone numbers by their digits", () => {
    expect(matchesQuery(["(313) 682-2695"], "313-682-2695")).toBe(true);
    expect(matchesQuery(["313.682.2695"], "682 2695")).toBe(true);
    expect(matchesQuery(["(313) 682-2695"], "999")).toBe(false);
    expect(matchesQuery(["(313) 682-2695"], "+1 313 682 2695")).toBe(true);
  });

  it("ignores punctuation, so a typed comma still matches", () => {
    const lead = ["Ronald", "Price", "500 Old Hwy 1187, Burleson, TX 76028"];
    expect(matchesQuery(lead, "Price, Ronald")).toBe(true);
    expect(matchesQuery(["1904 N kaufman st houston tx"], "Houston, TX")).toBe(
      true,
    );
    expect(matchesQuery(lead, "Burleson, TX 76028")).toBe(true);
  });

  it("matches a state by its name or its code", () => {
    expect(
      matchesQuery(["1904 N kaufman st houston tx"], "houston texas"),
    ).toBe(true);
    expect(matchesQuery(["4710 125th St", "Lubbock", "Texas"], "TX")).toBe(
      true,
    );
    expect(matchesQuery(["12 Elm St, Durham, North Carolina"], "nc")).toBe(
      true,
    );
    expect(
      matchesQuery(["113 W Cornwallis Rd, Durham, NC 27707"], "north carolina"),
    ).toBe(true);
    expect(matchesQuery(["1 Main St, Austin, TX"], "florida")).toBe(false);
    // "in" in a note isn't Indiana.
    expect(matchesQuery(["She lives in it, wants to sell"], "indiana")).toBe(
      false,
    );
  });

  it("matches street words written out or abbreviated", () => {
    expect(
      matchesQuery(["1904 N kaufman st houston tx"], "Kaufman Street"),
    ).toBe(true);
    expect(matchesQuery(["1904 N kaufman st"], "north kaufman")).toBe(true);
    expect(matchesQuery(["500 Old Highway 1187"], "old hwy")).toBe(true);
    // Only in addresses: a note's "s" isn't "south".
    expect(matchesQuery(["the seller's son"], "south")).toBe(false);
  });

  it("finds leads with the tab each one is on", () => {
    const results = searchLeads(
      [
        { id: "1", source: "PPL", firstName: "Ann", address: "1 Main St" },
        { id: "2", leadType: "commercial", name: "Ann's Plaza" },
        { id: "3", source: "Cold Call", firstName: "Bob" },
      ],
      "ann",
    );
    expect(results.map((r) => [r.lead.id, r.group])).toEqual([
      ["1", "ppl"],
      ["2", "commercial"],
    ]);
  });

  it("finds county records in any column, skipping deleted ones", () => {
    const list = {
      id: "i1",
      name: "MI_TAX",
      columns: ["Owner", "Address", "City", "Phone"],
      rows: [
        ["LEAH HOLBEN", "19026 PHILOMENE", "ALLEN PARK", "(313) 682-2695"],
        ["LEAH GONE", "1 X ST", "ALLEN PARK", ""],
      ],
      deletedRows: [1],
    };
    expect(searchCountyRecords([list], "allen park")).toEqual([
      {
        key: "county-i1-0",
        group: "county",
        importId: "i1",
        rowIndex: 0,
        listName: "MI_TAX",
        name: "LEAH HOLBEN",
        address: "19026 PHILOMENE, ALLEN PARK",
        phones: ["(313) 682-2695"],
      },
    ]);
  });
});
