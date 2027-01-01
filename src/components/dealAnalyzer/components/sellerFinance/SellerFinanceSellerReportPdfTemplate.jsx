import { forwardRef } from "react";
import { fmt } from "../../../../utils/utils";
import DealPdfLayout, {
  PdfRow,
  PdfSectionTitle,
} from "../pdfExport/DealPdfLayout";
import { DEAL_ANALYZER_TEXT } from "../../../../constants/strings";

// Seller-facing copy of the seller-finance report: only what the seller
// cares about (what they're financing, what they collect up front, and what
// the note pays them over time) — no lender costs or buyer monthly cash
// flow, which are the buyer's concern, not the seller's.
const SellerFinanceSellerReportPdfTemplate = forwardRef(
  function SellerFinanceSellerReportPdfTemplate({ summary }, ref) {
    if (!summary) return null;

    // For a hybrid note, split the months actually collected between the
    // interest-only and amortized phases — clamped so an early balloon that
    // cuts the note short during the interest-only phase never lets the
    // amortized-phase term go negative.
    const ioMonthsCollected = summary.isHybrid
      ? Math.min(
          summary.sellerFinanceHybridIoMonths,
          summary.sellerNoteMonthsElapsed,
        )
      : 0;
    const amortizedMonthsCollected = summary.isHybrid
      ? Math.max(
          0,
          summary.sellerNoteMonthsElapsed - summary.sellerFinanceHybridIoMonths,
        )
      : 0;

    return (
      <DealPdfLayout
        ref={ref}
        tagline="Seller Finance — Seller Summary"
        verdictLabel={DEAL_ANALYZER_TEXT.monthlyPaymentYouReceive}
        verdictValue={fmt(summary.sellerFinanceMonthly)}
        verdictPositive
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

        <PdfSectionTitle>{DEAL_ANALYZER_TEXT.saleBreakdown}</PdfSectionTitle>
        <PdfRow
          label={DEAL_ANALYZER_TEXT.purchasePrice}
          value={fmt(summary.purchasePrice)}
        />
        <PdfRow
          label={DEAL_ANALYZER_TEXT.downPaymentCashAtClosing}
          value={fmt(summary.downPaymentAmount)}
          tone="positive"
        />
        <PdfRow
          label={DEAL_ANALYZER_TEXT.amountYoureFinancing(
            summary.sellerFinanceDisplayPct,
          )}
          value={fmt(summary.sellerFinanceAmount)}
        />

        <PdfSectionTitle>
          {DEAL_ANALYZER_TEXT.promissoryNoteTerms}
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
          label={
            summary.isInterestOnly
              ? DEAL_ANALYZER_TEXT.monthlyPaymentInterestOnly
              : summary.isHybrid
                ? DEAL_ANALYZER_TEXT.monthlyPaymentMonths1InterestOnly(
                    summary.sellerFinanceHybridIoMonths,
                  )
                : DEAL_ANALYZER_TEXT.monthlyPayment2
          }
          value={fmt(summary.sellerFinanceMonthly)}
          tone="positive"
        />
        {summary.isHybrid && summary.sellerFinanceHybridPhase2Monthly > 0 && (
          <PdfRow
            label={DEAL_ANALYZER_TEXT.monthlyPaymentMonthAmortized(
              summary.sellerFinanceHybridIoMonths + 1,
            )}
            value={fmt(summary.sellerFinanceHybridPhase2Monthly)}
            tone="positive"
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
        />

        <PdfSectionTitle>{DEAL_ANALYZER_TEXT.yourReturn}</PdfSectionTitle>
        <PdfRow
          label={DEAL_ANALYZER_TEXT.totalPaymentsCollectedOverNote}
          value={fmt(summary.sellerNoteTotalReceived)}
          tone="positive"
        />
        <PdfRow
          label={DEAL_ANALYZER_TEXT.extraIncomeFromNoteInterest}
          value={fmt(summary.sellerNoteTotalInterest)}
          bold
          tone="positive"
        />

        {summary.isHybrid ? (
          <p className="mm-pdf-formula">
            {DEAL_ANALYZER_TEXT.extraIncomeFromInterestInterestOnly}{" "}
            {summary.sellerFinanceBalloonIsFullPrincipal
              ? DEAL_ANALYZER_TEXT.principalRepaid
              : DEAL_ANALYZER_TEXT.balloon}{" "}
            {DEAL_ANALYZER_TEXT.amountFinanced}
            <br />({fmt(summary.sellerFinanceMonthly)} × {ioMonthsCollected}) +
            ({fmt(summary.sellerFinanceHybridPhase2Monthly || 0)} ×{" "}
            {amortizedMonthsCollected}) + {fmt(summary.sellerFinanceBalloon)} −{" "}
            {fmt(summary.sellerFinanceAmount)} ={" "}
            {fmt(summary.sellerNoteTotalInterest)}
          </p>
        ) : (
          <p className="mm-pdf-formula">
            {DEAL_ANALYZER_TEXT.extraIncomeFromInterestMonthlyPayment}{" "}
            {summary.sellerFinanceBalloonIsFullPrincipal
              ? DEAL_ANALYZER_TEXT.principalRepaid
              : DEAL_ANALYZER_TEXT.balloon}{" "}
            {DEAL_ANALYZER_TEXT.amountFinanced}
            <br />({fmt(summary.sellerFinanceMonthly)} ×{" "}
            {summary.sellerNoteMonthsElapsed}) +{" "}
            {fmt(summary.sellerFinanceBalloon)} −{" "}
            {fmt(summary.sellerFinanceAmount)} ={" "}
            {fmt(summary.sellerNoteTotalInterest)}
          </p>
        )}
      </DealPdfLayout>
    );
  },
);

export default SellerFinanceSellerReportPdfTemplate;
