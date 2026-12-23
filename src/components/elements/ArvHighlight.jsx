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
    caption = `${Math.round(lot.share * 100)}% of the ${money(lot.newBuildAverage)} new-build average${run}`;
  else if (estimate && !entered) caption = `Comps estimate${run}`;
  else if (estimate && Math.round(estimate) !== Math.round(entered))
    caption = `Comps estimate ${money(estimate)}${run}`;
  else if (estimate) caption = `Matches comps${run}`;
  else if (!entered)
    caption = aiArv
      ? "From the AI analysis; run comps to confirm"
      : "Run comps to get one";

  return (
    <div className="arv-highlight">
      <span className="arv-highlight-label">
        {lot ? "Lot value" : "After repair value"}
      </span>
      <strong className="arv-highlight-value">
        {value ? money(value) : aiArv || "—"}
      </strong>
      {caption && <span className="arv-highlight-caption">{caption}</span>}
    </div>
  );
}
