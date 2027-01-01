import { APP_TEXT } from "../constants/strings.js";

// The numbers in the end-buyer report: what a buyer who fixes and resells
// the property makes, bought with hard money at a given price. Used by the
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

// What happens to the profit when something goes wrong.
export const STRESS_TESTS = [
  { label: APP_TEXT.asPlanned, stress: {} },
  { label: APP_TEXT.resellsFor5Less, stress: { arvShare: 0.95 } },
  { label: APP_TEXT.repairsRun20Over, stress: { repairsShare: 1.2 } },
  { label: APP_TEXT.takes3MonthsLonger, stress: { extraMonths: 3 } },
];

// How good the deal is, judged at the top of the range: the buyer's profit
// as a share of the resale value.
export function dealRating(report) {
  const { margin } = buyerNumbers(report, report.buyRange.high);
  if (margin >= 0.15) return { label: APP_TEXT.strongDeal, tone: "strong" };
  if (margin >= 0.1) return { label: APP_TEXT.goodDeal, tone: "good" };
  if (margin > 0) return { label: APP_TEXT.thinMargin, tone: "thin" };
  return { label: APP_TEXT.noProfitAtTheTopPrice, tone: "poor" };
}
