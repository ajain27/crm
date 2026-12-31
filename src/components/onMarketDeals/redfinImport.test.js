import { describe, expect, it } from "vitest";
import { importSummary, importTabOf, parseRedfinCsv } from "./redfinImport";

const HEADER =
  "SALE TYPE,SOLD DATE,PROPERTY TYPE,ADDRESS,CITY,STATE OR PROVINCE,ZIP OR POSTAL CODE,PRICE,BEDS,BATHS,LOCATION,SQUARE FEET,LOT SIZE,YEAR BUILT,DAYS ON MARKET,$/SQUARE FEET,HOA/MONTH,STATUS,NEXT OPEN HOUSE START TIME,NEXT OPEN HOUSE END TIME,URL (SEE https://www.redfin.com/buy-a-home/comparative-market-analysis FOR INFO ON PRICING),SOURCE,MLS#,FAVORITE,INTERESTED,LATITUDE,LONGITUDE";
const NOTE =
  '"In accordance with local MLS rules, some MLS listings are not included in the download"';
const row = ({
  type = "Single Family Residential",
  street = "1 Elm St",
  id = "1",
  status = "Active",
  sold = "",
  url = `https://www.redfin.com/MI/Detroit/x/home/${id}`,
}) =>
  `MLS Listing,${sold},${type},${street},Detroit,MI,48209,135900,,2.5,"SUB, LOT 2",4692,7405,1911,97,29,,${status},,,${url},REALCOMP,2026${id},N,Y,42.31,-83.10`;
const csv = (...rows) => [HEADER, NOTE, ...rows].join("\r\n");

describe("parseRedfinCsv", () => {
  it("reads a home's facts, without the sale type or Redfin's note", () => {
    const { listings, skipped } = parseRedfinCsv(
      csv(
        row({
          type: "Multi-Family (2-4 Unit)",
          street: "1441 Livernois Ave",
          id: "98485815",
        }),
      ),
    );
    expect(skipped).toEqual({ land: 0, sold: 0, noAddress: 0 });
    expect(listings).toHaveLength(1);
    expect(listings[0]).toMatchObject({
      id: "redfin-98485815",
      address: "1441 Livernois Ave, Detroit, MI 48209",
      price: 135900,
      beds: null,
      baths: 2.5,
      sqft: 4692,
      lotSqft: 7405,
      yearBuilt: 1911,
      daysOnMarket: 97,
      hoa: null,
      location: "SUB, LOT 2",
      homeType: "MULTI_FAMILY",
      statusText: "Active",
      mls: "202698485815",
      redfinUrl: "https://www.redfin.com/MI/Detroit/x/home/98485815",
      lat: 42.31,
      lng: -83.1,
    });
    expect(JSON.stringify(listings[0])).not.toMatch(/MLS Listing/);
  });

  it("sorts homes into tabs and says what it left out", () => {
    const parsed = parseRedfinCsv(
      csv(
        row({ id: "1" }),
        row({ id: "2", type: "Condo/Co-op" }),
        row({ id: "3", type: "Multi-Family (5+ Unit)" }),
        row({ id: "4", type: "Vacant Land" }),
        row({ id: "5", status: "Sold", sold: "May-1-2026" }),
        row({ id: "6", street: "" }),
        row({ id: "1" }),
      ),
    );
    expect(parsed.listings.map(importTabOf)).toEqual([
      "single",
      "single",
      "multi",
    ]);
    expect(importSummary(parsed, 1)).toBe(
      "Imported 3 homes: 2 single family, 1 multi family. 1 home already here updated. Left out: 1 land, 1 sold, 1 without an address.",
    );
  });

  it("keeps only links to Redfin", () => {
    const { listings } = parseRedfinCsv(
      csv(row({ url: "javascript:alert(1)" })),
    );
    expect(listings[0].redfinUrl).toBeNull();
    expect(listings[0].id).toBe("redfin-1-elm-st-detroit-mi-48209");
  });

  it("refuses other files", () => {
    expect(() => parseRedfinCsv("Name,Phone\nAnn,555")).toThrow(/Redfin file/);
    expect(() => parseRedfinCsv("")).toThrow(/Redfin file/);
  });
});
