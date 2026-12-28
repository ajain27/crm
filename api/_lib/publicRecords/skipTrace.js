// Automatic free-site skip tracing for Public Records.
//
// Queries public search indexes (via SERPER_API_KEY, already configured for
// this CRM) across TruePeopleSearch, FastPeopleSearch, USPhoneBook,
// CyberBackgroundChecks, SearchPeopleFree, That'sThem, Whitepages, ClustrMaps,
// and general public web records:
//   1. Infers missing city from `sourceName` (e.g. "City of Detroit ...") so
//      queries are always properly scoped.
//   2. Pass 1 — Searches the property address across free people-search sites
//      and general owner/phone public records in parallel.
//   3. Pass 2 — If an owner name is known (from the record or discovered in
//      Pass 1) and no phone number has been found yet, searches by owner name
//      + city/state across the same free directories.
//   4. Does NOT bypass CAPTCHAs or Cloudflare challenges — if a direct lookup
//      is challenged, it stops cleanly and still returns pre-filled links.

import {
  buildSkipTraceUrls,
  formatUsPhone,
  inferCityFromSource,
  isTollFreePhone,
  parseSkipTraceText,
} from "../../../src/utils/publicRecordsShared.js";
import { missingScraperKey, scrapeHtml } from "../scraper.js";

const FETCH_TIMEOUT_MS = 10000;
const MAX_CRAWL_URLS = 4;
const MAX_PHONES = 5;

const hasRealOwner = (name) => {
  const clean = String(name || "").trim();
  return Boolean(
    clean && !/^(unknown|n\/a|none|owner|taxpayer)\b/i.test(clean),
  );
};

function extractCbcOwnerName(html) {
  const m = String(html || "").match(
    /<span[^>]*class=["'][^"']*name-given[^"']*["'][^>]*>([\s\S]*?)<\/span>/i,
  );
  if (!m) return "";
  return m[1]
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function stripHtmlToText(html) {
  return (
    String(html || "")
      // Strip non-content sections where ad/support/toll-free numbers live.
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
      .replace(/<header[\s\S]*?<\/header>/gi, " ")
      .replace(/<footer[\s\S]*?<\/footer>/gi, " ")
      .replace(/<nav[\s\S]*?<\/nav>/gi, " ")
      .replace(/<aside[\s\S]*?<\/aside>/gi, " ")
      .replace(/<(br|\/p|\/div|\/li|\/tr|\/h[1-6]|\/span|\/a)[^>]*>/gi, "\n")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&")
      .replace(/[ \t]+/g, " ")
      .replace(/\n{2,}/g, "\n")
      .trim()
  );
}

const CHALLENGE_PATTERNS = [
  /cf-turnstile/i,
  /cf-browser-verification/i,
  /just a moment\.\.\./i,
  /attention required!\s*\|\s*cloudflare/i,
  /verify you are human/i,
  /captcha/i,
  /hcaptcha/i,
  /recaptcha/i,
  /perimeterx/i,
  /access denied/i,
];

const IGNORE_NAME_RE =
  /truepeoplesearch|fastpeoplesearch|usphonebook|cyberbackgroundchecks|searchpeoplefree|whitepages|clustrmaps|thatsthem|spokeo|people\s*search|address|property|public\s*record|detroit|michigan|georgia|ohio|oklahoma|washington|county|city\s+of|parcel|unknown|owner|llc|inc\b|corp\b|bank|authority/i;

export function isChallengeResponse(status, html = "") {
  if ([403, 429, 503].includes(status)) return true;
  const sample = String(html || "").slice(0, 12000);
  return CHALLENGE_PATTERNS.some((re) => re.test(sample));
}

function mergePhones(lists) {
  const map = new Map();
  for (const list of lists) {
    for (const item of list || []) {
      const raw = typeof item === "string" ? item : item?.number;
      const digits = String(raw || "")
        .replace(/\D/g, "")
        .slice(-10);
      if (digits.length !== 10 || isTollFreePhone(digits)) continue;
      if (!map.has(digits)) {
        map.set(digits, {
          number: formatUsPhone(digits),
          type: (typeof item === "object" && item?.type) || "Unknown",
          source: (typeof item === "object" && item?.source) || "",
        });
        if (map.size >= MAX_PHONES) return [...map.values()];
      }
    }
  }
  return [...map.values()];
}

function mergeEmails(lists) {
  const set = new Set();
  for (const list of lists) {
    for (const email of list || []) {
      const clean = String(email || "")
        .trim()
        .toLowerCase();
      if (clean) set.add(clean);
    }
  }
  return [...set];
}

function hostLabel(url = "") {
  try {
    const h = new URL(url).hostname.replace(/^www\./, "");
    const map = {
      "truepeoplesearch.com": "TruePeopleSearch",
      "fastpeoplesearch.com": "FastPeopleSearch",
      "usphonebook.com": "USPhoneBook",
      "cyberbackgroundchecks.com": "CyberBackgroundChecks",
      "searchpeoplefree.com": "SearchPeopleFree",
      "thatsthem.com": "That'sThem",
      "whitepages.com": "Whitepages",
      "clustrmaps.com": "ClustrMaps",
      "nuwber.com": "Nuwber",
      "spokeo.com": "Spokeo",
      "unmask.com": "Unmask",
    };
    return map[h] || h;
  } catch {
    return "Public Search";
  }
}

function extractNameFromOrganic(organic = []) {
  for (const item of organic) {
    const title = String(item?.title || "");
    const snippet = String(item?.snippet || "");
    // Common title shapes: "John Smith, Age 58 - Detroit, MI" or "John Smith in Detroit, MI"
    const m = title.match(
      /^([A-Z][a-zA-Z'-]+(?:\s+[A-Z]\.?)?\s+[A-Z][a-zA-Z'-]+)\s*(?:[-|,·]|in\s+[A-Z]|Age\s+\d|\(\d+\))/,
    );
    if (m && !IGNORE_NAME_RE.test(m[1])) {
      return m[1].trim();
    }
    const parsed = parseSkipTraceText(snippet);
    if (parsed.ownerName && !IGNORE_NAME_RE.test(parsed.ownerName)) {
      return parsed.ownerName;
    }
  }
  return "";
}

// Automatic multi-provider web search fallback chain:
//   1. Serper (SERPER_API_KEY) — skipped automatically when out of credits
//   2. Brave Search API (BRAVE_SEARCH_API_KEY, optional free 2,000/mo tier)
//   3. Firecrawl /v2/search (FIRECRAWL_API_KEY, already configured in this CRM)
let serperOutUntil = 0;

async function runSerperQuery(query, apiKey) {
  if (!apiKey || serperOutUntil > Date.now()) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch("https://google.serper.dev/search", {
      method: "POST",
      headers: {
        "X-API-KEY": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ q: query, num: 10 }),
      signal: controller.signal,
    });
    if (!res.ok) {
      if ([400, 402, 403, 429].includes(res.status)) {
        serperOutUntil = Date.now() + 10 * 60 * 1000;
      }
      return null;
    }
    const data = await res.json();
    return Array.isArray(data?.organic) ? data.organic : [];
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function runBraveQuery(query, apiKey) {
  if (!apiKey) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const url = new URL("https://api.search.brave.com/res/v1/web/search");
    url.searchParams.set("q", query);
    url.searchParams.set("count", "10");
    const res = await fetch(url.toString(), {
      headers: {
        Accept: "application/json",
        "X-Subscription-Token": apiKey,
      },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = await res.json();
    const list = Array.isArray(data?.web?.results) ? data.web.results : [];
    return list.map((item) => ({
      title: item.title || "",
      snippet: item.description || "",
      link: item.url || "",
    }));
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function runFirecrawlSearch(query, apiKey) {
  if (!apiKey) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch("https://api.firecrawl.dev/v2/search", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query, limit: 8 }),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = await res.json();
    const list = Array.isArray(data?.data?.web) ? data.data.web : [];
    return list.map((item) => ({
      title: item.title || "",
      snippet: item.description || "",
      link: item.url || "",
    }));
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// Returns array of { title, snippet, link }, or null when every provider failed.
async function runSearchQuery(query, env) {
  if (env?.SERPER_API_KEY) {
    const serper = await runSerperQuery(query, env.SERPER_API_KEY);
    if (serper !== null) return serper;
  }
  if (env?.BRAVE_SEARCH_API_KEY) {
    const brave = await runBraveQuery(query, env.BRAVE_SEARCH_API_KEY);
    if (brave !== null) return brave;
  }
  if (env?.FIRECRAWL_API_KEY) {
    const fc = await runFirecrawlSearch(query, env.FIRECRAWL_API_KEY);
    if (fc !== null) return fc;
  }
  return null;
}

function extractFromOrganic(organic = []) {
  const phones = [];
  const emails = [];
  const matchedUrls = [];
  const seenSites = new Set();

  for (const item of organic) {
    const source = hostLabel(item?.link);
    const text = `${item?.title || ""}\n${item?.snippet || ""}`;
    const parsed = parseSkipTraceText(text);
    if (parsed.phones.length > 0 || parsed.emails.length > 0) {
      seenSites.add(source);
      if (item?.link) matchedUrls.push(item.link);
    }
    for (const p of parsed.phones) {
      phones.push({ ...p, source });
    }
    for (const e of parsed.emails) {
      emails.push(e);
    }
  }

  return {
    ownerName: extractNameFromOrganic(organic),
    phones,
    emails,
    matchedUrls: matchedUrls.slice(0, 6),
    sourcesHit: [...seenSites],
  };
}

// Runs automatic multi-source public search skip tracing for one record.
export async function skipTraceRecord(record, env = process.env) {
  const street = String(
    record.street || record.address?.split(",")[0] || "",
  ).trim();
  const city =
    String(record.city || "").trim() || inferCityFromSource(record.sourceName);
  const state = String(record.state || "")
    .trim()
    .toUpperCase();
  const zip = String(record.zip || "")
    .trim()
    .slice(0, 5);
  const knownOwner = String(record.ownerName || "").trim();

  const urls = buildSkipTraceUrls({
    ownerName: knownOwner,
    street,
    address: record.address,
    city,
    state,
    zip,
    sourceName: record.sourceName,
  });

  const checkedAt = new Date().toISOString();
  const apiKey = env?.SERPER_API_KEY;
  const siteChecks = [];
  let searchWorked = false;
  const phoneLists = [];
  const emailLists = [];
  let foundOwnerName = knownOwner;
  let foundMailingAddress = record.mailingAddress || "";
  let matchedUrls = [];
  const sourcesHit = new Set();

  // Step 1 (PREFERRED): CyberBackgroundChecks first for exact owner name &
  // ordered resident phone numbers (up to 5 maximum).
  if (urls.cyberBackgroundAddress && !missingScraperKey(env, "html")) {
    try {
      const html = await scrapeHtml(urls.cyberBackgroundAddress, env, {
        waitFor: 1500,
      });
      if (html && !isChallengeResponse(200, html)) {
        const parsed = parseSkipTraceText(stripHtmlToText(html));
        const cbcName = extractCbcOwnerName(html);
        if (parsed.phones.length > 0) {
          phoneLists.push(
            parsed.phones
              .slice(0, MAX_PHONES)
              .map((p) => ({ ...p, source: "CyberBackgroundChecks" })),
          );
          sourcesHit.add("CyberBackgroundChecks");
          matchedUrls.unshift(urls.cyberBackgroundAddress);
        }
        if (parsed.emails.length > 0) {
          emailLists.push(parsed.emails);
          sourcesHit.add("CyberBackgroundChecks");
        }
        const detectedName = cbcName || parsed.ownerName;
        if (detectedName && !IGNORE_NAME_RE.test(detectedName)) {
          foundOwnerName = detectedName;
        }
        if (!foundMailingAddress && parsed.mailingAddress) {
          foundMailingAddress = parsed.mailingAddress;
        }
        siteChecks.push({
          site: "CyberBackgroundChecks (Primary)",
          status: parsed.phones.length || detectedName ? "found" : "no_match",
        });
      } else {
        siteChecks.push({
          site: "CyberBackgroundChecks (Primary)",
          status: "blocked_by_verification",
        });
      }
    } catch (err) {
      siteChecks.push({
        site: "CyberBackgroundChecks (Primary)",
        status: err?.status === 503 ? "out_of_credits" : "unavailable",
      });
    }
  }

  // Step 2: Public search index across TruePeopleSearch, FastPeopleSearch,
  // USPhoneBook, SearchPeopleFree, That'sThem, ClustrMaps, Whitepages, Nuwber,
  // Unmask, and general web records — automatically falls back from Serper to
  // Brave Search or Firecrawl /v2/search when Serper is out of credits.
  const hasSearchProvider = Boolean(
    env?.SERPER_API_KEY || env?.BRAVE_SEARCH_API_KEY || env?.FIRECRAWL_API_KEY,
  );
  if (
    (!phoneLists.some((l) => l.length > 0) || !hasRealOwner(foundOwnerName)) &&
    hasSearchProvider &&
    (street || knownOwner)
  ) {
    const locationParts = [city, state].filter(Boolean).join(" ");
    const peopleSites =
      "(site:cyberbackgroundchecks.com OR site:truepeoplesearch.com OR site:fastpeoplesearch.com OR site:usphonebook.com OR site:searchpeoplefree.com OR site:thatsthem.com OR site:clustrmaps.com OR site:whitepages.com OR site:nuwber.com OR site:unmask.com)";

    // Pass 1: Parallel address lookup across free people-search sites + general web
    const pass1Queries = [];
    if (street) {
      pass1Queries.push(`"${street}" ${locationParts || zip} ${peopleSites}`);
      pass1Queries.push(
        `${street} ${city} ${state} owner phone`.trim(),
      );
    }
    if (knownOwner && !/^(unknown|n\/a)/i.test(knownOwner)) {
      pass1Queries.push(
        `"${knownOwner}" ${locationParts || zip} ${peopleSites}`,
      );
    }

    const pass1Results = await Promise.all(
      pass1Queries.map((q) => runSearchQuery(q, env)),
    );
    searchWorked = pass1Results.some(Boolean);
    const pass1Organic = pass1Results.flatMap((r) => r || []);
    const p1 = extractFromOrganic(pass1Organic);

    if (p1.phones.length) phoneLists.push(p1.phones);
    if (p1.emails.length) emailLists.push(p1.emails);
    if (!foundOwnerName && p1.ownerName) foundOwnerName = p1.ownerName;
    p1.sourcesHit.forEach((s) => sourcesHit.add(s));
    matchedUrls = [...matchedUrls, ...p1.matchedUrls];

    siteChecks.push({
      site: "Public Index (TPS / FPS / USPhoneBook / Unmask / Web)",
      status:
        p1.phones.length || p1.emails.length || p1.ownerName
          ? "found"
          : searchWorked
            ? "no_match"
            : "unavailable",
    });

    // Pass 2: If we discovered an owner name but still need a phone number,
    // search specifically for that owner + city/state.
    if (
      foundOwnerName &&
      !phoneLists.some((l) => l.length > 0) &&
      !/^(unknown|n\/a)/i.test(foundOwnerName)
    ) {
      const ownerQuery = `"${foundOwnerName}" ${locationParts || zip} (phone OR wireless OR cell OR ${peopleSites})`;
      const pass2Organic = await runSearchQuery(ownerQuery, env);
      if (pass2Organic) searchWorked = true;
      const p2 = extractFromOrganic(pass2Organic || []);
      if (p2.phones.length) phoneLists.push(p2.phones);
      if (p2.emails.length) emailLists.push(p2.emails);
      p2.sourcesHit.forEach((s) => sourcesHit.add(s));
      matchedUrls = [...matchedUrls, ...p2.matchedUrls];
      siteChecks.push({
        site: `Owner Search (${foundOwnerName})`,
        status:
          p2.phones.length || p2.emails.length
            ? "found"
            : pass2Organic
              ? "no_match"
              : "unavailable",
      });
    }
  } else {
    siteChecks.push({
      site: "Public Search Index",
      status: hasSearchProvider ? "skipped" : "missing_search_key",
    });
  }

  // Step 3: Crawl other free people-search websites (skipping CBC since Step 1
  // already tried it) whenever we're still missing phones OR owner name.
  // Stops cleanly on any CAPTCHA / Cloudflare challenge without bypassing it.
  const stillMissingData =
    !phoneLists.some((l) => l.length > 0) || !hasRealOwner(foundOwnerName);
  if (stillMissingData && !missingScraperKey(env, "html")) {
    const alreadyTried = new Set(
      urls.cyberBackgroundAddress ? [urls.cyberBackgroundAddress] : [],
    );
    const crawlCandidates = [
      ...new Set(
        [
          urls.truePeopleAddress,
          urls.fastPeopleAddress,
          urls.usPhoneBookAddress,
          ...matchedUrls,
        ].filter((u) => u && !alreadyTried.has(u)),
      ),
    ].slice(0, MAX_CRAWL_URLS);

    for (const candidateUrl of crawlCandidates) {
      const site = hostLabel(candidateUrl);
      try {
        const html = await scrapeHtml(candidateUrl, env, { waitFor: 1500 });
        if (!html || isChallengeResponse(200, html)) {
          siteChecks.push({
            site: `Crawl ${site}`,
            status: "blocked_by_verification",
          });
          continue;
        }
        const parsed = parseSkipTraceText(stripHtmlToText(html));
        if (parsed.phones.length > 0) {
          phoneLists.push(
            parsed.phones
              .slice(0, MAX_PHONES)
              .map((p) => ({ ...p, source: site })),
          );
          sourcesHit.add(site);
        }
        if (parsed.emails.length > 0) {
          emailLists.push(parsed.emails);
          sourcesHit.add(site);
        }
        if (
          !hasRealOwner(foundOwnerName) &&
          parsed.ownerName &&
          !IGNORE_NAME_RE.test(parsed.ownerName)
        ) {
          foundOwnerName = parsed.ownerName;
          sourcesHit.add(site);
        }
        if (!foundMailingAddress && parsed.mailingAddress) {
          foundMailingAddress = parsed.mailingAddress;
        }
        siteChecks.push({
          site: `Crawl ${site}`,
          status:
            parsed.phones.length || parsed.emails.length || parsed.ownerName
              ? "found"
              : "no_match",
        });
        if (
          phoneLists.some((l) => l.length > 0) &&
          hasRealOwner(foundOwnerName)
        ) {
          break;
        }
      } catch (err) {
        siteChecks.push({
          site: `Crawl ${site}`,
          status: err?.status === 503 ? "out_of_credits" : "unavailable",
        });
      }
    }
  }

  const phones = mergePhones(phoneLists);
  const emails = mergeEmails(emailLists);
  const uniqueUrls = [...new Set(matchedUrls)].slice(0, 6);

  let status = "not_found";
  let message =
    "No publicly indexed phone number was found automatically for this address yet. You can check the links below or add a number manually.";

  if (phones.length > 0 || emails.length > 0) {
    status = "found";
    const srcText = sourcesHit.size
      ? ` via ${[...sourcesHit].slice(0, 3).join(", ")}`
      : "";
    message = `Found ${phones.length} phone${phones.length === 1 ? "" : "s"} and ${emails.length} email${emails.length === 1 ? "" : "s"}${srcText} and saved to lead.`;
  } else if (foundOwnerName && foundOwnerName !== knownOwner) {
    status = "owner_found";
    message = `Found owner "${foundOwnerName}" automatically and saved. No public phone was indexed yet.`;
  }

  // Whether "no phone number" can be believed: at least one search provider
  // (Serper, Brave, or Firecrawl search) answered, and no site was missed for
  // lack of credits or an error. (A site that asks for human verification
  // always does, so it doesn't count.)
  const lookupFinished =
    searchWorked &&
    !siteChecks.some((c) =>
      ["out_of_credits", "unavailable"].includes(c.status),
    );
  if (!phones.length && !lookupFinished) {
    message +=
      " The lookup didn't finish: a search service failed or is out of credits, so try again later.";
  }

  const updatedUrls = buildSkipTraceUrls({
    ownerName: foundOwnerName,
    street,
    address: record.address,
    city,
    state,
    zip,
    sourceName: record.sourceName,
  });

  return {
    status,
    message,
    checkedAt,
    lookupFinished,
    ownerName: foundOwnerName,
    mailingAddress: foundMailingAddress,
    phones,
    emails,
    urls: updatedUrls || urls,
    matchedUrls: uniqueUrls,
    sourcesHit: [...sourcesHit],
    siteChecks,
  };
}
