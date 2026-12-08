import { randomUUID } from "crypto";
import { COL, audit } from "./admin.js";
import { firstNameOf, leadSummaryForAgent } from "./crm.js";
import { checkOutboundEligibility } from "./eligibility.js";
import { startTwilioOutboundCall } from "./elevenlabs.js";
import { DYNAMIC_VARIABLES, outboundOpening } from "./prompt.js";
import { dateInZone } from "./time.js";

export function allVariables(values) {
  return Object.fromEntries(
    DYNAMIC_VARIABLES.map((k) => [k, values[k] == null ? "" : String(values[k])]),
  );
}

export const isConfigured = (config) =>
  Boolean(config.apiKey && config.agentId && config.phoneNumberId);

// Checks one lead and, if every rule passes, dials it. Used by the single
// "Call with AI" button and by the call queue.
// Returns { placed: true, callRef } | { placed: false, reasons, codes } |
// { placed: false, error }.
export async function placeOutboundCall(db, config, { leadId, userId, queueId = null }) {
  const leadSnap = await db.collection(COL.leads).doc(String(leadId)).get();
  const lead = leadSnap.exists ? { id: leadSnap.id, ...leadSnap.data() } : null;

  const check = await checkOutboundEligibility(db, { config, lead, userId });
  if (!check.eligible) {
    await audit(db, { actor: userId, tool: "start_outbound_blocked", leadId, queueId, detail: check.reasons });
    return { placed: false, reasons: check.reasons, codes: check.codes };
  }

  // The call record exists before dialing, so the agent's first tool call
  // always finds it.
  const callId = randomUUID();
  await db.collection(COL.calls).doc(callId).set({
    id: callId,
    callId,
    provider: "elevenlabs",
    direction: "outbound",
    status: "initiating",
    userId: lead.userId,
    initiatedBy: userId,
    queueId,
    leadId: lead.id,
    leadIds: [lead.id],
    sellerId: lead.id,
    propertyId: lead.id,
    customerPhone: check.phone,
    toNumber: check.phone,
    consentId: check.consentId,
    sellerTimezone: check.timezone,
    createdAt: new Date().toISOString(),
  });

  const summary = leadSummaryForAgent(lead);
  const firstName = firstNameOf(lead);
  try {
    const result = await startTwilioOutboundCall(config, {
      toNumber: check.phone,
      dynamicVariables: allVariables({
        call_ref: callId,
        call_direction: "outbound",
        opening_line: outboundOpening(firstName),
        first_name: firstName,
        last_name: summary.last_name,
        property_address: lead.address || "",
        lead_source: lead.source || "",
        seller_id: lead.id,
        property_id: lead.id,
        previous_contact: summary.previous_contact ? "true" : "false",
        customer_phone: check.phone,
        today: dateInZone(new Date(), config.timezone),
      }),
    });
    if (result?.success === false) throw new Error(result.message || "ElevenLabs refused the call");
    await db.collection(COL.calls).doc(callId).update({
      status: "ringing",
      conversationId: result?.conversation_id || null,
      callSid: result?.callSid || null,
    });
    await audit(db, { actor: userId, tool: "start_outbound", leadId: lead.id, callRef: callId, queueId });
    return { placed: true, callRef: callId, conversationId: result?.conversation_id || null };
  } catch (err) {
    console.error("voice outbound call failed:", err);
    await db.collection(COL.calls).doc(callId).update({
      status: "failed",
      failureReason: err.message,
      endedAt: new Date().toISOString(),
    });
    return { placed: false, error: err.message, callRef: callId };
  }
}
