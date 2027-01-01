import { ELEMENTS_TEXT } from "../../constants/strings";

const money = (n) => `$${Math.round(n).toLocaleString("en-US")}`;

// The after repair value, big and bold. `arv` is the value entered on the
// deal or lead; `compsArv` / `compsDate` the latest comps run's estimate,
// shown on its own when no ARV is entered yet, and noted when it differs.
// Without either it shows the ARV from the AI analysis (`aiArv`, as Muse
// wrote it, e.g. "$95K-$100K"), and with none at all, how to get one.
export default function ArvHighlight({ arv, compsArv, compsDate, lot, aiArv }) {
  const entered = arv > 0 ? arv : null;
  const estimate = compsArv > 0 ? compsArv : null;
  // A vacant lot is worth what its comps came to: an ARV entered earlier is
  // often a house's.
  const value = lot ? (estimate ?? entered) : (entered ?? estimate);
  const run = compsDate ? ` · run ${compsDate}` : "";
  let caption = null;
  if (lot && estimate)
    caption = ELEMENTS_TEXT.ofTheNewBuildAverage(
      Math.round(lot.share * 100),
      money(lot.newBuildAverage),
      run,
    );
  else if (estimate && !entered) caption = ELEMENTS_TEXT.compsEstimate(run);
  else if (estimate && Math.round(estimate) !== Math.round(entered))
    caption = ELEMENTS_TEXT.compsEstimate2(money(estimate), run);
  else if (estimate) caption = ELEMENTS_TEXT.matchesComps(run);
  else if (!entered)
    caption = aiArv
      ? ELEMENTS_TEXT.fromTheAiAnalysisRunComps
      : ELEMENTS_TEXT.runCompsToGetOne;

  return (
    <div className="arv-highlight">
      <span className="arv-highlight-label">
        {lot ? ELEMENTS_TEXT.lotValue : ELEMENTS_TEXT.afterRepairValue}
      </span>
      <strong className="arv-highlight-value">
        {value ? money(value) : aiArv || "—"}
      </strong>
      {caption && <span className="arv-highlight-caption">{caption}</span>}
    </div>
  );
}
