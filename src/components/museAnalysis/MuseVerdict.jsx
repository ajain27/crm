import { VERDICT_FIELDS, museVerdict } from "./verdictAnswers";

// The best number, best exit strategy and walk-away number, highlighted
// above the write-up. One Muse didn't give says so.
export default function MuseVerdict({ analysis }) {
  const verdict = museVerdict(analysis);
  if (!verdict) return null;
  return (
    <dl className="muse-verdict">
      {VERDICT_FIELDS.map(({ key, label }) => (
        <div
          key={key}
          className={`muse-verdict-item muse-verdict-item--${key}`}
        >
          <dt>{label}</dt>
          {verdict[key] ? (
            <dd>{verdict[key]}</dd>
          ) : (
            <dd className="muse-verdict-missing">Not in this analysis</dd>
          )}
        </div>
      ))}
    </dl>
  );
}
