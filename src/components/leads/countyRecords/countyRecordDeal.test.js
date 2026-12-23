import { describe, it, expect } from "vitest";
import {
  buildDealFromCountyRecord,
  displayColumnOrder,
  countyRecordFields,
  countyRecordPropertyKey,
  isAmountDueColumn,
  propertyKey,
} from "./countyRecordDeal";

const columns = [
  "Parcel ID",
  "Owner Name",
  "Mailing Address",
  "Mailing City",
  "Situs Address",
  "Situs City",
  "Situs State",
  "Situs Zip",
  "Owner Phone",
  "Assessed Value",
];
const row = [
  "123-45",
  "Jane Q Doe",
  "PO Box 9",
  "Nashville",
  "164 Auburn St",
  "Russellville",
  "AL",
  "35654",
  "256-555-0100",
  "$90,000",
];

describe("countyRecordDeal", () => {
  it("finds the property (not mailing) address, owner and phone", () => {
    expect(countyRecordFields(columns, row)).toEqual({
      address: "164 Auburn St, Russellville, AL 35654",
      ownerName: "Jane Q Doe",
      firstName: "",
      lastName: "",
      phone: "256-555-0100",
      phones: ["256-555-0100"],
    });
  });

  it("uses a single full-address column and separate owner name columns", () => {
    expect(
      countyRecordFields(
        ["Property Address", "Owner First Name", "Owner Last Name"],
        ["9 Elm St, Austin, TX 78701", "Sam", "Seller"],
      ),
    ).toMatchObject({
      address: "9 Elm St, Austin, TX 78701",
      ownerName: "Sam Seller",
      firstName: "Sam",
      lastName: "Seller",
    });
  });

  it("reads headers written with underscores", () => {
    const list = [
      "OWNER_CITY",
      "FIRST_NAME",
      "LAST_NAME",
      "ADDRESS",
      "CITY",
      "STATE",
      "ZIP",
      "PHONE",
    ];
    const record = [
      "Troy",
      "James",
      "Barrett",
      "1824 Roslyn Rd",
      "Grosse Pointe",
      "MI",
      "48236",
      "313-555-0100",
    ];
    expect(countyRecordFields(list, record)).toMatchObject({
      address: "1824 Roslyn Rd, Grosse Pointe, MI 48236",
      ownerName: "James Barrett",
      firstName: "James",
      lastName: "Barrett",
    });
    expect(
      buildDealFromCountyRecord({
        columns: list,
        row: record,
        fileName: "probate.csv",
        userId: "u1",
      }),
    ).toMatchObject({ sellerFirstName: "James", sellerLastName: "Barrett" });
    expect(isAmountDueColumn("AMOUNT_DUE")).toBe(true);
  });

  it("builds a CRM deal with the whole record in its notes", () => {
    const deal = buildDealFromCountyRecord({
      columns,
      row,
      fileName: "lawrence.csv",
      userId: "u1",
    });
    expect(deal).toMatchObject({
      userId: "u1",
      address: "164 Auburn St",
      city: "Russellville",
      state: "AL",
      zipCode: "35654",
      sellerFirstName: "Jane",
      sellerLastName: "Q Doe",
      sellerPhone: "256-555-0100",
      source: "County Records",
    });
    expect(deal.notes).toContain("County record (lawrence.csv):");
    expect(deal.notes).toContain("Assessed Value: $90,000");
    expect(deal.notes).toContain("Mailing Address: PO Box 9");
  });

  it("returns null without a property address", () => {
    expect(
      buildDealFromCountyRecord({
        columns: ["Owner Name", "Mailing Address"],
        row: ["Jane", "PO Box 9"],
        fileName: "x.csv",
        userId: "u1",
      }),
    ).toBeNull();
  });

  it("matches a record to an existing deal by street and city", () => {
    expect(countyRecordPropertyKey(columns, row)).toBe(
      propertyKey({ address: "164 AUBURN ST.", city: "russellville" }),
    );
  });

  it("recognizes amount-due columns", () => {
    [
      "Amount Due",
      "AMOUNT DUE",
      "Total Due",
      "Balance Due",
      "Taxes Due",
      "Tax Owed",
      "Due Amount",
      "Delinquent Amount",
      "Delinquent Taxes",
    ].forEach((c) => expect(isAmountDueColumn(c)).toBe(true));
    ["Due Date", "Assessed Value", "Amount", "Tax Year"].forEach((c) =>
      expect(isAmountDueColumn(c)).toBe(false),
    );
  });

  it("finds every phone number and puts the extra ones on the deal", () => {
    const columns = ["Owner", "Address", "City", "Phone", "Phone 2"];
    const row = [
      "Charles Stan",
      "17090 Sherborne",
      "Allen Park",
      "(313) 274-5192; (727) 785-9729",
      "313-274-5192",
    ];
    expect(countyRecordFields(columns, row).phones).toEqual([
      "(313) 274-5192",
      "(727) 785-9729",
    ]);
    const deal = buildDealFromCountyRecord({
      columns,
      row,
      fileName: "wayne.csv",
      userId: "u1",
    });
    expect(deal.sellerPhone).toBe("(313) 274-5192");
    expect(deal.sellerPhones).toEqual(["(727) 785-9729"]);
  });

  it("shows phone columns right after the ZIP code", () => {
    const columns = [
      "Owner",
      "Address",
      "Zip Code",
      "State",
      "Phone",
      "Phone 2",
    ];
    expect(displayColumnOrder(columns)).toEqual([0, 1, 2, 4, 5, 3]);
    expect(displayColumnOrder(["Owner", "Phone"])).toEqual([0, 1]);
  });
});
