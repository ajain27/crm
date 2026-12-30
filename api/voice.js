import { COL, getDb } from "./_lib/voice/admin.js";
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
import {
  isSmsConfigured,
  recordIncomingSms,
  sendSmsMessage,
  smsConfig,
  smsSignatureValid,
} from "./_lib/voice/sms.js";

// The power dialer & SMS chat server, routed by ?action=:
//   status          CRM → is the dialer / SMS set up
//   dialer-token    CRM → Twilio token for the power dialer (person talks)
//   dialer-check    CRM → may this lead be dialed at this number now
//   dialer-twiml    Twilio → what to do with a power-dialer call
//   sms-send        CRM → send an outbound SMS via Twilio
//   sms-incoming    Twilio → webhook for inbound SMS replies

// Raw body, needed for Twilio's signature check. The dev server keeps it as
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

async function crmUserCanCall(db, userId) {
  if (!userId) return false;
  const snap = await db.collection(COL.users).doc(String(userId)).get();
  return snap.exists && snap.data().active !== false && snap.data().role !== "ppc";
}

// ── CRM → token, or whether a lead may be dialed now ──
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

// ── Twilio → incoming SMS reply webhook ──
async function handleSmsIncoming(db, sms, req, raw, res) {
  const params = parseTwilioBody(raw, req.body);
  res.setHeader("Content-Type", "text/xml");
  if (!smsSignatureValid(sms, req.headers["x-twilio-signature"], params)) {
    return res.status(403).send("<Response></Response>");
  }
  await recordIncomingSms(db, params);
  return res.status(200).send("<Response></Response>");
}

// ── CRM → send outbound SMS ──
async function handleSmsSend(db, sms, body, res) {
  if (!isSmsConfigured(sms)) {
    return res.status(500).json({
      error: "SMS is not configured yet (check TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_MESSAGING_SERVICE_SID or TWILIO_SMS_FROM).",
    });
  }
  const { userId } = body;
  if (!(await crmUserCanCall(db, userId))) {
    return res.status(403).json({ error: "This account can't send messages." });
  }
  const result = await sendSmsMessage(db, sms, body);
  if (!result.ok) {
    return res.status(result.status || 400).json({ error: result.error });
  }
  return res.status(200).json({ message: result.message });
}

export default async function handler(req, res) {
  const action = String(req.query?.action || "");
  const dialer = dialerConfig();
  const sms = smsConfig();

  if (req.method === "GET" && action === "status") {
    return res.status(200).json({
      dialerConfigured: isDialerConfigured(dialer),
      smsConfigured: isSmsConfigured(sms),
    });
  }
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  if (
    ![
      "dialer-token",
      "dialer-check",
      "dialer-twiml",
      "sms-send",
      "sms-incoming",
    ].includes(action)
  ) {
    return res.status(404).json({ error: `Unknown action "${action}"` });
  }

  const raw = await readRawBody(req);
  let db;
  try {
    db = getDb();
  } catch (err) {
    console.error("voice: Firebase Admin not configured:", err);
    if (action === "dialer-twiml") return res.status(500).send("<Response><Hangup/></Response>");
    if (action === "sms-incoming") return res.status(500).send("<Response></Response>");
    return res.status(500).json({ error: "Firebase Admin is not configured." });
  }

  if (action === "dialer-twiml") {
    try {
      return await handleDialerTwiml(db, dialer, req, raw, res);
    } catch (err) {
      console.error("voice dialer-twiml failed:", err);
      return res.status(500).send("<Response><Hangup/></Response>");
    }
  }

  if (action === "sms-incoming") {
    try {
      return await handleSmsIncoming(db, sms, req, raw, res);
    } catch (err) {
      console.error("voice sms-incoming failed:", err);
      return res.status(500).send("<Response></Response>");
    }
  }

  let body = {};
  try {
    body = raw ? JSON.parse(raw) : {};
  } catch {
    return res.status(400).json({ error: "Invalid JSON" });
  }
  try {
    if (action === "sms-send") return await handleSmsSend(db, sms, body, res);
    return await handleDialer(db, dialer, action, body, res);
  } catch (err) {
    console.error(`voice ${action} failed:`, err);
    return res.status(500).json({ error: "Internal error" });
  }
}
