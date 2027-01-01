import { APP_TEXT } from "../constants/strings.js";

// The numbers in the end-buyer report: what a buyer makes, bought with hard
// money at a given price, by fixing and reselling (buyerNumbers) or, when the
// report's `strategy` is "rental", by renting it out (rentalNumbers). Used by the
// server, which refuses a price range that doesn't pay (see
// api/_lib/museBuyerReport.js), and by the report.

// Rules of thumb, all shown in the report.
export const BUYER_ASSUMPTIONS = {
  // Buyer's closing costs, as a share of the price.
  buyingCosts: 0.02,
  // Agents and closing when reselling, as a share of the resale price.
  sellingCosts: 0.08,
};

// Hard money terms when Muse sends none.
export const HARD_MONEY = { ratePercent: 12, points: 2, ltcPercent: 90 };

const sum = (list) => list.reduce((total, n) => total + n, 0);

// Buying at `price`. The loan covers a share (LTC) of the price and all the
// repairs; interest runs on the whole loan for the whole hold, the careful
// way to count it (repair money is usually drawn in steps). `stress` changes
// one thing: { arvShare, repairsShare, extraMonths }.
export function buyerNumbers(report, price, stress = {}) {
  const { ratePercent, points, ltcPercent } = report.hardMoney;
  const arv = report.arv * (stress.arvShare ?? 1);
  const repairs = report.repairs.total * (stress.repairsShare ?? 1);
  const months = report.holdMonths + (stress.extraMonths ?? 0);
  // Going over budget comes out of the buyer's pocket, not the loan.
  const loan = price * (ltcPercent / 100) + report.repairs.total;
  const buyingCosts = price * BUYER_ASSUMPTIONS.buyingCosts;
  const pointsCost = loan * (points / 100);
  const interest = loan * (ratePercent / 100 / 12) * months;
  const holding = report.monthlyCosts * months;
  const sellingCosts = arv * BUYER_ASSUMPTIONS.sellingCosts;
  const totalCost = sum([
    price,
    repairs,
    buyingCosts,
    pointsCost,
    interest,
    holding,
    sellingCosts,
  ]);
  const profit = arv - totalCost;
  // All the buyer pays before the resale closes.
  const cashNeeded = totalCost - sellingCosts - loan;
  return {
    price,
    arv,
    repairs,
    months,
    loan,
    buyingCosts,
    points: pointsCost,
    interest,
    holding,
    sellingCosts,
    totalCost,
    profit,
    margin: profit / arv,
    cashNeeded,
    cashReturn: cashNeeded > 0 ? profit / cashNeeded : null,
  };
}

export const isRental = (report) => report.strategy === "rental";

// The least a landlord should make a year on everything put in, after
// expenses. Below it a price "doesn't pay".
export const MIN_RENTAL_RETURN = 0.05;

// Buying at `price` to keep and rent out. The hard money carries it until
// it's repaired and rented (`holdMonths`), with no rent counted meanwhile.
// Income is before any long-term mortgage. `stress` changes one thing:
// { rentShare, expensesShare, repairsShare, extraMonths }.
export function rentalNumbers(report, price, stress = {}) {
  const n = buyerNumbers(report, price, stress);
  // Nothing is resold, so no selling costs.
  const totalCost = n.totalCost - n.sellingCosts;
  const yearlyRent = report.rent * 12 * (stress.rentShare ?? 1);
  const yearlyExpenses =
    report.operatingCosts * 12 * (stress.expensesShare ?? 1);
  const income = yearlyRent - yearlyExpenses;
  return {
    ...n,
    sellingCosts: 0,
    totalCost,
    yearlyRent,
    yearlyExpenses,
    income,
    yearlyReturn: income / totalCost,
    equity: report.arv - totalCost,
  };
}

// Whatever the rent, a landlord shouldn't pay more than it's worth: the price
// and the repairs together stay within its value.
const rentalCap = (report) => Math.max(0, report.arv - report.repairs.total);

// Whether a buyer makes money at `price`, the report's own way.
export function paysAt(report, price) {
  return isRental(report)
    ? price <= rentalCap(report) &&
        rentalNumbers(report, price).yearlyReturn >= MIN_RENTAL_RETURN
    : buyerNumbers(report, price).profit > 0;
}

// The most a buyer can pay, to the $100 below: `good` still leaves a good
// deal (10% of the resale value, or a 7% yearly return), `limit` is where it
// stops paying. Costs and profit run in a straight line with the price.
export function priceLimits(report) {
  const rental = isRental(report);
  const left = (price, target) => {
    if (!rental)
      return buyerNumbers(report, price).profit - target * report.arv;
    const { income, totalCost } = rentalNumbers(report, price);
    return income - target * totalCost;
  };
  const most = (target) => {
    const atZero = left(0, target);
    const perDollar = (atZero - left(100000, target)) / 100000;
    const price = Math.max(0, Math.floor(atZero / perDollar / 100) * 100);
    return rental ? Math.min(price, rentalCap(report)) : price;
  };
  return rental
    ? { good: most(0.07), limit: most(MIN_RENTAL_RETURN) }
    : { good: most(0.1), limit: most(0) };
}

// What happens to the yearly return when something goes wrong.
export const RENTAL_STRESS_TESTS = [
  { label: APP_TEXT.asPlanned, stress: {} },
  { label: APP_TEXT.rentsFor10Less, stress: { rentShare: 0.9 } },
  { label: APP_TEXT.expensesRun20Over, stress: { expensesShare: 1.2 } },
  { label: APP_TEXT.repairsRun20Over, stress: { repairsShare: 1.2 } },
  { label: APP_TEXT.takes3MonthsLonger, stress: { extraMonths: 3 } },
];

// What happens to the profit when something goes wrong.
export const STRESS_TESTS = [
  { label: APP_TEXT.asPlanned, stress: {} },
  { label: APP_TEXT.resellsFor5Less, stress: { arvShare: 0.95 } },
  { label: APP_TEXT.repairsRun20Over, stress: { repairsShare: 1.2 } },
  { label: APP_TEXT.takes3MonthsLonger, stress: { extraMonths: 3 } },
];

// How good the deal is, judged at the top of the range: the buyer's profit
// as a share of the resale value, or a landlord's yearly return.
export function dealRating(report) {
  if (isRental(report)) {
    const { yearlyReturn } = rentalNumbers(report, report.buyRange.high);
    if (yearlyReturn >= 0.09)
      return { label: APP_TEXT.strongDeal, tone: "strong" };
    if (yearlyReturn >= 0.07) return { label: APP_TEXT.goodDeal, tone: "good" };
    return { label: APP_TEXT.thinReturn, tone: "thin" };
  }
  const { margin } = buyerNumbers(report, report.buyRange.high);
  if (margin >= 0.15) return { label: APP_TEXT.strongDeal, tone: "strong" };
  if (margin >= 0.1) return { label: APP_TEXT.goodDeal, tone: "good" };
  if (margin > 0) return { label: APP_TEXT.thinMargin, tone: "thin" };
  return { label: APP_TEXT.noProfitAtTheTopPrice, tone: "poor" };
}
