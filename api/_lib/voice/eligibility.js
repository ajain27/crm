import { COL } from "./admin.js";
import { phoneKey, toE164 } from "./phone.js";
import { timezoneForAddress, zonedParts } from "./time.js";

// The hard gate in front of every outbound AI call. It runs on the server
// only — the browser just asks — and a call is placed only if every check
// passes. Nothing the agent says can start a call.

import { activeConsent } from "../../../src/utils/voiceShared.js";

export { activeConsent };

// Pure decision from gathered facts, so it's testable on its own.
export function evaluateEligibility({
  config,
  lead,
  userId,
  dncRecord,
  consentEvents,
  recentCalls,
  now = new Date(),
}) {
  const reasons = [];
  // Machine-readable versions of `reasons`. Some stop a whole call queue
  // (switched off, outside hours); the rest only skip one lead.
  const codes = [];
  const block = (code, reason) => {
    codes.push(code);
    reasons.push(reason);
  };
  const phone = toE164(lead?.phone);
  const timezone = timezoneForAddress(lead?.address, config.timezone);

  if (!config.outboundEnabled)
    block("disabled", "Outbound AI calling is switched off (AI_OUTBOUND_ENABLED).");
  if (!lead) block("not_found", "Lead not found.");
  else if (userId && lead.userId !== userId)
    block("not_owner", "This lead belongs to another user.");
  if (lead && !phone) block("no_phone", "The lead has no valid US phone number.");
  if (lead?.doNotCall || dncRecord)
    block("dnc", "The number is on the Do Not Call list.");

  const consent = activeConsent(consentEvents);
  if (!consent)
    block(
      "no_consent",
      "No recorded consent for AI-voice calls to this number. Record the seller's consent first.",
    );

  const local = zonedParts(now, timezone);
  if (local.hour < config.callStartHour || local.hour >= config.callEndHour) {
    block(
      "outside_hours",
      `Outside calling hours: it's ${String(local.hour).padStart(2, "0")}:${String(local.minute).padStart(2, "0")} for the seller (${timezone}); calls are allowed ${config.callStartHour}:00–${config.callEndHour}:00.`,
    );
  }

  const outbound = (recentCalls || []).filter(
    (c) => c.direction === "outbound",
  );
  const monthAgo = now.getTime() - 30 * 24 * 3600 * 1000;
  const inLast30 = outbound.filter((c) => Date.parse(c.createdAt) >= monthAgo);
  if (inLast30.length >= config.maxAttempts)
    block(
      "attempt_limit",
      `Attempt limit reached: ${inLast30.length} AI calls in the last 30 days (max ${config.maxAttempts}).`,
    );
  const last = outbound
    .map((c) => Date.parse(c.createdAt))
    .filter(Number.isFinite)
    .sort((a, b) => b - a)[0];
  const spacingMs = config.minHoursBetweenAttempts * 3600 * 1000;
  if (last && now.getTime() - last < spacingMs) {
    const hours = Math.ceil((spacingMs - (now.getTime() - last)) / 3600000);
    block("too_soon", `Too soon since the last AI call; try again in ~${hours}h.`);
  }
  const live = (recentCalls || []).find(
    (c) =>
      ["initiating", "ringing", "in_progress"].includes(c.status) &&
      now.getTime() - Date.parse(c.createdAt) < 30 * 60 * 1000,
  );
  if (live) block("in_progress", "An AI call to this lead is already in progress.");

  return {
    eligible: reasons.length === 0,
    reasons,
    codes,
    phone,
    timezone,
    consentId: consent?.id || null,
  };
}

// Gathers the facts from Firestore and decides.
export async function checkOutboundEligibility(db, { config, lead, userId }) {
  const key = phoneKey(lead?.phone);
  const [dncSnap, consentSnap, callsSnap] = await Promise.all([
    key ? db.collection(COL.doNotCall).doc(key).get() : null,
    key
      ? db
          .collection(COL.consentEvents)
          .where("phone", "==", `+${key}`)
          .get()
      : null,
    lead?.id
      ? db.collection(COL.calls).where("leadId", "==", lead.id).get()
      : null,
  ]);
  return evaluateEligibility({
    config,
    lead,
    userId,
    dncRecord: dncSnap?.exists ? dncSnap.data() : null,
    consentEvents: (consentSnap?.docs || []).map((d) => ({
      id: d.id,
      ...d.data(),
    })),
    recentCalls: (callsSnap?.docs || []).map((d) => d.data()),
  });
}
