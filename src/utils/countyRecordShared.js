import { STATE_OPTIONS } from "../constants/stateOptions.js";

// Pure county-record helpers shared by the browser and the power dialer's
// API (api/_lib/voice/dialer.js), which checks a county record's numbers
// itself. Under src/ because the browser can't load modules from api/.

// Columns holding a phone number ("Phone", "Phone 2", "Cell", "Mobile"…).
export const PHONE_COLUMN = /phone|cell|mobile|\btel\b|telephone/i;
export const PHONE_NUMBER =
  /(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/g;

// Every phone number in a cell: "(313) 274-5192; (727) 785-9729" → both.
export function phoneNumbers(text) {
  return [...String(text || "").matchAll(PHONE_NUMBER)].map((m) => m[0]);
}

// Every number in every phone column of a record (fax and mailing ones
// aside), each once, as written.
export function countyRecordPhones(columns, row) {
  const seen = new Set();
  return columns
    .flatMap((column, i) =>
      PHONE_COLUMN.test(column) && !/fax|mail/i.test(column)
        ? phoneNumbers(row[i])
        : [],
    )
    .filter((phone) => {
      const digits = phone.replace(/\D/g, "").slice(-10);
      if (seen.has(digits)) return false;
      seen.add(digits);
      return true;
    });
}

// County exports name property columns many ways ("Situs State",
// "Property State"…); mailing-address columns never count.
export const PROPERTY_PREFIX =
  "(situs|site|property|prop|location|physical|parcel)";
export const STATE_FIELD = {
  patterns: [
    new RegExp(`^${PROPERTY_PREFIX}\\b.*\\bstate\\b`, "i"),
    /^state$/i,
    /\bstate\b/i,
  ],
};

// A header as the patterns expect it: "FIRST_NAME" → "FIRST NAME".
export const columnWords = (column) =>
  String(column || "")
    .replace(/[_\s]+/g, " ")
    .trim();

// The first column matching one of `patterns`, in order, and not excluded;
// -1 when none does.
export function findColumn(columns, { patterns, exclude = /mail/i }) {
  const names = columns.map(columnWords);
  for (const pattern of patterns) {
    const index = names.findIndex((c) => pattern.test(c) && !exclude.test(c));
    if (index !== -1) return index;
  }
  return -1;
}

// "Texas" → "TX", from the app's state list.
const STATE_CODES = new Map(
  STATE_OPTIONS.filter((s) => s.value).map((s) => [
    s.label.replace(/\s*\([A-Z]{2}\)$/, "").toUpperCase(),
    s.value,
  ]),
);

// The property's state as its two-letter code ("TX"), or "".
export function countyRecordState(columns, row) {
  const index = findColumn(columns, STATE_FIELD);
  const value = index === -1 ? "" : String(row[index] || "").trim();
  const upper = value.toUpperCase();
  if (/^[A-Z]{2}$/.test(upper)) return upper;
  return STATE_CODES.get(upper) || "";
}

// The column the power dialer logs calls in.
export const CALL_LOG_COLUMN = "Call Log";

// The id the power dialer uses for a county record, and back.
export const countyDialId = (importId, rowIndex) =>
  `county:${importId}:${rowIndex}`;
export function parseCountyDialId(id) {
  const match = String(id || "").match(/^county:([^:]+):(\d+)$/);
  return match ? { importId: match[1], rowIndex: Number(match[2]) } : null;
}
