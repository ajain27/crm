// Everything the voice agent is configured with comes from environment
// variables (Vercel → Settings → Environment Variables, or .env.local for
// `npm run dev`). Secrets never reach the browser.

function num(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function voiceConfig(env = process.env) {
  return {
    apiKey: env.ELEVENLABS_API_KEY || "",
    agentId: env.ELEVENLABS_AGENT_ID || "",
    phoneNumberId: env.ELEVENLABS_PHONE_NUMBER_ID || "",
    // HMAC secret ElevenLabs returns when the post-call webhook is created.
    webhookSecret: env.ELEVENLABS_WEBHOOK_SECRET || "",
    // Shared secret the agent's tools and the inbound lookup send in the
    // X-Agent-Secret header.
    toolSecret: env.VOICE_TOOL_SECRET || "",
    // The CRM user whose leads inbound callers are matched against and who
    // owns leads the agent creates.
    ownerUserId: env.VOICE_OWNER_USER_ID || env.WEBHOOK_USER_ID || "",
    // Outbound "campaign" switch: nothing dials unless this is "true".
    outboundEnabled: env.AI_OUTBOUND_ENABLED === "true",
    transferNumber: env.ACQUISITIONS_TRANSFER_NUMBER || "",
    timezone: env.VOICE_BUSINESS_TIMEZONE || "America/Los_Angeles",
    // Outbound calling window in the seller's local time [start, end).
    // Washington allows 8am–8pm; the default stays well inside it, since a
    // call can run several minutes.
    callStartHour: num(env.AI_CALL_START_HOUR, 9),
    callEndHour: num(env.AI_CALL_END_HOUR, 19),
    maxAttempts: num(env.AI_MAX_ATTEMPTS_30_DAYS, 3),
    minHoursBetweenAttempts: num(env.AI_MIN_HOURS_BETWEEN_ATTEMPTS, 24),
    // Appointment slots: weekdays, business hours, in the business timezone.
    apptStartHour: num(env.APPT_START_HOUR, 10),
    apptEndHour: num(env.APPT_END_HOUR, 17),
    apptSlotMinutes: num(env.APPT_SLOT_MINUTES, 30),
    apptLeadHours: num(env.APPT_MIN_NOTICE_HOURS, 2),
    apptDaysAhead: num(env.APPT_DAYS_AHEAD, 7),
  };
}
