import { createHmac, timingSafeEqual } from "crypto";

const BASE = "https://api.elevenlabs.io";

async function request(apiKey, method, path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { "xi-api-key": apiKey, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { raw: text };
  }
  if (!res.ok) {
    const detail = data?.detail;
    const message =
      (typeof detail === "string" ? detail : detail?.message) ||
      (detail ? JSON.stringify(detail) : "") ||
      text ||
      res.statusText;
    const err = new Error(`ElevenLabs ${method} ${path} failed (${res.status}): ${message}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

// Places an outbound call through the ElevenLabs-linked Twilio number.
// Returns { success, message, conversation_id, callSid }.
export function startTwilioOutboundCall(config, { toNumber, dynamicVariables }) {
  return request(config.apiKey, "POST", "/v1/convai/twilio/outbound-call", {
    agent_id: config.agentId,
    agent_phone_number_id: config.phoneNumberId,
    to_number: toNumber,
    conversation_initiation_client_data: { dynamic_variables: dynamicVariables },
    telephony_call_config: {
      // Give up on an unanswered call after 30s (default 60s), so a call
      // queue moves on quickly.
      ringing_timeout_secs: 30,
      // Twilio answering-machine detection: hang up on voicemail or fax
      // instead of talking to it. The agent's voicemail_detection tool is
      // the backstop if Twilio misses one.
      twilio_machine_detection: {
        mode: "enable",
        actions: [{ action: "hang_up", answered_by: ["machine_start", "fax"] }],
      },
    },
  });
}

// Removes a conversation (transcript + audio) from ElevenLabs — used when
// the seller declines recording.
export function deleteConversation(config, conversationId) {
  return request(config.apiKey, "DELETE", `/v1/convai/conversations/${encodeURIComponent(conversationId)}`);
}

export { request as elevenLabsRequest };

// Post-call webhook signature, the same check as the official SDK's
// webhooks.constructEvent: header "t=<unix secs>,v0=<hex HMAC-SHA256 of
// `${t}.${rawBody}`>", rejected when older than 30 minutes.
export function verifyWebhookSignature(rawBody, header, secret, nowMs = Date.now()) {
  if (!header || !secret) return false;
  const parts = String(header).split(",");
  const t = parts.find((p) => p.startsWith("t="))?.slice(2);
  const sig = parts.find((p) => p.startsWith("v0="));
  if (!t || !sig) return false;
  if (Number(t) * 1000 < nowMs - 30 * 60 * 1000) return false;
  const expected =
    "v0=" + createHmac("sha256", secret).update(`${t}.${rawBody}`).digest("hex");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
