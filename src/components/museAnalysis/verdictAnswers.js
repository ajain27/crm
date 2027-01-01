import { BEST_OPTION, parseMuseText } from "./MuseAnalysisText";
import { MONEY } from "../../utils/museArvShared";
import { MUSE_ANALYSIS_TEXT } from "../../constants/strings.js";

export { museArv } from "../../utils/museArvShared";

// The three answers an analysis comes down to, as Muse sends them
// (`verdict` on the request, see api/_lib/museAnalysis.js).
export const VERDICT_FIELDS = [
  { key: "bestNumber", label: MUSE_ANALYSIS_TEXT.bestNumber },
  { key: "bestExit", label: MUSE_ANALYSIS_TEXT.bestExitStrategy },
  { key: "walkAway", label: MUSE_ANALYSIS_TEXT.walkAwayNumber },
];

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
