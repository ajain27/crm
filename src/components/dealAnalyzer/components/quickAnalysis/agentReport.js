import { moneyRange } from "../../../../utils/museArvShared";
import { priceLimits } from "../../../../utils/buyerReportShared";
import { museVerdict } from "../../../museAnalysis/verdictAnswers";

// What the property report says beyond the comps. It can go to the listing
// agent, so it's built from Muse's end-buyer report, which was asked for with
// the address alone, and never from the AI analysis's write-up: that one
// talks about the assignment, the seller and the walk-away number.

// What assigning the contract should make.
export const ASSIGNMENT_FEE = { least: 5000, aim: 10000 };

// Never for an agent to read.
const PRIVATE =
  /\bassign(?:s|ed|ing|ment|or|ee)?\b|wholesal|\b(?:end|your|our|cash)[- ]buyers?\b|\bour (?:fee|offer|spread)|best number|walk[- ]?away|\bMAO\b/i;
// What the deal makes an investor: no reason to take a lower price.
const PITCH =
  /\bflip|hard money|\b(?:profit|margin|spread|equity|upside|resell|resale|good deal|investors?)\b/i;

const without = (text, ...patterns) =>
  String(text || "")
    .split(/(?<=[.!?;])\s+/)
    .filter((sentence) => !patterns.some((p) => p.test(sentence)))
    .join(" ");

export const forAgent = (text) => without(text, PRIVATE);

// Muse's buyer report as { property, repairs, condition, area, checks }, or
// null without one.
export function agentDetails(report) {
  if (!report) return null;
  const clean = (text) => without(text, PRIVATE, PITCH);
  return {
    property: report.property || {},
    repairs: report.repairs || null,
    condition: clean(report.condition),
    area: clean(report.area),
    checks: (report.risks || []).map(clean).filter(Boolean),
  };
}

const toFiveHundred = (n) => Math.floor(n / 500) * 500;

// The price to buy at, as { price, most, buyerTop }: it aims to leave $10,000
// under the most an end buyer can pay (`buyerTop`), within the analysis's
// best number when it can, and never leaves under $5,000 (`most`). The buyer's
// top comes from Muse's buyer report; failing that, from the Analyze window's
// own numbers (`windowTop`). `price` is null when nothing says.
export function reportPrice({ analysis, report, windowTop }) {
  const best = moneyRange(museVerdict(analysis)?.bestNumber);
  // With a best number from Muse, the window's formula would only argue.
  const buyerTop = report
    ? priceLimits(report).good
    : !best && windowTop > 0
      ? windowTop
      : null;
  if (buyerTop === null)
    return { price: best?.low ?? null, most: null, buyerTop };
  const most = toFiveHundred(buyerTop - ASSIGNMENT_FEE.least);
  let price = toFiveHundred(buyerTop - ASSIGNMENT_FEE.aim);
  if (best) price = Math.min(Math.max(price, best.low), best.high, most);
  return { price: price > 0 ? price : null, most, buyerTop };
}
