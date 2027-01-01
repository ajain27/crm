import { forwardRef } from "react";
import { fmt } from "../../../../utils/utils";
import DealPdfLayout, {
  PdfRow,
  PdfSectionTitle,
} from "../pdfExport/DealPdfLayout";
import { DEAL_ANALYZER_TEXT } from "../../../../constants/strings";

const PROP_MGMT_PCT = 10;

const SellerFinancePdfTemplate = forwardRef(function SellerFinancePdfTemplate(
  { summary },
  ref,
) {
  if (!summary) return null;

  return (
    <DealPdfLayout
      ref={ref}
      tagline="Seller Finance Deal Summary"
      verdictLabel={
        summary.hasHybridPhase2
          ? DEAL_ANALYZER_TEXT.monthlyCashFlowMonths1(
              summary.sellerFinanceHybridIoMonths,
            )
          : DEAL_ANALYZER_TEXT.monthlyCashFlow
      }
      verdictValue={fmt(summary.cashFlow)}
      verdictPositive={!summary.isCashFlowNegative}
    >
      {summary.propertyAddress && (
        <>
          <PdfSectionTitle>{DEAL_ANALYZER_TEXT.property}</PdfSectionTitle>
          <PdfRow
            label={DEAL_ANALYZER_TEXT.propertyAddress}
            value={summary.propertyAddress}
          />
        </>
      )}

      <PdfSectionTitle>{DEAL_ANALYZER_TEXT.capitalStack}</PdfSectionTitle>
      <PdfRow
        label={DEAL_ANALYZER_TEXT.purchasePrice}
        value={fmt(summary.purchasePrice)}
      />
      <PdfRow
        label={DEAL_ANALYZER_TEXT.sellerFinancing3(
          summary.sellerFinanceDisplayPct,
        )}
        value={fmt(summary.sellerFinanceAmount)}
        tone="negative"
      />
      {summary.downPaymentAmount > 0 && (
        <PdfRow
          label={DEAL_ANALYZER_TEXT.downPaymentCashAtClosing}
          value={fmt(summary.downPaymentAmount)}
          tone="negative"
        />
      )}
      {summary.lenderTotal > 0 && (
        <PdfRow
          label={DEAL_ANALYZER_TEXT.lenderTotalLender(
            summary.lenderCount,
            summary.lenderCount !== 1 ? "s" : "",
          )}
          value={fmt(summary.lenderTotal)}
          tone="negative"
        />
      )}
      {summary.originationFeesAmt > 0 && (
        <PdfRow
          label={DEAL_ANALYZER_TEXT.originationFees}
          value={fmt(summary.originationFeesAmt)}
          tone="negative"
        />
      )}
      {summary.legalFeesAmt > 0 && (
        <PdfRow
          label={DEAL_ANALYZER_TEXT.docFees}
          value={fmt(summary.legalFeesAmt)}
          tone="negative"
        />
      )}
      {summary.appraisalFeesAmt > 0 && (
        <PdfRow
          label={DEAL_ANALYZER_TEXT.appraisalFees}
          value={fmt(summary.appraisalFeesAmt)}
          tone="negative"
        />
      )}
      {summary.underwritingFeesAmt > 0 && (
        <PdfRow
          label={DEAL_ANALYZER_TEXT.underwritingFees}
          value={fmt(summary.underwritingFeesAmt)}
          tone="negative"
        />
      )}
      {summary.closingCostsAmt > 0 && (
        <PdfRow
          label={DEAL_ANALYZER_TEXT.closingCosts}
          value={fmt(summary.closingCostsAmt)}
          tone="negative"
        />
      )}
      <PdfRow
        label={DEAL_ANALYZER_TEXT.buyerCashToClose}
        value={fmt(summary.buyerCashToClose)}
        tone={summary.buyerCashToClose > 0 ? "negative" : "positive"}
      />
      {summary.cashBackToBuyer > 0 && (
        <PdfRow
          label={DEAL_ANALYZER_TEXT.cashBackToBuyer}
          value={fmt(summary.cashBackToBuyer)}
          tone="positive"
        />
      )}
      <PdfSectionTitle>
        {DEAL_ANALYZER_TEXT.sellerNotePromissoryNote}
      </PdfSectionTitle>
      <PdfRow
        label={DEAL_ANALYZER_TEXT.noteRate}
        value={`${summary.sellerFinanceRatePct}%`}
      />
      <PdfRow
        label={DEAL_ANALYZER_TEXT.paymentType}
        value={
          summary.isInterestOnly
            ? "Interest only"
            : summary.isHybrid
              ? `Hybrid — interest only for ${summary.sellerFinanceHybridIoMonths} months, then amortized`
              : "Amortized (principal + interest)"
        }
      />
      <PdfRow
        label={DEAL_ANALYZER_TEXT.noteTerm}
        value={`${summary.sellerFinanceTermYears} years`}
      />
      <PdfRow
        label={DEAL_ANALYZER_TEXT.sellerNoteMonthlyPayment(
          summary.isInterestOnly
            ? DEAL_ANALYZER_TEXT.interestOnly
            : summary.isHybrid
              ? DEAL_ANALYZER_TEXT.months1InterestOnly2(
                  summary.sellerFinanceHybridIoMonths,
                )
              : "",
        )}
        value={fmt(summary.sellerFinanceMonthly)}
        tone="negative"
      />
      {summary.isHybrid && summary.sellerFinanceHybridPhase2Monthly > 0 && (
        <PdfRow
          label={DEAL_ANALYZER_TEXT.sellerNoteMonthlyPaymentMonthAmortized(
            summary.sellerFinanceHybridIoMonths + 1,
          )}
          value={fmt(summary.sellerFinanceHybridPhase2Monthly)}
          tone="negative"
        />
      )}
      <PdfRow
        label={
          summary.sellerFinanceBalloonIsFullPrincipal
            ? DEAL_ANALYZER_TEXT.principalDue
            : DEAL_ANALYZER_TEXT.balloonDue
        }
        value={
          summary.sellerFinanceBalloonYears > 0
            ? `${fmt(summary.sellerFinanceBalloon)} at year ${summary.sellerFinanceBalloonYears}`
            : "None"
        }
        tone="negative"
      />

      {summary.lenderBreakdown.length > 0 && (
        <>
          <PdfSectionTitle>{DEAL_ANALYZER_TEXT.lenderPayments}</PdfSectionTitle>
          {summary.lenderBreakdown.map((lender) => (
            <PdfRow
              key={lender.id}
              label={DEAL_ANALYZER_TEXT.lender2(
                lender.index,
                fmt(lender.amount),
                lender.rate > 0 ? ` @ ${lender.rate}%` : "",
                lender.term > 0 ? DEAL_ANALYZER_TEXT.yr3(lender.term) : "",
              )}
              value={
                lender.term > 0
                  ? fmt(lender.monthlyPayment)
                  : "Add a term to amortize"
              }
              tone="negative"
            />
          ))}
          <PdfRow
            label={DEAL_ANALYZER_TEXT.totalLenderPayment}
            value={fmt(summary.lenderMonthlyPayment)}
            tone="negative"
          />
        </>
      )}

      <PdfSectionTitle>
        {DEAL_ANALYZER_TEXT.cashFlow}
        {summary.hasHybridPhase2
          ? DEAL_ANALYZER_TEXT.months1InterestOnly(
              summary.sellerFinanceHybridIoMonths,
            )
          : ""}
      </PdfSectionTitle>
      <PdfRow
        label={DEAL_ANALYZER_TEXT.monthlyRent}
        value={fmt(summary.monthlyRentAmount)}
        tone="positive"
      />
      <PdfRow
        label={DEAL_ANALYZER_TEXT.totalMonthlyDebtService}
        value={fmt(summary.totalMonthlyPayment)}
        tone="negative"
      />
      {summary.monthlyTaxes > 0 && (
        <PdfRow
          label={DEAL_ANALYZER_TEXT.propertyTax12Monthly}
          value={fmt(summary.monthlyTaxes)}
          tone="negative"
        />
      )}
      {summary.monthlyInsurance > 0 && (
        <PdfRow
          label={DEAL_ANALYZER_TEXT.insurance12Monthly}
          value={fmt(summary.monthlyInsurance)}
          tone="negative"
        />
      )}
      {summary.applianceInsuranceAmt > 0 && (
        <PdfRow
          label={DEAL_ANALYZER_TEXT.applianceInsurance}
          value={fmt(summary.applianceInsuranceAmt)}
          tone="negative"
        />
      )}
      {summary.propMgmtFee > 0 && (
        <PdfRow
          label={DEAL_ANALYZER_TEXT.propertyManagement3(PROP_MGMT_PCT)}
          value={fmt(summary.propMgmtFee)}
          tone="negative"
        />
      )}
      <PdfRow
        label={DEAL_ANALYZER_TEXT.totalMonthlyExpenses}
        value={fmt(summary.totalMonthlyExpenses)}
        tone="negative"
      />
      <PdfRow
        label={
          summary.hasHybridPhase2
            ? DEAL_ANALYZER_TEXT.cashFlowMonths1(
                summary.sellerFinanceHybridIoMonths,
              )
            : DEAL_ANALYZER_TEXT.cashFlow
        }
        value={fmt(summary.cashFlow)}
        bold
        tone={summary.isCashFlowNegative ? "negative" : "positive"}
      />

      <p className="mm-pdf-formula">
        {DEAL_ANALYZER_TEXT.monthlyCashFlowMonthlyRentSeller}
        <br />
        {fmt(summary.monthlyRentAmount)} − ({fmt(summary.sellerFinanceMonthly)}{" "}
        + {fmt(summary.lenderMonthlyPayment)} + {fmt(summary.monthlyTaxes)} +{" "}
        {fmt(summary.monthlyInsurance)} + {fmt(summary.applianceInsuranceAmt)} +{" "}
        {fmt(summary.propMgmtFee)}) = {fmt(summary.cashFlow)}
      </p>

      {summary.hasHybridPhase2 && (
        <>
          <PdfSectionTitle>
            {DEAL_ANALYZER_TEXT.cashFlowMonth}{" "}
            {summary.sellerFinanceHybridIoMonths + 1}
            {DEAL_ANALYZER_TEXT.amortized}
          </PdfSectionTitle>
          <PdfRow
            label={DEAL_ANALYZER_TEXT.monthlyRent}
            value={fmt(summary.monthlyRentAmount)}
            tone="positive"
          />
          <PdfRow
            label={DEAL_ANALYZER_TEXT.totalMonthlyDebtService}
            value={fmt(summary.totalMonthlyPaymentAfterIo)}
            tone="negative"
          />
          {summary.monthlyTaxes > 0 && (
            <PdfRow
              label={DEAL_ANALYZER_TEXT.propertyTax12Monthly}
              value={fmt(summary.monthlyTaxes)}
              tone="negative"
            />
          )}
          {summary.monthlyInsurance > 0 && (
            <PdfRow
              label={DEAL_ANALYZER_TEXT.insurance12Monthly}
              value={fmt(summary.monthlyInsurance)}
              tone="negative"
            />
          )}
          {summary.applianceInsuranceAmt > 0 && (
            <PdfRow
              label={DEAL_ANALYZER_TEXT.applianceInsurance}
              value={fmt(summary.applianceInsuranceAmt)}
              tone="negative"
            />
          )}
          {summary.propMgmtFee > 0 && (
            <PdfRow
              label={DEAL_ANALYZER_TEXT.propertyManagement3(PROP_MGMT_PCT)}
              value={fmt(summary.propMgmtFee)}
              tone="negative"
            />
          )}
          <PdfRow
            label={DEAL_ANALYZER_TEXT.totalMonthlyExpenses}
            value={fmt(summary.totalMonthlyExpensesAfterIo)}
            tone="negative"
          />
          <PdfRow
            label={DEAL_ANALYZER_TEXT.cashFlowMonth2(
              summary.sellerFinanceHybridIoMonths + 1,
            )}
            value={fmt(summary.cashFlowAfterIo)}
            bold
            tone={summary.isCashFlowAfterIoNegative ? "negative" : "positive"}
          />

          <p className="mm-pdf-formula">
            {DEAL_ANALYZER_TEXT.monthlyCashFlowMonthlyRentSeller}
            <br />
            {fmt(summary.monthlyRentAmount)} − (
            {fmt(summary.sellerFinanceHybridPhase2Monthly)} +{" "}
            {fmt(summary.lenderMonthlyPayment)} + {fmt(summary.monthlyTaxes)} +{" "}
            {fmt(summary.monthlyInsurance)} +{" "}
            {fmt(summary.applianceInsuranceAmt)} + {fmt(summary.propMgmtFee)}) ={" "}
            {fmt(summary.cashFlowAfterIo)}
            <br />
            {DEAL_ANALYZER_TEXT.onceTheInterestOnlyPeriodEnds}{" "}
            {fmt(summary.sellerFinanceMonthly)}
            {DEAL_ANALYZER_TEXT.moTo}{" "}
            {fmt(summary.sellerFinanceHybridPhase2Monthly)}
            {DEAL_ANALYZER_TEXT.moWhichLowersCashFlowAccordingly}
          </p>
        </>
      )}
    </DealPdfLayout>
  );
});

export default SellerFinancePdfTemplate;
