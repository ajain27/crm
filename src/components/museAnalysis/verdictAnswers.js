import { BEST_OPTION, parseMuseText } from "./MuseAnalysisText";

// The three answers an analysis comes down to, as Muse sends them
// (`verdict` on the request, see api/_lib/museAnalysis.js).
export const VERDICT_FIELDS = [
  { key: "bestNumber", label: "Best number" },
  { key: "bestExit", label: "Best exit strategy" },
  { key: "walkAway", label: "Walk-away number" },
];

const AMOUNT = "\\$\\d[\\d,]*(?:\\.\\d+)?\\s?[KkMm]?\\b";
const MONEY = `${AMOUNT}(?:\\s?(?:-|–|to)\\s?${AMOUNT})?`;

const BEST_NUMBER = new RegExp(
  `\\bbest (?:number|offer|price)(?: is)?\\s*[:=]?\\s*(${MONEY})`,
  "i",
);
const WALK_AWAY = new RegExp(
  `\\bwalk[- ]?away(?: (?:number|price|point))?(?: (?:is|at|above|over))?\\s*[:=]?\\s*(${MONEY})`,
  "i",
);
const BEST_EXIT = /\bbest exit(?: strategy)?(?: is|\s*[:=])\s*([^.\n]{3,120})/i;
const CONTRACT = new RegExp(`\\bcontract (?:at |for )?(${MONEY})`, "i");

// The verdict to show: what Muse sent, and for anything it left out (or an
// analysis from before it was asked) what its write-up says outright. Never
// worked out from other numbers: a price Muse didn't give stays blank.
// Null when there's none of it.
export function museVerdict(analysis) {
  if (!analysis) return null;
  const text = String(analysis.result || "").replaceAll("**", "");
  const option = parseMuseText(text)
    .flatMap((block) => block.items || [])
    .map((item) => item.match(BEST_OPTION))
    .find(Boolean);
  const written = {
    bestNumber:
      text.match(BEST_NUMBER)?.[1] || option?.[2].match(CONTRACT)?.[1],
    bestExit: text.match(BEST_EXIT)?.[1] || option?.[1],
    walkAway: text.match(WALK_AWAY)?.[1],
  };
  const verdict = Object.fromEntries(
    VERDICT_FIELDS.map(({ key }) => [
      key,
      String(analysis.verdict?.[key] || written[key] || "").trim(),
    ]),
  );
  return Object.values(verdict).some(Boolean) ? verdict : null;
}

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

// The analysis as read aloud: the verdict, the summary, the full write-up.
export function readable(analysis) {
  const verdict = museVerdict(analysis);
  const lines = VERDICT_FIELDS.filter(({ key }) => verdict?.[key]).map(
    ({ key, label }) => `${label}: ${verdict[key]}.`,
  );
  return [lines.join("\n"), analysis?.summary, analysis?.result]
    .filter(Boolean)
    .join("\n\n");
}
