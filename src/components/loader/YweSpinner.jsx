import "./YweSpinner.css";

// One wave is 40 units wide; the line slides by exactly one, so it loops.
const WAVE = `M-40 6 ${"q10 -8 20 0 t20 0 ".repeat(5)}`.trim();

// The brand's spinner: the letters YWE rise and fall one after another, as a
// wave, over a wavy line that keeps moving. `label` shows underneath.
export default function YweSpinner({ label = "Loading…" }) {
  return (
    <div className="ywe-spinner" role="status">
      <div className="ywe-spinner-letters" aria-hidden="true">
        {["Y", "W", "E"].map((letter) => (
          <span key={letter}>{letter}</span>
        ))}
      </div>
      <svg className="ywe-spinner-wave" viewBox="0 0 120 12" aria-hidden="true">
        <defs>
          <linearGradient
            id="yweSpinnerWave"
            x1="0"
            x2="120"
            y1="0"
            y2="0"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="var(--blue)" />
            <stop offset="50%" stopColor="var(--purple)" />
            <stop offset="100%" stopColor="var(--green)" />
          </linearGradient>
          <mask
            id="yweSpinnerLine"
            maskUnits="userSpaceOnUse"
            x="0"
            y="0"
            width="120"
            height="12"
          >
            <path d={WAVE} />
          </mask>
        </defs>
        {/* The colors stay in place while the line moves through them. */}
        <rect
          width="120"
          height="12"
          fill="url(#yweSpinnerWave)"
          mask="url(#yweSpinnerLine)"
        />
      </svg>
      <span className="ywe-spinner-label">{label}</span>
    </div>
  );
}
