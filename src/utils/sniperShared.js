// Shared config, >100k population cities, "Sniper" deal scoring, and
// outreach SMS message builder for On Market Deals auto-outreach.

import { isAuction } from "../components/onMarketDeals/marketDeals";
import { smsThreadKey } from "./smsShared";
import { APP_TEXT } from "../constants/strings.js";

// US Census incorporated cities with population > 100,000 in target states.
// WA is intentionally excluded from default targets.
export const SNIPER_CITIES_BY_STATE = {
  MI: [
    { city: "Detroit", state: "MI", population: 633218 },
    { city: "Grand Rapids", state: "MI", population: 196608 },
    { city: "Warren", state: "MI", population: 136655 },
    { city: "Sterling Heights", state: "MI", population: 133306 },
    { city: "Ann Arbor", state: "MI", population: 119381 },
    { city: "Lansing", state: "MI", population: 112684 },
    { city: "Dearborn", state: "MI", population: 106834 },
  ],
  GA: [
    { city: "Atlanta", state: "GA", population: 510823 },
    { city: "Augusta", state: "GA", population: 202096 },
    { city: "Columbus", state: "GA", population: 201877 },
    { city: "Macon", state: "GA", population: 156512 },
    { city: "Savannah", state: "GA", population: 147780 },
    { city: "Athens", state: "GA", population: 128628 },
    { city: "Sandy Springs", state: "GA", population: 105793 },
    { city: "South Fulton", state: "GA", population: 110920 },
    { city: "Roswell", state: "GA", population: 100024 },
  ],
  OH: [
    { city: "Columbus", state: "OH", population: 913175 },
    { city: "Cleveland", state: "OH", population: 362656 },
    { city: "Cincinnati", state: "OH", population: 311097 },
    { city: "Toledo", state: "OH", population: 265304 },
    { city: "Akron", state: "OH", population: 188701 },
    { city: "Dayton", state: "OH", population: 135512 },
  ],
};

export const SNIPER_TARGET_STATES = ["MI", "GA", "OH"];

// Focused high-signal keywords to save Firecrawl credits while catching
// motivated / distressed single-family listings.
export const SNIPER_KEYWORDS = [
  '"as is"',
  '"cash only"',
  "fixer",
  '"needs work"',
  '"motivated seller"',
  '"bring all offers"',
  '"estate sale"',
  "rehab",
];

export const DEFAULT_SNIPER_CONFIG = {
  enabled: true,
  mode: "review", // "review" (approve before sending) | "auto"
  states: ["MI", "GA", "OH"],
  minDom: 90, // strictly > 90 days on market
  minScore: 70, // 0-100 sniper threshold
  dailyCap: 10, // max outbound sniper texts per day
  agentCooldownDays: 14, // don't text same agent twice in 14 days
  propertyType: "SINGLE_FAMILY", // single family only
  quietHoursStart: 9,
  quietHoursEnd: 19,
};

// Phrases indicating a distressed / motivated deal worth texting about.
export const DISTRESS_PATTERNS = [
  { label: "as-is", re: /\bas[\s-]?is\b/i },
  { label: APP_TEXT.cashOnly, re: /\bcash\s+(only|buyers?)\b/i },
  { label: APP_TEXT.fixerTlc, re: /\b(fixer|tlc|handyman)\b/i },
  {
    label: APP_TEXT.needsWork,
    re: /\bneeds?\s+(work|rehab|tlc|repairs?|updating)\b/i,
  },
  { label: APP_TEXT.motivatedSeller, re: /\bmotivated\s+seller\b/i },
  { label: APP_TEXT.bringAllOffers, re: /\bbring\s+all\s+offers\b/i },
  {
    label: APP_TEXT.estateProbate,
    re: /\b(estate\s+sale|probate|inherited)\b/i,
  },
  {
    label: APP_TEXT.rehabInvestor,
    re: /\b(rehab|investor\s+special|value[\s-]?add)\b/i,
  },
  { label: APP_TEXT.pricedToSell, re: /\bpriced\s+to\s+sell\b/i },
  {
    label: "distressed",
    re: /\b(distressed|deferred\s+maintenance|fire\s+damage|water\s+damage)\b/i,
  },
  { label: APP_TEXT.tenantOccupied, re: /\btenant[\s-]?occupied\b/i },
];

// Hard-sell / retail / hostile phrases that trigger an instant reject.
export const HARD_SELL_PATTERNS = [
  {
    label: APP_TEXT.newlyRenovated,
    re: /\b(newly|fully|completely|recently|totally)\s+(renovated|remodeled|updated|refurbished)\b/i,
  },
  { label: APP_TEXT.moveInReady, re: /\bmove[\s-]?in\s+ready\b/i },
  { label: "turnkey", re: /\bturn[\s-]?key\b/i },
  { label: "luxury", re: /\bluxury\b/i },
  {
    label: APP_TEXT.newConstruction,
    re: /\b(new\s+construction|newly\s+built|custom\s+build|brand\s+new\s+home)\b/i,
  },
  { label: APP_TEXT.highestAndBest, re: /\bhighest\s+and\s+best\b/i },
  {
    label: APP_TEXT.firmOnPrice,
    re: /\b(firm\s+on\s+price|price\s+is\s+firm)\b/i,
  },
  { label: APP_TEXT.noLowballers, re: /\bno\s+low[\s-]?ball(ers|s)?\b/i },
  { label: APP_TEXT.noWholesalers, re: /\bno\s+wholesal(ers?|ing)\b/i },
  { label: APP_TEXT.noInvestors, re: /\bno\s+investors?\b/i },
  {
    label: APP_TEXT.doNotContact,
    re: /\b(do\s+not\s+contact|do\s+not\s+solicit|no\s+soliciting)\b/i,
  },
  {
    label: APP_TEXT.brandNewKitchen,
    re: /\bbrand\s+new\s+(kitchen|bath|appliances|granite|quartz)\b/i,
  },
];

export function isSingleFamilyListing(listing) {
  const raw = String(
    listing?.homeType || listing?.propertyType || listing?.type || "",
  )
    .trim()
    .toLowerCase();
  if (!raw) return false;
  return (
    raw === "single_family" ||
    raw === "single family" ||
    raw === "single family residence" ||
    raw === "sfr" ||
    raw === "house"
  );
}

export function isPendingOrContingent(listing) {
  const status = String(listing?.statusText || listing?.status || "");
  return /\b(pending|contingent|under\s+contract|sold|coming\s+soon)\b/i.test(
    status,
  );
}

export function extractAgentContact(listing) {
  const agent = listing?.agent || {};
  const name = String(
    agent.name || listing?.agentName || listing?.listingAgentName || "",
  ).trim();
  const phone = String(
    agent.phone || listing?.agentPhone || listing?.listingAgentPhone || "",
  ).trim();
  const key = smsThreadKey(phone);
  return { name, phone, phoneKey: key };
}

export function buildSniperSmsMessage({
  agentName = "",
  street = "",
  address = "",
  daysOnMarket = null,
  senderName = "",
} = {}) {
  const firstName = String(agentName || "")
    .trim()
    .split(/\s+/)[0];
  const propLabel =
    String(street || "").trim() ||
    String(address || "")
      .split(",")[0]
      .trim() ||
    APP_TEXT.yourListing;
  const domText =
    typeof daysOnMarket === "number" && daysOnMarket > 0
      ? APP_TEXT.hasBeenOnTheMarketFor(daysOnMarket)
      : APP_TEXT.isStillOnTheMarket;
  const greeting = firstName ? `Hi ${firstName},` : "Hi,";
  const intro = senderName
    ? `I'm ${String(senderName).trim()} with You Win Estates.`
    : "I'm reaching out from You Win Estates.";
  return `${greeting} ${intro} I saw ${propLabel}${domText} — is the seller still open to a clean cash offer, as-is? This is my text-only number — if you'd like to call me, please call 347-450-3572.`;
}

// Scores a single listing against the Sniper rules.
// Returns { eligible, score, reasons, rejects, agent }.
export function evaluateSniperListing(
  listing,
  config = DEFAULT_SNIPER_CONFIG,
  { sentListingIds = new Set(), recentAgentKeys = new Set() } = {},
) {
  const minDom = Number(config?.minDom ?? 90);
  const minScore = Number(config?.minScore ?? 70);
  const allowedStates = (config?.states || SNIPER_TARGET_STATES).map((s) =>
    String(s).toUpperCase(),
  );
  const rejects = [];
  const reasons = [];
  let score = 0;

  // Hard gates
  const state = String(listing?.state || "").toUpperCase();
  if (!allowedStates.includes(state)) {
    rejects.push(`State ${state || "unknown"} not targeted`);
  }

  if (isAuction(listing)) {
    rejects.push("Auction listing");
  }

  if (isPendingOrContingent(listing)) {
    rejects.push("Pending / under contract");
  }

  if (!isSingleFamilyListing(listing)) {
    rejects.push("Not single family");
  }

  const dom = Number(listing?.daysOnMarket);
  if (!Number.isFinite(dom) || dom <= minDom) {
    rejects.push(
      Number.isFinite(dom)
        ? `Only ${dom} DOM (need > ${minDom})`
        : "Missing days on market",
    );
  }

  if (listing?.id && sentListingIds.has(String(listing.id))) {
    rejects.push("Already queued/sent");
  }

  const agent = extractAgentContact(listing);
  if (agent.phoneKey && recentAgentKeys.has(agent.phoneKey)) {
    rejects.push("Agent on cooldown");
  }

  // Text blob for signal detection
  const textBlob = [
    listing?.description || "",
    ...(Array.isArray(listing?.keywords) ? listing.keywords : []),
  ]
    .join(" ")
    .trim();

  // Hard-sell disqualifiers (instant reject)
  for (const pat of HARD_SELL_PATTERNS) {
    if (pat.re.test(textBlob)) {
      rejects.push(`Hard sell: "${pat.label}"`);
    }
  }

  // Positive scoring
  if (Number.isFinite(dom) && dom > minDom) {
    if (dom >= 181) {
      score += 40;
      reasons.push(`${dom} DOM (+40)`);
    } else if (dom >= 121) {
      score += 30;
      reasons.push(`${dom} DOM (+30)`);
    } else {
      score += 20;
      reasons.push(`${dom} DOM (+20)`);
    }
  }

  let distressPts = 0;
  for (const pat of DISTRESS_PATTERNS) {
    if (pat.re.test(textBlob)) {
      const add = Math.min(12, 40 - distressPts);
      if (add > 0) {
        distressPts += add;
        score += add;
        reasons.push(`${pat.label} (+${add})`);
      }
    }
  }

  const price = Number(listing?.price) || 0;
  const zestimate = Number(listing?.zestimate) || 0;
  if (price > 0 && zestimate > 0) {
    const pctBelow = ((zestimate - price) / zestimate) * 100;
    if (pctBelow >= 12) {
      score += 25;
      reasons.push(`${Math.round(pctBelow)}% below Zestimate (+25)`);
    } else if (pctBelow >= 5) {
      score += 15;
      reasons.push(`${Math.round(pctBelow)}% below Zestimate (+15)`);
    }
  }

  const yearBuilt = Number(listing?.yearBuilt) || 0;
  if (yearBuilt > 1800 && yearBuilt < 1990) {
    score += 10;
    reasons.push(`Built ${yearBuilt} (+10)`);
  }

  const cappedScore = Math.min(100, Math.max(0, score));
  const eligible = rejects.length === 0 && cappedScore >= minScore;

  if (rejects.length === 0 && cappedScore < minScore) {
    rejects.push(`Score ${cappedScore}/100 below ${minScore}`);
  }

  return {
    eligible,
    score: cappedScore,
    reasons,
    rejects,
    agent,
  };
}

export function isWithinQuietHours(now = new Date(), start = 9, end = 19) {
  const hour = now.getHours();
  return hour >= start && hour < end;
}

export function countSentToday(items = [], now = new Date()) {
  const today = now.toISOString().slice(0, 10);
  return items.filter(
    (item) =>
      item?.status === "sent" &&
      String(item?.sentAt || "").slice(0, 10) === today,
  ).length;
}
