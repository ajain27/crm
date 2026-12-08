// Pure helpers shared by the browser and the voice agent API
// (api/_lib/voice/). They live under src/ because the dev server proxies
// every /api/* request to the API server, so the browser can't load modules
// from api/.

// US phone numbers to E.164 ("+14255550123"); anything that isn't a valid
// 10-digit US number (with or without the leading 1) is "".
export function toE164(raw) {
  const digits = String(raw || "").replace(/\D/g, "");
  if (digits.length === 10 && /^[2-9]/.test(digits)) return `+1${digits}`;
  if (digits.length === 11 && digits[0] === "1" && /^[2-9]/.test(digits[1]))
    return `+${digits}`;
  return "";
}

// The consent that permits an AI-voice call to this number: the newest
// record that grants AI voice and hasn't been revoked.
export function activeConsent(consentEvents = []) {
  return (
    consentEvents
      .filter((c) => c.aiVoiceConsent === true && !c.revokedAt)
      .sort((a, b) =>
        String(b.consentTimestamp || "").localeCompare(
          String(a.consentTimestamp || ""),
        ),
      )[0] || null
  );
}
