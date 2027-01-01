import { APP_TEXT } from "../constants/strings.js";

// Shared SMS helpers used by both browser UI and api/_lib/voice/sms.js.

export const DEFAULT_TWILIO_SMS_FROM = "+12184007188";
export const DEFAULT_CALLBACK_PHONE = "347-450-3572";
export const SMS_TEXT_ONLY_NOTE = `This is my text-only number — if you'd like to call me, please call ${DEFAULT_CALLBACK_PHONE}.`;

export const STOP_KEYWORDS = new Set([
  "stop",
  "stopall",
  "unsubscribe",
  "cancel",
  "end",
  "quit",
]);

export function smsThreadKey(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("1")) return digits.slice(1);
  if (digits.length === 10) return digits;
  return "";
}

export function normalizeSmsPhones(phones = []) {
  const seen = new Set();
  const out = [];
  for (const raw of phones) {
    const str = String(raw || "").trim();
    const key = smsThreadKey(str);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push({ key, number: str });
  }
  return out;
}

export function isStopMessage(body) {
  const clean = String(body || "")
    .trim()
    .toLowerCase()
    .replace(/[.!?,]/g, "");
  return STOP_KEYWORDS.has(clean);
}

// First-time intro text prefilled in the SMS composer when a thread is empty.
export function buildIntroSmsMessage({ address = "" } = {}) {
  const cleanAddress = String(address || "").trim();
  const subject = cleanAddress
    ? `your property at ${cleanAddress}`
    : "your property";
  return APP_TEXT.hiImReachingOutAboutIs(subject);
}
