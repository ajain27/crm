import { withoutArv, withoutSentences } from "../../../../utils/arvText";

// What the property report says beyond the comps. It can go to the listing
// agent, so it's built from Muse's end-buyer report, which was asked for with
// the address alone, and never from the AI analysis's write-up: that one
// talks about the assignment, the seller and the walk-away number. Its
// price, ARV and repairs are the Analyze window's own.

// Never for an agent to read.
const PRIVATE =
  /\bassign(?:s|ed|ing|ment|or|ee)?\b|wholesal|\b(?:end|your|our|cash)[- ]buyers?\b|\bour (?:fee|offer|spread)|best number|walk[- ]?away|\bMAO\b/i;
// What the deal makes an investor: no reason to take a lower price.
const PITCH =
  /\bflip|hard money|\b(?:profit|margin|spread|equity|upside|resell|resale|good deal|investors?)\b/i;

// The comps' summary, without an ARV other than the report's own.
export const summaryForAgent = (summary, sameArv) =>
  forAgent(sameArv ? summary : withoutArv(summary));

export const forAgent = (text) => withoutSentences(text, PRIVATE);

// Muse's buyer report as { property, repairs, condition, area, checks }, or
// null without one.
export function agentDetails(report) {
  if (!report) return null;
  const clean = (text) => withoutSentences(text, PRIVATE, PITCH);
  return {
    property: report.property || {},
    repairs: report.repairs || null,
    condition: clean(report.condition),
    area: clean(report.area),
    checks: (report.risks || []).map(clean).filter(Boolean),
  };
}
