import { fmt } from "../../../../utils/utils";
import { DEAL_ANALYZER_TEXT } from "../../../../constants/strings";

function polarToCartesian(cx, cy, r, angleDeg) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function donutPath(cx, cy, outerR, innerR, startDeg, endDeg) {
  const sweep = endDeg - startDeg;
  if (sweep >= 360) {
    const mid = startDeg + 180;
    return (
      donutPath(cx, cy, outerR, innerR, startDeg, mid) +
      " " +
      donutPath(cx, cy, outerR, innerR, mid, endDeg)
    );
  }
  const o1 = polarToCartesian(cx, cy, outerR, startDeg);
  const o2 = polarToCartesian(cx, cy, outerR, endDeg);
  const i1 = polarToCartesian(cx, cy, innerR, endDeg);
  const i2 = polarToCartesian(cx, cy, innerR, startDeg);
  const large = sweep > 180 ? 1 : 0;
  return [
    `M ${o1.x.toFixed(2)} ${o1.y.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 ${large} 1 ${o2.x.toFixed(2)} ${o2.y.toFixed(2)}`,
    `L ${i1.x.toFixed(2)} ${i1.y.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 ${large} 0 ${i2.x.toFixed(2)} ${i2.y.toFixed(2)}`,
    "Z",
  ].join(" ");
}

const SLICE_CONFIG = [
  {
    key: "sellerNotePayment",
    label: DEAL_ANALYZER_TEXT.sellerNotePayment,
    color: "#3b82f6",
  },
  {
    key: "lenderMonthlyPayment",
    label: DEAL_ANALYZER_TEXT.lenderPayment,
    color: "#eab308",
  },
  {
    key: "monthlyTaxes",
    label: DEAL_ANALYZER_TEXT.propertyTaxes,
    color: "#06b6d4",
  },
  {
    key: "monthlyInsurance",
    label: DEAL_ANALYZER_TEXT.insurance2,
    color: "#a855f7",
  },
  {
    key: "applianceInsuranceAmt",
    label: DEAL_ANALYZER_TEXT.applianceInsurance,
    color: "#f43f5e",
  },
  {
    key: "propMgmtFee",
    label: DEAL_ANALYZER_TEXT.propertyMgmt,
    color: "#f97316",
  },
];

// Monthly expense breakdown for one phase of the note — the caller passes
// in whichever phase's numbers it wants charted (the interest-only phase,
// or the amortized phase once a hybrid note's IO period ends), plus that
// phase's resulting cash flow.
function SellerFinancePieChart({
  title,
  sellerNotePayment,
  lenderMonthlyPayment,
  monthlyTaxes,
  monthlyInsurance,
  applianceInsuranceAmt,
  propMgmtFee,
  cashFlow,
}) {
  const values = {
    sellerNotePayment,
    lenderMonthlyPayment,
    monthlyTaxes,
    monthlyInsurance,
    applianceInsuranceAmt,
    propMgmtFee,
  };
  const rawSlices = SLICE_CONFIG.map((s) => ({
    ...s,
    value: values[s.key] ?? 0,
  })).filter((s) => s.value > 0);

  const total = rawSlices.reduce((sum, s) => sum + s.value, 0);
  if (total === 0) return null;

  const cx = 120,
    cy = 120,
    outerR = 102,
    innerR = 60;
  let deg = 0;
  const slices = rawSlices.map((s) => {
    const sweep = (s.value / total) * 360;
    const path = donutPath(cx, cy, outerR, innerR, deg, deg + sweep);
    deg += sweep;
    return { ...s, path };
  });

  const pct = (v) => ((v / total) * 100).toFixed(1);
  const isCashFlowNegative = cashFlow < 0;

  return (
    <div className="deal-analyzer-pie-wrap">
      <div
        className="deal-analyzer-section-label"
        style={{ padding: "0 0 0.75rem" }}
      >
        {title}
      </div>
      <div className="deal-analyzer-pie-body">
        <div className="deal-analyzer-pie-svg-wrap">
          <svg viewBox="0 0 240 240" className="deal-analyzer-pie-svg">
            {slices.map((s) => (
              <path
                key={s.key}
                d={s.path}
                fill={s.color}
                stroke="var(--panel)"
                strokeWidth="2.5"
              />
            ))}
            <text
              x="120"
              y="111"
              textAnchor="middle"
              style={{
                fontSize: "10px",
                fill: "var(--muted)",
                fontWeight: 600,
                letterSpacing: "0.08em",
                textTransform: "uppercase",
              }}
            >
              {DEAL_ANALYZER_TEXT.monthly}
            </text>
            <text
              x="120"
              y="131"
              textAnchor="middle"
              style={{
                fontSize: "14px",
                fill: "var(--text)",
                fontWeight: 700,
              }}
            >
              {fmt(total)}
            </text>
          </svg>
        </div>

        <ul className="deal-analyzer-pie-legend">
          {slices.map((s) => (
            <li key={s.key} className="deal-analyzer-pie-legend-item">
              <span
                className="deal-analyzer-pie-dot"
                style={{ background: s.color }}
              />
              <span className="deal-analyzer-pie-legend-label">{s.label}</span>
              <span className="deal-analyzer-pie-legend-pct">
                {pct(s.value)}%
              </span>
              <strong className="deal-analyzer-pie-legend-val">
                {fmt(s.value)}
              </strong>
            </li>
          ))}
        </ul>
      </div>

      <div className="deal-analyzer-pie-cashflow">
        <span>{DEAL_ANALYZER_TEXT.cashFlowRentTotalExpenses}</span>
        <strong
          className={
            isCashFlowNegative
              ? "deal-analyzer-return-negative"
              : "deal-analyzer-return-positive"
          }
        >
          {fmt(cashFlow)}
        </strong>
      </div>
    </div>
  );
}

export default SellerFinancePieChart;
