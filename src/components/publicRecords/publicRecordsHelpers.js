// Pure helpers for Public Records filtering, stats, CSV import/export,
// and promoting skip-traced records into Leads or CRM Deals.

import { parseCsv } from "../leads/countyRecords/countyRecordsCsv";
import { buildDealFromLead } from "../leads/leadUtils";
import {
  CATEGORY_BY_ID,
  buildPublicRecordId,
  classifyDistressCategories,
  formatUsPhone,
  getIsoWeekKey,
  isApartmentRecord,
  isRecordNewThisWeek,
  publicRecordDialId,
  publicRecordPhones,
} from "../../utils/publicRecordsShared";

export function hasSkipTraceContacts(record) {
  const st = record?.skipTrace;
  if (!st) return false;
  return (
    (Array.isArray(st.phones) && st.phones.length > 0) ||
    (Array.isArray(st.emails) && st.emails.length > 0)
  );
}

// True when a lead has already been skip traced (saved contacts or a finished
// lookup). Failed/incomplete lookups without contacts can still be retried.
export function isRecordSkipTraced(record) {
  return (
    hasSkipTraceContacts(record) || record?.skipTrace?.lookupFinished === true
  );
}

export function getRecordPhones(record) {
  const phones = record?.skipTrace?.phones;
  if (!Array.isArray(phones)) return [];
  return phones
    .map((p) =>
      typeof p === "string" ? { number: formatUsPhone(p), type: "Unknown" } : p,
    )
    .filter((p) => p?.number);
}

export function getRecordEmails(record) {
  const emails = record?.skipTrace?.emails;
  return Array.isArray(emails) ? emails.filter(Boolean) : [];
}

export function computeStateStats(records, now = new Date()) {
  const stats = {
    total: records.length,
    newThisWeek: 0,
    tax_delinquent: 0,
    probate: 0,
    vacant: 0,
    distressed: 0,
    skipTraced: 0,
  };

  for (const rec of records) {
    if (isRecordNewThisWeek(rec, now)) stats.newThisWeek += 1;
    if (hasSkipTraceContacts(rec)) stats.skipTraced += 1;
    const cats = new Set(
      rec.categories?.length ? rec.categories : [rec.category],
    );
    if (cats.has("tax_delinquent")) stats.tax_delinquent += 1;
    if (cats.has("probate")) stats.probate += 1;
    if (cats.has("vacant")) stats.vacant += 1;
    if (cats.has("distressed")) stats.distressed += 1;
  }
  return stats;
}

// Safe to delete for having no number: a phone lookup that really finished
// found none, and nobody has worked the lead (notes, calls, rating, sent on).
export function isDeadNoNumberLead(record) {
  return (
    getRecordPhones(record).length === 0 &&
    record.skipTrace?.lookupFinished === true &&
    !String(record.notes || "").trim() &&
    !record.callCount &&
    !record.quality &&
    !record.sentToLeads &&
    !record.sentToCrm
  );
}

export function getPullDateKey(record) {
  const raw = record?.firstSeenAt || record?.lastSeenAt || "";
  if (!raw) return "";
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return String(raw).slice(0, 10);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;
}

export function formatPullDateLabel(dateKey) {
  if (!dateKey) return "Unknown date";
  const parts = String(dateKey).split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return String(dateKey);
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function filterAndSortPublicRecords(
  records,
  {
    category = "all",
    county = "",
    pulledDate = "",
    called = "",
    quality = "",
    search = "",
    sortBy = "skip_traced",
  } = {},
  now = new Date(),
) {
  const q = String(search || "")
    .trim()
    .toLowerCase();

  const filtered = records.filter((rec) => {
    if (isApartmentRecord(rec)) return false;

    // Exclude out-of-state rows pulled from similarly named counties
    // (e.g. "Washington County, UT" inside the WA tab).
    if (rec.state && rec.address) {
      const m = String(rec.address).match(/,\s*([A-Z]{2})\s+\d{5}\b/);
      if (m && m[1] !== String(rec.state).toUpperCase()) return false;
    }

    if (category === "new") {
      if (!isRecordNewThisWeek(rec, now)) return false;
    } else if (category === "skip_traced") {
      if (!hasSkipTraceContacts(rec)) return false;
    } else if (category === "needs_skip_trace") {
      if (hasSkipTraceContacts(rec)) return false;
    } else if (category !== "all") {
      const cats = rec.categories?.length ? rec.categories : [rec.category];
      if (!cats.includes(category)) return false;
    }

    const calls = Number(rec.callCount) || 0;
    if (called === "called" && calls === 0) return false;
    if (called === "notCalled" && calls > 0) return false;

    const rating = rec.quality || "";
    if (quality === "good" && rating !== "good") return false;
    if (quality === "bad" && rating !== "bad") return false;
    if (quality === "none" && rating) return false;

    if (pulledDate && getPullDateKey(rec) !== pulledDate) return false;

    if (county) {
      const recCounty = String(rec.county || rec.city || "").toLowerCase();
      if (recCounty !== county.toLowerCase()) return false;
    }

    if (q) {
      const phoneList = getRecordPhones(rec).map((p) => p.number);
      const phoneDigits = phoneList.map((p) => String(p).replace(/\D/g, ""));
      const emails = getRecordEmails(rec).join(" ");
      const catLabels = (
        rec.categories?.length ? rec.categories : [rec.category]
      )
        .map((id) => CATEGORY_BY_ID[id]?.label || id)
        .join(" ");
      const haystack = [
        rec.address,
        rec.street,
        rec.city,
        rec.county,
        rec.state,
        rec.zip,
        rec.parcelId,
        rec.ownerName,
        rec.skipTrace?.ownerName,
        rec.mailingAddress,
        rec.skipTrace?.mailingAddress,
        rec.violationOrReason,
        rec.status,
        catLabels,
        rec.sourceName,
        rec.caseNumber,
        rec.filedDate,
        rec.amountDue,
        rec.assessedValue,
        formatPullDateLabel(getPullDateKey(rec)),
        phoneList.join(" "),
        phoneDigits.join(" "),
        emails,
        rec.notes,
      ]
        .filter((v) => v !== null && v !== undefined && v !== "")
        .join(" ")
        .toLowerCase();

      const haystackDigits = haystack.replace(/\D/g, "");
      const qTokens = q.split(/\s+/).filter(Boolean);
      const matchesAllTokens = qTokens.every((token) => {
        if (haystack.includes(token)) return true;
        // Digits-only match for phone numbers, parcel IDs, ZIPs, and amounts
        // (e.g. "912856" matches "(313) 912-8560", "09002243" matches "09-002243").
        const tokenDigits = token.replace(/\D/g, "");
        if (
          tokenDigits.length >= 3 &&
          tokenDigits === token.replace(/[\s()\-+.]/g, "")
        ) {
          return (
            phoneDigits.some((d) => d.includes(tokenDigits)) ||
            String(rec.parcelId || "")
              .replace(/\D/g, "")
              .includes(tokenDigits) ||
            haystackDigits.includes(tokenDigits)
          );
        }
        // Ignore punctuation differences in multi-char text tokens.
        const cleanToken = token.replace(/[^a-z0-9]/g, "");
        return (
          cleanToken &&
          haystack.replace(/[^a-z0-9\s]/g, "").includes(cleanToken)
        );
      });

      if (!matchesAllTokens) return false;
    }

    return true;
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    if (sortBy === "amount_desc") {
      return (Number(b.amountDue) || 0) - (Number(a.amountDue) || 0);
    }
    if (sortBy === "value_desc") {
      return (Number(b.assessedValue) || 0) - (Number(a.assessedValue) || 0);
    }
    if (sortBy === "city_asc") {
      return String(a.city || "").localeCompare(String(b.city || ""));
    }
    if (sortBy === "skip_traced") {
      const aPhones = getRecordPhones(a).length;
      const bPhones = getRecordPhones(b).length;
      const phoneDiff = Number(bPhones > 0) - Number(aPhones > 0);
      if (phoneDiff !== 0) return phoneDiff;
      const contactDiff =
        Number(hasSkipTraceContacts(b)) - Number(hasSkipTraceContacts(a));
      if (contactDiff !== 0) return contactDiff;
    }
    // Default: newest discovered / filed first
    const timeB = Date.parse(b.firstSeenAt || b.filedDate || "") || 0;
    const timeA = Date.parse(a.firstSeenAt || a.filedDate || "") || 0;
    return timeB - timeA;
  });

  return sorted;
}

export function formatMoney(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return "";
  return num.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });
}

export function formatShortDate(iso) {
  if (!iso) return "Never";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function isStateStale(meta, now = new Date()) {
  if (!meta?.lastRunAt) return true;
  const elapsed = now.getTime() - Date.parse(meta.lastRunAt);
  return !Number.isFinite(elapsed) || elapsed >= 7 * 24 * 60 * 60 * 1000;
}

// Parses a county CSV upload (e.g. probate court docket or delinquent tax list)
// into normalized PublicRecord items for the active state.
export function parseCountyCsvToPublicRecords(
  csvText,
  { state, category, fileName },
) {
  const matrix = parseCsv(csvText);
  if (matrix.length < 2) return [];

  const headers = matrix[0].map((h) => String(h || "").trim());
  const rows = matrix
    .slice(1)
    .filter((r) => r.some((cell) => String(cell || "").trim()));
  const nowIso = new Date().toISOString();
  const pullWeek = getIsoWeekKey(nowIso);
  const st = String(state || "").toUpperCase();

  const colIndex = (patterns, exclude = null) => {
    for (const pat of patterns) {
      const idx = headers.findIndex(
        (h) => pat.test(h) && (!exclude || !exclude.test(h)),
      );
      if (idx !== -1) return idx;
    }
    return -1;
  };

  const streetIdx = colIndex(
    [/^(situs|site|property|prop|street).*addr/i, /^address$/i, /addr/i],
    /mail|owner/i,
  );
  const cityIdx = colIndex(
    [/^(situs|site|property).*city/i, /^city$/i],
    /mail/i,
  );
  const countyIdx = colIndex([/county/i]);
  const zipIdx = colIndex(
    [/^(situs|site|property).*zip/i, /^zip/i, /postal/i],
    /mail/i,
  );
  const parcelIdx = colIndex([/parcel|apn|\bpin\b|account/i]);
  const ownerIdx = colIndex(
    [/owner.*name|^owner|decedent|estate|taxpayer|name/i],
    /mail|addr/i,
  );
  const mailIdx = colIndex([/mail.*addr|owner.*addr/i]);
  const amountIdx = colIndex([
    /(amount|tax|balance|total|delinq).*(due|owed|amt|balance)|^due$/i,
  ]);
  const valueIdx = colIndex([/assessed|appraised|market.*val/i]);
  const dateIdx = colIndex([/filed|open|issued|delinq.*date|date/i]);
  const reasonIdx = colIndex([
    /violation|reason|desc|case.*type|status|notes/i,
  ]);
  const caseIdx = colIndex([/case|docket|ticket|record.*num/i]);
  const phoneIdx = colIndex([/phone|cell|mobile/i]);
  const emailIdx = colIndex([/email/i]);

  const cell = (row, idx) => (idx === -1 ? "" : String(row[idx] || "").trim());

  const out = [];
  for (const row of rows) {
    const street = cell(row, streetIdx);
    const parcelId = cell(row, parcelIdx);
    if (!street && !parcelId) continue;

    const city = cell(row, cityIdx);
    const county = cell(row, countyIdx);
    const zip = cell(row, zipIdx).slice(0, 5);
    const ownerName = cell(row, ownerIdx);
    const mailingAddress = cell(row, mailIdx);
    const reason = cell(row, reasonIdx);
    const caseNumber = cell(row, caseIdx);
    const filedDate = cell(row, dateIdx);
    const amountNum = Number(cell(row, amountIdx).replace(/[$,\s]/g, ""));
    const valueNum = Number(cell(row, valueIdx).replace(/[$,\s]/g, ""));
    const amountDue =
      Number.isFinite(amountNum) && amountNum > 0 ? amountNum : null;
    const assessedValue =
      Number.isFinite(valueNum) && valueNum > 0 ? valueNum : null;

    const fullAddress = street.includes(",")
      ? street
      : [street, city, [st, zip].filter(Boolean).join(" ")]
          .filter(Boolean)
          .join(", ");

    // Skip apartments / condo units.
    if (
      isApartmentRecord({
        street,
        address: fullAddress,
        violationOrReason: reason,
      })
    ) {
      continue;
    }

    const { category: primaryCat, categories } = classifyDistressCategories({
      defaultCategory: category || "tax_delinquent",
      text: `${fileName || ""} ${ownerName} ${reason}`,
      amountDue,
    });

    const phoneVal = cell(row, phoneIdx);
    const emailVal = cell(row, emailIdx);
    const skipTrace =
      phoneVal || emailVal
        ? {
            status: "found",
            checkedAt: nowIso,
            ownerName,
            mailingAddress,
            phones: phoneVal
              ? [
                  {
                    number: formatUsPhone(phoneVal),
                    type: "Unknown",
                    source: "CSV Import",
                  },
                ]
              : [],
            emails: emailVal ? [emailVal.toLowerCase()] : [],
          }
        : null;

    out.push({
      id: buildPublicRecordId({
        state: st,
        street,
        address: fullAddress,
        city,
        parcelId,
      }),
      state: st,
      county,
      city,
      street: street || `Parcel ${parcelId}`,
      zip,
      address: fullAddress || `Parcel ${parcelId}, ${st}`,
      parcelId,
      ownerName,
      mailingAddress,
      category: primaryCat,
      categories,
      status: "Imported",
      violationOrReason: reason || `Imported from ${fileName || "County CSV"}`,
      caseNumber,
      amountDue,
      assessedValue,
      filedDate,
      sourceId: "csv-import",
      sourceName: fileName ? `County CSV: ${fileName}` : "County CSV Import",
      sourceType: "csv",
      sourceUrl: "",
      firstSeenAt: nowIso,
      lastSeenAt: nowIso,
      pullWeek,
      skipTrace,
    });
  }

  return out;
}

// Exports records to a downloadable CSV string.
export function exportPublicRecordsCsv(records) {
  const escape = (val) => {
    const str = String(val ?? "");
    return /[",\r\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };
  const headers = [
    "State",
    "County",
    "City",
    "Address",
    "ZIP",
    "Parcel ID",
    "Categories",
    "Owner Name",
    "Phone 1",
    "Phone 2",
    "Phone 3",
    "Emails",
    "Mailing Address",
    "Amount Due",
    "Assessed Value",
    "Filed Date",
    "Violation / Reason",
    "Source",
    "First Seen",
  ];
  const lines = [headers.map(escape).join(",")];
  for (const r of records) {
    const phones = getRecordPhones(r).map((p) => p.number);
    const emails = getRecordEmails(r).join("; ");
    const cats = (r.categories?.length ? r.categories : [r.category])
      .map((id) => CATEGORY_BY_ID[id]?.label || id)
      .join(" | ");
    const row = [
      r.state,
      r.county,
      r.city,
      r.address,
      r.zip,
      r.parcelId,
      cats,
      r.skipTrace?.ownerName || r.ownerName || "",
      phones[0] || "",
      phones[1] || "",
      phones[2] || "",
      emails,
      r.skipTrace?.mailingAddress || r.mailingAddress || "",
      r.amountDue || "",
      r.assessedValue || "",
      r.filedDate || "",
      r.violationOrReason || "",
      r.sourceName || "",
      r.firstSeenAt || "",
    ];
    lines.push(row.map(escape).join(","));
  }
  return lines.join("\n");
}

// Builds a CRM Lead (Cold Calling tab) from a Public Record.
export function buildLeadFromPublicRecord(record, userId) {
  const phones = getRecordPhones(record).map((p) => p.number);
  const emails = getRecordEmails(record);
  const owner = record.skipTrace?.ownerName || record.ownerName || "";
  const parts = owner.trim().split(/\s+/).filter(Boolean);
  const firstName = parts[0] || "";
  const lastName = parts.slice(1).join(" ");
  const catLabels = (
    record.categories?.length ? record.categories : [record.category]
  )
    .map((id) => CATEGORY_BY_ID[id]?.label || id)
    .join(", ");

  const noteLines = [
    `Public Record (${record.state} — ${catLabels})`,
    record.county ? `County: ${record.county}` : "",
    record.parcelId ? `Parcel ID: ${record.parcelId}` : "",
    record.amountDue ? `Amount Due: ${formatMoney(record.amountDue)}` : "",
    record.assessedValue
      ? `Assessed Value: ${formatMoney(record.assessedValue)}`
      : "",
    record.filedDate ? `Filed Date: ${record.filedDate}` : "",
    record.violationOrReason ? `Details: ${record.violationOrReason}` : "",
    record.skipTrace?.mailingAddress
      ? `Mailing Address: ${record.skipTrace.mailingAddress}`
      : record.mailingAddress
        ? `Mailing Address: ${record.mailingAddress}`
        : "",
    record.sourceName ? `Source: ${record.sourceName}` : "",
    record.notes ? `Notes: ${record.notes}` : "",
  ].filter(Boolean);

  return {
    id: crypto.randomUUID(),
    userId: userId || "",
    leadType: "residential",
    source: "Cold Call",
    createdAt: new Date().toISOString(),
    address: record.address || "",
    city: record.city || "",
    state: record.state || "",
    zip: record.zip || "",
    sellerName: owner,
    firstName,
    lastName,
    phone: phones[0] || "",
    ...(record.phoneResults ? { phoneResults: record.phoneResults } : {}),
    phone2: phones[1] || "",
    phones: phones.slice(2),
    email: emails[0] || "",
    callCount: Number(record.callCount) || 0,
    quality: record.quality || "",
    doNotCall: record.doNotCall === true,
    notes: noteLines.join("\n"),
    publicRecordId: record.id,
  };
}

// A public record as the Power Dialer expects a lead object.
export function dialLeadOfPublicRecord(record) {
  const phones = publicRecordPhones(record);
  const owner = record.skipTrace?.ownerName || record.ownerName || "";
  const parts = owner.trim().split(/\s+/).filter(Boolean);
  return {
    id: publicRecordDialId(record.id),
    publicRecordId: record.id,
    phoneResults: record.phoneResults || {},
    firstName: parts[0] || "",
    lastName: parts.slice(1).join(" "),
    sellerName: owner,
    address: record.address || "",
    city: record.city || "",
    state: record.state || "",
    zip: record.zip || "",
    phone: phones[0] || "",
    phone2: phones[1] || "",
    phones: phones.slice(2),
    email: getRecordEmails(record)[0] || "",
    notes: record.notes || "",
    callCount: Number(record.callCount) || 0,
    doNotCall: record.doNotCall === true,
  };
}

// Builds a Dashboard CRM Deal directly from a Public Record.
export function buildCrmDealFromPublicRecord(record, userId) {
  const lead = buildLeadFromPublicRecord(record, userId);
  return buildDealFromLead(lead, userId);
}
