import { getSuggestedWholesaleMao } from "../../src/components/crm/components/crmConfig.js";

const toNumber = (value) =>
  Math.round(Number(String(value ?? "").replace(/[^0-9.]/g, ""))) || 0;

// The deal's MAO as its window works it out, which reads the form's text.
function calculatedMao(deal) {
  const text = (value) => (value ? String(value) : "");
  return Math.max(
    0,
    getSuggestedWholesaleMao({
      ...deal,
      arv: text(deal.arv),
      rehabCost: text(deal.rehabCost),
      additionalRehabCost: text(deal.additionalRehabCost),
      desiredProfit: text(deal.desiredProfit),
    }),
  );
}

// What to save on a lead or deal for the AI's `arv`; null when it already
// has that ARV. Leads keep it as text, deals as a number. A deal's MAO moves
// with it when it's the calculated one; one typed in is left alone.
export function arvPatch({ kind, record }, arv) {
  if (!(arv > 0) || toNumber(record.arv) === arv) return null;
  if (kind === "lead") return { arv: `$${arv.toLocaleString("en-US")}` };
  const mao = toNumber(record.mao);
  return {
    arv,
    ...(mao > 0 && mao === calculatedMao(record)
      ? { mao: calculatedMao({ ...record, arv }) }
      : {}),
  };
}
