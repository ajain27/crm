// How the last call about a home went, as a small badge on its row or card:
// `badge` from withCallState. Nothing until it's been called.
export default function CallBadge({ badge }) {
  return badge ? (
    <span className={`omd-call-badge omd-call-badge--${badge.tone}`}>
      <span className="omd-call-dot" aria-hidden="true" />
      {badge.label}
    </span>
  ) : null;
}
