import {
  addDoc,
  collection,
  doc,
  getDocs,
  onSnapshot,
  query,
  updateDoc,
  where,
} from "firebase/firestore";
import { db } from "./firestoreService";
import { analysisStatuses } from "../components/museAnalysis/analysisStatuses";
import { cleanUserNotes } from "../utils/museNotesShared";
import { museFingerprint } from "../components/museAnalysis/museFingerprint";

// "Analyze with AI": a request per click, in analysisRequests. Muse
// (Meta's AI agent) picks pending requests up from the server
// (api/_lib/museAnalysis.js), analyzes the lead or deal and writes the
// result back onto the same document. `kind` is "lead" (leads) or "deal"
// (properties); `recordId` is the lead's or deal's id. An On Market Deals
// home is kind "listing": it isn't in Firestore, so the request carries it
// (`record`, see onMarketDeals/listingRecord.js).
//   status: pending → in-progress → done (summary, result) | failed (error)
//   A waiting request can be cancelled (status cancelled): Muse is no
//   longer offered it, and a result it sends for it anyway is refused.

// Asks Muse to analyze `record`, a lead, a deal or a listing (`kind`).
// `notes`: what the user wants Muse to consider; left out when blank.
export function requestMuseAnalysis(record, kind, userId, notes) {
  const userNotes = cleanUserNotes(notes);
  return addDoc(collection(db, "analysisRequests"), {
    kind,
    recordId: record.id,
    address: [record.address, record.city, record.state]
      .filter(Boolean)
      .join(", "),
    requestedBy: userId || null,
    // The record as it was asked about: see museFingerprint.
    fingerprint: museFingerprint(record),
    ...(kind === "listing" ? { record } : {}),
    ...(userNotes ? { userNotes } : {}),
    status: "pending",
    requestedAt: new Date().toISOString(),
  });
}

// "Run comps" asks Muse the same way, with kind "comps". The property goes
// with the request, so it works for leads, deals and county records alike;
// its recordId is made from the address, so it never mixes with a lead's
// or deal's analyses, and the same address finds its request again.
export function compsRecordId(address) {
  return `comps:${String(address || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()}`;
}

// `facts`: what the CRM knows of the property; blanks are left out.
export function requestMuseComps(address, facts = {}) {
  return addDoc(collection(db, "analysisRequests"), {
    kind: "comps",
    recordId: compsRecordId(address),
    address,
    property: Object.fromEntries(
      Object.entries(facts).filter(([, v]) => v != null && v !== ""),
    ),
    status: "pending",
    requestedAt: new Date().toISOString(),
  });
}

// The address's comps requests, live (see subscribeLatestMuseAnalysis).
export function subscribeMuseComps(address, onData) {
  return subscribeLatestMuseAnalysis(compsRecordId(address), onData);
}

// When Muse last checked for requests (an ISO time; null when it hasn't
// been noted), live. The server notes it on every poll.
export function subscribeMuseCheckIn(onData) {
  return onSnapshot(
    doc(db, "analysisRequests", "muse-status"),
    (snap) => onData(snap.data()?.lastPollAt || null),
    (err) => console.warn("Couldn't load Muse's last check-in", err),
  );
}

// Cancels a request Muse hasn't answered, so it can be asked again.
export function cancelMuseAnalysis(requestId) {
  return updateDoc(doc(db, "analysisRequests", requestId), {
    status: "cancelled",
    cancelledAt: new Date().toISOString(),
  });
}

// Cancels every request Muse hasn't answered yet under these ids.
export async function cancelWaitingMuseRequests(recordIds) {
  const ids = [recordIds].flat().filter(Boolean);
  if (!ids.length) return;
  const { docs } = await getDocs(
    query(collection(db, "analysisRequests"), where("recordId", "in", ids)),
  );
  await Promise.all(
    docs
      .filter((d) => ["pending", "in-progress"].includes(d.data().status))
      .map((d) => cancelMuseAnalysis(d.id)),
  );
}

// The record's latest request (null when Muse was never asked), live;
// the second argument is its latest finished analysis (or null), the third
// the error when they couldn't be loaded. `recordIds` is one id, or several
// for a record with more than one (see museRecordIds).
export function subscribeLatestMuseAnalysis(recordIds, onData) {
  const ids = [recordIds].flat().filter(Boolean);
  if (!ids.length) {
    onData(null);
    return () => {};
  }
  return onSnapshot(
    query(collection(db, "analysisRequests"), where("recordId", "in", ids)),
    (snap) => {
      const requests = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) =>
          String(b.requestedAt).localeCompare(String(a.requestedAt)),
        );
      onData(
        requests[0] || null,
        requests.find((r) => r.status === "done") || null,
      );
    },
    (err) => {
      console.error("Couldn't load the Muse analysis", err);
      onData(null, null, err);
    },
  );
}

// Where every record's analysis stands, live: { [recordId]: "waiting" |
// "done" }. Asked again after an analysis is waiting; one that failed or was
// cancelled keeps what came before it.
export function subscribeAnalysisStatuses(onData) {
  try {
    return onSnapshot(
      query(
        collection(db, "analysisRequests"),
        where("kind", "in", ["lead", "deal", "listing", "buyer-report"]),
      ),
      (snap) => onData(analysisStatuses(snap.docs.map((d) => d.data()))),
      (err) => console.error("Couldn't load which leads were analyzed", err),
    );
  } catch (err) {
    console.error("Couldn't load which leads were analyzed", err);
    return () => {};
  }
}
