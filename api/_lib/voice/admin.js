import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

// Same service-account resolution as api/lead-webhook.js, so the voice agent
// works with whichever Firebase Admin credentials are set in Vercel.
export function getDb() {
  if (!getApps().length) {
    let credential;
    if (process.env.FIREBASE_SERVICE_ACCOUNT_BASE64) {
      credential = cert(
        JSON.parse(
          Buffer.from(
            process.env.FIREBASE_SERVICE_ACCOUNT_BASE64.replace(/\s/g, ""),
            "base64",
          ).toString("utf8"),
        ),
      );
    } else if (process.env.FIREBASE_SERVICE_ACCOUNT) {
      credential = cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT));
    } else {
      credential = cert({
        projectId: process.env.FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n"),
      });
    }
    initializeApp({ credential });
  }
  return getFirestore();
}

// Firestore collections the voice agent reads and writes. Sellers and
// properties stay in `leads` (one lead = one seller + one property, as the
// rest of the CRM already works); everything else is new.
export const COL = {
  leads: "leads",
  calls: "calls",
  followupTasks: "followupTasks",
  appointments: "appointments",
  consentEvents: "consentEvents",
  doNotCall: "doNotCall",
  audit: "aiAuditLog",
  webhookEvents: "voiceWebhookEvents",
  status: "voiceAgentStatus",
};

// Every write the agent makes is logged, so there's a full trail of what the
// AI changed and on which call.
export async function audit(db, entry) {
  try {
    await db.collection(COL.audit).add({
      ...entry,
      at: new Date().toISOString(),
    });
  } catch (err) {
    console.error("voice audit log failed:", err);
  }
}
