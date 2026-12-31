import { addDoc, collection } from "firebase/firestore";
import { db } from "./firestoreService";
import { subscribeLatestMuseAnalysis } from "./museAnalysisStore";

// The end-buyer report: asked of Muse in analysisRequests like an analysis,
// with kind "buyer-report" (see api/_lib/museBuyerReport.js). The request
// carries the address and nothing else the CRM knows of the property. It's
// kept under the address, so a lead, the deal it becomes and its listing
// share one report.
//   status: as in museAnalysisStore; done has `buyerReport`.

export function buyerReportRecordId(address) {
  const key = String(address || "")
    .replace(/,?\s*(USA|United States)\s*$/i, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  return key ? `buyer:${key}` : "";
}

export function requestBuyerReport(address, userId) {
  return addDoc(collection(db, "analysisRequests"), {
    kind: "buyer-report",
    recordId: buyerReportRecordId(address),
    address,
    requestedBy: userId || null,
    status: "pending",
    requestedAt: new Date().toISOString(),
  });
}

// The address's reports, live (see subscribeLatestMuseAnalysis).
export function subscribeBuyerReport(address, onData) {
  return subscribeLatestMuseAnalysis(buyerReportRecordId(address), onData);
}
