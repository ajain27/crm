import "./CompRows.css";
import { ELEMENTS_TEXT } from "../../constants/strings";

const STATUS_LABELS = {
  sold: "Sold",
  pending: "Pending",
  active: "For sale",
  listed: "Listed",
};

// Comps one per row: the home and what it's like, then what it sold for.
// `comps`: [{ address, details, price, status, date, perSqft }], price and
// date as they should read.
export default function CompRows({ comps }) {
  return (
    <div className="comp-rows" role="list" aria-label={ELEMENTS_TEXT.comps}>
      {comps.map((c, i) => (
        <div key={i} className="comp-row" role="listitem">
          <div className="comp-row-home">
            <strong>{c.address}</strong>
            {c.details && <span>{c.details}</span>}
          </div>
          <div className="comp-row-sale">
            <strong>{c.price}</strong>
            <span>{[STATUS_LABELS[c.status], c.date].join(" ").trim()}</span>
            {c.perSqft > 0 && (
              <span>
                ${c.perSqft}
                {ELEMENTS_TEXT.sqFt}
              </span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
