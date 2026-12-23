import { describe, it, expect, vi, afterEach } from "vitest";
import { compsToText, copyComps } from "./compsCopy";

const comps = {
  date: "11/19/2026",
  arv: 220958,
  rent: 1500,
  estimates: { average: 155000, zestimate: 187900, redfinEstimate: 122798 },
  subject: {
    address: "1181 Windsor St SW, Atlanta, GA 30310, USA",
    beds: 2,
    baths: 1,
    sqft: 1047,
    lotSqft: 6899,
    yearBuilt: 1930,
  },
  comps: [
    {
      address: "481 Erin Ave SW, Atlanta, GA 30310",
      price: 230000,
      soldDate: "2026-09-30",
      beds: 2,
      baths: 1,
      sqft: 1209,
      lotSqft: 8820,
      yearBuilt: 1940,
      distance: 0.34,
      url: "https://example.com/481",
    },
    {
      address: "413 Hillside Dr SW, Atlanta, GA 30310",
      price: 150000,
      beds: 3,
      baths: 1,
      yearBuilt: 1940,
      distance: 0.39,
      condition: "renovated",
    },
  ],
};

describe("compsToText", () => {
  it("writes a report: the subject, then a numbered block per comp", () => {
    expect(compsToText(comps, {})).toBe(
      `# Comparable Sales (Comps) – 1181 Windsor St SW, Atlanta, GA 30310

**Subject Property**
- Bedrooms/Bathrooms: 2 BD / 1 BA
- Living Area: 1,047 sq ft
- Lot Size: 6,899 sq ft
- Year Built: 1930
- Estimated ARV: $220,958
- Zestimate: $187,900
- Redfin Estimate: $122,798
- Median Price per Sq Ft: $190
- Rent Estimate: $1,500/mo

---

## Comparable Properties

**1. 481 Erin Ave SW, Atlanta, GA 30310**${"  "}
Distance: 0.34 miles

- Sold Price: $230,000
- Sold Date: 09/30/2026
- Price per Sq Ft: $190
- Bedrooms/Bathrooms: 2 BD / 1 BA
- Living Area: 1,209 sq ft
- Lot Size: 8,820 sq ft
- Year Built: 1940

Listing: https://example.com/481

**2. 413 Hillside Dr SW, Atlanta, GA 30310**${"  "}
Distance: 0.39 miles | Renovated

- Sold Price: $150,000
- Bedrooms/Bathrooms: 3 BD / 1 BA
- Year Built: 1940

---

**Comps Report Date:** November 19, 2026`,
    );
  });

  it("writes how a comp differs in words, and names the listing site", () => {
    const text = (differs) =>
      compsToText(
        {
          comps: [
            {
              address: "1 A St",
              differs,
              url: "https://www.redfin.com/TX/home/1",
            },
          ],
        },
        {},
      );
    expect(
      text("0.64 mi away · sold 4 months ago · built 2016 · lot 56% smaller"),
    ).toContain(
      "- Comp Notes: Outside comp criteria — 0.64 miles away, sold approximately 4 months ago, built in 2016, and lot is 56% smaller.",
    );
    expect(text("40% smaller · lot 84% smaller")).toContain(
      "— living area is 40% smaller and lot is 84% smaller.",
    );
    expect(text("+1 bed · −0.5 bath · year built unknown")).toContain(
      "— 1 more bedroom, 0.5 fewer bathrooms, and year built unknown.",
    );
    expect(text(null)).not.toContain("Comp Notes");
    expect(text(null)).toContain("Redfin: https://www.redfin.com/TX/home/1");
  });

  it("uses the lead's own ARV when one is set", () => {
    expect(compsToText(comps, { arv: "$250,000" })).toContain(
      "Estimated ARV: $250,000",
    );
  });

  it("says so when there are no comps", () => {
    expect(compsToText({ ...comps, comps: [] }, {})).toContain(
      "No homes sold nearby.",
    );
  });
});

describe("copyComps", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("copies the comps as plain text, never a table", async () => {
    const writeText = vi.fn().mockResolvedValue();
    const write = vi.fn().mockResolvedValue();
    vi.stubGlobal("ClipboardItem", function ClipboardItem() {});
    vi.stubGlobal("navigator", { clipboard: { writeText, write } });
    await copyComps(comps, {});
    expect(writeText).toHaveBeenCalledWith(compsToText(comps, {}));
    expect(write).not.toHaveBeenCalled();
  });
});
