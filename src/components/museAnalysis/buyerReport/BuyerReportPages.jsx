import { forwardRef } from "react";
import logo from "../../../assets/logo.png";
import {
  BUYER_ASSUMPTIONS,
  STRESS_TESTS,
  buyerNumbers,
  dealRating,
} from "../../../utils/buyerReportShared";
import "./BuyerReport.css";

const COMPS_PER_PAGE = 9;

const money = (n) =>
  Number.isFinite(n)
    ? `${n < 0 ? "−" : ""}$${Math.abs(Math.round(n)).toLocaleString("en-US")}`
    : "—";
// Estimates read better rounded to the nearest $100.
const rounded = (n) => money(Math.round(n / 100) * 100);
const percent = (n) => (Number.isFinite(n) ? `${Math.round(n * 100)}%` : "—");
const num = (n) => (n > 0 ? n.toLocaleString("en-US") : "—");

// "$60,000 – $80,000", or one amount when both ends are the same.
const range = (low, high, show = money) =>
  show(low) === show(high) ? show(low) : `${show(low)} – ${show(high)}`;

function shortDate(iso) {
  const d = iso ? new Date(`${iso}T12:00:00`) : null;
  return d && !Number.isNaN(d.getTime())
    ? d.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "—";
}

const CONDITIONS = { renovated: "Renovated", "as-is": "As-is" };

function Page({ children, address, contact, number, total }) {
  return (
    <section className="br-page" data-pdf-page>
      <header className="br-head">
        <img src={logo} alt="You Win Estates" />
        <span>Investment Property Report</span>
      </header>
      <div className="br-content">{children}</div>
      <footer className="br-foot">
        <span>{contact}</span>
        <span>
          {address} · Page {number} of {total}
        </span>
      </footer>
    </section>
  );
}

function Tile({ label, value, note, tone }) {
  return (
    <div className={`br-tile${tone ? ` br-tile--${tone}` : ""}`}>
      <span>{label}</span>
      <strong>{value}</strong>
      {note && <em>{note}</em>}
    </div>
  );
}

function Bullets({ items, tone }) {
  return (
    <ul className={`br-bullets br-bullets--${tone}`}>
      {items.map((item) => (
        <li key={item}>
          <i />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

function Summary({ report, address, photo }) {
  const { low, high } = report.buyRange;
  const best = buyerNumbers(report, low);
  const worst = buyerNumbers(report, high);
  const rating = dealRating(report);
  const p = report.property || {};
  const [street, ...rest] = address.split(",");
  const facts = [
    ["Type", p.propertyType],
    ["Beds", p.beds],
    ["Baths", p.baths],
    ["Living area", p.sqft && `${num(p.sqft)} sq ft`],
    ["Lot", p.lotSqft && `${num(p.lotSqft)} sq ft`],
    ["Year built", p.yearBuilt],
  ].filter(([, value]) => value);
  return (
    <>
      <div className="br-title">
        <div>
          <h1>{street.trim()}</h1>
          <p>{rest.join(",").trim()}</p>
        </div>
        <span className={`br-rating br-rating--${rating.tone}`}>
          {rating.label}
        </span>
      </div>
      {photo && (
        <div
          className="br-photo"
          style={{ backgroundImage: `url(${photo})` }}
          role="img"
          aria-label="The property"
        />
      )}
      {facts.length > 0 && (
        <dl className="br-facts">
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}
      <div className="br-offer">
        <div>
          <span>Buy it between</span>
          <strong>{range(low, high)}</strong>
        </div>
        <div>
          <span>Projected net profit</span>
          <strong>{range(worst.profit, best.profit, rounded)}</strong>
        </div>
        <p>
          After repairs, closing costs, hard money, {report.holdMonths}{" "}
          {report.holdMonths === 1 ? "month" : "months"} of holding costs and
          the costs of reselling.
        </p>
      </div>
      <div className="br-tiles">
        <Tile
          label={report.lot ? "Lot value" : "After repair value"}
          value={money(report.arv)}
          tone="main"
        />
        <Tile label="Estimated repairs" value={money(report.repairs.total)} />
        <Tile
          label="Holding time"
          value={`${report.holdMonths} mo`}
          note="buy to resale"
        />
        <Tile
          label="Profit margin"
          value={range(worst.margin, best.margin, percent)}
          note="of resale value"
        />
      </div>
      {report.headline && <h2 className="br-headline">{report.headline}</h2>}
      <p className="br-text">{report.overview}</p>
      {report.highlights.length > 0 && (
        <>
          <h3>Why this deal works</h3>
          <Bullets items={report.highlights} tone="good" />
        </>
      )}
    </>
  );
}

function Numbers({ report }) {
  const { low, high } = report.buyRange;
  const prices = low === high ? [low] : [low, high];
  const at = prices.map((price) => buyerNumbers(report, price));
  const { ratePercent, points, ltcPercent } = report.hardMoney;
  const cells = (pick, show = rounded) =>
    at.map((n) => <td key={n.price}>{show(pick(n))}</td>);
  const costs = [
    ["Price you pay", (n) => n.price],
    ["Repairs", (n) => n.repairs],
    [
      `Buying closing costs (${percent(BUYER_ASSUMPTIONS.buyingCosts)})`,
      (n) => n.buyingCosts,
    ],
    [`Hard money points (${points})`, (n) => n.points],
    [
      `Hard money interest (${ratePercent}%, ${report.holdMonths} mo)`,
      (n) => n.interest,
    ],
    [
      `Taxes, insurance, utilities (${money(report.monthlyCosts)}/mo)`,
      (n) => n.holding,
    ],
    [
      `Reselling costs (${percent(BUYER_ASSUMPTIONS.sellingCosts)})`,
      (n) => n.sellingCosts,
    ],
  ];
  return (
    <>
      <h2>The numbers</h2>
      <table className="br-table">
        <thead>
          <tr>
            <th>Renovate and resell with hard money</th>
            {prices.map((price) => (
              <th key={price}>Buy at {money(price)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr className="br-strong">
            <td>{report.lot ? "Lot value" : "Resale value (ARV)"}</td>
            {cells((n) => n.arv)}
          </tr>
          {costs.map(([label, pick]) => (
            <tr key={label}>
              <td>{label}</td>
              {cells((n) => -pick(n))}
            </tr>
          ))}
          <tr className="br-total">
            <td>Net profit</td>
            {cells((n) => n.profit)}
          </tr>
          <tr>
            <td>Cash needed</td>
            {cells((n) => n.cashNeeded)}
          </tr>
          <tr>
            <td>Return on that cash</td>
            {cells((n) => n.cashReturn, percent)}
          </tr>
        </tbody>
      </table>
      <p className="br-small">
        Assumes a hard money loan for {ltcPercent}% of the price and all of the
        repairs at {ratePercent}% interest and {points} points, with interest on
        the full loan from day one. Cash needed is the rest of the price plus
        closing, points, interest and holding costs. Paying cash saves the
        points and interest. Before income taxes.
      </p>

      <h3>If things don&apos;t go to plan</h3>
      <table className="br-table">
        <thead>
          <tr>
            <th>Net profit when…</th>
            {prices.map((price) => (
              <th key={price}>Buy at {money(price)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {STRESS_TESTS.map(({ label, stress }) => (
            <tr key={label}>
              <td>{label}</td>
              {prices.map((price) => {
                const { profit } = buyerNumbers(report, price, stress);
                return (
                  <td key={price} className={profit < 0 ? "br-loss" : ""}>
                    {rounded(profit)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>

      {report.rent > 0 && !report.lot && (
        <>
          <h3>Or keep it as a rental</h3>
          <div className="br-tiles br-tiles--three">
            <Tile label="Market rent" value={`${money(report.rent)}/mo`} />
            <Tile
              label="All-in cost"
              value={range(
                low + report.repairs.total,
                high + report.repairs.total,
              )}
              note="price plus repairs"
            />
            <Tile
              label="Gross yearly yield"
              value={range(
                (report.rent * 12) / (high + report.repairs.total),
                (report.rent * 12) / (low + report.repairs.total),
                percent,
              )}
              note="rent before expenses"
            />
          </div>
        </>
      )}
    </>
  );
}

function CompsTable({ comps }) {
  return (
    <table className="br-table br-comps">
      <thead>
        <tr>
          <th>Address</th>
          <th>Price</th>
          <th>Sold</th>
          <th>Bd / Ba</th>
          <th>Sq ft</th>
          <th>$ / sq ft</th>
          <th>Built</th>
          <th>Distance</th>
        </tr>
      </thead>
      <tbody>
        {comps.map((c, i) => {
          const [street, ...rest] = c.address.split(",");
          return (
            <tr key={`${c.address}-${i}`}>
              <td>
                {c.url ? (
                  <a href={c.url} target="_blank" rel="noopener noreferrer">
                    {street}
                  </a>
                ) : (
                  <b>{street}</b>
                )}
                <small>
                  {[rest.join(",").trim(), CONDITIONS[c.condition]]
                    .filter(Boolean)
                    .join(" · ")}
                </small>
                {c.reason && <small>{c.reason}</small>}
              </td>
              <td>
                <b>{money(c.price)}</b>
              </td>
              <td>
                {c.status === "sold"
                  ? shortDate(c.soldDate)
                  : c.status === "pending"
                    ? "Pending"
                    : "For sale"}
              </td>
              <td>
                {c.beds ?? "—"} / {c.baths ?? "—"}
              </td>
              <td>{num(c.sqft)}</td>
              <td>{c.sqft > 0 ? money(c.price / c.sqft) : "—"}</td>
              <td>{c.yearBuilt || "—"}</td>
              <td>
                {c.distance != null ? `${c.distance.toFixed(1)} mi` : "—"}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function CompsPage({ report, comps, first }) {
  const sold = report.comps.filter((c) => c.status === "sold");
  return (
    <>
      <h2>{first ? "Comparable sales" : "Comparable sales, continued"}</h2>
      {first && (
        <>
          <div className="br-tiles br-tiles--three">
            <Tile
              label={report.lot ? "Lot value" : "After repair value"}
              value={money(report.arv)}
              tone="main"
            />
            <Tile label="Homes sold" value={sold.length} />
            <Tile
              label="Sold between"
              value={range(
                Math.min(...sold.map((c) => c.price)),
                Math.max(...sold.map((c) => c.price)),
              )}
            />
          </div>
          {report.summary && <p className="br-text">{report.summary}</p>}
        </>
      )}
      <CompsTable comps={comps} />
      <p className="br-small">
        Click an address to see its listing page.
        {report.comps.some((c) => c.status !== "sold") &&
          " Pending and for-sale homes show their list price."}
      </p>
    </>
  );
}

function Diligence({ report }) {
  return (
    <>
      <h2>Before you buy</h2>
      {report.condition && (
        <>
          <h3>Condition</h3>
          <p className="br-text">{report.condition}</p>
        </>
      )}
      {report.repairs.items.length > 0 && (
        <>
          <h3>Repair estimate</h3>
          <table className="br-table">
            <tbody>
              {report.repairs.items.map((r, i) => (
                <tr key={`${r.item}-${i}`}>
                  <td>{r.item}</td>
                  <td>{money(r.cost)}</td>
                </tr>
              ))}
              <tr className="br-total">
                <td>Total</td>
                <td>{money(report.repairs.total)}</td>
              </tr>
            </tbody>
          </table>
        </>
      )}
      {report.area && (
        <>
          <h3>The area</h3>
          <p className="br-text">{report.area}</p>
        </>
      )}
      {report.exit && (
        <>
          <h3>Best exit</h3>
          <p className="br-text">{report.exit}</p>
        </>
      )}
      {report.risks.length > 0 && (
        <>
          <h3>Risks and things to verify</h3>
          <Bullets items={report.risks} tone="risk" />
        </>
      )}
      <p className="br-disclaimer">
        This report was prepared with AI research of public sources. Every
        figure is an estimate, not an appraisal, a guarantee of profit, or
        financial, legal or tax advice. Repair costs, resale value, rent, loan
        terms and timing can all change. Inspect the property and verify the
        title, the numbers and the comparable sales yourself before buying.
      </p>
    </>
  );
}

// The end-buyer report's pages (Letter size), as shown in the preview and
// captured into the PDF. `report` is Muse's (see
// api/_lib/museBuyerReport.js), with the price range the user settled on.
// Everything in it is for the buyer: it's given nothing from the lead or
// deal but the address.
const BuyerReportPages = forwardRef(function BuyerReportPages(
  { report, address, photo, contact, className = "" },
  ref,
) {
  const compPages = [];
  // The first page of comps also holds the figures and the summary.
  let rest = report.comps;
  while (rest.length) {
    const size = compPages.length ? COMPS_PER_PAGE + 3 : COMPS_PER_PAGE;
    compPages.push(rest.slice(0, size));
    rest = rest.slice(size);
  }
  const pages = [
    <Summary key="summary" {...{ report, address, photo }} />,
    <Numbers key="numbers" report={report} />,
    ...compPages.map((comps, i) => (
      <CompsPage
        key={`comps-${i}`}
        report={report}
        comps={comps}
        first={i === 0}
      />
    )),
    <Diligence key="diligence" report={report} />,
  ];
  return (
    <div className={`br-pages ${className}`.trim()} ref={ref}>
      {pages.map((page, i) => (
        <Page
          key={page.key}
          address={address.split(",")[0]}
          contact={contact}
          number={i + 1}
          total={pages.length}
        >
          {page}
        </Page>
      ))}
    </div>
  );
});

export default BuyerReportPages;
