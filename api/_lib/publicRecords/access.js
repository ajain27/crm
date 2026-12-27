// Who may use /api/public-records, and which feed addresses it may fetch.

import { isIP } from "node:net";
import { COL, getDb } from "../voice/admin.js";

const MAX_CUSTOM_FEEDS = 20;

// Pulls and skip traces need an active CRM account that can open the page.
// The id is checked against `users`, as the power dialer does (api/voice.js).
export async function crmUserCanUsePublicRecords(userId, db = getDb()) {
  if (typeof userId !== "string" || !userId || userId.includes("/")) {
    return false;
  }
  const snap = await db.collection(COL.users).doc(userId).get();
  if (!snap.exists) return false;
  const user = snap.data();
  return user.active !== false && user.role !== "ppc";
}

// The scheduled pull writes to Firestore, so it never runs without its secret.
export function hasCronSecret(req, env = process.env) {
  const secret = env.CRON_SECRET;
  return Boolean(secret) && req.headers?.authorization === `Bearer ${secret}`;
}

// Public https sites only: no IP addresses, ports, logins or internal names.
export function isPublicFeedUrl(value) {
  let url;
  try {
    url = new URL(String(value || ""));
  } catch {
    return false;
  }
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  return (
    url.protocol === "https:" &&
    !url.port &&
    !url.username &&
    !url.password &&
    host.includes(".") &&
    !host.startsWith("[") &&
    !isIP(host) &&
    !/\.(local|localhost|internal|lan|home|arpa)$/.test(host)
  );
}

export function safeCustomFeeds(feeds) {
  return (Array.isArray(feeds) ? feeds : [])
    .filter((f) => f && typeof f === "object" && isPublicFeedUrl(f.url))
    .slice(0, MAX_CUSTOM_FEEDS);
}
