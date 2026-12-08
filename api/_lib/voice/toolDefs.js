// The agent's CRM functions as ElevenLabs webhook tools (the integration
// contract). Every request carries call_ref — bound to the call's dynamic
// variable, not chosen by the model — and the X-Agent-Secret header.

const s = (description, extra = {}) => ({ type: "string", description, ...extra });
const n = (description) => ({ type: "number", description });
const b = (description) => ({ type: "boolean", description });

export const TOOL_DEFS = [
  {
    name: "lookup_seller",
    description: "Find an existing seller by phone number and return known seller and property information. Call at the start of every call.",
    properties: { phone: s("Seller phone number in E.164 format, e.g. +14255550123") },
    required: ["phone"],
  },
  {
    name: "lookup_property",
    description: "Find a property in the CRM by address (call after the seller gives the property address).",
    properties: {
      property_address: s("Full property address as the seller said it"),
      seller_id: s("seller_id from lookup_seller, if known"),
    },
    required: ["property_address"],
  },
  {
    name: "save_seller_information",
    description: "Create or update the seller's contact and ownership details. Leave seller_id empty for a caller who isn't in the CRM yet; the result returns their seller_id.",
    properties: {
      seller_id: s("seller_id if known, else empty"),
      first_name: s("Seller first name"),
      last_name: s("Seller last name"),
      phone: s("Seller phone in E.164 format"),
      email: s("Seller email, if given"),
      ownership_status: s("sole_owner, joint_owner, authorized_representative, estate_representative, or unsure"),
      decision_maker: b("Can this person make the decision to sell?"),
    },
    required: ["phone"],
  },
  {
    name: "update_property_information",
    description: "Save property details the seller has shared. Call progressively during the conversation.",
    properties: {
      seller_id: s("seller_id"),
      property_id: s("property_id, if known"),
      property_address: s("Full property address"),
      property_type: s("single_family, townhome, condo, multi_family, mobile_home, land, or other"),
      bedrooms: n("Number of bedrooms"),
      bathrooms: n("Number of bathrooms"),
      square_feet: n("Living area in square feet"),
      year_built: n("Year built"),
      occupancy: s("owner_occupied, tenant_occupied, vacant, or partially_occupied (add lease details if shared)"),
      condition: s("Overall condition in the seller's words"),
      repairs_needed: { type: "array", description: "Major repairs mentioned", items: s("A repair, e.g. roof") },
      asking_price: n("Asking price in US dollars"),
      mortgage_balance: n("Mortgage balance in US dollars, only if the seller volunteered it"),
      selling_timeline: s("immediately, within_7_days, within_30_days, within_60_days, within_90_days, more_than_90_days, or no_definite_timeline"),
      motivation: s("Why they are selling, in a few words"),
    },
    required: ["seller_id", "property_address"],
  },
  {
    name: "update_lead_qualification",
    description: "Save the lead score once you have enough information. The backend recalculates the total and temperature.",
    properties: {
      seller_id: s("seller_id"),
      motivation_score: n("0-30"),
      timeline_score: n("0-25"),
      price_score: n("0-25"),
      property_score: n("0-20"),
      total_score: n("Sum of the four scores"),
      lead_temperature: s("hot, warm, or cold", { enum: ["hot", "warm", "cold"] }),
      qualification_summary: s("Two or three sentences on the seller's situation"),
      recommended_action: s("Next step", { enum: ["immediate_callback", "schedule_followup", "nurture", "disqualify"] }),
    },
    required: ["seller_id", "total_score", "lead_temperature"],
  },
  {
    name: "check_contact_permissions",
    description: "Check whether this number is on the Do Not Call list and whether future contact may be scheduled.",
    properties: { phone: s("Phone number on this call") },
    required: [],
  },
  {
    name: "create_followup_task",
    description: "Schedule a follow-up the seller explicitly agreed to.",
    properties: {
      seller_id: s("seller_id"),
      due_at: s("When to follow up, ISO 8601 date/time with offset, e.g. 2026-12-10T10:00:00-08:00"),
      reason: s("Why and what was agreed"),
      assigned_to: s("Leave empty for the acquisitions team"),
      seller_agreed_to_contact: b("True only if the seller agreed to be contacted again"),
    },
    required: ["seller_id", "due_at", "reason", "seller_agreed_to_contact"],
  },
  {
    name: "request_acquisitions_callback",
    description: "Ask the acquisitions team to call the seller back (qualified seller, human requested, recording declined, legal or complex questions).",
    properties: {
      seller_id: s("seller_id, if known"),
      priority: s("urgent for hot leads or deadlines, high, or normal", { enum: ["urgent", "high", "normal"] }),
      reason: s("Why a callback is needed. Use recording_declined if the seller declined recording."),
      preferred_callback_time: s("When the seller prefers to be called, in their words"),
      call_summary: s("Short summary of the conversation so far"),
    },
    required: ["priority", "reason"],
  },
  {
    name: "get_available_appointment_slots",
    description: "Get real open times for an acquisitions appointment.",
    properties: {},
    required: [],
  },
  {
    name: "book_appointment",
    description: "Book the slot the seller chose. Only confirm to the seller if booked is true.",
    properties: {
      seller_id: s("seller_id"),
      start_at: s("Exact start_at returned by get_available_appointment_slots"),
      appointment_type: s("acquisitions_call or property_visit"),
      timezone: s("Time zone, e.g. America/Los_Angeles"),
    },
    required: ["seller_id", "start_at"],
  },
  {
    name: "mark_do_not_call",
    description: "Immediately stop all future calls to this number when the seller asks not to be contacted. Takes priority over everything else.",
    properties: {
      phone: s("Phone number to suppress, E.164"),
      seller_id: s("seller_id, if known"),
      reason: s("What the seller said"),
    },
    required: ["phone", "reason"],
  },
  {
    name: "transfer_to_human",
    description: "Check whether an acquisitions specialist can take a live transfer. If not, a callback request is created automatically.",
    properties: {
      seller_id: s("seller_id, if known"),
      reason: s("Why the seller needs a person"),
      call_summary: s("Short summary for the specialist"),
    },
    required: ["reason"],
  },
];

// ElevenLabs tool_config for one definition.
export function toolConfig(def, { baseUrl, secret }) {
  return {
    type: "webhook",
    name: def.name,
    description: def.description,
    response_timeout_secs: 20,
    api_schema: {
      url: `${baseUrl.replace(/\/$/, "")}/api/voice?action=tool&name=${def.name}`,
      method: "POST",
      request_headers: { "X-Agent-Secret": secret },
      request_body_schema: {
        type: "object",
        description: `Arguments for ${def.name}`,
        properties: {
          ...def.properties,
          call_ref: { type: "string", dynamic_variable: "call_ref" },
        },
        required: [...def.required, "call_ref"],
      },
    },
  };
}
