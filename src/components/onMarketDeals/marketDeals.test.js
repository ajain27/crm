import { describe, it, expect } from "vitest";
import { matchesSearch, uniqueListings } from "./marketDeals";

describe("uniqueListings", () => {
  it("shows a home two city searches both found once, with both keywords", () => {
    const home = { id: "z1", street: "1621 NE 7th St", keywords: ["fixer"] };
    const sameHome = { ...home, keywords: ["fixer", "as is"] };
    const neighbor = {
      id: "z2",
      street: "1617 NE 7th St",
      keywords: ["fixer"],
    };
    expect(uniqueListings([home, neighbor, sameHome])).toEqual([
      { ...home, keywords: ["fixer", "as is"] },
      neighbor,
    ]);
  });
});

describe("matchesSearch", () => {
  const l = {
    address: "372 W Columbia Ave, Pontiac, MI 48340",
    street: "372 W Columbia Ave",
    city: "Pontiac",
    state: "MI",
    zip: "48340",
    mls: "61042055",
    price: 112000,
    keywords: ['"as is"', "investor"],
  };

  it("matches everything when the box is empty", () => {
    expect(matchesSearch(l, "")).toBe(true);
    expect(matchesSearch(l, "   ")).toBe(true);
  });

  it("matches the address, city, ZIP, MLS# and keywords, ignoring case", () => {
    expect(matchesSearch(l, "columbia")).toBe(true);
    expect(matchesSearch(l, "PONTIAC")).toBe(true);
    expect(matchesSearch(l, "48340")).toBe(true);
    expect(matchesSearch(l, "61042055")).toBe(true);
    expect(matchesSearch(l, "as is")).toBe(true);
  });

  it("needs every word to match", () => {
    expect(matchesSearch(l, "columbia pontiac")).toBe(true);
    expect(matchesSearch(l, "columbia detroit")).toBe(false);
  });

  it("matches the agent, their phone however it's typed, and the notes", () => {
    const home = {
      ...l,
      sqft: 1532,
      searchDetails: {
        contacts: [
          {
            name: "Alan Davidov",
            phone: "+1 (734) 555-0100",
            email: "a@x.com",
          },
        ],
        text: "Roof is 5 years old",
      },
    };
    for (const typed of [
      "734",
      "734-555",
      "(734) 555-0100",
      "7345550100",
      "1 734 555 0100",
      "davidov",
      "a@x.com",
      "roof",
      "alan 734",
      "1,532",
    ]) {
      expect(matchesSearch(home, typed), typed).toBe(true);
    }
    expect(matchesSearch(home, "248-555")).toBe(false);
    expect(matchesSearch(home, "153")).toBe(false);
    expect(matchesSearch(l, "734")).toBe(false);
  });

  it("matches a price typed with or without $ and commas", () => {
    expect(matchesSearch(l, "112000")).toBe(true);
    expect(matchesSearch(l, "$112,000")).toBe(true);
  });
});
