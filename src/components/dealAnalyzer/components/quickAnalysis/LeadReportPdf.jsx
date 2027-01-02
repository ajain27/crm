import { forwardRef } from "react";
import DealPdfLayout, {
  PdfRow,
  PdfSectionTitle,
} from "../pdfExport/DealPdfLayout";
import { medianPricePerSqft } from "../../../leads/comps/leadComps";
import { forAgent, summaryForAgent } from "./agentReport";
import { DEAL_ANALYZER_TEXT } from "../../../../constants/strings";

// Fixed light colors: the report is always rendered light, whatever the
// app's theme.
const COLORS = {
  renovated: "#16a34a",
  asIs: "#f97316",
  unknown: "#2563eb",
};

function money(n) {
  if (n === null || n === undefined || !Number.isFinite(n)) return "—";
  const rounded = Math.round(n);
  return `${rounded < 0 ? "−" : ""}$${Math.abs(rounded).toLocaleString("en-US")}`;
}

const num = (n) => (n > 0 ? n.toLocaleString("en-US") : "—");
const miles = (d) =>
  d !== null && d !== undefined ? `${d.toFixed(2)} mi` : "—";
const perSqft = (c) =>
  c.price > 0 && c.sqft > 0 ? `$${Math.round(c.price / c.sqft)}` : "—";
// "6110 N 41st St, Tampa, FL 33610" → "6110 N 41st St".
const street = (address) => String(address || "").split(",")[0];

const CONDITION_LABELS = { renovated: "Renovated", "as-is": "As-is" };

// The property's facts as one line: "3 bd · 2 ba · 1,450 sq ft · built 1962".
function factsLine(p = {}) {
  return [
    p.beds > 0 && `${p.beds} bd`,
    p.baths > 0 && `${p.baths} ba`,
    p.sqft > 0 && `${num(p.sqft)} sq ft`,
    p.lotSqft > 0 && `lot ${num(p.lotSqft)} sq ft`,
    p.yearBuilt > 0 && `built ${p.yearBuilt}`,
  ]
    .filter(Boolean)
    .join("  ·  ");
}

function Tile({ label, value, tone }) {
  return (
    <div className={`lr-tile${tone ? ` lr-tile--${tone}` : ""}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

// Horizontal bars, one per row, scaled to the largest value. `marker`
// ({ value, label }) draws a vertical line across them, e.g. the ARV.
function BarChart({ rows, marker }) {
  const max = Math.max(...rows.map((r) => r.value || 0), marker?.value || 0);
  if (!(max > 0)) return null;
  const pct = (v) => `${Math.max(0, (v / max) * 100)}%`;
  return (
    <div className="lr-bars">
      {rows.map((row) => (
        <div key={row.label} className="lr-bar-row">
          <span className="lr-bar-label">{row.label}</span>
          <span className="lr-bar-track">
            <span
              className="lr-bar-fill"
              style={{ width: pct(row.value), background: row.color }}
            />
            {marker && (
              <span
                className="lr-bar-marker"
                style={{ left: pct(marker.value) }}
              />
            )}
          </span>
          <strong className="lr-bar-value">{money(row.value)}</strong>
        </div>
      ))}
      {marker && (
        <p className="lr-bar-note">
          <span className="lr-marker-key" /> {marker.label}
        </p>
      )}
    </div>
  );
}

// The property report the Analyze window shows: the house's photo and
// facts, the price to buy it at (`price`), its `arv` and `repairs` as entered in
// the window, its value (comps, Zestimate,
// Redfin), its condition, repairs and area (`details`, see agentReport.js) and
// every comp and other nearby sale, with a chart. It may go to the listing
// agent: nothing about the seller, a fee or an assignment is in it. Rendered off-screen and captured into a PDF
// (see renderElementToPdfAssets).
const LeadReportPdf = forwardRef(function LeadReportPdf(
  { address, frontImage, comps, arv: arvProp, price, repairs, details },
  ref,
) {
  // The comps' facts, with what they lack from Muse's report.
  const subject = {
    ...details?.property,
    ...Object.fromEntries(
      Object.entries(comps?.subject || {}).filter(([, v]) => v),
    ),
  };
  // Muse's list of repairs only when it comes to the amount entered.
  const repairItems =
    repairs && details?.repairs?.total === repairs.total
      ? details.repairs.items || []
      : [];
  const estimates = comps?.estimates || {};
  const used = comps?.comps || [];
  const others = comps?.otherSales || [];
  const ppsf = comps ? medianPricePerSqft(used) : null;
  const lot = comps?.lot || null;
  const arv = arvProp > 0 ? arvProp : comps?.arv;
  const summary = summaryForAgent(comps?.summary, comps?.arv === arv);

  return (
    <DealPdfLayout
      ref={ref}
      tagline="Property Report"
      footerNote="You Win Estates — Values are estimates from recent sales; they aren't an appraisal or financial advice."
    >
      <div className="lr-hero">
        {frontImage ? (
          // A background, not an <img>: the PDF capture ignores
          // object-fit, and this crops the same way.
          <div
            className="lr-photo"
            style={{ backgroundImage: `url(${frontImage})` }}
            role="img"
            aria-label={DEAL_ANALYZER_TEXT.frontOfTheProperty}
          />
        ) : (
          <div className="lr-photo lr-photo--empty">
            {DEAL_ANALYZER_TEXT.noPhoto}
          </div>
        )}
        <div className="lr-hero-text">
          <p className="lr-address">{address || DEAL_ANALYZER_TEXT.property}</p>
          {factsLine(subject) && (
            <p className="lr-facts">{factsLine(subject)}</p>
          )}
        </div>
      </div>

      {price > 0 && (
        <div className="mm-pdf-verdict mm-pdf-verdict-positive lr-price">
          <span>
            {DEAL_ANALYZER_TEXT.ourBestPrice}
            <small>{DEAL_ANALYZER_TEXT.ourBestPriceBasis}</small>
          </span>
          <strong>{money(price)}</strong>
        </div>
      )}

      <div className="lr-tiles">
        <Tile
          label={lot ? DEAL_ANALYZER_TEXT.lotValue : DEAL_ANALYZER_TEXT.arv}
          value={money(arv)}
        />
        <Tile
          label={DEAL_ANALYZER_TEXT.medianSqFt}
          value={ppsf ? `$${Math.round(ppsf)}` : "—"}
        />
        <Tile
          label={DEAL_ANALYZER_TEXT.rentEstimate2}
          value={money(comps?.rent)}
        />
        <Tile label={DEAL_ANALYZER_TEXT.compsUsed} value={used.length || "—"} />
      </div>

      <PdfSectionTitle>{DEAL_ANALYZER_TEXT.value}</PdfSectionTitle>
      <div className="lr-two-col">
        <div>
          <PdfRow
            label={lot ? DEAL_ANALYZER_TEXT.lotValue : DEAL_ANALYZER_TEXT.arv}
            value={money(arv)}
          />
          {lot && (
            <PdfRow
              label={DEAL_ANALYZER_TEXT.averageNewBuildSoldPrice}
              value={money(lot.newBuildAverage)}
            />
          )}
          <PdfRow
            label={DEAL_ANALYZER_TEXT.zestimate}
            value={money(estimates.zestimate)}
          />
          <PdfRow
            label={DEAL_ANALYZER_TEXT.redfinEstimate}
            value={money(estimates.redfinEstimate)}
          />
        </div>
        <div>
          <PdfRow
            label={DEAL_ANALYZER_TEXT.medianSqFt}
            value={ppsf ? `$${Math.round(ppsf)}` : "—"}
          />
          <PdfRow
            label={DEAL_ANALYZER_TEXT.rentEstimate2}
            value={money(comps?.rent)}
          />
          <PdfRow
            label={DEAL_ANALYZER_TEXT.compsRun}
            value={comps?.date || "—"}
          />
        </div>
      </div>
      {summary && <p className="lr-note">{summary}</p>}

      {(details?.condition || repairs) && (
        <>
          <PdfSectionTitle>
            {DEAL_ANALYZER_TEXT.conditionAndRepairs}
          </PdfSectionTitle>
          {details?.condition && <p className="lr-text">{details.condition}</p>}
          {repairItems.map((r, i) => (
            <PdfRow key={i} label={r.item} value={money(r.cost)} />
          ))}
          {repairs?.work && (
            <PdfRow
              label={DEAL_ANALYZER_TEXT.workNeeded}
              value={`${repairs.work.label}: ${repairs.work.hint}`}
            />
          )}
          {repairs && (
            <PdfRow
              bold
              label={DEAL_ANALYZER_TEXT.estimatedRepairs}
              value={money(repairs.total)}
            />
          )}
        </>
      )}
      {details?.checks?.length > 0 && (
        <>
          <PdfSectionTitle>
            {DEAL_ANALYZER_TEXT.whatThePriceTakesIntoAccount}
          </PdfSectionTitle>
          <ul className="lr-list">
            {details.checks.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </>
      )}
      {details?.area && (
        <>
          <PdfSectionTitle>{DEAL_ANALYZER_TEXT.theArea}</PdfSectionTitle>
          <p className="lr-text">{details.area}</p>
        </>
      )}

      <PdfSectionTitle>
        {lot
          ? DEAL_ANALYZER_TEXT.newBuildsUsedForTheLot
          : DEAL_ANALYZER_TEXT.compsUsedForTheArv}
        {used.length ? ` (${used.length})` : ""}
      </PdfSectionTitle>
      {used.length ? (
        <>
          <BarChart
            rows={used.map((c) => ({
              label: street(c.address),
              value: c.price,
              color:
                c.condition === "renovated"
                  ? COLORS.renovated
                  : c.condition === "as-is"
                    ? COLORS.asIs
                    : COLORS.unknown,
            }))}
            marker={
              arv > 0
                ? {
                    value: arv,
                    label: `${lot ? DEAL_ANALYZER_TEXT.lotValue : DEAL_ANALYZER_TEXT.arv} ${money(arv)}`,
                  }
                : null
            }
          />
          <p className="lr-bar-note">
            {[
              [DEAL_ANALYZER_TEXT.renovated, COLORS.renovated],
              [DEAL_ANALYZER_TEXT.asIs, COLORS.asIs],
              [DEAL_ANALYZER_TEXT.conditionUnknown, COLORS.unknown],
            ].map(([label, color]) => (
              <span key={label} className="lr-key">
                <span className="lr-dot" style={{ background: color }} />{" "}
                {label}
              </span>
            ))}
          </p>
          <table className="lr-comps">
            <thead>
              <tr>
                <th>{DEAL_ANALYZER_TEXT.address}</th>
                <th>{DEAL_ANALYZER_TEXT.sold}</th>
                <th className="lr-num">{DEAL_ANALYZER_TEXT.price}</th>
                <th className="lr-num">{DEAL_ANALYZER_TEXT.bdBa}</th>
                <th className="lr-num">{DEAL_ANALYZER_TEXT.sqFt2}</th>
                <th className="lr-num">{DEAL_ANALYZER_TEXT.sqFt3}</th>
                <th className="lr-num">{DEAL_ANALYZER_TEXT.built}</th>
                <th className="lr-num">{DEAL_ANALYZER_TEXT.distance}</th>
                <th>{DEAL_ANALYZER_TEXT.condition}</th>
              </tr>
            </thead>
            <tbody>
              {used.map((c, i) => (
                <tr key={`${c.address}-${i}`}>
                  <td>
                    {c.address}
                    {c.differs && (
                      <span className="lr-differs">{c.differs}</span>
                    )}
                  </td>
                  <td>
                    {c.status === "pending"
                      ? DEAL_ANALYZER_TEXT.pending
                      : c.status === "active"
                        ? DEAL_ANALYZER_TEXT.forSale
                        : c.soldDate || "—"}
                  </td>
                  <td className="lr-num">{money(c.price)}</td>
                  <td className="lr-num">
                    {c.beds ?? "—"} / {c.baths ?? "—"}
                  </td>
                  <td className="lr-num">{num(c.sqft)}</td>
                  <td className="lr-num">{perSqft(c)}</td>
                  <td className="lr-num">{c.yearBuilt || "—"}</td>
                  <td className="lr-num">{miles(c.distance)}</td>
                  <td>{CONDITION_LABELS[c.condition] || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : (
        <p className="lr-empty">
          {DEAL_ANALYZER_TEXT.noCompsRunOnThisProperty}
        </p>
      )}

      {others.length > 0 && (
        <>
          <PdfSectionTitle>
            {DEAL_ANALYZER_TEXT.otherNearbySalesLookedAt}
            {others.length})
          </PdfSectionTitle>
          <table className="lr-comps lr-comps--others">
            <thead>
              <tr>
                <th>{DEAL_ANALYZER_TEXT.address}</th>
                <th>{DEAL_ANALYZER_TEXT.sold}</th>
                <th className="lr-num">{DEAL_ANALYZER_TEXT.price}</th>
                <th className="lr-num">{DEAL_ANALYZER_TEXT.bdBa}</th>
                <th className="lr-num">{DEAL_ANALYZER_TEXT.sqFt2}</th>
                <th className="lr-num">{DEAL_ANALYZER_TEXT.sqFt3}</th>
                <th className="lr-num">{DEAL_ANALYZER_TEXT.distance}</th>
                <th>{DEAL_ANALYZER_TEXT.whyNotUsed}</th>
              </tr>
            </thead>
            <tbody>
              {others.map((c, i) => (
                <tr key={`${c.address}-${i}`}>
                  <td>{c.address}</td>
                  <td>{c.soldDate || "—"}</td>
                  <td className="lr-num">{money(c.price)}</td>
                  <td className="lr-num">
                    {c.beds ?? "—"} / {c.baths ?? "—"}
                  </td>
                  <td className="lr-num">{num(c.sqft)}</td>
                  <td className="lr-num">{perSqft(c)}</td>
                  <td className="lr-num">{miles(c.distance)}</td>
                  <td className="lr-reason">{forAgent(c.reason) || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </DealPdfLayout>
  );
});

export default LeadReportPdf;
