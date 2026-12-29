import twilio from "twilio";
import { COL } from "./admin.js";
import { phoneKey, toE164 } from "./phone.js";
import { timezoneForAddress, zonedParts } from "./time.js";
import {
  countyRecordPhones,
  countyRecordState,
  parseCountyDialId,
} from "../../../src/utils/countyRecordShared.js";
import {
  dealFullAddress,
  dealPhones,
  parseDealDialId,
} from "../../../src/utils/dealDialShared.js";
import {
  parsePublicRecordDialId,
  publicRecordPhones,
} from "../../../src/utils/publicRecordsShared.js";
import {
  hedgeFundPhones,
  parseHedgeFundDialId,
} from "../../../src/utils/hedgeFundDialShared.js";
import { parseDialContactId } from "../../../src/utils/dialContactShared.js";

// The power dialer: the CRM page calls leads (and county records, and the
// Dashboard's deals) through Twilio from the
// browser, and a person, not the AI, does the talking. The browser gets a
// short-lived Twilio token; when it places a call, Twilio asks this server
// (dialer-twiml) what to do, and the number is dialed only if the checks
// below pass. CRM logins are checked in the browser only, so these checks
// are what keep the Twilio account from being used to call anyone else.

function num(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

// Pasted settings often carry a stray space or line break, which would make
// Twilio reject the token.
const text = (value) => String(value || "").trim();

export function dialerConfig(env = process.env) {
  return {
    accountSid: text(env.TWILIO_ACCOUNT_SID),
    authToken: text(env.TWILIO_AUTH_TOKEN),
    apiKeySid: text(env.TWILIO_API_KEY_SID),
    apiKeySecret: text(env.TWILIO_API_KEY_SECRET),
    twimlAppSid: text(env.TWILIO_TWIML_APP_SID),
    // The number sellers see: a Twilio number, or your own cell once it's
    // verified in Twilio as an outgoing caller ID.
    callerId: toE164(env.DIALER_CALLER_ID),
    publicBaseUrl: text(env.VOICE_PUBLIC_BASE_URL).replace(/\/+$/, ""),
    timezone: env.VOICE_BUSINESS_TIMEZONE || "America/Los_Angeles",
    // The seller's local time [start, end). The federal limit is 8am–9pm.
    callStartHour: num(env.DIALER_CALL_START_HOUR, 9),
    callEndHour: num(env.DIALER_CALL_END_HOUR, 20),
  };
}

export const DIALER_ENV_VARS = [
  "TWILIO_ACCOUNT_SID",
  "TWILIO_AUTH_TOKEN",
  "TWILIO_API_KEY_SID",
  "TWILIO_API_KEY_SECRET",
  "TWILIO_TWIML_APP_SID",
  "DIALER_CALLER_ID",
  "VOICE_PUBLIC_BASE_URL",
];

export function isDialerConfigured(c) {
  return Boolean(
    c.accountSid &&
    c.authToken &&
    c.apiKeySid &&
    c.apiKeySecret &&
    c.twimlAppSid &&
    c.callerId &&
    c.publicBaseUrl,
  );
}

const IDENTITY_PREFIX = "crm-";

export const identityFor = (userId) => `${IDENTITY_PREFIX}${userId}`;

// "client:crm-abc123" (Twilio's From for a browser call) → "abc123".
export function userIdFromClient(from) {
  const match = String(from || "").match(/^client:crm-(.+)$/);
  return match ? match[1] : "";
}

// Whether `lead` may be dialed at `phone` now. Pure, so it's testable.
export function evaluateDial({
  config,
  lead,
  userId,
  phone,
  dncRecord,
  now = new Date(),
}) {
  const reasons = [];
  const target = toE164(phone);
  const timezone = timezoneForAddress(lead?.address, config.timezone);

  if (!lead) reasons.push("Lead not found.");
  else if (!userId || lead.userId !== userId)
    reasons.push("This lead belongs to another user.");
  if (!target) reasons.push("Not a valid US phone number.");
  else if (
    lead &&
    ![lead.phone, lead.phone2, ...(lead.phones || [])].some(
      (p) => toE164(p) === target,
    )
  )
    reasons.push("That number isn't on this lead.");
  if (lead?.doNotCall || dncRecord)
    reasons.push("The number is on the Do Not Call list.");

  const local = zonedParts(now, timezone);
  if (local.hour < config.callStartHour || local.hour >= config.callEndHour) {
    const hhmm = `${String(local.hour).padStart(2, "0")}:${String(local.minute).padStart(2, "0")}`;
    reasons.push(
      `Outside calling hours: it's ${hhmm} for the seller (${timezone}); calls are allowed ${config.callStartHour}:00–${config.callEndHour}:00.`,
    );
  }
  return { ok: reasons.length === 0, reasons, phone: target, timezone };
}

// A county record as the checks above see a lead: its list's owner, the
// numbers in its phone columns, and its state (for the seller's time zone).
// null when the record doesn't exist or was deleted.
export function countyRecordAsLead(list, rows, rowIndex) {
  if (!list || (list.deletedRows || []).includes(rowIndex)) return null;
  const row = rows[rowIndex];
  if (!Array.isArray(row)) return null;
  const columns = list.columns || [];
  const state = countyRecordState(columns, row);
  return {
    userId: list.userId,
    phones: countyRecordPhones(columns, row),
    address: state ? `, ${state}` : "",
  };
}

// A CRM deal as the checks above see a lead: its owner, the numbers the
// Dashboard shows for it, and its address. null when it doesn't exist.
export function dealAsLead(deal) {
  if (!deal) return null;
  return {
    userId: deal.userId,
    phones: dealPhones(deal),
    address: dealFullAddress(deal),
    doNotCall: deal.doNotCall === true,
  };
}

// A public record as the checks above see a lead: its skip-traced numbers,
// its address, and the user dialing it (public records are shared across
// the workspace unless owned by a specific userId).
export function publicRecordAsLead(record, userId) {
  if (!record) return null;
  return {
    userId: record.userId || userId,
    phones: publicRecordPhones(record),
    address:
      record.address ||
      [record.street, record.city, record.state].filter(Boolean).join(", "),
    doNotCall: record.doNotCall === true,
  };
}

// A hedge fund as the checks above see a lead. Its address is often loose
// ("Austin, TX (HQ)", "Ohio / Midwest"): when no state can be read from it,
// the fund's first state gives the time zone.
export function hedgeFundAsLead(fund, userId) {
  if (!fund) return null;
  const address = String(fund.address || "").replace(/\s*\([^)]*\)\s*$/, "");
  const state = (fund.states || [])[0];
  return {
    userId: fund.userId || userId,
    phones: hedgeFundPhones(fund),
    address: timezoneForAddress(address, "") || !state ? address : `, ${state}`,
    doNotCall: fund.doNotCall === true,
  };
}

// Anyone else called from the CRM (a listing's agent, a buyer, a title
// company) as the checks above see a lead: saved, with the number, by the
// user calling. Their state gives the time zone when the address has none.
export function dialContactAsLead(contact) {
  if (!contact) return null;
  const { address = "", state } = contact;
  return {
    userId: contact.userId,
    phone: contact.phone,
    address: timezoneForAddress(address, "") || !state ? address : `, ${state}`,
  };
}

async function loadCountyRecord(db, { importId, rowIndex }) {
  const ref = db.collection(COL.countyRecordImports).doc(importId);
  const snap = await ref.get();
  if (!snap.exists) return null;
  // Rows are stored in chunks, in file order; read until the one holding it.
  const chunks = await ref.collection("chunks").orderBy("index").get();
  let start = 0;
  for (const chunk of chunks.docs) {
    const rows = JSON.parse(chunk.data().rows || "[]");
    if (rowIndex < start + rows.length) {
      const sparse = [];
      sparse[rowIndex] = rows[rowIndex - start];
      return countyRecordAsLead(snap.data(), sparse, rowIndex);
    }
    start += rows.length;
  }
  return null;
}

export async function checkDial(db, config, { leadId, userId, phone }) {
  const county = parseCountyDialId(leadId);
  const dealId = parseDealDialId(leadId);
  const publicRecordId = parsePublicRecordDialId(leadId);
  const hedgeFundId = parseHedgeFundDialId(leadId);
  const contactId = parseDialContactId(leadId);
  let lead = null;
  if (county) {
    lead = await loadCountyRecord(db, county);
  } else if (dealId) {
    const snap = await db.collection(COL.properties).doc(dealId).get();
    lead = snap.exists ? dealAsLead(snap.data()) : null;
  } else if (publicRecordId) {
    const snap = await db
      .collection(COL.publicRecords)
      .doc(publicRecordId)
      .get();
    lead = snap.exists ? publicRecordAsLead(snap.data(), userId) : null;
  } else if (hedgeFundId) {
    const snap = await db.collection(COL.hedgeFunds).doc(hedgeFundId).get();
    lead = snap.exists ? hedgeFundAsLead(snap.data(), userId) : null;
  } else if (contactId) {
    const snap = await db.collection(COL.dialContacts).doc(contactId).get();
    lead = snap.exists ? dialContactAsLead(snap.data()) : null;
  } else if (leadId) {
    const snap = await db.collection(COL.leads).doc(String(leadId)).get();
    lead = snap.exists ? { id: snap.id, ...snap.data() } : null;
  }
  const key = phoneKey(phone);
  const dncSnap = key
    ? await db.collection(COL.doNotCall).doc(key).get()
    : null;
  return evaluateDial({
    config,
    lead,
    userId,
    phone,
    dncRecord: dncSnap?.exists ? dncSnap.data() : null,
  });
}

// A one-hour token that lets the browser place calls through the TwiML app
// (and nothing else: it can't receive calls or use other Twilio products).
export function dialerToken(config, userId) {
  const { AccessToken } = twilio.jwt;
  const token = new AccessToken(
    config.accountSid,
    config.apiKeySid,
    config.apiKeySecret,
    {
      identity: identityFor(userId),
      ttl: 3600,
    },
  );
  token.addGrant(
    new AccessToken.VoiceGrant({ outgoingApplicationSid: config.twimlAppSid }),
  );
  return token.toJwt();
}

// The address Twilio posts to (the TwiML app's Voice URL), which its
// request signature is computed over.
export const twimlUrl = (config) =>
  `${config.publicBaseUrl}/api/voice?action=dialer-twiml`;

export function twilioSignatureValid(config, signature, params) {
  if (!signature || !config.authToken) return false;
  return twilio.validateRequest(
    config.authToken,
    String(signature),
    twimlUrl(config),
    params,
  );
}

// What Twilio does with the browser's call: ring the seller, showing the
// caller ID; the browser keeps hearing the ring until they answer
// (answerOnBridge), so the page knows whether the call was picked up.
export function dialTwiml(config, check) {
  const response = new twilio.twiml.VoiceResponse();
  if (!check.ok) {
    response.say(`Call blocked. ${check.reasons.join(" ")}`);
    response.hangup();
    return response.toString();
  }
  const dial = response.dial({
    callerId: config.callerId,
    answerOnBridge: true,
    timeout: 25,
  });
  dial.number(check.phone);
  return response.toString();
}

// Twilio posts form fields; the dev server and some runtimes hand over JSON.
export function parseTwilioBody(raw, parsedBody) {
  const text = String(raw || "").trim();
  if (text && !text.startsWith("{"))
    return Object.fromEntries(new URLSearchParams(text));
  if (parsedBody && typeof parsedBody === "object") return { ...parsedBody };
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    return {};
  }
}
