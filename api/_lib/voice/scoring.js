// 100-point seller qualification. The agent proposes component scores; the
// backend clamps each to its maximum, adds them up itself and derives the
// temperature, so a wrong total or label from the model never reaches the
// CRM.

export const SCORE_MAX = {
  motivation: 30,
  timeline: 25,
  price: 25,
  property: 20,
};

export const RECOMMENDED_ACTIONS = [
  "immediate_callback",
  "schedule_followup",
  "nurture",
  "disqualify",
];

function clamp(value, max) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(max, Math.round(n)));
}

export function temperatureFor(total) {
  if (total >= 80) return "hot";
  if (total >= 50) return "warm";
  return "cold";
}

const DEFAULT_ACTION = {
  hot: "immediate_callback",
  warm: "schedule_followup",
  cold: "nurture",
};

// `input` uses the tool's field names (motivation_score, timeline_score,
// price_score, property_score, total_score, lead_temperature,
// recommended_action). Returns the validated score plus `adjusted` notes
// wherever the agent's own numbers disagreed.
export function validateScore(input = {}) {
  const components = {
    motivation: clamp(input.motivation_score, SCORE_MAX.motivation),
    timeline: clamp(input.timeline_score, SCORE_MAX.timeline),
    price: clamp(input.price_score, SCORE_MAX.price),
    property: clamp(input.property_score, SCORE_MAX.property),
  };
  const total =
    components.motivation +
    components.timeline +
    components.price +
    components.property;
  const temperature = temperatureFor(total);

  // A hot or warm seller is never written off; "disqualify" only stands for
  // a cold lead (e.g. not the owner, not interested).
  let action = DEFAULT_ACTION[temperature];
  if (input.recommended_action === "disqualify" && temperature === "cold") {
    action = "disqualify";
  }

  const adjusted = [];
  const claimedTotal = Number(input.total_score);
  if (Number.isFinite(claimedTotal) && Math.round(claimedTotal) !== total) {
    adjusted.push(`total ${claimedTotal} → ${total}`);
  }
  const claimedTemp = String(input.lead_temperature || "").toLowerCase();
  if (claimedTemp && claimedTemp !== temperature) {
    adjusted.push(`temperature ${claimedTemp} → ${temperature}`);
  }
  if (input.recommended_action && input.recommended_action !== action) {
    adjusted.push(`action ${input.recommended_action} → ${action}`);
  }

  return { components, total, temperature, recommendedAction: action, adjusted };
}
