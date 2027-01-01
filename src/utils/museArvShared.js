// The ARV in one of Muse's analyses. Shared by the pages, which show it, and
// the server, which saves it on the lead or deal (api/_lib/museAnalysis.js).

const AMOUNT = "\\$\\d[\\d,]*(?:\\.\\d+)?\\s?[KkMm]?\\b";
export const MONEY = `${AMOUNT}(?:\\s?(?:-|–|to)\\s?${AMOUNT})?`;

// "ARV: $95K", "ARV ~$95K-$100K", "ARV (as-is) is $95–100K"; not
// "70% of ARV = $70K" or a price per sq ft.
const ARV = new RegExp(
  `(?<!%\\s?(?:of\\s)?)\\bARV(?:\\s?\\([^)\\n]*\\))?(?:\\s|:|=|~|≈|-|–|\\b(?:is|of|at|around|about|estimate|range)\\b)*(\\$[\\d,.]+\\s?[-–]\\s?\\d[\\d,.]*\\s?[KkMm]\\b|${MONEY})(?!\\s?/|[-–]\\d)`,
  "i",
);

// The ARV Muse sent, else the one its write-up says outright; "" without
// either.
export function museArv(analysis) {
  const sent = String(analysis?.verdict?.arv || "").trim();
  const text = String(analysis?.result || "").replaceAll("**", "");
  return sent || text.match(ARV)?.[1].trim() || "";
}

// The first amount or range in a text as { low, high } in whole dollars, or
// null: "$300K-$310K" and "$300-310K" are 300000 to 310000.
export function moneyRange(value) {
  const match = String(value || "").match(
    /\$\s?(\d[\d,]*(?:\.\d+)?)\s?([KkMm]\b)?(?:\s?(?:-|–|—|to)\s?\$?\s?(\d[\d,]*(?:\.\d+)?)\s?([KkMm]\b)?)?/,
  );
  if (!match) return null;
  const [, first, firstUnit, second, secondUnit] = match;
  const dollars = (text, unit) =>
    Math.round(
      Number(text.replaceAll(",", "")) * (UNIT[unit?.toLowerCase()] || 1),
    );
  const small = Number(first.replaceAll(",", "")) < MIN_ARV;
  const low = dollars(first, firstUnit || (small ? secondUnit : ""));
  const high = second ? dollars(second, secondUnit) : low;
  return { low, high: Math.max(low, high) };
}

// The first amount, and a range's other end right after it. Not a price per
// sq ft.
const FIRST_AMOUNT =
  /\$\s?(\d[\d,]*(?:\.\d+)?)\s?([KkMm]\b)?(?:\s?(?:-|–|—|to)\s?\$?\s?\d[\d,]*(?:\.\d+)?\s?([KkMm]\b)?)?(?![\d,.]*\s?(?:\/|per\b))/;
const UNIT = { k: 1e3, m: 1e6 };
// Less than this isn't a property's value.
const MIN_ARV = 1000;

// The analysis's ARV as one whole number, or null. A range gives its low
// end, the careful one: "$95K-$100K" and "$95–100K" are 95000.
export function museArvNumber(analysis) {
  const text = museArv(analysis);
  const match = (/^\s*\d/.test(text) ? `$${text.trim()}` : text).match(
    FIRST_AMOUNT,
  );
  if (!match) return null;
  const amount = Number(match[1].replaceAll(",", ""));
  // "$95–100K": the unit after the second number is both's.
  const unit = match[2] || (amount < MIN_ARV ? match[3] : "") || "";
  const value = Math.round(amount * (UNIT[unit.toLowerCase()] || 1));
  return value >= MIN_ARV ? value : null;
}
