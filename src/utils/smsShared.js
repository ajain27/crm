// Shared SMS helpers used by both browser UI and api/_lib/voice/sms.js.

export const DEFAULT_TWILIO_SMS_FROM = "+12184007188";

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
export function buildIntroSmsMessage({ contactName = "", address = "" } = {}) {
  const firstName = String(contactName || "")
    .trim()
    .split(/\s+/)[0];
  const cleanAddress = String(address || "").trim();
  const greeting = firstName ? `Hi ${firstName},` : "Hi,";
  const subject = cleanAddress
    ? `your property at ${cleanAddress}`
    : "your property";
  return `${greeting} I'm reaching out about ${subject}. Is it still available?`;
}
