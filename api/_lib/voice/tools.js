import { createHash } from "crypto";
import { FieldValue } from "firebase-admin/firestore";
import { COL, audit } from "./admin.js";
import { availableSlots, bookSlot } from "./calendar.js";
import {
  applyLeadUpdate,
  createLead,
  findLeadsByPhone,
  leadSummaryForAgent,
  money,
  motivationOption,
  occupantOption,
  sameStreet,
  sellerName,
  urgencyOption,
} from "./crm.js";
import { activeConsent } from "./eligibility.js";
import { notifyTeam } from "./notify.js";
import { displayPhone, phoneKey, samePhone, toE164 } from "./phone.js";
import { validateScore } from "./scoring.js";
import { dateInZone, spokenTime } from "./time.js";

// The agent's live function calls. Each handler gets the call record the
// request belongs to and may only touch leads tied to that call: the lead
// it was placed for, leads found by the caller's own phone number, and
// leads it created during the call. Nothing here deletes data, changes a
// contract, or clears a Do Not Call flag.

class ToolError extends Error {}
const fail = (message) => {
  throw new ToolError(message);
};

const clean = (v) => (typeof v === "string" ? v.trim() : v);
const num = (v) => {
  const n = Number(String(v ?? "").replace(/[^0-9.\-]/g, ""));
  return Number.isFinite(n) && String(v ?? "").trim() !== "" ? n : undefined;
};

async function linkLeads(ctx, leadIds, primary) {
  const ids = leadIds.filter((id) => id && !ctx.call.leadIds?.includes(id));
  const patch = {};
  if (ids.length) {
    patch.leadIds = FieldValue.arrayUnion(...ids);
    ctx.call.leadIds = [...(ctx.call.leadIds || []), ...ids];
  }
  if (primary && !ctx.call.leadId) {
    patch.leadId = primary;
    ctx.call.leadId = primary;
  }
  if (Object.keys(patch).length)
    await ctx.db.collection(COL.calls).doc(ctx.call.id).update(patch);
}

async function allowedLead(ctx, leadId) {
  const id = clean(leadId);
  if (!id) fail("seller_id is required.");
  if (!ctx.call.leadIds?.includes(id))
    fail("That seller_id isn't linked to this call. Use the seller_id from lookup_seller or save_seller_information.");
  const snap = await ctx.db.collection(COL.leads).doc(id).get();
  if (!snap.exists) fail("Seller record not found.");
  return { id: snap.id, ...snap.data() };
}

const writeCtx = (ctx) => ({ callRef: ctx.call.id, at: new Date().toISOString() });

async function logWrite(ctx, tool, leadId, detail) {
  await audit(ctx.db, {
    actor: "ai_voice_agent",
    tool,
    callRef: ctx.call.id,
    leadId: leadId || null,
    detail,
  });
}

async function isDnc(ctx, phone) {
  const key = phoneKey(phone);
  if (!key) return false;
  const snap = await ctx.db.collection(COL.doNotCall).doc(key).get();
  return snap.exists;
}

// ── 1. lookup_seller ──
async function lookup_seller(ctx, args) {
  // Only the number on this call can be looked up, so the agent can't be
  // talked into reading out someone else's records.
  const phone = ctx.call.customerPhone;
  const note =
    args.phone && !samePhone(args.phone, phone)
      ? "Only the phone number on this call can be looked up; used that number."
      : undefined;
  const leads = await findLeadsByPhone(ctx.db, ctx.config.ownerUserId, phone);
  if (!leads.length) return { found: false, phone, note };
  const primary =
    leads.find((l) => l.id === ctx.call.leadId) ||
    [...leads].sort((a, b) =>
      String(b.dateAddedAt || b.dateAdded || "").localeCompare(
        String(a.dateAddedAt || a.dateAdded || ""),
      ),
    )[0];
  await linkLeads(ctx, leads.map((l) => l.id), primary.id);
  return {
    found: true,
    ...leadSummaryForAgent(primary),
    other_properties: leads
      .filter((l) => l.id !== primary.id && l.address)
      .map((l) => ({ property_id: l.id, property_address: l.address })),
    note,
  };
}

// ── 2. lookup_property ──
async function lookup_property(ctx, args) {
  const address = clean(args.property_address);
  if (!address) fail("property_address is required.");
  const leads = await findLeadsByPhone(
    ctx.db,
    ctx.config.ownerUserId,
    ctx.call.customerPhone,
  );
  const linked = await Promise.all(
    (ctx.call.leadIds || [])
      .filter((id) => !leads.some((l) => l.id === id))
      .map(async (id) => {
        const s = await ctx.db.collection(COL.leads).doc(id).get();
        return s.exists ? { id: s.id, ...s.data() } : null;
      }),
  );
  const match = [...leads, ...linked.filter(Boolean)].find((l) =>
    sameStreet(l.address, address),
  );
  if (!match) return { found: false, property_address: address };
  await linkLeads(ctx, [match.id], match.id);
  return { found: true, ...leadSummaryForAgent(match) };
}

// ── 3. save_seller_information ──
async function save_seller_information(ctx, args) {
  let sellerId = clean(args.seller_id);
  const firstName = clean(args.first_name) || "";
  const lastName = clean(args.last_name) || "";
  let created = false;

  if (!sellerId) {
    if (ctx.call.leadId) {
      sellerId = ctx.call.leadId;
    } else {
      // An inbound caller the CRM doesn't know: a provisional lead.
      const lead = await createLead(ctx.db, {
        ownerUserId: ctx.config.ownerUserId,
        phone: ctx.call.customerPhone,
        base: { firstName, lastName, email: clean(args.email) || "", source: "AI Voice Agent – Inbound" },
      });
      await linkLeads(ctx, [lead.id], lead.id);
      sellerId = lead.id;
      created = true;
    }
  }
  const lead = await allowedLead(ctx, sellerId);

  const fields = {
    firstName,
    lastName,
    sellerName: [firstName, lastName].filter(Boolean).join(" "),
    email: clean(args.email) || "",
    "aiVoice.ownershipStatus": clean(args.ownership_status) || "",
  };
  if (typeof args.decision_maker === "boolean")
    fields["aiVoice.decisionMaker"] = args.decision_maker;
  if (!lead.phone) fields.phone = displayPhone(ctx.call.customerPhone);
  // A different number the seller gives is kept as an alternate, never
  // swapped in for the number on file.
  if (args.phone && !samePhone(args.phone, lead.phone || ctx.call.customerPhone) && toE164(args.phone))
    fields["aiVoice.alternatePhone"] = displayPhone(args.phone);

  const result = await applyLeadUpdate(ctx.db, lead.id, fields, writeCtx(ctx));
  await logWrite(ctx, "save_seller_information", lead.id, { created, ...result });
  return { ok: true, seller_id: lead.id, created, updated_fields: result.updated, kept_existing_values_for: result.conflicts };
}

// ── 4. update_property_information ──
async function update_property_information(ctx, args) {
  const seller = await allowedLead(ctx, args.seller_id);
  const address = clean(args.property_address);
  if (!address) fail("property_address is required.");

  let target = args.property_id ? await allowedLead(ctx, args.property_id) : seller;
  if (target.address && !sameStreet(target.address, address)) {
    // Another property of the same seller: find it among this call's leads
    // or add it as a new lead, like "Add property for seller" in the CRM.
    const others = await Promise.all(
      (ctx.call.leadIds || []).map((id) => allowedLead(ctx, id).catch(() => null)),
    );
    target = others.find((l) => l && sameStreet(l.address, address));
    if (!target) {
      target = await createLead(ctx.db, {
        ownerUserId: ctx.config.ownerUserId,
        phone: seller.phone || ctx.call.customerPhone,
        address,
        base: seller,
      });
      await linkLeads(ctx, [target.id]);
    }
  }

  const repairs = Array.isArray(args.repairs_needed)
    ? args.repairs_needed.map(String).filter(Boolean)
    : clean(args.repairs_needed)
      ? String(args.repairs_needed).split(/,\s*/)
      : [];
  const fields = {
    address,
    askingPrice: money(args.asking_price),
    occupant: occupantOption(args.occupancy),
    sellingUrgency: urgencyOption(args.selling_timeline),
    sellerMotivation: motivationOption(args.motivation),
    "aiVoice.property.propertyType": clean(args.property_type) || "",
    "aiVoice.property.bedrooms": num(args.bedrooms),
    "aiVoice.property.bathrooms": num(args.bathrooms),
    "aiVoice.property.squareFeet": num(args.square_feet),
    "aiVoice.property.yearBuilt": num(args.year_built),
    "aiVoice.property.condition": clean(args.condition) || "",
    "aiVoice.property.repairsNeeded": repairs,
    "aiVoice.property.occupancy": clean(args.occupancy) || "",
    "aiVoice.property.sellingTimeline": clean(args.selling_timeline) || "",
    "aiVoice.property.motivation": clean(args.motivation) || "",
    "aiVoice.property.mortgageBalance": num(args.mortgage_balance),
  };
  const result = await applyLeadUpdate(ctx.db, target.id, fields, writeCtx(ctx));
  await ctx.db.collection(COL.calls).doc(ctx.call.id).update({ propertyId: target.id });
  await logWrite(ctx, "update_property_information", target.id, result);
  return {
    ok: true,
    seller_id: seller.id,
    property_id: target.id,
    updated_fields: result.updated,
    kept_existing_values_for: result.conflicts,
  };
}

// ── 5. update_lead_qualification ──
async function update_lead_qualification(ctx, args) {
  const lead = await allowedLead(ctx, args.seller_id);
  const score = validateScore(args);
  const at = new Date().toISOString();
  const scoreRecord = {
    leadScore: score.total,
    leadTemperature: score.temperature,
    scoreBreakdown: score.components,
    recommendedAction: score.recommendedAction,
    qualificationSummary: clean(args.qualification_summary) || "",
    scoredAt: at,
    scoredCallRef: ctx.call.id,
  };
  await ctx.db.collection(COL.leads).doc(lead.id).update(
    Object.fromEntries(Object.entries(scoreRecord).map(([k, v]) => [`aiVoice.${k}`, v])),
  );
  await ctx.db.collection(COL.calls).doc(ctx.call.id).update({
    leadScore: score.total,
    leadTemperature: score.temperature,
    scoreBreakdown: score.components,
    recommendedAction: score.recommendedAction,
  });
  await logWrite(ctx, "update_lead_qualification", lead.id, { ...scoreRecord, adjusted: score.adjusted });

  if (score.temperature === "hot" && !ctx.call.hotNotified) {
    await ctx.db.collection(COL.calls).doc(ctx.call.id).update({ hotNotified: true });
    ctx.call.hotNotified = true;
    const fresh = (await ctx.db.collection(COL.leads).doc(lead.id).get()).data();
    await notifyTeam(ctx.db, ctx.config.ownerUserId, hotLeadEmail(fresh, score, scoreRecord.qualificationSummary));
  }
  return {
    ok: true,
    total_score: score.total,
    lead_temperature: score.temperature,
    recommended_action: score.recommendedAction,
    adjusted: score.adjusted,
  };
}

export function hotLeadEmail(lead, score, summary) {
  const p = lead?.aiVoice?.property || {};
  return {
    subject: `🔥 HOT seller lead (${score.total}/100): ${lead?.address || sellerName(lead)}`,
    heading: "🔥 HOT SELLER LEAD – Immediate Follow-up",
    rows: [
      ["Seller", sellerName(lead)],
      ["Phone", lead?.phone],
      ["Property", lead?.address],
      ["Lead Score", `${score.total}/100`],
      ["Status", score.temperature.toUpperCase()],
      ["Motivation", p.motivation || lead?.sellerMotivation],
      ["Condition", p.condition],
      ["Occupancy", p.occupancy || lead?.occupant],
      ["Asking Price", lead?.askingPrice],
      ["Selling Timeline", p.sellingTimeline || lead?.sellingUrgency],
      ["Next Action", "Contact seller immediately."],
    ],
    summary,
  };
}

// ── 6. check_contact_permissions ──
async function check_contact_permissions(ctx) {
  const phone = ctx.call.customerPhone;
  const [dnc, consents] = await Promise.all([
    isDnc(ctx, phone),
    ctx.db.collection(COL.consentEvents).where("phone", "==", toE164(phone)).get(),
  ]);
  const consent = activeConsent(consents.docs.map((d) => d.data()));
  return {
    do_not_call: dnc,
    ai_voice_consent_on_file: Boolean(consent),
    may_schedule_followup: !dnc,
    note: "Outbound calls are approved only by the backend; you can't start calls.",
  };
}

const stableId = (...parts) =>
  createHash("sha1").update(parts.join("|")).digest("hex").slice(0, 20);

// ── 7. create_followup_task ──
async function create_followup_task(ctx, args) {
  const lead = await allowedLead(ctx, args.seller_id);
  if (args.seller_agreed_to_contact !== true)
    return { ok: false, created: false, reason: "Only create a follow-up when the seller agrees to be contacted again." };
  if (lead.doNotCall || (await isDnc(ctx, lead.phone || ctx.call.customerPhone)))
    return { ok: false, created: false, reason: "This number is on the Do Not Call list." };
  const due = new Date(args.due_at);
  const now = Date.now();
  if (Number.isNaN(due.getTime()) || due.getTime() < now - 3600000 || due.getTime() > now + 366 * 86400000)
    return { ok: false, created: false, reason: "due_at must be an ISO 8601 date/time within the next year." };

  const id = `fu_${stableId(ctx.call.id, lead.id, due.toISOString())}`;
  const task = {
    id,
    userId: ctx.config.ownerUserId,
    leadId: lead.id,
    callRef: ctx.call.id,
    taskType: "seller_followup",
    reason: clean(args.reason) || "Seller agreed to a follow-up",
    priority: "normal",
    status: "pending",
    dueAt: due.toISOString(),
    assignedTo: clean(args.assigned_to) || "acquisitions_team",
    sellerAgreedToContact: true,
    source: "ai_voice_agent",
    createdAt: new Date().toISOString(),
  };
  await ctx.db.collection(COL.followupTasks).doc(id).set(task, { merge: true });
  // Shows on the Follow-Up Calendar unless an earlier upcoming date is set.
  const dueDate = dateInZone(due, ctx.config.timezone);
  const today = dateInZone(new Date(), ctx.config.timezone);
  if (!lead.followUpDate || lead.followUpDate < today || dueDate < lead.followUpDate)
    await ctx.db.collection(COL.leads).doc(lead.id).update({ followUpDate: dueDate });
  await logWrite(ctx, "create_followup_task", lead.id, task);
  return { ok: true, created: true, task_id: id, due: spokenTime(due, ctx.config.timezone) };
}

// ── 8. request_acquisitions_callback ──
async function createCallback(ctx, { leadId, priority, reason, preferredTime, summary }) {
  let lead;
  if (leadId) lead = await allowedLead(ctx, leadId);
  else if (ctx.call.leadId) lead = await allowedLead(ctx, ctx.call.leadId);
  else {
    lead = await createLead(ctx.db, {
      ownerUserId: ctx.config.ownerUserId,
      phone: ctx.call.customerPhone,
      base: { source: "AI Voice Agent – Inbound" },
    });
    await linkLeads(ctx, [lead.id], lead.id);
  }
  const p = ["urgent", "high", "normal"].includes(priority) ? priority : "normal";
  const now = new Date().toISOString();
  const id = `cb_${ctx.call.id}`;
  const record = {
    id,
    userId: ctx.config.ownerUserId,
    leadId: lead.id,
    callRef: ctx.call.id,
    priority: p,
    reason: reason || "Seller requested a callback",
    preferredCallbackTime: preferredTime || "",
    callSummary: summary || "",
    sellerName: sellerName(lead),
    phone: lead.phone || displayPhone(ctx.call.customerPhone),
    address: lead.address || "",
    source: "ai_voice_agent",
    createdAt: now,
  };
  await Promise.all([
    ctx.db.collection(COL.appointments).doc(id).set({ ...record, type: "callback_request", status: "requested" }, { merge: true }),
    ctx.db.collection(COL.followupTasks).doc(id).set(
      { ...record, taskType: "acquisitions_callback", status: "pending", dueAt: now, assignedTo: "acquisitions_team" },
      { merge: true },
    ),
  ]);
  if (reason === "recording_declined")
    await ctx.db.collection(COL.calls).doc(ctx.call.id).update({ recordingDeclined: true });
  await logWrite(ctx, "request_acquisitions_callback", lead.id, record);
  if (p !== "normal") {
    await notifyTeam(ctx.db, ctx.config.ownerUserId, {
      subject: `${p === "urgent" ? "URGENT" : "High priority"} seller callback: ${record.sellerName || record.phone}`,
      heading: "Seller callback requested by the AI agent",
      rows: [
        ["Seller", record.sellerName],
        ["Phone", record.phone],
        ["Property", record.address],
        ["Priority", p],
        ["Reason", record.reason],
        ["Preferred time", record.preferredCallbackTime],
      ],
      summary: record.callSummary,
    });
  }
  return { lead, id, priority: p };
}

async function request_acquisitions_callback(ctx, args) {
  const { lead, id, priority } = await createCallback(ctx, {
    leadId: clean(args.seller_id),
    priority: args.priority,
    reason: clean(args.reason),
    preferredTime: clean(args.preferred_callback_time),
    summary: clean(args.call_summary),
  });
  return { ok: true, callback_request_id: id, seller_id: lead.id, priority };
}

// ── 9. Appointments ──
async function get_available_appointment_slots(ctx) {
  const slots = await availableSlots(ctx.db, ctx.config, ctx.config.ownerUserId);
  return { timezone: ctx.config.timezone, slots, note: slots.length ? undefined : "No open slots in the next week; offer a callback instead." };
}

async function book_appointment(ctx, args) {
  const lead = await allowedLead(ctx, args.seller_id);
  if (!args.start_at) fail("start_at is required.");
  const result = await bookSlot(ctx.db, ctx.config, {
    ownerUserId: ctx.config.ownerUserId,
    startAt: args.start_at,
    lead,
    call: ctx.call,
    appointmentType: clean(args.appointment_type),
  });
  if (!result.booked) return { ok: false, booked: false, reason: result.reason };
  await ctx.db.collection(COL.calls).doc(ctx.call.id).update({ appointmentBooked: true, appointmentId: result.appointment.id });
  await logWrite(ctx, "book_appointment", lead.id, result.appointment);
  await notifyTeam(ctx.db, ctx.config.ownerUserId, {
    subject: `Appointment booked: ${sellerName(lead) || lead.address} — ${result.label}`,
    heading: "Acquisitions appointment booked by the AI agent",
    rows: [
      ["Seller", sellerName(lead)],
      ["Phone", lead.phone],
      ["Property", lead.address],
      ["When", `${result.label} (${ctx.config.timezone})`],
    ],
  });
  return { ok: true, booked: true, appointment_id: result.appointment.id, when: result.label };
}

// ── 10. mark_do_not_call ──
// Takes priority over everything: suppresses the number, flags every lead
// with it, cancels pending follow-ups and revokes consent. There is no tool
// that undoes it.
async function mark_do_not_call(ctx, args) {
  const linkedLead = args.seller_id && ctx.call.leadIds?.includes(clean(args.seller_id))
    ? await allowedLead(ctx, args.seller_id)
    : null;
  const phone =
    toE164(args.phone) && (samePhone(args.phone, ctx.call.customerPhone) || samePhone(args.phone, linkedLead?.phone))
      ? toE164(args.phone)
      : toE164(ctx.call.customerPhone);
  if (!phone) fail("No valid phone number to suppress.");
  await suppressNumber(ctx.db, ctx.config, {
    phone,
    reason: clean(args.reason) || "Seller asked not to be contacted",
    callRef: ctx.call.id,
  });
  return { ok: true, suppressed: true, phone };
}

export async function suppressNumber(db, config, { phone, reason, callRef }) {
  const key = phoneKey(phone);
  const now = new Date().toISOString();
  const ref = db.collection(COL.doNotCall).doc(key);
  const existing = await ref.get();
  await ref.set(
    {
      phone: `+${key}`,
      doNotCall: true,
      reason,
      source: "ai_voice_agent",
      callRef,
      ...(existing.exists ? { updatedAt: now } : { createdAt: now }),
    },
    { merge: true },
  );
  const leads = await findLeadsByPhone(db, config.ownerUserId, phone);
  await Promise.all(
    leads.map((l) =>
      db.collection(COL.leads).doc(l.id).update({ doNotCall: true, doNotCallAt: now, doNotCallReason: reason }),
    ),
  );
  for (const l of leads) {
    const tasks = await db.collection(COL.followupTasks).where("leadId", "==", l.id).get();
    await Promise.all(
      tasks.docs
        .filter((d) => d.data().status === "pending" && d.data().taskType === "seller_followup")
        .map((d) => d.ref.update({ status: "cancelled_dnc", cancelledAt: now })),
    );
  }
  const consents = await db.collection(COL.consentEvents).where("phone", "==", `+${key}`).get();
  await Promise.all(
    consents.docs.filter((d) => !d.data().revokedAt).map((d) => d.ref.update({ revokedAt: now, revokedReason: "do_not_call" })),
  );
  await audit(db, { actor: "ai_voice_agent", tool: "mark_do_not_call", callRef, phone: `+${key}`, leadIds: leads.map((l) => l.id), reason });
}

// ── 11. transfer_to_human ──
async function transfer_to_human(ctx, args) {
  const status = await ctx.db.collection(COL.status).doc(ctx.config.ownerUserId).get();
  const available = Boolean(ctx.config.transferNumber) && status.exists && status.data().humanAvailable === true;
  if (available) {
    await ctx.db.collection(COL.calls).doc(ctx.call.id).update({ transferRequested: true });
    return { available: true, instruction: "Tell the seller you're connecting them now, then use transfer_to_number." };
  }
  const { id } = await createCallback(ctx, {
    leadId: clean(args.seller_id),
    priority: "high",
    reason: clean(args.reason) || "Seller asked to speak with a person",
    summary: clean(args.call_summary),
  });
  return { available: false, callback_requested: true, callback_request_id: id };
}

export const TOOL_HANDLERS = {
  lookup_seller,
  lookup_property,
  save_seller_information,
  update_property_information,
  update_lead_qualification,
  check_contact_permissions,
  create_followup_task,
  request_acquisitions_callback,
  get_available_appointment_slots,
  book_appointment,
  mark_do_not_call,
  transfer_to_human,
};

export async function runTool(ctx, name, args) {
  const handler = TOOL_HANDLERS[name];
  if (!handler) return { ok: false, error: `Unknown tool ${name}` };
  try {
    return await handler(ctx, args || {});
  } catch (err) {
    if (err instanceof ToolError) return { ok: false, error: err.message };
    console.error(`voice tool ${name} failed:`, err);
    await audit(ctx.db, { actor: "ai_voice_agent", tool: name, callRef: ctx.call?.id, error: err.message });
    return { ok: false, error: "The CRM couldn't complete that action. Don't tell the seller it succeeded; the team will follow up." };
  }
}
