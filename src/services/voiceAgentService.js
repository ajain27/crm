// Asks the server to place an outbound AI call. The server checks consent,
// Do Not Call, calling hours and attempt limits; when it refuses, the error
// carries `reasons`.
export async function startAiCall({ leadId, userId }) {
  const res = await fetch("/api/voice?action=start-outbound", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ leadId, userId }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Call failed (${res.status})`);
    err.reasons = data.reasons || [];
    throw err;
  }
  return data;
}

export async function fetchVoiceStatus() {
  const res = await fetch("/api/voice?action=status");
  if (!res.ok) throw new Error(`Status check failed (${res.status})`);
  return res.json();
}

async function queueRequest(action, body) {
  const res = await fetch(`/api/voice?action=${action}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

// Calls the selected leads one after another (the server dials the next
// one when each call ends).
export const startAiQueue = ({ userId, leadIds }) =>
  queueRequest("queue-start", { userId, leadIds });
export const stopAiQueue = ({ userId, queueId }) =>
  queueRequest("queue-stop", { userId, queueId });
export const resumeAiQueue = ({ userId, queueId }) =>
  queueRequest("queue-resume", { userId, queueId });
// Moves past a call that never reported back; never touches a live call.
export const checkAiQueue = ({ userId, queueId }) =>
  queueRequest("queue-check", { userId, queueId });
