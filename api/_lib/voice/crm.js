import { randomUUID } from "crypto";
import { COL } from "./admin.js";
import { displayPhone, samePhone, toE164 } from "./phone.js";

// ── Mapping the agent's answers onto the CRM's own fields and options ──

const SOURCE = "ai_voice";

export function money(value) {
  const n = Number(String(value ?? "").replace(/[^0-9.]/g, ""));
  if (!Number.isFinite(n) || n <= 0) return "";
  return "$" + Math.round(n).toLocaleString("en-US");
}

// Lead "Who's Living in the Property" options.
export function occupantOption(occupancy) {
  const s = String(occupancy || "").toLowerCase();
  if (!s) return "";
  if (/partial/.test(s)) return "Partially occupied";
  if (/tenant|rent/.test(s)) return "Tenant";
  if (/vacant|empty/.test(s)) return "Vacant";
  if (/family|relative/.test(s)) return "Family Member";
  if (/owner/.test(s)) return "Owner";
  return "";
}

// Lead "Selling Urgency" options.
export function urgencyOption(timeline) {
  const s = String(timeline || "").toLowerCase();
  if (!s) return "";
  if (/no definite|not sure|unsure|don.?t know|explor|no timeline|none/.test(s))
    return "Just exploring";
  if (/immediate|asap|\b7\b|_7_|week|\bnow\b/.test(s)) return "ASAP";
  if (/more[ _]than[ _]90|over 90|90\+/.test(s)) return "3–6 months";
  if (/\b30\b|_30_|\bmonth\b/.test(s) && !/60|90/.test(s))
    return "Within 30 days";
  if (/60|90/.test(s)) return "1–3 months";
  return "";
}

// Lead "Seller Motivation" options.
export function motivationOption(motivation) {
  const s = String(motivation || "").toLowerCase();
  if (!s) return "";
  const rules = [
    [/foreclos|default|auction/, "Pre-Foreclosure"],
    [/inherit|probate|estate|passed away/, "Inherited / Probate"],
    [/divorce|separat/, "Divorce"],
    [/relocat|moving|job/, "Relocating"],
    [/tax/, "Behind on Taxes"],
    [/financ|mortgage|payment|debt|hardship/, "Financial Hardship"],
    [/landlord|tenant/, "Tired Landlord"],
    [/repair|fixer|condition/, "Needs Repairs"],
    [/downsiz|retire/, "Downsizing"],
  ];
  return rules.find(([re]) => re.test(s))?.[1] || "Other";
}

// ── Field-level update policy ──
// The agent may fill a field that's empty, and refresh a value an earlier
// AI call set (only with newer information). A value a person entered is
// never overwritten: a different answer from the seller is recorded as a
// conflict for the team to review instead.

function getPath(obj, path) {
  return path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj);
}

function isEmpty(v) {
  return v == null || v === "" || (Array.isArray(v) && v.length === 0);
}

const sourceKey = (field) => field.replace(/\./g, "__");

export function planLeadUpdate(lead, fields, { callRef, at }) {
  const patch = {};
  const conflicts = [];
  for (const [field, value] of Object.entries(fields)) {
    if (isEmpty(value)) continue;
    const current = getPath(lead, field);
    const src = lead?.aiFieldSources?.[sourceKey(field)];
    if (JSON.stringify(current) === JSON.stringify(value)) continue;

    const writable =
      isEmpty(current) || (src?.source === SOURCE && (!src.at || at >= src.at));
    if (writable) {
      patch[field] = value;
      patch[`aiFieldSources.${sourceKey(field)}`] = {
        source: SOURCE,
        callRef,
        at,
      };
    } else if (src?.source !== SOURCE) {
      conflicts.push({ field, crmValue: current, aiValue: value, callRef, at });
    }
  }
  return { patch, conflicts };
}

export async function applyLeadUpdate(db, leadId, fields, ctx) {
  const ref = db.collection(COL.leads).doc(leadId);
  const snap = await ref.get();
  if (!snap.exists) return { updated: [], conflicts: [] };
  const lead = snap.data();
  const { patch, conflicts } = planLeadUpdate(lead, fields, ctx);
  if (conflicts.length) {
    // Keep the latest 20 so the lead document stays small.
    patch["aiVoice.conflicts"] = [
      ...(lead.aiVoice?.conflicts || []),
      ...conflicts,
    ].slice(-20);
  }
  if (Object.keys(patch).length) await ref.update(patch);
  return {
    updated: Object.keys(fields).filter((f) => f in patch),
    conflicts: conflicts.map((c) => c.field),
  };
}

// ── Lookups ──

// The owner's leads with this phone number. Uses the phoneE164 field when
// it's there; otherwise scans the owner's leads once and fills phoneE164 on
// the matches so the next lookup is a single query.
export async function findLeadsByPhone(db, ownerUserId, phone) {
  const e164 = toE164(phone);
  if (!e164 || !ownerUserId) return [];
  const indexed = await db
    .collection(COL.leads)
    .where("phoneE164", "==", e164)
    .get();
  const fromIndex = indexed.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .filter((l) => l.userId === ownerUserId);
  if (fromIndex.length) return fromIndex;

  const all = await db
    .collection(COL.leads)
    .where("userId", "==", ownerUserId)
    .get();
  const matches = all.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .filter((l) => samePhone(l.phone, e164));
  await Promise.all(
    matches.map((l) =>
      db.collection(COL.leads).doc(l.id).update({ phoneE164: e164 }),
    ),
  );
  return matches;
}

export function normalizeAddress(address) {
  return String(address || "")
    .toLowerCase()
    .replace(/\b(street)\b/g, "st")
    .replace(/\b(avenue)\b/g, "ave")
    .replace(/\b(road)\b/g, "rd")
    .replace(/\b(drive)\b/g, "dr")
    .replace(/\b(lane)\b/g, "ln")
    .replace(/\b(court)\b/g, "ct")
    .replace(/\b(place)\b/g, "pl")
    .replace(/\b(boulevard)\b/g, "blvd")
    .replace(/\b(north)\b/g, "n")
    .replace(/\b(south)\b/g, "s")
    .replace(/\b(east)\b/g, "e")
    .replace(/\b(west)\b/g, "w")
    .replace(/[^a-z0-9]/g, "");
}

// Same street line: compares up to the first comma, so "123 Main St" matches
// "123 Main Street, Everett, WA 98201".
export function sameStreet(a, b) {
  const sa = normalizeAddress(String(a || "").split(",")[0]);
  const sb = normalizeAddress(String(b || "").split(",")[0]);
  return Boolean(sa) && sa === sb;
}

export function sellerName(lead) {
  return (
    [lead?.firstName, lead?.lastName].filter(Boolean).join(" ").trim() ||
    String(lead?.sellerName || "").trim()
  );
}

export function firstNameOf(lead) {
  return (
    String(lead?.firstName || "").trim() ||
    String(lead?.sellerName || "")
      .trim()
      .split(/\s+/)[0] ||
    ""
  );
}

// What the agent is told about a lead: enough to avoid asking again, never
// internal fields.
export function leadSummaryForAgent(lead) {
  const ai = lead.aiVoice || {};
  const p = ai.property || {};
  return {
    seller_id: lead.id,
    property_id: lead.id,
    first_name: firstNameOf(lead),
    last_name: String(lead.lastName || "").trim(),
    property_address: lead.address || "",
    lead_source: lead.source || "",
    lead_status: ai.leadTemperature || "",
    previous_contact: Boolean(ai.lastCallAt || lead.callCount),
    do_not_call: Boolean(lead.doNotCall),
    known: {
      asking_price: lead.askingPrice || "",
      occupancy: lead.occupant || "",
      selling_timeline: lead.sellingUrgency || "",
      motivation: lead.sellerMotivation || "",
      property_type: p.propertyType || "",
      bedrooms: p.bedrooms ?? "",
      bathrooms: p.bathrooms ?? "",
      square_feet: p.squareFeet ?? "",
      year_built: p.yearBuilt ?? "",
      condition: p.condition || "",
      ownership_status: ai.ownershipStatus || "",
      decision_maker: ai.decisionMaker ?? "",
    },
  };
}

// A new lead for a seller the CRM doesn't know yet (an inbound caller), or
// another property of a known seller.
export async function createLead(db, { ownerUserId, phone, address, base }) {
  const id = randomUUID();
  const now = new Date();
  const e164 = toE164(phone);
  const lead = {
    id,
    userId: ownerUserId,
    leadType: "residential",
    dealType: "Wholesale",
    dateAdded: now.toISOString().slice(0, 10),
    dateAddedAt: now.toISOString(),
    source: base?.source || "AI Voice Agent",
    address: address || "",
    firstName: base?.firstName || "",
    lastName: base?.lastName || "",
    sellerName: base ? sellerName(base) : "",
    email: base?.email || "",
    phone: e164 ? displayPhone(e164) : "",
    phoneE164: e164,
    onMarket: "No",
    occupied: "No",
    offerStatus: "Not Sent",
    sellerAccepted: "No",
    offerPrice: "",
    notes: "",
    createdBy: SOURCE,
  };
  await db.collection(COL.leads).doc(id).set(lead);
  return lead;
}
