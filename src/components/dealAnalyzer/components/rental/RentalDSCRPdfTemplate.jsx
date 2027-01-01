import { forwardRef } from "react";
import { fmt } from "../../../../utils/utils";
import { PROP_MGMT_PCT } from "./useDSCRCalculations";
import DealPdfLayout, {
  PdfRow,
  PdfSectionTitle,
} from "../pdfExport/DealPdfLayout";
import { DEAL_ANALYZER_TEXT } from "../../../../constants/strings";

const RentalDSCRPdfTemplate = forwardRef(function RentalDSCRPdfTemplate(
  { summary },
  ref,
) {
  if (!summary) return null;

  return (
    <DealPdfLayout
      ref={ref}
      tagline="DSCR Rental Deal Summary"
      verdictLabel={DEAL_ANALYZER_TEXT.monthlyCashFlow}
      verdictValue={fmt(summary.monthlyCashFlow)}
      verdictPositive={summary.monthlyCashFlow >= 0}
    >
      <PdfSectionTitle>{DEAL_ANALYZER_TEXT.income}</PdfSectionTitle>
      <PdfRow
        label={DEAL_ANALYZER_TEXT.monthlyRent}
        value={fmt(summary.monthlyRent)}
        tone="positive"
      />

      <PdfSectionTitle>{DEAL_ANALYZER_TEXT.monthlyExpenses}</PdfSectionTitle>
      {summary.loanMortgage > 0 && (
        <PdfRow
          label={DEAL_ANALYZER_TEXT.monthlyMortgageDscrYr(
            summary.interestRatePct,
            summary.loanTermYears,
            summary.extraDownPaymentAmt > 0
              ? DEAL_ANALYZER_TEXT.loan(fmt(summary.effectiveLoanAmount))
              : "",
          )}
          value={fmt(summary.loanMortgage)}
        />
      )}
      {summary.lenderMonthlyPayment > 0 && (
        <PdfRow
          label={DEAL_ANALYZER_TEXT.additionalLenderPaymentLender(
            summary.lenders.length,
            summary.lenders.length !== 1 ? "s" : "",
          )}
          value={fmt(summary.lenderMonthlyPayment)}
        />
      )}
      {summary.cashHelocMonthlyPayment > 0 && (
        <PdfRow
          label={DEAL_ANALYZER_TEXT.cashToBuyHelocPaymentInterest(
            summary.cashHelocRatePct,
          )}
          value={fmt(summary.cashHelocMonthlyPayment)}
        />
      )}
      <PdfRow
        label={DEAL_ANALYZER_TEXT.propertyManagement3(PROP_MGMT_PCT)}
        value={fmt(summary.propMgmtFee)}
      />
      {summary.monthlyMiscExpense > 0 && (
        <PdfRow
          label={DEAL_ANALYZER_TEXT.miscExpensesAnnual12(
            fmt(summary.annualMiscExpense),
          )}
          value={fmt(summary.monthlyMiscExpense)}
        />
      )}
      {summary.monthlyInsurance > 0 && (
        <PdfRow
          label={DEAL_ANALYZER_TEXT.homeInsurance12Monthly}
          value={fmt(summary.monthlyInsurance)}
        />
      )}
      {summary.monthlyTaxes > 0 && (
        <PdfRow
          label={DEAL_ANALYZER_TEXT.propertyTaxes12Monthly}
          value={fmt(summary.monthlyTaxes)}
        />
      )}
      {summary.monthlyHomeWarranty > 0 && (
        <PdfRow
          label={DEAL_ANALYZER_TEXT.homeWarranty}
          value={fmt(summary.monthlyHomeWarranty)}
        />
      )}
      {summary.monthlyHoa > 0 && (
        <PdfRow
          label={DEAL_ANALYZER_TEXT.hoaDues}
          value={fmt(summary.monthlyHoa)}
        />
      )}
      <PdfRow
        label={DEAL_ANALYZER_TEXT.totalMonthlyExpenses}
        value={fmt(summary.totalMonthlyExpenses)}
        bold
      />

      <PdfSectionTitle>
        {DEAL_ANALYZER_TEXT.totalCashNeededToBuy}
      </PdfSectionTitle>
      <PdfRow
        label={DEAL_ANALYZER_TEXT.downPaymentOfPurchase(summary.downPct)}
        value={fmt(summary.downPayment)}
      />
      {summary.extraDownPaymentAmt > 0 && (
        <PdfRow
          label={DEAL_ANALYZER_TEXT.extraDownPayment}
          value={fmt(summary.extraDownPaymentAmt)}
        />
      )}
      {summary.originationFees > 0 && (
        <PdfRow
          label={DEAL_ANALYZER_TEXT.originationFees2(
            summary.originationFeesPct,
          )}
          value={fmt(summary.originationFees)}
        />
      )}
      {summary.legalFees > 0 && (
        <PdfRow
          label={DEAL_ANALYZER_TEXT.docFees}
          value={fmt(summary.legalFees)}
        />
      )}
      {summary.appraisalFees > 0 && (
        <PdfRow
          label={DEAL_ANALYZER_TEXT.appraisalFees}
          value={fmt(summary.appraisalFees)}
        />
      )}
      <PdfRow
        label={DEAL_ANALYZER_TEXT.closingCosts}
        value={fmt(summary.closingCosts)}
      />
      {summary.underwritingFees > 0 && (
        <PdfRow
          label={DEAL_ANALYZER_TEXT.underwritingFees}
          value={fmt(summary.underwritingFees)}
        />
      )}
      {summary.agentCommissionAmt > 0 && (
        <PdfRow
          label={DEAL_ANALYZER_TEXT.agentCommission3(
            summary.agentCommissionPct,
          )}
          value={fmt(summary.agentCommissionAmt)}
        />
      )}
      {summary.rateBuyDownAmt > 0 && (
        <PdfRow
          label={DEAL_ANALYZER_TEXT.rateBuyDownOfLoan(summary.rateBuyDownPct)}
          value={fmt(summary.rateBuyDownAmt)}
        />
      )}
      <PdfRow
        label={DEAL_ANALYZER_TEXT.inspectionCost}
        value={fmt(summary.inspectionCost)}
      />
      {summary.lenderTotal > 0 && (
        <>
          <PdfRow
            label={DEAL_ANALYZER_TEXT.subtotalBeforeLenderContributions}
            value={fmt(summary.grossCashNeeded)}
          />
          <PdfRow
            label={DEAL_ANALYZER_TEXT.additionalLenderContributionsLender(
              summary.lenders.length,
              summary.lenders.length !== 1 ? "s" : "",
            )}
            value={`−${fmt(summary.lenderTotal)}`}
            tone="positive"
          />
        </>
      )}
      <PdfRow
        label={DEAL_ANALYZER_TEXT.totalCashNeededToBuy}
        value={fmt(summary.totalFundsNeeded)}
        bold
      />

      <PdfSectionTitle>{DEAL_ANALYZER_TEXT.returns}</PdfSectionTitle>
      <PdfRow
        label={DEAL_ANALYZER_TEXT.monthlyCashFlow}
        value={fmt(summary.monthlyCashFlow)}
        tone={summary.monthlyCashFlow >= 0 ? "positive" : "negative"}
      />
      <PdfRow
        label={DEAL_ANALYZER_TEXT.annualCashFlow}
        value={fmt(summary.annualCashFlow)}
        tone={summary.annualCashFlow >= 0 ? "positive" : "negative"}
      />
      {summary.loanMortgage > 0 && (
        <PdfRow
          label={DEAL_ANALYZER_TEXT.dscr}
          value={summary.dscr.toFixed(2)}
          tone={summary.dscr >= 1 ? "positive" : "negative"}
        />
      )}
      <PdfRow
        label={DEAL_ANALYZER_TEXT.cashOnCashReturn2}
        value={`${summary.cashOnCash.toFixed(1)}%`}
        tone={summary.cashOnCash >= 0 ? "positive" : "negative"}
      />
      <PdfRow
        label={DEAL_ANALYZER_TEXT.capRate}
        value={`${summary.capRate.toFixed(1)}%`}
        tone={summary.capRate >= 0 ? "positive" : "negative"}
      />

      <p className="mm-pdf-formula">
        {DEAL_ANALYZER_TEXT.monthlyCashFlowRentPropMgmt2}
        {summary.cashHelocMonthlyPayment > 0
          ? DEAL_ANALYZER_TEXT.cashHeloc
          : ""}
        {summary.monthlyMiscExpense > 0 ? DEAL_ANALYZER_TEXT.misc : ""}
        <br />
        {fmt(summary.monthlyRent)} − {fmt(summary.propMgmtFee)}
        {summary.loanMortgage > 0 ? ` − ${fmt(summary.loanMortgage)}` : ""}
        {summary.cashHelocMonthlyPayment > 0
          ? ` − ${fmt(summary.cashHelocMonthlyPayment)}`
          : ""}
        {summary.monthlyMiscExpense > 0
          ? ` − ${fmt(summary.monthlyMiscExpense)}`
          : ""}{" "}
        = {fmt(summary.monthlyCashFlow)}
      </p>
    </DealPdfLayout>
  );
});

export default RentalDSCRPdfTemplate;
