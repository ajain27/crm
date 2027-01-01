import { forwardRef } from "react";
import logo from "../../../assets/logo.png";
import {
  BUYER_ASSUMPTIONS,
  RENTAL_STRESS_TESTS,
  STRESS_TESTS,
  buyerNumbers,
  dealRating,
  isRental,
  rentalNumbers,
} from "../../../utils/buyerReportShared";
import "./BuyerReport.css";
import { MUSE_ANALYSIS_TEXT } from "../../../constants/strings";

const COMPS_PER_PAGE = 9;

const money = (n) =>
  Number.isFinite(n)
    ? `${n < 0 ? "−" : ""}$${Math.abs(Math.round(n)).toLocaleString("en-US")}`
    : "—";
// Estimates read better rounded to the nearest $100.
const rounded = (n) => money(Math.round(n / 100) * 100);
const percent = (n) => (Number.isFinite(n) ? `${Math.round(n * 100)}%` : "—");
// A yearly return: a point matters, so one decimal.
const rate = (n) => (Number.isFinite(n) ? `${(n * 100).toFixed(1)}%` : "—");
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
        <img src={logo} alt={MUSE_ANALYSIS_TEXT.youWinEstates} />
        <span>{MUSE_ANALYSIS_TEXT.investmentPropertyReport2}</span>
      </header>
      <div className="br-content">{children}</div>
      <footer className="br-foot">
        <span>{contact}</span>
        <span>
          {address} {MUSE_ANALYSIS_TEXT.page} {number} {MUSE_ANALYSIS_TEXT.of}{" "}
          {total}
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
  const rental = isRental(report);
  const rentedLow = rental && rentalNumbers(report, low);
  const rentedHigh = rental && rentalNumbers(report, high);
  const p = report.property || {};
  const [street, ...rest] = address.split(",");
  const facts = [
    [MUSE_ANALYSIS_TEXT.type, p.propertyType],
    [MUSE_ANALYSIS_TEXT.beds, p.beds],
    [MUSE_ANALYSIS_TEXT.baths, p.baths],
    [MUSE_ANALYSIS_TEXT.livingArea, p.sqft && `${num(p.sqft)} sq ft`],
    [MUSE_ANALYSIS_TEXT.lot, p.lotSqft && `${num(p.lotSqft)} sq ft`],
    [MUSE_ANALYSIS_TEXT.yearBuilt, p.yearBuilt],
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
          aria-label={MUSE_ANALYSIS_TEXT.theProperty}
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
          <span>{MUSE_ANALYSIS_TEXT.buyItBetween}</span>
          <strong>{range(low, high)}</strong>
        </div>
        <div>
          <span>
            {rental
              ? MUSE_ANALYSIS_TEXT.projectedYearlyIncome
              : MUSE_ANALYSIS_TEXT.projectedNetProfit}
          </span>
          <strong>
            {rental
              ? rounded(rentedHigh.income)
              : range(worst.profit, best.profit, rounded)}
          </strong>
        </div>
        <p>
          {rental ? (
            MUSE_ANALYSIS_TEXT.aYearlyReturnOf(
              range(rentedHigh.yearlyReturn, rentedLow.yearlyReturn, rate),
              report.holdMonths,
            )
          ) : (
            <>
              {MUSE_ANALYSIS_TEXT.afterRepairsClosingCostsHardMoney}{" "}
              {report.holdMonths}{" "}
              {report.holdMonths === 1
                ? MUSE_ANALYSIS_TEXT.month
                : MUSE_ANALYSIS_TEXT.months}{" "}
              {MUSE_ANALYSIS_TEXT.ofHoldingCostsAndTheCosts}
            </>
          )}
        </p>
      </div>
      <div className="br-tiles">
        <Tile
          label={
            report.lot
              ? MUSE_ANALYSIS_TEXT.lotValue
              : MUSE_ANALYSIS_TEXT.afterRepairValue
          }
          value={money(report.arv)}
          tone="main"
        />
        <Tile
          label={MUSE_ANALYSIS_TEXT.estimatedRepairs}
          value={money(report.repairs.total)}
        />
        <Tile
          label={MUSE_ANALYSIS_TEXT.holdingTime}
          value={`${report.holdMonths} mo`}
          note={
            rental
              ? MUSE_ANALYSIS_TEXT.buyToRented
              : MUSE_ANALYSIS_TEXT.buyToResale
          }
        />
        <Tile
          label={
            rental
              ? MUSE_ANALYSIS_TEXT.yearlyReturn
              : MUSE_ANALYSIS_TEXT.profitMargin
          }
          value={
            rental
              ? range(rentedHigh.yearlyReturn, rentedLow.yearlyReturn, rate)
              : range(worst.margin, best.margin, percent)
          }
          note={
            rental
              ? MUSE_ANALYSIS_TEXT.ofAllYouPutIn
              : MUSE_ANALYSIS_TEXT.ofResaleValue
          }
        />
      </div>
      {report.headline && <h2 className="br-headline">{report.headline}</h2>}
      <p className="br-text">{report.overview}</p>
      {report.highlights.length > 0 && (
        <>
          <h3>{MUSE_ANALYSIS_TEXT.whyThisDealWorks}</h3>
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
    [MUSE_ANALYSIS_TEXT.priceYouPay, (n) => n.price],
    [MUSE_ANALYSIS_TEXT.repairs, (n) => n.repairs],
    [
      MUSE_ANALYSIS_TEXT.buyingClosingCosts(
        percent(BUYER_ASSUMPTIONS.buyingCosts),
      ),
      (n) => n.buyingCosts,
    ],
    [MUSE_ANALYSIS_TEXT.hardMoneyPoints(points), (n) => n.points],
    [
      MUSE_ANALYSIS_TEXT.hardMoneyInterestMo(ratePercent, report.holdMonths),
      (n) => n.interest,
    ],
    [
      MUSE_ANALYSIS_TEXT.taxesInsuranceUtilitiesMo(money(report.monthlyCosts)),
      (n) => n.holding,
    ],
    [
      MUSE_ANALYSIS_TEXT.resellingCosts(
        percent(BUYER_ASSUMPTIONS.sellingCosts),
      ),
      (n) => n.sellingCosts,
    ],
  ];
  return (
    <>
      <h2>{MUSE_ANALYSIS_TEXT.theNumbers}</h2>
      <table className="br-table">
        <thead>
          <tr>
            <th>{MUSE_ANALYSIS_TEXT.renovateAndResellWithHardMoney}</th>
            {prices.map((price) => (
              <th key={price}>
                {MUSE_ANALYSIS_TEXT.buyAt} {money(price)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr className="br-strong">
            <td>
              {report.lot
                ? MUSE_ANALYSIS_TEXT.lotValue
                : MUSE_ANALYSIS_TEXT.resaleValueArv}
            </td>
            {cells((n) => n.arv)}
          </tr>
          {costs.map(([label, pick]) => (
            <tr key={label}>
              <td>{label}</td>
              {cells((n) => -pick(n))}
            </tr>
          ))}
          <tr className="br-total">
            <td>{MUSE_ANALYSIS_TEXT.netProfit}</td>
            {cells((n) => n.profit)}
          </tr>
          <tr>
            <td>{MUSE_ANALYSIS_TEXT.cashNeeded}</td>
            {cells((n) => n.cashNeeded)}
          </tr>
          <tr>
            <td>{MUSE_ANALYSIS_TEXT.returnOnThatCash}</td>
            {cells((n) => n.cashReturn, percent)}
          </tr>
        </tbody>
      </table>
      <p className="br-small">
        {MUSE_ANALYSIS_TEXT.assumesAHardMoneyLoanFor} {ltcPercent}
        {MUSE_ANALYSIS_TEXT.ofThePriceAndAllOf} {ratePercent}
        {MUSE_ANALYSIS_TEXT.interestAnd} {points}{" "}
        {MUSE_ANALYSIS_TEXT.pointsWithInterestOnTheFull}
      </p>

      <h3>{MUSE_ANALYSIS_TEXT.ifThingsDontGoToPlan}</h3>
      <table className="br-table">
        <thead>
          <tr>
            <th>{MUSE_ANALYSIS_TEXT.netProfitWhen}</th>
            {prices.map((price) => (
              <th key={price}>
                {MUSE_ANALYSIS_TEXT.buyAt} {money(price)}
              </th>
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
          <h3>{MUSE_ANALYSIS_TEXT.orKeepItAsARental}</h3>
          <div className="br-tiles br-tiles--three">
            <Tile
              label={MUSE_ANALYSIS_TEXT.marketRent}
              value={`${money(report.rent)}/mo`}
            />
            <Tile
              label={MUSE_ANALYSIS_TEXT.allInCost}
              value={range(
                low + report.repairs.total,
                high + report.repairs.total,
              )}
              note={MUSE_ANALYSIS_TEXT.pricePlusRepairs}
            />
            <Tile
              label={MUSE_ANALYSIS_TEXT.grossYearlyYield}
              value={range(
                (report.rent * 12) / (high + report.repairs.total),
                (report.rent * 12) / (low + report.repairs.total),
                percent,
              )}
              note={MUSE_ANALYSIS_TEXT.rentBeforeExpenses}
            />
          </div>
        </>
      )}
    </>
  );
}

// The numbers of a property bought to rent out.
function RentalNumbers({ report }) {
  const { low, high } = report.buyRange;
  const prices = low === high ? [low] : [low, high];
  const at = prices.map((price) => rentalNumbers(report, price));
  const { ratePercent, points, ltcPercent } = report.hardMoney;
  const T = MUSE_ANALYSIS_TEXT;
  const rows = [
    [T.priceYouPay, (n) => n.price],
    [T.repairs, (n) => n.repairs],
    [
      T.buyingClosingCosts(percent(BUYER_ASSUMPTIONS.buyingCosts)),
      (n) => n.buyingCosts,
    ],
    [T.hardMoneyPoints(points), (n) => n.points],
    [T.hardMoneyInterestMo(ratePercent, report.holdMonths), (n) => n.interest],
    [T.taxesInsuranceUtilitiesMo(money(report.monthlyCosts)), (n) => n.holding],
    [T.totalPutIn, (n) => n.totalCost, "br-total"],
    [T.rentAYear(money(report.rent)), (n) => n.yearlyRent, "br-strong"],
    [T.expensesAYear(money(report.operatingCosts)), (n) => -n.yearlyExpenses],
    [T.yearlyIncome, (n) => n.income, "br-total"],
    [T.yearlyReturnOnTotal, (n) => n.yearlyReturn, "br-strong", rate],
    [T.valueLessTotalPutIn, (n) => n.equity],
    [T.cashNeeded, (n) => n.cashNeeded],
  ];
  const head = (title) => (
    <thead>
      <tr>
        <th>{title}</th>
        {prices.map((price) => (
          <th key={price}>
            {T.buyAt} {money(price)}
          </th>
        ))}
      </tr>
    </thead>
  );
  return (
    <>
      <h2>{T.theNumbers}</h2>
      <table className="br-table">
        {head(T.buyAndRentOut)}
        <tbody>
          {rows.map(([label, pick, className, show = rounded]) => (
            <tr key={label} className={className}>
              <td>{label}</td>
              {at.map((n) => (
                <td key={n.price}>{show(pick(n))}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="br-small">{T.rentalAssumptions(ltcPercent)}</p>

      <h3>{T.ifThingsDontGoToPlan}</h3>
      <table className="br-table">
        {head(T.yearlyReturnWhen)}
        <tbody>
          {RENTAL_STRESS_TESTS.map(({ label, stress }) => (
            <tr key={label}>
              <td>{label}</td>
              {prices.map((price) => {
                const { yearlyReturn } = rentalNumbers(report, price, stress);
                return (
                  <td key={price} className={yearlyReturn < 0 ? "br-loss" : ""}>
                    {rate(yearlyReturn)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

function CompsTable({ comps }) {
  return (
    <table className="br-table br-comps">
      <thead>
        <tr>
          <th>{MUSE_ANALYSIS_TEXT.address}</th>
          <th>{MUSE_ANALYSIS_TEXT.price}</th>
          <th>{MUSE_ANALYSIS_TEXT.sold}</th>
          <th>{MUSE_ANALYSIS_TEXT.bdBa}</th>
          <th>{MUSE_ANALYSIS_TEXT.sqFt}</th>
          <th>{MUSE_ANALYSIS_TEXT.sqFt2}</th>
          <th>{MUSE_ANALYSIS_TEXT.built}</th>
          <th>{MUSE_ANALYSIS_TEXT.distance}</th>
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
                    ? MUSE_ANALYSIS_TEXT.pending
                    : MUSE_ANALYSIS_TEXT.forSale}
              </td>
              <td>
                {c.beds ?? "—"} / {c.baths ?? "—"}
              </td>
              <td>{num(c.sqft)}</td>
              <td>{c.sqft > 0 ? money(c.price / c.sqft) : "—"}</td>
              <td>{c.yearBuilt || "—"}</td>
              <td>
                {c.distance != null
                  ? MUSE_ANALYSIS_TEXT.mi(c.distance.toFixed(1))
                  : "—"}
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
      <h2>
        {first
          ? MUSE_ANALYSIS_TEXT.comparableSales
          : MUSE_ANALYSIS_TEXT.comparableSalesContinued}
      </h2>
      {first && (
        <>
          <div className="br-tiles br-tiles--three">
            <Tile
              label={
                report.lot
                  ? MUSE_ANALYSIS_TEXT.lotValue
                  : MUSE_ANALYSIS_TEXT.afterRepairValue
              }
              value={money(report.arv)}
              tone="main"
            />
            <Tile label={MUSE_ANALYSIS_TEXT.homesSold} value={sold.length} />
            <Tile
              label={MUSE_ANALYSIS_TEXT.soldBetween}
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
        {MUSE_ANALYSIS_TEXT.clickAnAddressToSeeIts}
        {report.comps.some((c) => c.status !== "sold") &&
          MUSE_ANALYSIS_TEXT.pendingAndForSaleHomesShow}
      </p>
    </>
  );
}

function Diligence({ report }) {
  return (
    <>
      <h2>{MUSE_ANALYSIS_TEXT.beforeYouBuy}</h2>
      {report.condition && (
        <>
          <h3>{MUSE_ANALYSIS_TEXT.condition}</h3>
          <p className="br-text">{report.condition}</p>
        </>
      )}
      {report.repairs.items.length > 0 && (
        <>
          <h3>{MUSE_ANALYSIS_TEXT.repairEstimate}</h3>
          <table className="br-table">
            <tbody>
              {report.repairs.items.map((r, i) => (
                <tr key={`${r.item}-${i}`}>
                  <td>{r.item}</td>
                  <td>{money(r.cost)}</td>
                </tr>
              ))}
              <tr className="br-total">
                <td>{MUSE_ANALYSIS_TEXT.total}</td>
                <td>{money(report.repairs.total)}</td>
              </tr>
            </tbody>
          </table>
        </>
      )}
      {report.area && (
        <>
          <h3>{MUSE_ANALYSIS_TEXT.theArea}</h3>
          <p className="br-text">{report.area}</p>
        </>
      )}
      {report.exit && (
        <>
          <h3>{MUSE_ANALYSIS_TEXT.bestExit}</h3>
          <p className="br-text">{report.exit}</p>
        </>
      )}
      {report.risks.length > 0 && (
        <>
          <h3>{MUSE_ANALYSIS_TEXT.risksAndThingsToVerify}</h3>
          <Bullets items={report.risks} tone="risk" />
        </>
      )}
      <p className="br-disclaimer">
        {MUSE_ANALYSIS_TEXT.thisReportWasPreparedWithAi}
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
    isRental(report) ? (
      <RentalNumbers key="numbers" report={report} />
    ) : (
      <Numbers key="numbers" report={report} />
    ),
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
