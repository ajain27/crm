import { fmt } from "../fixAndFlip/fixAndFlipConfig";
import { DEAL_ANALYZER_TEXT } from "../../../../constants/strings.js";

const positive = (n) => (n > 0 ? n : null);
const tone = (n) => (n >= 0 ? "positive" : "negative");

// The Generate Report props (see TabReport) for a rental run with cash or
// with a HELOC: the same rows the tab's summary shows, in its sections.
export function rentalReportProps(summary, { heloc = false, propMgmtPct }) {
  const money = (label, value, extra = {}) => ({
    label,
    value: value == null ? null : fmt(value),
    ...extra,
  });
  return {
    filename: heloc ? "rental-heloc-report" : "rental-cash-report",
    tagline: heloc
      ? DEAL_ANALYZER_TEXT.rentalSummaryHeloc
      : DEAL_ANALYZER_TEXT.rentalSummaryCashPurchase,
    verdict: {
      label: DEAL_ANALYZER_TEXT.monthlyCashFlow,
      value: fmt(summary.monthlyCashFlow),
      positive: summary.monthlyCashFlow >= 0,
    },
    sections: [
      {
        title: DEAL_ANALYZER_TEXT.income,
        rows: [
          money("Monthly Rent", summary.monthlyRent, { tone: "positive" }),
        ],
      },
      {
        title: DEAL_ANALYZER_TEXT.monthlyExpenses,
        rows: [
          heloc &&
            money(
              DEAL_ANALYZER_TEXT.helocPaymentYr(
                summary.helocInterestRatePct,
                summary.helocTermYears,
              ),
              positive(summary.helocPayment),
              { tone: "negative" },
            ),
          money(
            DEAL_ANALYZER_TEXT.propertyManagement3(propMgmtPct),
            summary.propMgmtFee,
            {
              tone: "negative",
            },
          ),
          money("Home Insurance", positive(summary.monthlyInsurance), {
            tone: "negative",
          }),
          money("Property Taxes", positive(summary.monthlyTaxes), {
            tone: "negative",
          }),
          money(
            DEAL_ANALYZER_TEXT.miscExpensesAnnual12(
              fmt(summary.annualMiscExpense),
            ),
            positive(summary.monthlyMiscExpense),
            { tone: "negative" },
          ),
          money("Home Warranty", positive(summary.monthlyHomeWarranty), {
            tone: "negative",
          }),
          money("HOA Dues", positive(summary.monthlyHoa), { tone: "negative" }),
          money(
            DEAL_ANALYZER_TEXT.totalMonthlyExpenses,
            summary.totalMonthlyExpenses,
            {
              tone: "negative",
              bold: true,
            },
          ),
        ],
      },
      {
        title: heloc
          ? DEAL_ANALYZER_TEXT.cashNeededToClose
          : DEAL_ANALYZER_TEXT.oneTimeCosts,
        rows: [
          money("Purchase Price", summary.purchasePrice),
          money("Closing Costs", summary.closingCosts),
          money(
            DEAL_ANALYZER_TEXT.agentCommission3(summary.agentCommissionPct),
            positive(summary.agentCommissionAmt),
          ),
          money("Inspection Cost", summary.inspectionCost),
          {
            label: DEAL_ANALYZER_TEXT.sellerCreditCarryback3(
              summary.sellerCarrybackPct,
            ),
            value:
              summary.sellerCarryback > 0
                ? `−${fmt(summary.sellerCarryback)}`
                : null,
            tone: "positive",
          },
          money(
            heloc
              ? DEAL_ANALYZER_TEXT.totalCashNeededToClose
              : DEAL_ANALYZER_TEXT.totalFundsNeeded,
            summary.totalFundsNeeded,
            { bold: true, tone: "negative" },
          ),
        ],
      },
      {
        title: DEAL_ANALYZER_TEXT.returns,
        rows: [
          money(DEAL_ANALYZER_TEXT.monthlyCashFlow, summary.monthlyCashFlow, {
            tone: tone(summary.monthlyCashFlow),
          }),
          money(DEAL_ANALYZER_TEXT.annualCashFlow, summary.annualCashFlow, {
            tone: tone(summary.annualCashFlow),
            bold: true,
          }),
          heloc &&
            summary.helocPayment > 0 && {
              label: DEAL_ANALYZER_TEXT.dscr,
              value: Number(summary.dscr || 0).toFixed(2),
              tone: summary.dscr >= 1 ? "positive" : "negative",
            },
          {
            label: DEAL_ANALYZER_TEXT.cashOnCashReturn2,
            value: `${summary.cashOnCash.toFixed(1)}%`,
            tone: tone(summary.cashOnCash),
          },
          {
            label: DEAL_ANALYZER_TEXT.capRate,
            value: `${summary.capRate.toFixed(1)}%`,
            tone: tone(summary.capRate),
          },
        ],
      },
    ],
    formula: {
      text: DEAL_ANALYZER_TEXT.monthlyCashFlowRentTotalMonthly,
      calc: `${fmt(summary.monthlyRent)} − ${fmt(summary.totalMonthlyExpenses)} = ${fmt(summary.monthlyCashFlow)}; × 12 = ${fmt(summary.annualCashFlow)}`,
    },
  };
}
