import { describe, it, expect } from "vitest";
import {
  TARGET_STATE_CODES,
  buildPublicRecordId,
  buildSkipTraceUrls,
  classifyDistressCategories,
  formatUsPhone,
  getIsoWeekKey,
  isApartmentRecord,
  isRecordNewThisWeek,
  parsePublicRecordDialId,
  publicRecordDialId,
  publicRecordPhones,
  parseSkipTraceText,
} from "../utils/publicRecordsShared";
import { publicRecordAsLead } from "../../api/_lib/voice/dialer";
import {
  normalizeGovernmentRow,
  mergePublicRecords,
} from "../../api/_lib/publicRecords/fetcher";
import { filterAndSortPublicRecords } from "../components/publicRecords/publicRecordsHelpers";
import { isChallengeResponse } from "../../api/_lib/publicRecords/skipTrace";

describe("publicRecordsShared", () => {
  it("targets the 5 requested states", () => {
    expect(TARGET_STATE_CODES).toEqual(["MI", "GA", "OH", "OK", "WA"]);
  });

  it("builds deterministic IDs across minor street suffix variations", () => {
    const a = buildPublicRecordId({
      state: "MI",
      street: "1234 Oak Street",
      city: "Detroit",
    });
    const b = buildPublicRecordId({
      state: "MI",
      street: "1234 Oak St.",
      city: "Detroit",
    });
    expect(a).toBe(b);
    expect(a.startsWith("MI_")).toBe(true);
  });

  it("classifies tax delinquent, probate, vacant, and distressed categories", () => {
    expect(
      classifyDistressCategories({
        defaultCategory: "distressed",
        text: "Estate of John Smith - Delinquent Tax Lien on Vacant House",
        amountDue: 4200,
      }).categories,
    ).toEqual(
      expect.arrayContaining([
        "probate",
        "tax_delinquent",
        "vacant",
        "distressed",
      ]),
    );
  });

  it("builds TruePeopleSearch and FastPeopleSearch lookup URLs", () => {
    const urls = buildSkipTraceUrls({
      ownerName: "Jane Doe",
      street: "456 Maple Ave",
      city: "Seattle",
      state: "WA",
      zip: "98101",
    });
    expect(urls.truePeopleAddress).toContain(
      "truepeoplesearch.com/resultaddress",
    );
    expect(urls.truePeopleAddress).toContain("456%20Maple%20Ave");
    expect(urls.truePeopleName).toContain(
      "truepeoplesearch.com/results?name=Jane%20Doe",
    );
    expect(urls.fastPeopleAddress).toBe(
      "https://www.fastpeoplesearch.com/address/456-maple-ave_seattle-wa",
    );
    expect(urls.fastPeopleName).toBe(
      "https://www.fastpeoplesearch.com/name/jane-doe_seattle-wa",
    );
    expect(urls.usPhoneBookAddress).toContain("usphonebook.com/address");
    expect(urls.cyberBackgroundAddress).toContain(
      "cyberbackgroundchecks.com/address",
    );
  });

  it("parses pasted TruePeopleSearch / FastPeopleSearch profile text", () => {
    const sample = `
      Robert Miller, Age 64
      Current Address
      789 Elm St, Detroit, MI 48201
      Phone Numbers
      (313) 555-0142 - Wireless
      313-555-0199 - Landline
      Email Addresses
      robert.miller@gmail.com
      support@truepeoplesearch.com
    `;
    const parsed = parseSkipTraceText(sample);
    expect(parsed.ownerName).toBe("Robert Miller");
    expect(parsed.mailingAddress).toBe("789 Elm St, Detroit, MI 48201");
    expect(parsed.phones).toEqual([
      { number: "(313) 555-0142", type: "Wireless" },
      { number: "(313) 555-0199", type: "Landline" },
    ]);
    expect(parsed.emails).toEqual(["robert.miller@gmail.com"]);
  });

  it("formats US phone numbers and tracks ISO weekly freshness", () => {
    expect(formatUsPhone("1-404-555-0188")).toBe("(404) 555-0188");
    const now = new Date("2026-12-27T12:00:00Z");
    const week = getIsoWeekKey(now);
    expect(week).toMatch(/^2026-W\d{2}$/);
    expect(isRecordNewThisWeek({ pullWeek: week }, now)).toBe(true);
    expect(
      isRecordNewThisWeek(
        { pullWeek: "2026-W01", firstSeenAt: "2026-01-05T00:00:00Z" },
        now,
      ),
    ).toBe(false);
  });
});

describe("government data fetcher & skipTrace challenge detection", () => {
  it("normalizes Socrata and ArcGIS rows into unified PublicRecord objects", () => {
    const seattleRow = normalizeGovernmentRow(
      {
        recordnum: "1058291-VI",
        recordtypedesc: "Vacant Building",
        description: "Unsecured vacant house with broken windows",
        originaladdress1: "2100 E Madison St",
        originalcity: "Seattle",
        originalzip: "98112",
        opendate: "2026-12-20T00:00:00.000",
        statuscurrent: "Active",
      },
      {
        state: "WA",
        county: "King",
        category: "vacant",
        sourceName: "Seattle Vacant Buildings",
        pulledAt: "2026-12-27T12:00:00Z",
      },
    );

    expect(seattleRow).toBeTruthy();
    expect(seattleRow.state).toBe("WA");
    expect(seattleRow.address).toContain("2100 E Madison St");
    expect(seattleRow.categories).toContain("vacant");
    expect(seattleRow.filedDate).toBe("2026-12-20");
  });

  it("merges duplicate properties from multiple feeds and combines categories", () => {
    const r1 = normalizeGovernmentRow(
      { address: "100 Main St", city: "Cincinnati", status: "Vacant" },
      { state: "OH", category: "vacant", sourceName: "Vacant Registry" },
    );
    const r2 = normalizeGovernmentRow(
      {
        address: "100 Main Street",
        city: "Cincinnati",
        owner_name: "Estate of Alice Brown",
        amount_due: "5400",
      },
      { state: "OH", category: "tax_delinquent", sourceName: "Delinquent Tax" },
    );

    const merged = mergePublicRecords([r1, r2]);
    expect(merged).toHaveLength(1);
    expect(merged[0].ownerName).toBe("Estate of Alice Brown");
    expect(merged[0].amountDue).toBe(5400);
    expect(merged[0].categories).toEqual(
      expect.arrayContaining(["vacant", "tax_delinquent", "probate"]),
    );
  });

  it("detects Cloudflare / CAPTCHA challenges cleanly", () => {
    expect(isChallengeResponse(403, "")).toBe(true);
    expect(
      isChallengeResponse(
        200,
        "<html><div class='cf-turnstile'>Verify you are human</div></html>",
      ),
    ).toBe(true);
    expect(
      isChallengeResponse(
        200,
        "<html><body>John Doe (313) 555-0100</body></html>",
      ),
    ).toBe(false);
  });

  it("maps public records cleanly for the server-side power dialer", () => {
    expect(parsePublicRecordDialId(publicRecordDialId("MI_abc"))).toBe(
      "MI_abc",
    );
    expect(parsePublicRecordDialId("deal:123")).toBeNull();

    const phones = publicRecordPhones({
      skipTrace: {
        phones: [
          { number: "(313) 555-0100", type: "Wireless" },
          "313-555-0100",
          "1-313-555-0200",
        ],
      },
    });
    expect(phones).toEqual(["(313) 555-0100", "(313) 555-0200"]);

    const dialLead = publicRecordAsLead(
      {
        address: "123 Main St, Detroit, MI 48201",
        skipTrace: { phones: [{ number: "(313) 555-0100" }] },
        doNotCall: false,
      },
      "user-1",
    );
    expect(dialLead).toEqual({
      userId: "user-1",
      phones: ["(313) 555-0100"],
      address: "123 Main St, Detroit, MI 48201",
      doNotCall: false,
    });
  });

  it("uses the property's city, not a short code or the owner's city", () => {
    const cityOf = (attrs, meta) => normalizeGovernmentRow(attrs, meta).city;
    const cincinnati = {
      state: "OH",
      city: "Cincinnati",
      sourceName: "City of Cincinnati Code Enforcement Violations",
    };
    const cities = ["CINC", "NOR", "COLE"].map((city_id) =>
      cityOf({ full_address: "2323 ROHS ST", city_id }, cincinnati),
    );
    expect(cities).toEqual(["Cincinnati", "Norwood", "Cincinnati"]);

    const attrs = {
      address: "1 Oak St",
      property_owner_city: "BOSTON",
      property_owner_zip_code: "02108",
    };
    const detroit = {
      state: "MI",
      city: "Detroit",
      sourceName: "City of Detroit Blight Violations (BSEED)",
    };
    expect(cityOf(attrs, detroit)).toBe("Detroit");
    const other = normalizeGovernmentRow(attrs, {
      state: "MI",
      sourceName: "Wayne County Blight",
    });
    expect([other.city, other.zip]).toEqual(["", ""]);
  });

  it("ignores Street_Type fields when building violationOrReason", () => {
    const row = normalizeGovernmentRow(
      {
        Address: "2127 E Canfield, Detroit, MI 48207",
        Street_Type: "St",
        Parcel_ID: "09002243.",
      },
      {
        state: "MI",
        county: "Wayne",
        category: "distressed",
        sourceName: "City of Detroit Demolition Pipeline",
      },
    );
    expect(row.violationOrReason).toBe("City of Detroit Demolition Pipeline");
  });

  it("maps public records cleanly for the server-side power dialer", () => {
    expect(parsePublicRecordDialId(publicRecordDialId("MI_abc"))).toBe(
      "MI_abc",
    );
    expect(parsePublicRecordDialId("deal:123")).toBeNull();

    const phones = publicRecordPhones({
      skipTrace: {
        phones: [
          { number: "(313) 555-0100", type: "Wireless" },
          "313-555-0100",
          "1-313-555-0200",
        ],
      },
    });
    expect(phones).toEqual(["(313) 555-0100", "(313) 555-0200"]);

    const dialLead = publicRecordAsLead(
      {
        address: "123 Main St, Detroit, MI 48201",
        skipTrace: { phones: [{ number: "(313) 555-0100" }] },
        doNotCall: false,
      },
      "user-1",
    );
    expect(dialLead).toEqual({
      userId: "user-1",
      phones: ["(313) 555-0100"],
      address: "123 Main St, Detroit, MI 48201",
      doNotCall: false,
    });
  });

  it("ignores Street_Type fields when building violationOrReason", () => {
    const row = normalizeGovernmentRow(
      {
        Address: "2127 E Canfield, Detroit, MI 48207",
        Street_Type: "St",
        Parcel_ID: "09002243.",
      },
      {
        state: "MI",
        county: "Wayne",
        category: "distressed",
        sourceName: "City of Detroit Demolition Pipeline",
      },
    );
    expect(row.violationOrReason).toBe("City of Detroit Demolition Pipeline");
  });

  it("infers missing city from sourceName for TruePeopleSearch & FastPeopleSearch URLs", () => {
    const urls = buildSkipTraceUrls({
      street: "2127 E Canfield",
      city: "",
      state: "MI",
      zip: "48207",
      sourceName: "City of Detroit Commercial Demolitions",
    });
    expect(urls.truePeopleAddress).toContain("Detroit%2C%20MI%2048207");
    expect(urls.fastPeopleAddress).toBe(
      "https://www.fastpeoplesearch.com/address/2127-e-canfield_detroit-mi",
    );
    expect(urls.usPhoneBookAddress).toBe(
      "https://www.usphonebook.com/address/2127-e-canfield/detroit-mi",
    );
    expect(urls.cyberBackgroundAddress).toBe(
      "https://www.cyberbackgroundchecks.com/address/2127-e-canfield/detroit/mi",
    );

    const zipOnly = buildSkipTraceUrls({
      street: "2127 E Canfield",
      city: "",
      state: "MI",
      zip: "48207",
    });
    expect(zipOnly.truePeopleAddress).toContain("citystatezip=48207");
    expect(zipOnly.fastPeopleAddress).toBe(
      "https://www.fastpeoplesearch.com/address/2127-e-canfield_48207",
    );
  });

  it("rejects toll-free ad/support numbers and parses CyberBackgroundChecks resident cards", () => {
    const text = `
      Paid Results Sponsored by BeenVerified.com (866) 933-3584
      Customer Service: (800) 555-1212
      Willie J Smith JR Age: 73
      LIVES AT 2127 E Canfield St, Detroit, MI 48207 1103
      PHONES (313) 831-4669 | (313) 245-9876 | (313) 839-2287
    `;
    const parsed = parseSkipTraceText(text);
    expect(parsed.ownerName).toBe("Willie J Smith JR");
    expect(parsed.phones.map((p) => p.number)).toEqual([
      "(313) 831-4669",
      "(313) 245-9876",
      "(313) 839-2287",
    ]);
  });

  it("filters out apartments, units, condos, and multifamily buildings", () => {
    expect(isApartmentRecord("123 Main St Apt 4B, Detroit, MI")).toBe(true);
    expect(isApartmentRecord("456 Oak Ave #201, Atlanta, GA")).toBe(true);
    expect(isApartmentRecord("789 Elm Rd Unit 3, Columbus, OH")).toBe(true);
    expect(
      isApartmentRecord({
        street: "100 Park Ave",
        violationOrReason: "Apartment complex code violation",
      }),
    ).toBe(true);
    expect(
      isApartmentRecord({
        street: "2127 E Canfield",
        address: "2127 E Canfield, Detroit, MI 48207",
        violationOrReason: "City of Detroit Demolition Pipeline",
      }),
    ).toBe(false);
    expect(
      normalizeGovernmentRow(
        { address: "500 First St Apt 12", city: "Detroit", status: "Active" },
        { state: "MI", category: "distressed" },
      ),
    ).toBeNull();
  });

  it("searches across phone digits, email, name, address, parcel, and multi-word queries", () => {
    const records = [
      {
        id: "MI_1",
        state: "MI",
        county: "Wayne",
        city: "Detroit",
        street: "2127 E Canfield",
        address: "2127 E Canfield, Detroit, MI 48207",
        zip: "48207",
        parcelId: "09-002243",
        ownerName: "Willie J Smith JR",
        mailingAddress: "14667 Collingham Dr, Detroit, MI 48205",
        category: "distressed",
        categories: ["distressed"],
        notes: "Spoke Tuesday",
        skipTrace: {
          ownerName: "Willie J Smith JR",
          phones: [{ number: "(313) 912-8560", type: "Wireless" }],
          emails: ["willie.smith@gmail.com"],
        },
      },
    ];

    expect(
      filterAndSortPublicRecords(records, { search: "912856" }),
    ).toHaveLength(1);
    expect(
      filterAndSortPublicRecords(records, { search: "313-912-8560" }),
    ).toHaveLength(1);
    expect(
      filterAndSortPublicRecords(records, { search: "willie.smith@gmail.com" }),
    ).toHaveLength(1);
    expect(
      filterAndSortPublicRecords(records, { search: "willie detroit" }),
    ).toHaveLength(1);
    expect(
      filterAndSortPublicRecords(records, { search: "09002243" }),
    ).toHaveLength(1);
    expect(
      filterAndSortPublicRecords(records, { search: "collingham" }),
    ).toHaveLength(1);
    expect(
      filterAndSortPublicRecords(records, { search: "tuesday" }),
    ).toHaveLength(1);
    expect(
      filterAndSortPublicRecords(records, { search: "no-such-value" }),
    ).toHaveLength(0);
  });
});
