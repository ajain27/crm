import nodemailer from "nodemailer";
import { AUTOMATION_SENDER_EMAIL } from "../../../src/constants/emailSequence.js";

// Team notifications (hot leads, callback requests, appointments), sent from
// the business Gmail like the PPC lead alerts. Never throws: a failed email
// must not fail a call.

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function recipients(db, ownerUserId) {
  const fromEnv = [process.env.VOICE_NOTIFICATION_EMAILS, process.env.LEAD_NOTIFICATION_EMAILS]
    .filter(Boolean)
    .flatMap((v) => v.split(","))
    .map((v) => v.trim())
    .filter(Boolean);
  if (fromEnv.length) return fromEnv;
  if (!ownerUserId) return [];
  const snap = await db.collection("users").doc(ownerUserId).get();
  return snap.exists && snap.data()?.email ? [snap.data().email] : [];
}

export async function notifyTeam(db, ownerUserId, { subject, heading, rows, summary }) {
  try {
    const pass = process.env.GMAIL_APP_PASSWORD;
    if (!pass) return { skipped: true, reason: "missing_gmail_password" };
    const to = await recipients(db, ownerUserId);
    if (!to.length) return { skipped: true, reason: "missing_recipient" };
    const user = process.env.GMAIL_USER || AUTOMATION_SENDER_EMAIL;
    const shown = rows.filter(([, v]) => v !== undefined && v !== null && v !== "");
    const html = `
      <div style="font-family:Arial,sans-serif;line-height:1.45;color:#0f172a;">
        <h2 style="margin:0 0 12px;">${escapeHtml(heading)}</h2>
        <table style="border-collapse:collapse;">${shown
          .map(
            ([k, v]) =>
              `<tr><td style="padding:6px 12px 6px 0;color:#64748b;">${escapeHtml(k)}</td><td style="padding:6px 0;">${escapeHtml(v)}</td></tr>`,
          )
          .join("")}</table>
        ${summary ? `<p style="margin-top:14px;"><strong>AI call summary:</strong> ${escapeHtml(summary)}</p>` : ""}
      </div>`;
    const text = [heading, "", ...shown.map(([k, v]) => `${k}: ${v}`), "", summary ? `AI call summary: ${summary}` : ""].join("\n");
    await nodemailer
      .createTransport({ service: "gmail", auth: { user, pass } })
      .sendMail({ from: `"You Win Estates" <${user}>`, to, subject, html, text });
    return { skipped: false };
  } catch (err) {
    console.error("voice notification failed:", err);
    return { skipped: false, error: err.message };
  }
}
