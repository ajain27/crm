import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

// Same service-account resolution as api/lead-webhook.js, so the power
// dialer works with whichever Firebase Admin credentials are set in Vercel.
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

// Firestore collections the power dialer reads.
export const COL = {
  leads: "leads",
  users: "users",
  doNotCall: "doNotCall",
  countyRecordImports: "countyRecordImports",
  properties: "properties",
  publicRecords: "publicRecords",
  hedgeFunds: "hedgeFunds",
  dialContacts: "dialContacts",
  smsMessages: "smsMessages",
};
