import twilio from "twilio";
import { COL } from "./admin.js";
import { phoneKey, toE164 } from "./phone.js";
import { isStopMessage, smsThreadKey } from "../../../src/utils/smsShared.js";
import { API_TEXT } from "../../../src/constants/strings.js";

const text = (v) => String(v || "").trim();

export function smsConfig(env = process.env) {
  return {
    accountSid: text(env.TWILIO_ACCOUNT_SID),
    authToken: text(env.TWILIO_AUTH_TOKEN),
    messagingServiceSid: text(env.TWILIO_MESSAGING_SERVICE_SID),
    from: toE164(env.TWILIO_SMS_FROM) || toE164("+12184007188"),
    publicBaseUrl: text(env.VOICE_PUBLIC_BASE_URL).replace(/\/+$/, ""),
  };
}

export function isSmsConfigured(c) {
  return Boolean(c.accountSid && c.authToken && (c.messagingServiceSid || c.from));
}

export const smsIncomingUrl = (config) =>
  `${config.publicBaseUrl}/api/voice?action=sms-incoming`;

export function smsSignatureValid(config, signature, params) {
  if (!signature || !config.authToken || !config.publicBaseUrl) return false;
  return twilio.validateRequest(
    config.authToken,
    String(signature),
    smsIncomingUrl(config),
    params,
  );
}

export async function sendSmsMessage(
  db,
  config,
  { userId, to, body, recordType = "", recordId = "", address = "", contactName = "" },
) {
  const target = toE164(to);
  if (!target) {
    return { ok: false, status: 400, error: API_TEXT.notAValidUsPhoneNumber };
  }
  const messageBody = String(body || "").trim();
  if (!messageBody) {
    return { ok: false, status: 400, error: API_TEXT.messageCannotBeEmpty };
  }
  if (messageBody.length > 1600) {
    return { ok: false, status: 400, error: API_TEXT.messageIsTooLongMax1 };
  }

  const key = phoneKey(target);
  if (key) {
    const dncSnap = await db.collection(COL.doNotCall).doc(key).get();
    if (dncSnap.exists) {
      return {
        ok: false,
        status: 403,
        error: API_TEXT.thisNumberIsOnTheDo,
      };
    }
  }

  const client = twilio(config.accountSid, config.authToken);
  const createParams = {
    to: target,
    body: messageBody,
    ...(config.messagingServiceSid
      ? { messagingServiceSid: config.messagingServiceSid }
      : { from: config.from }),
  };

  const sent = await client.messages.create(createParams);
  const now = new Date().toISOString();
  const threadKey = smsThreadKey(target);
  const docRef = db.collection(COL.smsMessages).doc(sent.sid || undefined);
  const record = {
    id: docRef.id,
    threadKey,
    phone: target,
    from: sent.from || config.from || "",
    direction: "outbound",
    body: messageBody,
    status: sent.status || "sent",
    twilioSid: sent.sid || "",
    userId: String(userId || ""),
    recordType: String(recordType || ""),
    recordId: String(recordId || ""),
    address: String(address || ""),
    contactName: String(contactName || ""),
    createdAt: now,
  };
  await docRef.set(record);
  return { ok: true, message: record };
}

export async function recordIncomingSms(db, params = {}) {
  const from = toE164(params.From) || String(params.From || "").trim();
  const to = toE164(params.To) || String(params.To || "").trim();
  const body = String(params.Body || "").trim();
  const sid = String(params.MessageSid || params.SmsSid || "").trim();
  const threadKey = smsThreadKey(from);
  const now = new Date().toISOString();

  if (threadKey && isStopMessage(body)) {
    const key = phoneKey(from);
    if (key) {
      await db.collection(COL.doNotCall).doc(key).set(
        {
          phone: from,
          reason: API_TEXT.smsStopOptOut,
          addedAt: now,
        },
        { merge: true },
      );
    }
  }

  const docRef = sid
    ? db.collection(COL.smsMessages).doc(sid)
    : db.collection(COL.smsMessages).doc();
  const record = {
    id: docRef.id,
    threadKey,
    phone: from,
    to,
    direction: "inbound",
    body,
    status: "received",
    twilioSid: sid,
    createdAt: now,
  };
  await docRef.set(record, { merge: true });
  return record;
}
