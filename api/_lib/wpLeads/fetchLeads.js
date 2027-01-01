import { createHash } from "crypto";
import { API_TEXT } from "../../../src/constants/strings.js";
import {
  LEAD_DEFAULTS,
  LEAD_LIST_KEYS,
  NO,
  WEBHOOK_SECRET_HEADER,
  WP_ALL_PARAM,
  WP_LEAD_FIELDS,
  WP_LEAD_ID_PREFIX,
  WP_LEAD_LIST_PATHS,
  WP_OFFSET_PARAMS,
  WP_PAGE_PARAMS,
  WP_PAGE_SIZE_PARAMS,
  WP_TOTAL_PAGES_HEADER,
  YES,
  YES_VALUES,
} from "../../../src/constants/wordpressLeads.js";

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function normalizeDate(value) {
  if (!value) return todayStr();
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return String(value).slice(0, 10) || todayStr();
  }
  return date.toISOString().slice(0, 10);
}

// Full timestamp (when the source value carries a time-of-day) so
// same-day leads can still be ordered by submission time, not just date.
function normalizeDateTime(value) {
  if (!value) return new Date().toISOString();
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return new Date().toISOString();
  return date.toISOString();
}

function getField(source, keys) {
  for (const key of keys) {
    const value = source?.[key];
    if (value !== undefined && value !== null && String(value).trim() !== "") {
      return String(value).trim();
    }
  }
  return "";
}

function parseLeadList(payload) {
  if (Array.isArray(payload)) return payload;
  const key = LEAD_LIST_KEYS.find((name) => Array.isArray(payload?.[name]));
  return key ? payload[key] : [];
}

function yesNo(value) {
  const normalized = String(value || "")
    .trim()
    .toLowerCase();
  return YES_VALUES.includes(normalized) ? YES : NO;
}

function stableLeadId({
  wpLeadId,
  sellerName,
  email,
  phone,
  address,
  dateAdded,
}) {
  if (wpLeadId) {
    return `${WP_LEAD_ID_PREFIX}${String(wpLeadId).replace(/[^A-Za-z0-9_-]/g, "-")}`;
  }

  const fingerprint = [sellerName, email, phone, address, dateAdded]
    .map((value) =>
      String(value || "")
        .trim()
        .toLowerCase(),
    )
    .join("|");

  return `${WP_LEAD_ID_PREFIX}${createHash("sha1").update(fingerprint).digest("hex")}`;
}

function normalizeWpLead(raw) {
  const field = (name) => getField(raw, WP_LEAD_FIELDS[name]);
  const wpLeadId = field("wpLeadId");
  const address = field("address");
  const sellerName = field("sellerName");
  const email = field("email");
  const phone = field("phone");
  const condition = field("condition");
  const timeline = field("timeline");
  const rawDate = field("date");
  const dateAdded = normalizeDate(rawDate);

  return {
    ...LEAD_DEFAULTS,
    id: stableLeadId({
      wpLeadId,
      sellerName,
      email,
      phone,
      address,
      dateAdded,
    }),
    source: field("source") || LEAD_DEFAULTS.source,
    ppcSource: true,
    dealType: field("dealType") || LEAD_DEFAULTS.dealType,
    address,
    sellerName,
    email,
    phone,
    agentName: field("agentName"),
    agentPhone: field("agentPhone"),
    url: field("url"),
    followUpDate: field("followUpDate"),
    notes: [
      field("notes"),
      condition && API_TEXT.leadCondition(condition),
      timeline && API_TEXT.leadTimeline(timeline),
    ]
      .filter(Boolean)
      .join("\n"),
    onMarket: yesNo(field("onMarket")),
    listedPrice: field("listedPrice"),
    rent: field("rent"),
    occupied: field("occupied") || NO,
    dateAdded,
    dateAddedAt: normalizeDateTime(rawDate),
    wpLeadId: wpLeadId ? Number(wpLeadId) || wpLeadId : null,
  };
}

function withParams(baseUrl, groups) {
  const url = new URL(baseUrl);
  for (const [names, value] of groups) {
    for (const name of names) url.searchParams.set(name, String(value));
  }
  return url;
}

function withPaginationParams(baseUrl, page, perPage) {
  return withParams(baseUrl, [
    [WP_PAGE_PARAMS, page],
    [WP_PAGE_SIZE_PARAMS, perPage],
    [[WP_ALL_PARAM], 1],
  ]);
}

function withOffsetParams(baseUrl, offset, limit) {
  return withParams(baseUrl, [
    [WP_OFFSET_PARAMS, offset],
    [WP_PAGE_SIZE_PARAMS, limit],
    [[WP_ALL_PARAM], 1],
  ]);
}

function rawLeadKey(row) {
  const id = getField(row, WP_LEAD_FIELDS.wpLeadId);
  if (id) return `wp:${id}`;
  return JSON.stringify(row);
}

async function fetchLeadRows(url, headers, method = "GET") {
  const response = await fetch(url, {
    method,
    headers,
    ...(method === "POST" ? { body: JSON.stringify({}) } : {}),
  });
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    return {
      ok: false,
      status: response.status,
      error: data.message || data.error || API_TEXT.wordpressFetchFailed,
      rows: [],
      totalPages: 0,
    };
  }

  return {
    ok: true,
    rows: parseLeadList(data),
    totalPages: Number(response.headers.get(WP_TOTAL_PAGES_HEADER) || 0),
  };
}

function appendNewRows({ rows, allRows, seen }) {
  let newRows = 0;
  for (const row of rows) {
    const key = rawLeadKey(row);
    if (seen.has(key)) continue;
    seen.add(key);
    allRows.push(row);
    newRows += 1;
  }
  return newRows;
}

async function fetchAllWordPressLeads({ wpUrl, path, headers }) {
  const perPage = Number(process.env.WORDPRESS_LEADS_PER_PAGE || 100);
  const maxPages = Number(process.env.WORDPRESS_LEADS_MAX_PAGES || 50);
  const allRows = [];
  const seen = new Set();
  const pageSizes = [];
  const baseUrl = `${wpUrl}${path}`;

  for (let page = 1; page <= maxPages; page += 1) {
    const pageUrl = withPaginationParams(baseUrl, page, perPage);
    const result = await fetchLeadRows(pageUrl, headers);

    if (!result.ok) {
      if (page > 1 && allRows.length > 0) break;
      return {
        ok: false,
        status: result.status,
        error: result.error,
      };
    }

    const rows = result.rows;
    pageSizes.push(rows.length);
    if (rows.length === 0) break;

    const newRows = appendNewRows({ rows, allRows, seen });

    if (result.totalPages && page >= result.totalPages) break;
    if (!result.totalPages && newRows === 0) break;
  }

  const offsetStep = pageSizes.find((size) => size > 0 && size < perPage) || 5;
  for (
    let offset = offsetStep;
    offset <= offsetStep * maxPages;
    offset += offsetStep
  ) {
    const offsetUrl = withOffsetParams(baseUrl, offset, offsetStep);
    const result = await fetchLeadRows(offsetUrl, headers);
    if (!result.ok || result.rows.length === 0) break;

    pageSizes.push(result.rows.length);
    const newRows = appendNewRows({ rows: result.rows, allRows, seen });
    if (newRows === 0) break;
  }

  return { ok: true, rows: allRows, pageSizes };
}

function uniqueValues(values) {
  return [...new Set(values.filter(Boolean))];
}

function candidateLeadPaths() {
  return uniqueValues([
    process.env.WORDPRESS_LEADS_PATH,
    ...WP_LEAD_LIST_PATHS,
  ]).map((path) => (path.startsWith("/") ? path : `/${path}`));
}

async function fetchAllWordPressLeadsFromAnyRoute({ wpUrl, headers }) {
  const attempts = [];

  for (const path of candidateLeadPaths()) {
    const result = await fetchAllWordPressLeads({ wpUrl, path, headers });
    attempts.push({
      path,
      method: "GET",
      ok: result.ok,
      count: result.rows?.length || 0,
      error: result.error,
      status: result.status,
    });
    if (result.ok && result.rows.length > 0) {
      return { ...result, path, method: "GET", attempts };
    }
  }

  for (const path of candidateLeadPaths()) {
    const baseUrl = `${wpUrl}${path}`;
    const result = await fetchLeadRows(
      withPaginationParams(
        baseUrl,
        1,
        Number(process.env.WORDPRESS_LEADS_PER_PAGE || 100),
      ),
      headers,
      "POST",
    );
    attempts.push({
      path,
      method: "POST",
      ok: result.ok,
      count: result.rows?.length || 0,
      error: result.error,
      status: result.status,
    });
    if (result.ok && result.rows.length > 0) {
      return {
        ok: true,
        rows: result.rows,
        pageSizes: [result.rows.length],
        path,
        method: "POST",
        attempts,
      };
    }
  }

  return {
    ok: false,
    status: attempts.find((attempt) => attempt.status)?.status || 404,
    error: API_TEXT.noWordpressLeadListRouteReturned(
      attempts
        .map(
          (attempt) =>
            `${attempt.method} ${attempt.path}${attempt.status ? ` (${attempt.status})` : ""}`,
        )
        .join(", "),
    ),
    attempts,
  };
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "GET") {
    return res.status(405).json({ error: API_TEXT.methodNotAllowed });
  }

  const wpUrl = (process.env.WORDPRESS_SITE_URL || "").replace(/\/+$/, "");
  if (!wpUrl) {
    return res
      .status(500)
      .json({ error: API_TEXT.wordpressSiteUrlNotConfigured });
  }

  const headers = {
    "Content-Type": "application/json",
    [WEBHOOK_SECRET_HEADER]: process.env.WEBHOOK_SECRET || "",
  };

  try {
    const result = await fetchAllWordPressLeadsFromAnyRoute({
      wpUrl,
      headers,
    });

    if (!result.ok) {
      return res
        .status(result.status)
        .json({ error: result.error, attempts: result.attempts });
    }

    const leads = result.rows
      .map(normalizeWpLead)
      .filter(
        (lead) => lead.address || lead.sellerName || lead.email || lead.phone,
      );

    return res.status(200).json({
      leads,
      totalFetched: result.rows.length,
      pageSizes: result.pageSizes,
      sourcePath: result.path,
      sourceMethod: result.method,
    });
  } catch (err) {
    console.error("fetch-wp-leads error:", err);
    return res
      .status(500)
      .json({ error: API_TEXT.failedToFetchWordpressLeads });
  }
}
