import { forwardRef } from "react";
import { fmt } from "../fixAndFlip/fixAndFlipConfig";
import DealPdfLayout, {
  PdfRow,
  PdfSectionTitle,
} from "../pdfExport/DealPdfLayout";
import { DEAL_ANALYZER_TEXT } from "../../../../constants/strings";

const CLOSING_COSTS_PCT = 2;
const AGENT_COMMISSION_PCT = 3;

const MultiFamilyPdfTemplate = forwardRef(function MultiFamilyPdfTemplate(
  { summary },
  ref,
) {
  if (!summary) return null;

  return (
    <DealPdfLayout
      ref={ref}
      tagline="Multi-Family Deal Summary"
      verdictLabel={DEAL_ANALYZER_TEXT.monthlyCashFlow}
      verdictValue={fmt(summary.monthlyCashFlow)}
      verdictPositive={summary.monthlyCashFlow >= 0}
    >
      <PdfSectionTitle>{DEAL_ANALYZER_TEXT.monthly}</PdfSectionTitle>
      <PdfRow
        label={DEAL_ANALYZER_TEXT.grossRentUnits(summary.numUnits)}
        value={fmt(summary.grossMonthlyRent)}
      />
      <PdfRow
        label={DEAL_ANALYZER_TEXT.otherIncome}
        value={fmt(summary.otherIncome)}
      />
      <PdfRow
        label={DEAL_ANALYZER_TEXT.grossIncome}
        value={fmt(summary.grossMonthlyIncome)}
      />
      <PdfRow
        label={DEAL_ANALYZER_TEXT.vacancyLoss(summary.vacancyPct)}
        value={fmt(summary.vacancyLoss)}
        tone="negative"
      />
      <PdfRow
        label={DEAL_ANALYZER_TEXT.effectiveGrossIncome}
        value={fmt(summary.effectiveGrossIncome)}
      />
      <PdfRow
        label={DEAL_ANALYZER_TEXT.operatingExpensesOfEgi(
          summary.expenseRatioPct,
        )}
        value={fmt(summary.totalMonthlyExpenses)}
        tone="negative"
      />
      <PdfRow
        label={DEAL_ANALYZER_TEXT.noi}
        value={fmt(summary.monthlyNOI)}
        tone={summary.monthlyNOI >= 0 ? "positive" : "negative"}
      />
      <PdfRow
        label={DEAL_ANALYZER_TEXT.mortgagePI}
        value={fmt(summary.monthlyMortgage)}
      />
      <PdfRow
        label={DEAL_ANALYZER_TEXT.cashFlow}
        value={fmt(summary.monthlyCashFlow)}
        bold
        tone={summary.monthlyCashFlow >= 0 ? "positive" : "negative"}
      />

      <PdfSectionTitle>{DEAL_ANALYZER_TEXT.annual}</PdfSectionTitle>
      <PdfRow
        label={DEAL_ANALYZER_TEXT.noi}
        value={fmt(summary.annualNOI)}
        tone={summary.annualNOI >= 0 ? "positive" : "negative"}
      />
      <PdfRow
        label={DEAL_ANALYZER_TEXT.cashFlow}
        value={fmt(summary.annualCashFlow)}
        tone={summary.annualCashFlow >= 0 ? "positive" : "negative"}
      />

      <PdfSectionTitle>{DEAL_ANALYZER_TEXT.acquisitionReturns}</PdfSectionTitle>
      <PdfRow
        label={DEAL_ANALYZER_TEXT.purchasePrice}
        value={fmt(summary.purchasePrice)}
      />
      <PdfRow
        label={DEAL_ANALYZER_TEXT.pricePerUnit}
        value={fmt(summary.pricePerUnit)}
      />
      <PdfRow
        label={DEAL_ANALYZER_TEXT.downPayment2(summary.downPaymentPct)}
        value={fmt(summary.downPaymentAmount)}
      />
      <PdfRow
        label={DEAL_ANALYZER_TEXT.closingCostsOfPrice(CLOSING_COSTS_PCT)}
        value={fmt(summary.closingCosts)}
      />
      <PdfRow
        label={DEAL_ANALYZER_TEXT.agentCommissionOfPrice(AGENT_COMMISSION_PCT)}
        value={fmt(summary.agentCommission)}
      />
      <PdfRow
        label={DEAL_ANALYZER_TEXT.loanAmount}
        value={fmt(summary.loanAmount)}
      />
      <PdfRow
        label={DEAL_ANALYZER_TEXT.totalCashInvested}
        value={fmt(summary.totalCashInvested)}
        bold
      />
      <PdfRow
        label={DEAL_ANALYZER_TEXT.capRate}
        value={`${summary.capRate.toFixed(2)}%`}
        tone={summary.capRate >= 5 ? "positive" : "negative"}
      />
      <PdfRow
        label={DEAL_ANALYZER_TEXT.cashOnCashReturn}
        value={
          summary.cocReturn !== null ? `${summary.cocReturn.toFixed(2)}%` : "--"
        }
        tone={
          summary.cocReturn !== null && summary.cocReturn >= 8
            ? "positive"
            : "negative"
        }
      />
      {summary.grm !== null && (
        <PdfRow
          label={DEAL_ANALYZER_TEXT.grossRentMultiplier}
          value={`${summary.grm.toFixed(2)}x`}
        />
      )}

      <p className="mm-pdf-formula">
        {DEAL_ANALYZER_TEXT.cashOnCashReturnAnnualCash}
        <br />
        {fmt(summary.annualCashFlow)} ÷ {fmt(summary.totalCashInvested)} ={" "}
        {summary.cocReturn !== null ? `${summary.cocReturn.toFixed(2)}%` : "--"}
      </p>

      <div
        className={`mm-pdf-verdict ${summary.isDeal ? "mm-pdf-verdict-positive" : "mm-pdf-verdict-negative"}`}
        style={{ marginTop: "14px" }}
      >
        <span>{DEAL_ANALYZER_TEXT.finalVerdict}</span>
        <strong>
          {summary.isDeal ? DEAL_ANALYZER_TEXT.deal : DEAL_ANALYZER_TEXT.noDeal}
        </strong>
      </div>
    </DealPdfLayout>
  );
});

export default MultiFamilyPdfTemplate;
