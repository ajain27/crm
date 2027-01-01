// Live government public-records fetcher for Socrata SODA APIs, Esri ArcGIS
// REST FeatureServers, and dynamic ArcGIS Online / Socrata Catalog discovery.
// Normalizes heterogeneous municipal/county fields into a clean unified schema.

import {
  buildPublicRecordId,
  classifyDistressCategories,
  getIsoWeekKey,
  inferCityFromSource,
  realPropertyCity,
  isApartmentRecord,
} from "../../../src/utils/publicRecordsShared.js";
import { getStateSources } from "./sources.js";
import { API_TEXT } from "../../../src/constants/strings.js";

const FETCH_TIMEOUT_MS = 12000;
const MAX_RECORDS_PER_FEED = 50;
const MAX_DISCOVERED_FEEDS_PER_QUERY = 2;

// A custom feed can't redirect the server to an address that wasn't checked.
const redirectFor = (feed) => (feed.custom ? "error" : "follow");

async function fetchJson(
  url,
  { headers = {}, timeoutMs = FETCH_TIMEOUT_MS, redirect = "follow" } = {},
) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: {
        Accept: "application/json",
        "User-Agent": "YouWinEstates-PublicRecords/1.0",
        ...headers,
      },
      signal: controller.signal,
      redirect,
    });
    if (!res.ok) {
      throw new Error(API_TEXT.http(res.status));
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

// Picks the first non-empty attribute matching any regex pattern in priority order.
function pickField(attrs, patterns) {
  const entries = Object.entries(attrs || {});
  for (const pattern of patterns) {
    for (const [key, value] of entries) {
      if (value === null || value === undefined) continue;
      const str = typeof value === "object" ? "" : String(value).trim();
      if (!str || str === "null" || str === "N/A") continue;
      if (pattern.test(key)) return str;
    }
  }
  return "";
}

function pickNumber(attrs, patterns) {
  const raw = pickField(attrs, patterns);
  if (!raw) return null;
  const cleaned = raw.replace(/[$,\s]/g, "");
  const num = Number(cleaned);
  return Number.isFinite(num) && num > 0 ? num : null;
}

function parseDateValue(raw) {
  if (!raw) return "";
  // ArcGIS epoch milliseconds
  if (/^\d{12,13}$/.test(String(raw))) {
    const d = new Date(Number(raw));
    if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  }
  const d = new Date(raw);
  if (
    !Number.isNaN(d.getTime()) &&
    d.getFullYear() >= 1990 &&
    d.getFullYear() <= 2100
  ) {
    return d.toISOString().slice(0, 10);
  }
  return String(raw).slice(0, 20);
}

// Extracts street address from common government GIS / Socrata field schemas.
function extractStreet(attrs) {
  const direct = pickField(attrs, [
    /^(originaladdress1|site_?addr|situs_?addr|property_?addr|prop_?addr|violation_?addr|street_?addr|full_?addr|location_?addr|addr_?full|address_?1|address|location|situs)$/i,
    /(site|situs|property|violation|street|parcel).*addr/i,
    /address/i,
  ]);
  if (direct && !/^(mail|owner)/i.test(direct)) return direct;

  // Combine house number + street name if split across columns
  const num = pickField(attrs, [
    /^(house_?num|street_?num|addr_?num|st_?num|bldg_?num|violation_street_number)$/i,
  ]);
  const name = pickField(attrs, [
    /^(street_?name|st_?name|road_?name|violation_street_name)$/i,
  ]);
  if (num && name) return `${num} ${name}`.trim();
  return direct || "";
}

function extractOwner(attrs) {
  const direct = pickField(attrs, [
    /^(owner_?name|owner_?full|taxpayer_?name|taxpayer|violator_?name|respondent|property_?owner|owner1|owner|name_?owner|grantor|decedent|estate_?name)$/i,
    /owner.*name|taxpayer|violator|decedent/i,
  ]);
  if (direct) return direct;
  const first = pickField(attrs, [/owner.*first|first_?name/i]);
  const last = pickField(attrs, [/owner.*last|last_?name/i]);
  return [first, last].filter(Boolean).join(" ").trim();
}

// Normalizes a raw row from Socrata or ArcGIS into a unified PublicRecord object.
export function normalizeGovernmentRow(rawAttrs, meta = {}) {
  const attrs = rawAttrs?.attributes ? rawAttrs.attributes : rawAttrs || {};
  const state = String(meta.state || "").toUpperCase();
  const streetRaw = extractStreet(attrs);
  const parcelId = pickField(attrs, [
    /^(parcel_?id|parcel_?num|parcel_?no|parcel|pin|apn|acct_?num|account_?num|major_?minor|tax_?id)$/i,
    /parcel|apn|\bpin\b/i,
  ]);

  // Require at least a street address or parcel ID to be actionable
  if (!streetRaw && !parcelId) return null;

  // Avoid obviously non-address rows (like coordinates only or empty placeholders)
  const street = streetRaw.replace(/\s+/g, " ").trim();
  const city = realPropertyCity(
    meta.sourceName,
    pickField(attrs, [
      /^(originalcity|site_?city|situs_?city|property_?city|city|municipality|muni|jurisdiction)$/i,
      // Not the owner's city: they may live elsewhere.
      /^(?!.*(mail|owner|taxpayer|violator)).*city/i,
    ]) ||
      meta.city ||
      inferCityFromSource(meta.sourceName),
  );

  const county =
    pickField(attrs, [/^(county|county_?name)$/i]) || meta.county || "";

  const zip = pickField(attrs, [
    /^(originalzip|site_?zip|situs_?zip|property_?zip|zip_?code|zipcode|zip|postal)$/i,
    /^(?!.*(mail|owner|taxpayer|violator)).*zip/i,
  ]).slice(0, 5);

  const ownerName = extractOwner(attrs);
  const mailingAddress = pickField(attrs, [
    /^(mailing_?addr|mail_?addr|owner_?addr|taxpayer_?addr|violator_?addr)/i,
    /mail.*addr|owner.*addr/i,
  ]);

  const status = pickField(attrs, [
    /^(statuscurrent|status|case_?status|violation_?status|disposition|current_?status|payment_?status|stage)$/i,
    /status/i,
  ]);

  const recordTypeDesc = pickField(attrs, [
    /^(recordtypedesc|recordtype|violation_?type|violation_?desc|case_?type|type_?desc|category|sub_?type|program|disposition_?desc|offense|code_?section|bldg_?class|structure_?type|demo_?type|project_?type)$/i,
    /violation|(?<!street_|st_|addr_|mail_|road_|unit_|geom_|geometry_|shape_)type|category|program/i,
  ]);

  const description = pickField(attrs, [
    /^(description|violation_?description|comments|notes|remarks|details|complaint_?desc|summary|narrative)$/i,
    /desc|comment|detail/i,
  ]);

  const violationOrReason = [recordTypeDesc, description]
    .filter(Boolean)
    .filter(
      (v, i, arr) => i === 0 || !arr[0].toLowerCase().includes(v.toLowerCase()),
    )
    .join(" — ")
    .slice(0, 280);

  const amountDue = pickNumber(attrs, [
    /^(amount_?due|balance_?due|total_?due|delinquent_?amt|delinquent_?amount|tax_?due|taxes_?due|fine_?amount|judgment_?amount|owed|amount_?owed|lien_?amount)$/i,
    /(amount|balance|total|tax|fine|lien).*(due|owed|delinq)/i,
  ]);

  const assessedValue = pickNumber(attrs, [
    /^(assessed_?val|assessed_?value|market_?val|market_?value|appraised_?val|tot_?val|total_?value|tax_?val)$/i,
    /assessed|appraised|market_?val/i,
  ]);

  const filedDate = parseDateValue(
    pickField(attrs, [
      /^(opendate|open_?date|entered_?date|ticket_?issued_?date|issued_?date|filed_?date|date_?filed|case_?date|inspection_?date|created_?date|delinquent_?date|sale_?date|record_?date|date)$/i,
      /date/i,
    ]),
  );

  const caseNumber = pickField(attrs, [
    /^(recordnum|case_?num|case_?number|case_?id|ticket_?id|ticket_?number|violation_?id|permit_?num|docket|bvn)$/i,
  ]);

  const directLink =
    (typeof attrs.link === "object" && attrs.link?.url) ||
    pickField(attrs, [/^(url|link|case_?url|record_?url|detail_?url)$/i]) ||
    meta.portalUrl ||
    "";

  const fullAddress = street.includes(",")
    ? street
    : [street, city, [state, zip].filter(Boolean).join(" ")]
        .filter(Boolean)
        .join(", ");

  // Skip apartments / condo units — only pull houses & land.
  const propType = pickField(attrs, [
    /^(property_?type|prop_?type|use_?desc|land_?use|bldg_?type|class_?desc)$/i,
  ]);
  if (
    isApartmentRecord({
      street,
      address: fullAddress,
      violationOrReason,
      propertyType: propType,
      sourceName: meta.sourceName,
    })
  ) {
    return null;
  }

  // Reject out-of-state rows returned by similarly named counties
  // (e.g. "Washington County, UT" inside the WA feed).
  const addrStateMatch = fullAddress.match(/,\s*([A-Z]{2})\s+\d{5}\b/);
  if (addrStateMatch && state && addrStateMatch[1] !== state) {
    return null;
  }

  const { category, categories } = classifyDistressCategories({
    defaultCategory: meta.category || "distressed",
    text: `${meta.sourceName || ""} ${ownerName} ${recordTypeDesc} ${description} ${status}`,
    amountDue,
  });

  const nowIso = meta.pulledAt || new Date().toISOString();
  const pullWeek = meta.pullWeek || getIsoWeekKey(nowIso);

  const id = buildPublicRecordId({
    state,
    street,
    address: fullAddress,
    city,
    parcelId,
  });

  return {
    id,
    state,
    county: county || "",
    city: city || "",
    street: street || `Parcel ${parcelId}`,
    zip,
    address: fullAddress || `Parcel ${parcelId}, ${state}`,
    parcelId,
    ownerName,
    mailingAddress,
    category,
    categories,
    status: status || "Active",
    violationOrReason: violationOrReason || meta.sourceName || "",
    caseNumber,
    amountDue,
    assessedValue,
    filedDate,
    sourceId: meta.sourceId || "",
    sourceName: meta.sourceName || "Government Open Data",
    sourceType: meta.sourceType || "api",
    sourceUrl: directLink,
    firstSeenAt: nowIso,
    lastSeenAt: nowIso,
    pullWeek,
    skipTrace: null,
  };
}

// Queries a Socrata SODA JSON endpoint.
export async function fetchSocrataFeed(feed, stateCode, pulledAt) {
  const url = new URL(feed.url);
  const limit = Math.min(feed.limit || 40, MAX_RECORDS_PER_FEED);
  url.searchParams.set("$limit", String(limit));
  if (feed.where) url.searchParams.set("$where", feed.where);
  if (feed.orderBy) url.searchParams.set("$order", feed.orderBy);

  const headers = {};
  // A custom feed could be anyone's server: it never gets the token.
  if (process.env.SOCRATA_APP_TOKEN && !feed.custom) {
    headers["X-App-Token"] = process.env.SOCRATA_APP_TOKEN;
  }

  let rows;
  try {
    rows = await fetchJson(url.toString(), {
      headers,
      redirect: redirectFor(feed),
    });
  } catch {
    // Retry without $order/$where if schema columns changed
    const fallbackUrl = new URL(feed.url);
    fallbackUrl.searchParams.set("$limit", String(limit));
    rows = await fetchJson(fallbackUrl.toString(), {
      headers,
      redirect: redirectFor(feed),
    });
  }

  if (!Array.isArray(rows)) return [];
  return rows
    .map((row) =>
      normalizeGovernmentRow(row, {
        state: stateCode,
        city: feed.city,
        county: feed.county,
        category: feed.category,
        sourceId: feed.id,
        sourceName: feed.name,
        sourceType: "socrata",
        portalUrl: feed.portalUrl || feed.url,
        pulledAt,
      }),
    )
    .filter(Boolean);
}

// Queries an Esri ArcGIS REST FeatureServer layer.
export async function fetchArcGisFeed(feed, stateCode, pulledAt) {
  const baseUrl = feed.url.replace(/\/query\/?$/i, "").replace(/\/$/, "");
  const queryUrl = new URL(`${baseUrl}/query`);
  const limit = Math.min(feed.limit || 40, MAX_RECORDS_PER_FEED);
  queryUrl.searchParams.set("where", feed.where || "1=1");
  queryUrl.searchParams.set("outFields", "*");
  queryUrl.searchParams.set("returnGeometry", "false");
  queryUrl.searchParams.set("resultRecordCount", String(limit));
  queryUrl.searchParams.set("f", "json");
  if (feed.orderBy) {
    queryUrl.searchParams.set("orderByFields", feed.orderBy);
  }

  let data = await fetchJson(queryUrl.toString(), {
    redirect: redirectFor(feed),
  });
  if (data?.error && (feed.orderBy || (feed.where && feed.where !== "1=1"))) {
    // Retry with simplest safe query if a field name was renamed on the GIS server
    const simpleUrl = new URL(`${baseUrl}/query`);
    simpleUrl.searchParams.set("where", "1=1");
    simpleUrl.searchParams.set("outFields", "*");
    simpleUrl.searchParams.set("returnGeometry", "false");
    simpleUrl.searchParams.set("resultRecordCount", String(limit));
    simpleUrl.searchParams.set("f", "json");
    data = await fetchJson(simpleUrl.toString(), {
      redirect: redirectFor(feed),
    });
  }

  const features = Array.isArray(data?.features) ? data.features : [];
  return features
    .map((feat) =>
      normalizeGovernmentRow(feat.attributes || feat, {
        state: stateCode,
        city: feed.city,
        county: feed.county,
        category: feed.category,
        sourceId: feed.id,
        sourceName: feed.name,
        sourceType: "arcgis",
        portalUrl: feed.portalUrl || baseUrl,
        pulledAt,
      }),
    )
    .filter(Boolean);
}

// Dynamically discovers live public ArcGIS FeatureServers via ArcGIS Online Search API.
async function discoverArcGisFeeds(dq, stateCode) {
  const searchUrl = new URL("https://www.arcgis.com/sharing/rest/search");
  searchUrl.searchParams.set("f", "json");
  searchUrl.searchParams.set("num", "8");
  searchUrl.searchParams.set("sortField", "modified");
  searchUrl.searchParams.set("sortOrder", "desc");
  searchUrl.searchParams.set(
    "q",
    `(${dq.query}) AND type:"Feature Service" AND access:public`,
  );

  const data = await fetchJson(searchUrl.toString(), { timeoutMs: 8000 });
  const results = Array.isArray(data?.results) ? data.results : [];
  const discovered = [];

  for (const item of results) {
    if (!item?.url || !/FeatureServer/i.test(item.url)) continue;
    const layerUrl = /\/\d+$/.test(item.url)
      ? item.url
      : `${item.url.replace(/\/$/, "")}/0`;
    discovered.push({
      id: `arcgis-${stateCode.toLowerCase()}-${item.id}`,
      name: item.title || "ArcGIS Government Dataset",
      type: "arcgis",
      category: dq.category,
      county: dq.defaultCounty || "",
      url: layerUrl,
      portalUrl: `https://www.arcgis.com/home/item.html?id=${item.id}`,
      limit: 25,
    });
    if (discovered.length >= MAX_DISCOVERED_FEEDS_PER_QUERY) break;
  }
  return discovered;
}

// Dynamically discovers public Socrata datasets via the official Socrata Catalog API.
async function discoverSocrataFeeds(dq, stateCode) {
  const searchUrl = new URL("https://api.us.socrata.com/api/catalog/v1");
  searchUrl.searchParams.set("q", dq.query);
  searchUrl.searchParams.set("only", "datasets");
  searchUrl.searchParams.set("limit", "6");

  const data = await fetchJson(searchUrl.toString(), { timeoutMs: 8000 });
  const results = Array.isArray(data?.results) ? data.results : [];
  const discovered = [];

  for (const entry of results) {
    const domain = entry?.metadata?.domain;
    const id = entry?.resource?.id;
    if (!domain || !id) continue;
    // Only accept official .gov / .us / .org civic open-data domains
    if (!/\.(gov|us|org)$/i.test(domain)) continue;
    discovered.push({
      id: `socrata-${stateCode.toLowerCase()}-${id}`,
      name: entry.resource.name || `${domain} Dataset`,
      type: "socrata",
      category: dq.category,
      county: dq.defaultCounty || "",
      url: `https://${domain}/resource/${id}.json`,
      portalUrl: entry.permalink || `https://${domain}/d/${id}`,
      limit: 25,
    });
    if (discovered.length >= MAX_DISCOVERED_FEEDS_PER_QUERY) break;
  }
  return discovered;
}

// Deduplicates records by ID, merging distress categories when the same property
// appears in multiple government feeds (e.g., both Vacant AND Tax Delinquent!).
export function mergePublicRecords(records) {
  const byId = new Map();
  for (const rec of records) {
    if (!rec?.id) continue;
    const existing = byId.get(rec.id);
    if (!existing) {
      byId.set(rec.id, rec);
      continue;
    }
    const mergedCategories = Array.from(
      new Set([
        ...(existing.categories || [existing.category]),
        ...(rec.categories || [rec.category]),
      ]),
    );
    byId.set(rec.id, {
      ...existing,
      ownerName: existing.ownerName || rec.ownerName,
      mailingAddress: existing.mailingAddress || rec.mailingAddress,
      parcelId: existing.parcelId || rec.parcelId,
      county: existing.county || rec.county,
      city: existing.city || rec.city,
      zip: existing.zip || rec.zip,
      amountDue: existing.amountDue ?? rec.amountDue,
      assessedValue: existing.assessedValue ?? rec.assessedValue,
      filedDate: existing.filedDate || rec.filedDate,
      categories: mergedCategories,
      // Keep highest-priority distress category
      category:
        ["probate", "tax_delinquent", "vacant", "distressed"].find((c) =>
          mergedCategories.includes(c),
        ) || existing.category,
      violationOrReason:
        existing.violationOrReason &&
        rec.violationOrReason &&
        existing.violationOrReason !== rec.violationOrReason
          ? `${existing.violationOrReason} | ${rec.violationOrReason}`.slice(
              0,
              360,
            )
          : existing.violationOrReason || rec.violationOrReason,
    });
  }
  return [...byId.values()];
}

// Pulls all configured + dynamically discovered + custom government feeds for one state.
export async function pullStatePublicRecords(
  stateCode,
  { customFeeds = [], enableDiscovery = true } = {},
) {
  const code = String(stateCode || "").toUpperCase();
  const config = getStateSources(code);
  if (!config) {
    throw new Error(API_TEXT.unsupportedState(stateCode));
  }

  const pulledAt = new Date().toISOString();
  const allRecords = [];
  const sourceLogs = [];

  const directFeeds = [
    ...config.feeds,
    ...customFeeds
      .filter((f) => String(f.state || "").toUpperCase() === code && f.url)
      .map((f, idx) => ({
        id: f.id || `custom-${code.toLowerCase()}-${idx}`,
        name: f.name || "Custom Government Feed",
        type:
          f.type ||
          (/FeatureServer|MapServer/i.test(f.url) ? "arcgis" : "socrata"),
        category: f.category || "distressed",
        city: f.city || "",
        county: f.county || "",
        url: f.url,
        portalUrl: f.portalUrl || f.url,
        limit: 40,
        custom: true,
      })),
  ];

  // 1. Run all curated + custom feeds in parallel
  const directResults = await Promise.allSettled(
    directFeeds.map(async (feed) => {
      const rows =
        feed.type === "socrata"
          ? await fetchSocrataFeed(feed, code, pulledAt)
          : await fetchArcGisFeed(feed, code, pulledAt);
      return { feed, rows };
    }),
  );

  for (let i = 0; i < directResults.length; i += 1) {
    const res = directResults[i];
    const feed = directFeeds[i];
    if (res.status === "fulfilled") {
      allRecords.push(...res.value.rows);
      sourceLogs.push({
        id: feed.id,
        name: feed.name,
        category: feed.category,
        type: feed.type,
        url: feed.portalUrl || feed.url,
        status: res.value.rows.length > 0 ? "ok" : "empty",
        count: res.value.rows.length,
      });
    } else {
      sourceLogs.push({
        id: feed.id,
        name: feed.name,
        category: feed.category,
        type: feed.type,
        url: feed.portalUrl || feed.url,
        status: "error",
        count: 0,
        error: res.reason?.message || API_TEXT.requestFailed,
      });
    }
  }

  // 2. Dynamic discovery for broader multi-county & category coverage (especially GA, OK, tax & probate)
  if (enableDiscovery && Array.isArray(config.discoveryQueries)) {
    const seenUrls = new Set(directFeeds.map((f) => f.url.toLowerCase()));
    const discoveredLists = await Promise.allSettled(
      config.discoveryQueries.map((dq) =>
        dq.provider === "socrata"
          ? discoverSocrataFeeds(dq, code)
          : discoverArcGisFeeds(dq, code),
      ),
    );

    const discoveredFeeds = discoveredLists
      .filter((r) => r.status === "fulfilled")
      .flatMap((r) => r.value)
      .filter((f) => {
        const key = f.url.toLowerCase();
        if (seenUrls.has(key)) return false;
        seenUrls.add(key);
        return true;
      })
      .slice(0, 6);

    const discResults = await Promise.allSettled(
      discoveredFeeds.map(async (feed) => {
        const rows =
          feed.type === "socrata"
            ? await fetchSocrataFeed(feed, code, pulledAt)
            : await fetchArcGisFeed(feed, code, pulledAt);
        return { feed, rows };
      }),
    );

    for (let i = 0; i < discResults.length; i += 1) {
      const res = discResults[i];
      const feed = discoveredFeeds[i];
      if (res.status === "fulfilled" && res.value.rows.length > 0) {
        allRecords.push(...res.value.rows);
        sourceLogs.push({
          id: feed.id,
          name: feed.name,
          category: feed.category,
          type: feed.type,
          url: feed.portalUrl || feed.url,
          status: "ok",
          count: res.value.rows.length,
          discovered: true,
        });
      }
    }
  }

  const records = mergePublicRecords(allRecords);

  return {
    state: code,
    pulledAt,
    pullWeek: getIsoWeekKey(pulledAt),
    records,
    sources: sourceLogs,
    countyPortals: config.countyPortals,
  };
}
