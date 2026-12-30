// Shared constants, URL builders, text parsers, and normalization helpers
// for the Public Records module. Lives under src/utils/ so both the browser
// UI and server functions (api/_lib/publicRecords/) can import it directly.

export const PUBLIC_RECORD_STATES = [
  {
    code: "MI",
    name: "Michigan",
    majorCounties: ["Wayne", "Oakland", "Macomb", "Kent", "Genesee", "Ingham"],
    majorCities: ["Detroit", "Grand Rapids", "Flint", "Lansing", "Warren"],
  },
  {
    code: "GA",
    name: "Georgia",
    majorCounties: ["Fulton", "DeKalb", "Cobb", "Gwinnett", "Chatham", "Bibb"],
    majorCities: ["Atlanta", "Savannah", "Macon", "Augusta", "Columbus"],
  },
  {
    code: "OH",
    name: "Ohio",
    majorCounties: [
      "Hamilton",
      "Cuyahoga",
      "Franklin",
      "Lucas",
      "Montgomery",
      "Summit",
    ],
    majorCities: [
      "Cincinnati",
      "Cleveland",
      "Columbus",
      "Toledo",
      "Dayton",
      "Akron",
    ],
  },
  {
    code: "OK",
    name: "Oklahoma",
    majorCounties: ["Oklahoma", "Tulsa", "Cleveland", "Canadian", "Comanche"],
    majorCities: ["Oklahoma City", "Tulsa", "Norman", "Broken Arrow", "Lawton"],
  },
  {
    code: "WA",
    name: "Washington",
    majorCounties: ["King", "Pierce", "Snohomish", "Spokane", "Clark"],
    majorCities: ["Seattle", "Tacoma", "Spokane", "Everett", "Vancouver"],
  },
];

export const TARGET_STATE_CODES = PUBLIC_RECORD_STATES.map((s) => s.code);

export const DISTRESS_CATEGORIES = [
  {
    id: "tax_delinquent",
    label: "Tax Delinquent",
    shortLabel: "Tax Delinq.",
    color: "red",
    description:
      "Delinquent property taxes, tax liens, or tax foreclosure parcels",
  },
  {
    id: "probate",
    label: "Probate",
    shortLabel: "Probate",
    color: "purple",
    description:
      "Estate filings, inherited homes, and probate property transfers",
  },
  {
    id: "vacant",
    label: "Vacant",
    shortLabel: "Vacant",
    color: "orange",
    description:
      "Registered vacant buildings, abandoned homes, and unoccupied properties",
  },
  {
    id: "distressed",
    label: "Distressed",
    shortLabel: "Distressed",
    color: "blue",
    description:
      "Blight violations, condemnations, demolition pipeline, and severe code enforcement",
  },
];

export const CATEGORY_BY_ID = Object.fromEntries(
  DISTRESS_CATEGORIES.map((c) => [c.id, c]),
);

// ISO week key like "2026-W52" so weekly pulls tag newly discovered properties.
export function getIsoWeekKey(dateInput = new Date()) {
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return "";
  const utc = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((utc - yearStart) / 86400000 + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

export function isRecordNewThisWeek(record, now = new Date()) {
  if (!record) return false;
  const currentWeek = getIsoWeekKey(now);
  if (record.pullWeek && record.pullWeek === currentWeek) return true;
  if (!record.firstSeenAt) return false;
  const ageMs = now.getTime() - Date.parse(record.firstSeenAt);
  return (
    Number.isFinite(ageMs) && ageMs >= 0 && ageMs <= 7 * 24 * 60 * 60 * 1000
  );
}

// Normalizes a string for deterministic deduplication keys.
export function normalizeKeyPart(value) {
  return String(value || "")
    .toLowerCase()
    .replace(
      /\b(street|st|avenue|ave|road|rd|drive|dr|lane|ln|boulevard|blvd|court|ct|place|pl|circle|cir|way|parkway|pkwy|terrace|ter)\b\.?/g,
      (m) => {
        const map = {
          street: "st",
          avenue: "ave",
          road: "rd",
          drive: "dr",
          lane: "ln",
          boulevard: "blvd",
          court: "ct",
          place: "pl",
          circle: "cir",
          parkway: "pkwy",
          terrace: "ter",
        };
        const clean = m.replace(/\.$/, "");
        return map[clean] || clean;
      },
    )
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

// Deterministic Firestore-safe document ID per property within a state.
export function buildPublicRecordId({
  state,
  street,
  address,
  city,
  parcelId,
}) {
  const st = String(state || "")
    .trim()
    .toUpperCase();
  const baseStreet = normalizeKeyPart(street || address || "");
  const baseCity = normalizeKeyPart(city || "");
  const baseParcel = normalizeKeyPart(parcelId || "");
  const raw = baseStreet
    ? `${st}|${baseStreet}|${baseCity}`
    : `${st}|parcel|${baseParcel}`;
  // Compact FNV-1a 64-bit-ish hex hash (2x 32-bit) for safe Firestore doc IDs.
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ ch, 0x85ebca6b) >>> 0;
  }
  return `${st}_${h1.toString(16).padStart(8, "0")}${h2.toString(16).padStart(8, "0")}`;
}

// Cincinnati's feed covers Hamilton County and shortens each city. Townships
// aren't listed: their mail, and people-search sites, mostly say Cincinnati.
const CINCINNATI_FEED_CITIES = {
  AMBR: "Amberley",
  BLUE: "Blue Ash",
  CHEV: "Cheviot",
  CLVS: "Cleves",
  FRST: "Forest Park",
  INDN: "Indian Hill",
  LOCK: "Lockland",
  LOVE: "Loveland",
  MADE: "Madeira",
  MNTG: "Montgomery",
  NOR: "Norwood",
  READ: "Reading",
  SHRN: "Sharonville",
  SILV: "Silverton",
  WYOM: "Wyoming",
};

// The property's real city, for feeds that give a short code (Cincinnati) or
// only the owner's city (Detroit, whose feeds hold Detroit properties only).
export function realPropertyCity(sourceName, city) {
  const source = String(sourceName || "");
  const given = String(city || "").trim();
  if (/^City of Detroit\b/i.test(source)) return "Detroit";
  if (/^City of Cincinnati\b/i.test(source) && /^[A-Z]{3,4}$/.test(given)) {
    return CINCINNATI_FEED_CITIES[given] || "Cincinnati";
  }
  return given;
}

// A saved record with its real city. A skip trace that found nothing under
// the wrong city doesn't count, so the record can be looked up again.
export function withRealCity(record) {
  const old = String(record.city || "").trim();
  const city = realPropertyCity(record.sourceName, old);
  if (!old || city.toLowerCase() === old.toLowerCase()) return record;
  const st = record.skipTrace;
  const found = st?.phones?.length > 0 || st?.emails?.length > 0;
  return {
    ...record,
    city,
    address: String(record.address || "").replace(`, ${old},`, `, ${city},`),
    skipTrace: found ? st : null,
  };
}

// The pulled records that aren't saved yet: a pull adds these and leaves the
// saved ones alone. The same property has the same id (also when it was saved
// under a wrong city, which is in the id), or the same street and parcel
// number (a feed may leave out or change the city).
export function newPublicRecords(existing, incoming) {
  const parcelKey = (r) => {
    const street = normalizeKeyPart(r.street);
    const parcel = normalizeKeyPart(r.parcelId);
    return street && parcel ? `${street}|${parcel}` : "";
  };
  const ids = new Set(
    existing.flatMap((r) => [r.id, buildPublicRecordId(withRealCity(r))]),
  );
  const parcels = new Set(existing.map(parcelKey).filter(Boolean));
  return incoming.filter((r) => {
    const key = parcelKey(r);
    if (!r.id || ids.has(r.id) || (key && parcels.has(key))) return false;
    ids.add(r.id);
    if (key) parcels.add(key);
    return true;
  });
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
// The daily job doesn't start at the same second each day; without some slack
// a weekly pull would slip a day every week.
const WEEKLY_SLACK_MS = 12 * 60 * 60 * 1000;

// Whether a state was last pulled (by anyone, or the weekly job) a week ago.
export function isStateStale(meta, now = new Date()) {
  const elapsed = now.getTime() - Date.parse(meta?.lastRunAt || "");
  return !Number.isFinite(elapsed) || elapsed >= WEEK_MS - WEEKLY_SLACK_MS;
}

export function slugifyForUrl(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

// Infers a missing city from a government source name (e.g. "City of Detroit
// Commercial Demolitions" -> "Detroit") so skip-trace links always include
// city + state even when an ArcGIS layer omits a city column.
export function inferCityFromSource(sourceName = "") {
  const m = String(sourceName || "").match(
    /\bcity\s+of\s+([A-Za-z][A-Za-z.\s]{1,28}?)(?=\s+(?:blight|vacant|demo|demolition|commercial|residential|code|tax|building|property|completed|active|open|neighborhood|abandoned|dilapidated|nuisance)\b|$)/i,
  );
  return m ? m[1].trim() : "";
}

// Strips lone street suffixes mistakenly extracted from a "Street_Type" column.
export function cleanViolationReason(reason = "") {
  const raw = String(reason || "").trim();
  if (
    /^(st|street|ave|avenue|rd|road|dr|drive|blvd|boulevard|ln|lane|ct|court|pl|place|cir|circle|way|pkwy|ter)$/i.test(
      raw,
    )
  ) {
    return "";
  }
  return raw;
}

// Builds direct free skip-tracing lookup URLs for TruePeopleSearch,
// FastPeopleSearch, USPhoneBook, and CyberBackgroundChecks.
export function buildSkipTraceUrls({
  ownerName = "",
  street = "",
  address = "",
  city = "",
  state = "",
  zip = "",
  sourceName = "",
} = {}) {
  const cleanStreet = String(street || address.split(",")[0] || "").trim();
  const cleanCity =
    String(city || "").trim() || inferCityFromSource(sourceName);
  const cleanState = String(state || "")
    .trim()
    .toUpperCase();
  const cleanZip = String(zip || "")
    .trim()
    .slice(0, 5);
  const cleanOwner = String(ownerName || "")
    .replace(/\b(LLC|INC|CORP|TRUST|ESTATE OF|ET AL|ETAL)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();

  // TruePeopleSearch requires city whenever state is included; if city is
  // still unknown, pass ZIP alone so TPS accepts the search.
  const cityStateZip = cleanCity
    ? [cleanCity, [cleanState, cleanZip].filter(Boolean).join(" ")]
        .filter(Boolean)
        .join(", ")
    : cleanZip || cleanState;

  const locationSlug = cleanCity
    ? slugifyForUrl([cleanCity, cleanState].filter(Boolean).join(" "))
    : cleanZip;
  const streetSlug = slugifyForUrl(cleanStreet);
  const nameSlug = slugifyForUrl(cleanOwner);

  const truePeopleAddress =
    cleanStreet && cityStateZip
      ? `https://www.truepeoplesearch.com/resultaddress?streetaddress=${encodeURIComponent(cleanStreet)}&citystatezip=${encodeURIComponent(cityStateZip)}`
      : null;

  const truePeopleName = cleanOwner
    ? `https://www.truepeoplesearch.com/results?name=${encodeURIComponent(cleanOwner)}&citystatezip=${encodeURIComponent(cityStateZip)}`
    : null;

  const fastPeopleAddress =
    streetSlug && locationSlug
      ? `https://www.fastpeoplesearch.com/address/${streetSlug}_${locationSlug}`
      : null;

  const fastPeopleName =
    nameSlug && locationSlug
      ? `https://www.fastpeoplesearch.com/name/${nameSlug}_${locationSlug}`
      : nameSlug
        ? `https://www.fastpeoplesearch.com/name/${nameSlug}`
        : null;

  const usPhoneBookAddress =
    streetSlug && cleanCity && cleanState
      ? `https://www.usphonebook.com/address/${streetSlug}/${slugifyForUrl(cleanCity)}-${cleanState.toLowerCase()}`
      : null;

  const cyberBackgroundAddress =
    streetSlug && cleanCity && cleanState
      ? `https://www.cyberbackgroundchecks.com/address/${streetSlug}/${slugifyForUrl(cleanCity)}/${cleanState.toLowerCase()}`
      : null;

  const googleSearch = cleanStreet
    ? `https://www.google.com/search?q=${encodeURIComponent(
        [
          cleanOwner,
          cleanStreet,
          cleanCity,
          cleanState,
          cleanZip,
          "owner phone",
        ]
          .filter(Boolean)
          .join(" "),
      )}`
    : null;

  return {
    truePeopleAddress,
    truePeopleName,
    fastPeopleAddress,
    fastPeopleName,
    usPhoneBookAddress,
    cyberBackgroundAddress,
    googleSearch,
  };
}

// Formats 10-digit US phone numbers consistently as "(313) 555-0199".
export function formatUsPhone(raw) {
  const digits = String(raw || "").replace(/\D/g, "");
  const ten =
    digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
  if (ten.length !== 10) return String(raw || "").trim();
  return `(${ten.slice(0, 3)}) ${ten.slice(3, 6)}-${ten.slice(6)}`;
}

const PHONE_RE =
  /(?:\+?1[\s.-]?)?\(?\b([2-9]\d{2})\)?[\s.-]?([2-9]\d{2})[\s.-]?(\d{4})\b/g;
const EMAIL_RE = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const TOLL_FREE_AREA_CODES = new Set([
  "800",
  "888",
  "877",
  "866",
  "855",
  "844",
  "833",
]);

export function isTollFreePhone(raw) {
  const digits = String(raw || "").replace(/\D/g, "");
  const ten =
    digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
  if (ten.length !== 10) return false;
  return TOLL_FREE_AREA_CODES.has(ten.slice(0, 3));
}

// Parses pasted text from TruePeopleSearch, FastPeopleSearch, CyberBackgroundChecks,
// or similar free people-search profiles into structured phones, emails, and owner info.
export function parseSkipTraceText(rawText) {
  const text = String(rawText || "");
  if (!text.trim()) {
    return { ownerName: "", phones: [], emails: [], mailingAddress: "" };
  }

  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const phonesMap = new Map();

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const nextLine = lines[i + 1] || "";
    const context = `${line} ${nextLine}`;
    // Skip lines clearly belonging to ads, sponsors, or site support footers.
    if (
      /(beenverified|ownerly|truthfinder|instantcheckmate|intelius|spokeo|sponsored|advertisement|customer\s*service|support\s*line|call\s+us)/i.test(
        line,
      )
    ) {
      continue;
    }
    const matches = [...line.matchAll(PHONE_RE)];
    for (const match of matches) {
      const digits = `${match[1]}${match[2]}${match[3]}`;
      // Never pick toll-free (800/866/877/888/855/844/833) ad/support numbers.
      if (TOLL_FREE_AREA_CODES.has(match[1])) continue;
      if (phonesMap.has(digits)) continue;
      let type = "Unknown";
      if (/wireless|mobile|cell/i.test(context)) type = "Wireless";
      else if (/landline|home|voip|fixed/i.test(context)) type = "Landline";
      phonesMap.set(digits, {
        number: formatUsPhone(digits),
        type,
      });
    }
  }

  const emailsSet = new Set();
  for (const match of text.matchAll(EMAIL_RE)) {
    const email = match[0].toLowerCase();
    // Skip site/support emails from copied page chrome.
    if (
      /(truepeoplesearch|fastpeoplesearch|usphonebook|cyberbackgroundchecks)\./i.test(
        email,
      )
    ) {
      continue;
    }
    emailsSet.add(email);
  }

  // Detect owner name from common headings like "John Smith, Age 58" or
  // CyberBackgroundChecks's "Willie J Smith JR Age: 73".
  let ownerName = "";
  for (const line of lines.slice(0, 30)) {
    if (
      /(beenverified|ownerly|truthfinder|instantcheckmate|intelius|spokeo|sponsored|advertisement|customer\s*service|support\s*line|call\s+us|\.com\b)/i.test(
        line,
      )
    ) {
      continue;
    }
    const ageMatch = line.match(
      /^([A-Z][a-zA-Z'-]+(?:\s+[A-Z][a-zA-Z.'-]*){1,4})\s*,?\s*(?:Age:?\s+\d+|\(\d+\))/i,
    );
    if (ageMatch) {
      ownerName = ageMatch[1].trim();
      break;
    }
  }

  // Try to detect a "Current Address" / "Lives in" line, ignoring headings
  // like CyberBackgroundChecks's "Current Address Property Summary".
  let mailingAddress = "";
  for (let i = 0; i < lines.length; i += 1) {
    if (
      /^(current\s+address|current\s+home\s+address|mailing\s+address)\b/i.test(
        lines[i],
      )
    ) {
      const candidate = lines[i]
        .replace(
          /^(current\s+address|current\s+home\s+address|mailing\s+address)\s*:?\s*/i,
          "",
        )
        .trim();
      const value = candidate || lines[i + 1] || "";
      if (/property\s+summary/i.test(value)) continue;
      if (/\d/.test(value)) {
        mailingAddress = value;
        break;
      }
    }
  }

  return {
    ownerName,
    phones: [...phonesMap.values()],
    emails: [...emailsSet],
    mailingAddress,
  };
}

// Infers which of the 4 distress categories apply based on record metadata.
export function classifyDistressCategories({
  defaultCategory = "distressed",
  text = "",
  amountDue = null,
}) {
  const haystack = String(text || "").toLowerCase();
  const categories = new Set();

  if (
    defaultCategory === "tax_delinquent" ||
    /\b(tax\s*delinquen|delinquent\s*tax|tax\s*lien|tax\s*foreclos|tax\s*sale|tax\s*reverted|unpaid\s*tax|receivable|back\s*tax)\b/.test(
      haystack,
    ) ||
    (typeof amountDue === "number" &&
      amountDue > 0 &&
      /tax|treasur|delinq|foreclos/.test(haystack))
  ) {
    categories.add("tax_delinquent");
  }

  if (
    defaultCategory === "probate" ||
    /\b(probate|estate\s+of|decedent|deceased|heir|execut(or|rix)|administrat(or|rix)|fiduciary|surrogate|testamentary)\b/.test(
      haystack,
    )
  ) {
    categories.add("probate");
  }

  if (
    defaultCategory === "vacant" ||
    /\b(vacant|abandoned|unoccupied|boarded|empty\s+house|vacant\s+building|foreclosed\s+property|land\s*bank)\b/.test(
      haystack,
    )
  ) {
    categories.add("vacant");
  }

  if (
    defaultCategory === "distressed" ||
    /\b(blight|condemn|demolit|dilapidated|unfit|unsafe|substandard|nuisance|code\s*violation|housing\s*violation|fire\s*damage|structural|dangerous\s*building|deteriorat|weed|junk|debris)\b/.test(
      haystack,
    )
  ) {
    categories.add("distressed");
  }

  if (categories.size === 0) {
    categories.add(defaultCategory || "distressed");
  }

  // Primary category priority: probate > tax_delinquent > vacant > distressed
  const priority = ["probate", "tax_delinquent", "vacant", "distressed"];
  const primary = categories.has(defaultCategory)
    ? defaultCategory
    : priority.find((c) => categories.has(c)) || "distressed";

  return {
    category: primary,
    categories: [...categories],
  };
}

// Detects apartment / unit addresses and apartment-building descriptions so
// apartments are excluded from off-market single-family/house lists.
const APARTMENT_UNIT_RE =
  /\b(apt|apartment|unit|ste|suite|flr|floor|bldg|penthouse|loft)\s*#?\s*[a-z0-9-]+\b|\b(apt|apartment)s?\b/i;
const APARTMENT_HASH_RE = /#\s*[a-z0-9-]+/i;

export function isApartmentRecord(recordOrText) {
  if (!recordOrText) return false;
  if (typeof recordOrText === "string") {
    return (
      APARTMENT_UNIT_RE.test(recordOrText) ||
      APARTMENT_HASH_RE.test(recordOrText)
    );
  }
  const address = [recordOrText.street, recordOrText.address]
    .filter(Boolean)
    .join(" ");
  const desc = [
    recordOrText.violationOrReason,
    recordOrText.propertyType,
    recordOrText.sourceName,
  ]
    .filter(Boolean)
    .join(" ");
  return (
    APARTMENT_UNIT_RE.test(address) ||
    APARTMENT_HASH_RE.test(address) ||
    /\b(apartment\s*(building|complex|unit)?|multifamily|multi-family|condo(minium)?)\b/i.test(
      desc,
    )
  );
}

// The id the power dialer uses for a public record, and back.
export const publicRecordDialId = (recordId) => `pubrec:${recordId}`;
export function parsePublicRecordDialId(id) {
  const match = String(id || "").match(/^pubrec:(.+)$/);
  return match ? match[1] : null;
}

// Every phone number saved on a public record's skip trace, formatted once.
export function publicRecordPhones(record) {
  const raw = record?.skipTrace?.phones;
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const out = [];
  for (const item of raw) {
    const str = typeof item === "string" ? item : item?.number;
    const digits = String(str || "")
      .replace(/\D/g, "")
      .slice(-10);
    if (digits.length !== 10 || seen.has(digits)) continue;
    seen.add(digits);
    out.push(formatUsPhone(digits));
  }
  return out;
}
