import { API_TEXT } from "../../../src/constants/strings.js";
import {
  WEBHOOK_SECRET_HEADER,
  WP_LEAD_BY_EMAIL_PATH,
  WP_LEAD_PATH,
} from "../../../src/constants/wordpressLeads.js";

async function parseBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  return new Promise((resolve) => {
    let raw = "";
    req.on("data", (chunk) => (raw += chunk));
    req.on("end", () => {
      try {
        resolve(JSON.parse(raw));
      } catch {
        resolve({});
      }
    });
  });
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST")
    return res.status(405).json({ error: API_TEXT.methodNotAllowed });

  const body = await parseBody(req);
  const { email, wpLeadId } = body;

  if (!email && !wpLeadId) {
    return res.status(400).json({ error: API_TEXT.emailOrWpleadidRequired });
  }

  const wpUrl = (process.env.WORDPRESS_SITE_URL || "").replace(/\/+$/, "");
  if (!wpUrl)
    return res
      .status(500)
      .json({ error: API_TEXT.wordpressSiteUrlNotConfigured });

  const headers = {
    "Content-Type": "application/json",
    [WEBHOOK_SECRET_HEADER]: process.env.WEBHOOK_SECRET,
  };

  try {
    let resp;

    // Preferred: delete by WordPress lead ID (exact row match in ywe_leads table)
    if (wpLeadId) {
      resp = await fetch(`${wpUrl}${WP_LEAD_PATH}/${wpLeadId}`, {
        method: "DELETE",
        headers,
      });
      console.log(`delete by id=${wpLeadId} status:`, resp.status);
    }

    // Fallback: delete by email. A 404 by exact WordPress ID means the row is already gone.
    if (resp?.status === 404 && wpLeadId) {
      const data = await resp.json().catch(() => ({}));
      return res
        .status(200)
        .json({ success: true, alreadyDeleted: true, details: data });
    }

    if (!resp || !resp.ok) {
      if (!email) {
        const data = resp
          ? await resp.json().catch(() => ({}))
          : { error: API_TEXT.noEmailFallback };
        return res.status(resp?.status ?? 400).json(data);
      }
      resp = await fetch(`${wpUrl}${WP_LEAD_BY_EMAIL_PATH}`, {
        method: "DELETE",
        headers,
        body: JSON.stringify({ email }),
      });
      console.log(`delete by email=${email} status:`, resp.status);
    }

    const data = await resp.json().catch(() => ({}));
    if (resp.status === 404) {
      return res
        .status(200)
        .json({ success: true, alreadyDeleted: true, details: data });
    }
    return res.status(resp.ok ? 200 : resp.status).json(data);
  } catch (err) {
    console.error("delete-wp-lead error:", err);
    return res
      .status(500)
      .json({ error: API_TEXT.failedToDeleteFromWordpress });
  }
}
