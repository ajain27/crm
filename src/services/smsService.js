// Frontend client for sending outbound SMS via /api/voice?action=sms-send.

export async function requestSendSms(payload) {
  const res = await fetch("/api/voice?action=sms-send", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    throw new Error(data?.error || `Failed to send SMS (HTTP ${res.status}).`);
  }
  return data;
}
