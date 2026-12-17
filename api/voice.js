import { randomUUID, timingSafeEqual } from "crypto";
import { COL, audit, getDb } from "./_lib/voice/admin.js";
import { voiceConfig } from "./_lib/voice/config.js";
import { findLeadsByPhone, leadSummaryForAgent } from "./_lib/voice/crm.js";
import { verifyWebhookSignature } from "./_lib/voice/elevenlabs.js";
import { allVariables, isConfigured, placeOutboundCall } from "./_lib/voice/outbound.js";
import { toE164 } from "./_lib/voice/phone.js";
import { processPostCall } from "./_lib/voice/postCall.js";
import { inboundOpening } from "./_lib/voice/prompt.js";
import { dateInZone } from "./_lib/voice/time.js";
import {
  MAX_QUEUE_SIZE,
  QUEUE_COL,
  advanceQueue,
  createQueue,
  resumeQueue,
} from "./_lib/voice/queue.js";
import { runTool } from "./_lib/voice/tools.js";
import {
  DIALER_ENV_VARS,
  checkDial,
  dialTwiml,
  dialerConfig,
  dialerToken,
  isDialerConfigured,
  parseTwilioBody,
  twilioSignatureValid,
  userIdFromClient,
} from "./_lib/voice/dialer.js";

// One function for the whole voice agent (keeps the Vercel function count
// down), routed by ?action=:
//   start-outbound  CRM → place an approved outbound AI call
//   queue-start     CRM → call the selected leads one after another
//   queue-stop      CRM → stop dialing (a live call finishes normally)
//   queue-resume    CRM → resume a paused queue / move past a stuck call
//   queue-check     CRM page, every few minutes → move past a stuck call
//   tool            ElevenLabs agent → one of the CRM functions (?name=)
//   inbound         ElevenLabs → who is calling (Twilio personalization)
//   webhook         ElevenLabs → post-call transcript + analysis
//   status          CRM → is the agent configured / outbound enabled
//   dialer-token    CRM → Twilio token for the power dialer (person talks)
//   dialer-check    CRM → may this lead be dialed at this number now
//   dialer-twiml    Twilio → what to do with a power-dialer call

// Raw body, needed for the webhook signature. The dev server keeps it as
// req.rawBody; on Vercel the stream is read before req.body is touched.
async function readRawBody(req) {
  if (req.rawBody) return Buffer.from(req.rawBody).toString("utf8");
  const chunks = [];
  try {
    for await (const chunk of req) chunks.push(Buffer.from(chunk));
  } catch {
    /* stream already consumed */
  }
  if (chunks.length) return Buffer.concat(chunks).toString("utf8");
  if (typeof req.body === "string") return req.body;
  if (req.body && typeof req.body === "object") return JSON.stringify(req.body);
  return "";
}

function secretMatches(given, expected) {
  if (!given || !expected) return false;
  const a = Buffer.from(String(given));
  const b = Buffer.from(String(expected));
  return a.length === b.length && timingSafeEqual(a, b);
}

async function crmUserCanCall(db, userId) {
  if (!userId) return false;
  const snap = await db.collection("users").doc(String(userId)).get();
  return snap.exists && snap.data().active !== false && snap.data().role !== "ppc";
}

const NOT_CONFIGURED =
  "Voice agent isn't configured (ELEVENLABS_API_KEY, ELEVENLABS_AGENT_ID, ELEVENLABS_PHONE_NUMBER_ID).";

// ── CRM → start one outbound call ──
async function startOutbound(db, config, body, res) {
  if (!isConfigured(config)) return res.status(500).json({ error: NOT_CONFIGURED });
  const { leadId, userId } = body;
  if (!leadId || !userId) return res.status(400).json({ error: "leadId and userId are required." });
  if (!(await crmUserCanCall(db, userId))) {
    return res.status(403).json({ error: "This account can't start AI calls." });
  }
  const r = await placeOutboundCall(db, config, { leadId, userId });
  if (r.placed) return res.status(200).json({ ok: true, callRef: r.callRef, conversationId: r.conversationId });
  if (r.error) return res.status(502).json({ error: r.error });
  return res.status(409).json({ error: "Call blocked", reasons: r.reasons });
}

// ── CRM → call queue (select leads, call them one after another) ──
async function handleQueue(db, config, action, body, res) {
  const { userId } = body;
  if (!(await crmUserCanCall(db, userId))) {
    return res.status(403).json({ error: "This account can't start AI calls." });
  }

  if (action === "queue-start") {
    if (!isConfigured(config)) return res.status(500).json({ error: NOT_CONFIGURED });
    if (!config.outboundEnabled) {
      return res.status(409).json({ error: "Outbound AI calling is switched off (AI_OUTBOUND_ENABLED)." });
    }
    const leadIds = [...new Set((Array.isArray(body.leadIds) ? body.leadIds : []).map(String).filter(Boolean))];
    if (!leadIds.length) return res.status(400).json({ error: "Select at least one lead." });
    if (leadIds.length > MAX_QUEUE_SIZE) {
      return res.status(400).json({ error: `A queue can hold up to ${MAX_QUEUE_SIZE} leads.` });
    }
    const existing = await db.collection(QUEUE_COL).where("userId", "==", userId).get();
    if (existing.docs.some((d) => ["running", "paused"].includes(d.data().status))) {
      return res.status(409).json({ error: "You already have a call queue. Stop it before starting another." });
    }
    // One call per phone number (a seller's properties share a number).
    const snaps = await db.getAll(...leadIds.map((id) => db.collection(COL.leads).doc(id)));
    const seen = new Set();
    const uniqueIds = leadIds.filter((id, i) => {
      const phone = snaps[i].exists ? toE164(snaps[i].data().phone) : "";
      if (!phone) return true; // the gate skips it with a reason
      if (seen.has(phone)) return false;
      seen.add(phone);
      return true;
    });
    const queue = await createQueue(db, { userId, leadIds: uniqueIds });
    await audit(db, { actor: userId, tool: "call_queue_started", queueId: queue.id, detail: { count: leadIds.length } });
    const result = await advanceQueue(db, config, queue.id, { force: true });
    return res.status(200).json({ ok: true, queueId: queue.id, ...result });
  }

  const snap = await db.collection(QUEUE_COL).doc(String(body.queueId || "")).get();
  if (!snap.exists || snap.data().userId !== userId) return res.status(404).json({ error: "Queue not found." });
  const queue = { id: snap.id, ...snap.data() };

  if (action === "queue-stop") {
    if (!["running", "paused"].includes(queue.status)) return res.status(200).json({ ok: true, status: queue.status });
    // A call already in progress finishes normally; nothing else is dialed.
    await snap.ref.update({ status: "stopped", stoppedAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
    await audit(db, { actor: userId, tool: "call_queue_stopped", queueId: queue.id });
    return res.status(200).json({ ok: true, status: "stopped" });
  }

  const result = await resumeQueue(db, config, queue, { staleOnly: action === "queue-check" });
  if (result.error) return res.status(409).json(result);
  return res.status(200).json({ ok: true, ...result });
}

// ── ElevenLabs agent → CRM function ──
async function handleTool(db, config, req, body, res) {
  const name = String(req.query?.name || body.tool || "");
  const callRef = String(body.call_ref || "");
  if (!callRef) return res.status(200).json({ ok: false, error: "Missing call_ref." });
  const snap = await db.collection(COL.calls).doc(callRef).get();
  if (!snap.exists) return res.status(200).json({ ok: false, error: "Unknown call." });
  const call = { id: snap.id, ...snap.data() };
  // Tools only work during (or just after) the call they belong to.
  if (Date.now() - Date.parse(call.createdAt) > 3 * 3600 * 1000) {
    return res.status(200).json({ ok: false, error: "This call has expired." });
  }
  if (call.status === "initiating" || call.status === "ringing") {
    await db.collection(COL.calls).doc(callRef).update({ status: "in_progress" });
  }
  const args = { ...body };
  delete args.call_ref;
  delete args.tool;
  const result = await runTool({ db, config, call }, name, args);
  return res.status(200).json(result);
}

// ── ElevenLabs → inbound caller lookup (Twilio personalization) ──
async function handleInbound(db, config, body, res) {
  const callerPhone = toE164(body.caller_id) || String(body.caller_id || "");
  const callId = randomUUID();
  let leads = [];
  try {
    leads = await findLeadsByPhone(db, config.ownerUserId, callerPhone);
  } catch (err) {
    console.error("voice inbound lookup failed:", err);
  }
  const lead = [...leads].sort((a, b) =>
    String(b.dateAddedAt || b.dateAdded || "").localeCompare(String(a.dateAddedAt || a.dateAdded || "")),
  )[0];
  await db.collection(COL.calls).doc(callId).set({
    id: callId,
    callId,
    provider: "elevenlabs",
    direction: "inbound",
    status: "in_progress",
    userId: config.ownerUserId,
    leadId: lead?.id || null,
    leadIds: leads.map((l) => l.id),
    sellerId: lead?.id || null,
    propertyId: lead?.id || null,
    customerPhone: callerPhone,
    fromNumber: callerPhone,
    toNumber: body.called_number || "",
    conversationId: body.conversation_id || null,
    callSid: body.call_sid || null,
    createdAt: new Date().toISOString(),
  });
  const s = lead ? leadSummaryForAgent(lead) : null;
  return res.status(200).json({
    type: "conversation_initiation_client_data",
    dynamic_variables: allVariables({
      call_ref: callId,
      call_direction: "inbound",
      opening_line: inboundOpening(),
      first_name: s?.first_name || "",
      last_name: s?.last_name || "",
      property_address: s?.property_address || "",
      lead_source: s?.lead_source || "",
      seller_id: s?.seller_id || "",
      property_id: s?.property_id || "",
      previous_contact: s?.previous_contact ? "true" : "false",
      customer_phone: callerPhone,
      today: dateInZone(new Date(), config.timezone),
    }),
  });
}

// ── Power dialer (a person on the call, through Twilio) ──
async function handleDialer(db, dialer, action, body, res) {
  if (!isDialerConfigured(dialer)) {
    const missing = DIALER_ENV_VARS.filter((name) => !process.env[name]);
    return res.status(500).json({
      error: `The power dialer isn't set up yet (missing ${missing.join(", ") || "a valid DIALER_CALLER_ID"}).`,
    });
  }
  const { userId } = body;
  if (!(await crmUserCanCall(db, userId))) {
    return res.status(403).json({ error: "This account can't place calls." });
  }
  if (action === "dialer-token") return res.status(200).json({ token: dialerToken(dialer, userId) });
  const check = await checkDial(db, dialer, { leadId: body.leadId, userId, phone: body.phone });
  return res.status(200).json(check);
}

// ── Twilio → TwiML for a power-dialer call (checked again here) ──
async function handleDialerTwiml(db, dialer, req, raw, res) {
  const params = parseTwilioBody(raw, req.body);
  res.setHeader("Content-Type", "text/xml");
  if (!twilioSignatureValid(dialer, req.headers["x-twilio-signature"], params)) {
    return res.status(403).send("<Response><Reject/></Response>");
  }
  const userId = userIdFromClient(params.From);
  const check =
    userId && (await crmUserCanCall(db, userId))
      ? await checkDial(db, dialer, { leadId: params.leadId, userId, phone: params.phone })
      : { ok: false, reasons: ["This account can't place calls."] };
  return res.status(200).send(dialTwiml(dialer, check));
}

export default async function handler(req, res) {
  const action = String(req.query?.action || "");
  const config = voiceConfig();
  const dialer = dialerConfig();

  if (req.method === "GET" && action === "status") {
    return res.status(200).json({
      dialerConfigured: isDialerConfigured(dialer),
      configured: isConfigured(config),
      outboundEnabled: config.outboundEnabled,
      transferConfigured: Boolean(config.transferNumber),
      callHours: `${config.callStartHour}:00–${config.callEndHour}:00`,
      timezone: config.timezone,
    });
  }
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const raw = await readRawBody(req);
  if (action === "dialer-twiml") {
    try {
      return await handleDialerTwiml(getDb(), dialer, req, raw, res);
    } catch (err) {
      console.error("voice dialer-twiml failed:", err);
      return res.status(500).send("<Response><Hangup/></Response>");
    }
  }

  let body = {};
  try {
    body = raw ? JSON.parse(raw) : {};
  } catch {
    return res.status(400).json({ error: "Invalid JSON" });
  }

  // Authenticate before touching the database.
  if (action === "tool" || action === "inbound") {
    if (!secretMatches(req.headers["x-agent-secret"], config.toolSecret)) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    if (!config.ownerUserId) return res.status(500).json({ error: "VOICE_OWNER_USER_ID not configured" });
  } else if (action === "webhook") {
    if (!verifyWebhookSignature(raw, req.headers["elevenlabs-signature"], config.webhookSecret)) {
      // 401 isn't retried by ElevenLabs.
      return res.status(401).json({ error: "Invalid signature" });
    }
  } else if (!["start-outbound", "dialer-token", "dialer-check"].includes(action) && !action.startsWith("queue-")) {
    return res.status(404).json({ error: `Unknown action "${action}"` });
  }

  let db;
  try {
    db = getDb();
  } catch (err) {
    console.error("voice: Firebase Admin not configured:", err);
    return res.status(500).json({ error: "Firebase Admin is not configured." });
  }

  try {
    if (action === "start-outbound") return await startOutbound(db, config, body, res);
    if (action === "dialer-token" || action === "dialer-check") return await handleDialer(db, dialer, action, body, res);
    if (["queue-start", "queue-stop", "queue-resume", "queue-check"].includes(action)) {
      return await handleQueue(db, config, action, body, res);
    }
    if (action === "tool") return await handleTool(db, config, req, body, res);
    if (action === "inbound") return await handleInbound(db, config, body, res);
    const result = await processPostCall(db, config, body);
    return res.status(200).json(result);
  } catch (err) {
    console.error(`voice ${action} failed:`, err);
    // 500 → ElevenLabs retries the post-call webhook; processing is idempotent.
    return res.status(500).json({ error: "Internal error" });
  }
}
