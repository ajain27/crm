import { APP_TEXT } from "../constants/strings.js";

// The power dialer's requests to api/voice.js. The server decides whether a
// number may be dialed; Twilio asks it again when the call is placed.

async function dialerRequest(action, body) {
  const res = await fetch(`/api/voice?action=${action}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok)
    throw new Error(data.error || APP_TEXT.requestFailed(res.status));
  return data;
}

export async function fetchDialerToken(userId) {
  const { token } = await dialerRequest("dialer-token", { userId });
  return token;
}

// → { ok, reasons, phone, timezone }
export const checkDial = ({ userId, leadId, phone }) =>
  dialerRequest("dialer-check", { userId, leadId, phone });
