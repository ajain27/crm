import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { randomUUID } from "crypto";
import nodemailer from "nodemailer";
import { AUTOMATION_SENDER_EMAIL } from "../src/constants/emailSequence.js";
import { handleMuse } from "./_lib/museAnalysis.js";
import { API_TEXT } from "../src/constants/strings.js";
import {
  LEAD_DEFAULTS,
  NO,
  PPC_SOURCE_TERMS,
  WEBHOOK_LEAD_FIELDS,
  WEBHOOK_SECRET_HEADER,
} from "../src/constants/wordpressLeads.js";

function initAdmin() {
  if (getApps().length) return;
  let credential;
  if (process.env.FIREBASE_SERVICE_ACCOUNT_BASE64) {
    console.log("init: using base64 service account");
    const json = JSON.parse(
      Buffer.from(
        process.env.FIREBASE_SERVICE_ACCOUNT_BASE64.replace(/\s/g, ""),
        "base64",
      ).toString("utf8"),
    );
    console.log("init: project_id =", json.project_id);
    credential = cert(json);
  } else {
    console.log(
      "init: using individual env vars, project =",
      process.env.FIREBASE_PROJECT_ID,
    );
    credential = cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n"),
    });
  }
  initializeApp({ credential });
}

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function isPpcSource(source) {
  const normalized = String(source || "").toLowerCase();
  return PPC_SOURCE_TERMS.some((term) => normalized.includes(term));
}

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function notificationEmailsFromEnv() {
  return [
    process.env.LEAD_NOTIFICATION_EMAILS,
    process.env.LEAD_NOTIFICATION_EMAIL,
    process.env.WEBHOOK_NOTIFICATION_EMAILS,
    process.env.WEBHOOK_NOTIFICATION_EMAIL,
  ]
    .filter(Boolean)
    .flatMap((value) => value.split(","))
    .map((value) => value.trim())
    .filter(Boolean);
}

async function getNotificationEmails(db, userId) {
  const envEmails = notificationEmailsFromEnv();
  if (envEmails.length) return envEmails;

  const userSnap = await db.collection("users").doc(userId).get();
  const userEmail = userSnap.exists ? userSnap.data()?.email : "";
  return userEmail ? [userEmail] : [];
}

function leadNotificationHtml(lead) {
  const rows = Object.entries(API_TEXT.leadEmailLabels)
    .map(([key, label]) => [label, lead[key]])
    .filter(([, value]) => value)
    .map(
      ([label, value]) =>
        `<tr><td style="padding:6px 12px 6px 0;color:#64748b;">${escapeHtml(label)}</td><td style="padding:6px 0;color:#0f172a;">${escapeHtml(value)}</td></tr>`,
    )
    .join("");

  return `
    <div style="font-family:Arial,sans-serif;line-height:1.45;color:#0f172a;">
      <h2 style="margin:0 0 12px;">${API_TEXT.newPpcLeadSubmitted}</h2>
      <table style="border-collapse:collapse;">${rows}</table>
    </div>
  `;
}

// Sent from the business Gmail, youwinestates@gmail.com (only invoices go
// out from info@youwinconcepts.com).
async function sendLeadNotification(db, userId, lead) {
  const user = process.env.GMAIL_USER || AUTOMATION_SENDER_EMAIL;
  const pass = process.env.GMAIL_APP_PASSWORD;
  if (!pass) {
    console.warn(
      "lead-webhook notification skipped: GMAIL_APP_PASSWORD not configured",
    );
    return { skipped: true, reason: "missing_gmail_password" };
  }

  const to = await getNotificationEmails(db, userId);
  if (!to.length) {
    console.warn("lead-webhook notification skipped: no recipient configured");
    return { skipped: true, reason: "missing_recipient" };
  }

  const transport = nodemailer.createTransport({
    service: "gmail",
    auth: { user, pass },
  });
  const info = await transport.sendMail({
    from: `"You Win Estates" <${user}>`,
    to,
    subject: API_TEXT.newPpcLeadSubject(lead.sellerName),
    html: leadNotificationHtml(lead),
    text: [
      API_TEXT.newPpcLeadSubmitted,
      API_TEXT.name(lead.sellerName || ""),
      API_TEXT.email(lead.email || ""),
      API_TEXT.phone(lead.phone || ""),
      API_TEXT.address(lead.address || ""),
      API_TEXT.source(lead.source || ""),
      API_TEXT.dealType(lead.dealType || ""),
      API_TEXT.listingUrl(lead.url || ""),
      API_TEXT.notes(lead.notes || ""),
    ].join("\n"),
  });

  return { skipped: false, id: info.messageId };
}

// Maps flexible WordPress / Zapier field names → lead shape
function mapToLead(body, userId) {
  const field = (name) => {
    for (const key of WEBHOOK_LEAD_FIELDS[name]) {
      const value = body[key];
      if (value !== undefined && value !== null && String(value).trim()) {
        return String(value).trim();
      }
    }
    return "";
  };

  const source = field("source") || LEAD_DEFAULTS.source;

  return {
    ...LEAD_DEFAULTS,
    id: randomUUID(),
    userId,
    dateAdded: todayStr(),
    dateAddedAt: new Date().toISOString(),
    source,
    ppcSource: isPpcSource(source),
    dealType: field("dealType") || LEAD_DEFAULTS.dealType,
    address: field("address"),
    sellerName: field("sellerName"),
    email: field("email"),
    phone: field("phone"),
    agentName: field("agentName"),
    agentPhone: field("agentPhone"),
    url: field("url"),
    followUpDate: field("followUpDate"),
    notes: field("notes"),
    onMarket: field("onMarket") || NO,
    listedPrice: field("listedPrice"),
    rent: field("rent"),
    occupied: field("occupied") || NO,
    wpLeadId: body.wp_lead_id ? Number(body.wp_lead_id) : null,
  };
}

export default async function handler(req, res) {
  // "Analyze with Muse": Muse polls for deals to analyze and posts results
  // here (?muse=pending | result; see api/_lib/museAnalysis.js). Kept in
  // this function because Vercel's plan allows only 12.
  if (req.query?.muse) {
    try {
      initAdmin();
      return await handleMuse(getFirestore(), req, res);
    } catch (err) {
      console.error("lead-webhook muse failed:", err);
      return res.status(500).json({ error: API_TEXT.internalError });
    }
  }

  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader(
    "Access-Control-Allow-Headers",
    `Content-Type, ${WEBHOOK_SECRET_HEADER}`,
  );

  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST")
    return res.status(405).json({ error: API_TEXT.methodNotAllowed });

  // Validate secret — sent as header or query param
  const secret = req.headers[WEBHOOK_SECRET_HEADER] || req.query.secret;
  if (!process.env.WEBHOOK_SECRET || secret !== process.env.WEBHOOK_SECRET) {
    return res.status(401).json({ error: API_TEXT.unauthorized });
  }

  const userId = process.env.WEBHOOK_USER_ID;
  if (!userId) {
    return res.status(500).json({ error: API_TEXT.webhookUserIdNotConfigured });
  }

  try {
    console.log("lead-webhook body wp_lead_id:", req.body?.wp_lead_id);
    initAdmin();
    const db = getFirestore();
    const lead = mapToLead(req.body, userId);

    if (!lead.address && !lead.sellerName && !lead.email && !lead.phone) {
      return res.status(400).json({
        error: API_TEXT.leadMustHaveAtLeastAn,
      });
    }

    await db.collection("leads").doc(lead.id).set(lead);
    let notification = { skipped: true };
    try {
      notification = await sendLeadNotification(db, userId, lead);
    } catch (notificationErr) {
      console.error("lead-webhook notification error:", notificationErr);
      notification = { skipped: false, error: notificationErr.message };
    }

    return res.status(200).json({ success: true, id: lead.id, notification });
  } catch (err) {
    console.error("lead-webhook error:", err);
    return res.status(500).json({ error: API_TEXT.failedToSaveLead });
  }
}
