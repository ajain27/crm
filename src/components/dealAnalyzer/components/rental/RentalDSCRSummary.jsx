import { AnimatedAmount } from "../../../elements/elements";
import { fmt } from "../../../../utils/utils";
import RentalPieChart from "./RentalPieChart";
import { PROP_MGMT_PCT } from "./useDSCRCalculations";
import RentalDSCRPdfTemplate from "./RentalDSCRPdfTemplate";
import { useGenerateReport } from "../pdfExport/useGenerateReport";
import GenerateReportButton from "../pdfExport/GenerateReportButton";
import PdfReportPreviewModal from "../pdfExport/PdfReportPreviewModal";
import { HoaSummaryRow } from "./Hoa";
import { DEAL_ANALYZER_TEXT } from "../../../../constants/strings";

function RentalDSCRSummary({ summary }) {
  const {
    printRef,
    exporting,
    handleGenerateReport,
    previewImage,
    closePreview,
    downloadReport,
  } = useGenerateReport("dscr-rental-report");

  return (
    <div className="deal-analyzer-summary">
      <div
        className={`deal-analyzer-final-verdict ${summary.monthlyCashFlow >= 0 ? "deal-analyzer-verdict-positive" : "deal-analyzer-verdict-negative"}`}
      >
        <span>{DEAL_ANALYZER_TEXT.monthlyCashFlow}</span>
        <strong>
          <AnimatedAmount value={summary.monthlyCashFlow} format={fmt} />
        </strong>
      </div>

      <div
        className="deal-analyzer-summary-grid"
        style={{ marginTop: "1.25rem" }}
      >
        <div
          className="deal-analyzer-section-label"
          style={{ gridColumn: "1 / -1", marginTop: 0 }}
        >
          {DEAL_ANALYZER_TEXT.income}
        </div>
        <div>
          <span>{DEAL_ANALYZER_TEXT.monthlyRent}</span>
          <strong className="deal-analyzer-return-positive">
            <AnimatedAmount value={summary.monthlyRent} format={fmt} />
          </strong>
        </div>

        <div
          className="deal-analyzer-section-label"
          style={{ gridColumn: "1 / -1" }}
        >
          {DEAL_ANALYZER_TEXT.monthlyExpenses}
        </div>
        {summary.loanMortgage > 0 && (
          <div>
            <span>
              {DEAL_ANALYZER_TEXT.monthlyMortgageDscr} {summary.interestRatePct}
              %, {summary.loanTermYears} {DEAL_ANALYZER_TEXT.yr}
              {summary.extraDownPaymentAmt > 0
                ? DEAL_ANALYZER_TEXT.loan(fmt(summary.effectiveLoanAmount))
                : ""}
              )
            </span>
            <strong className="deal-analyzer-return-negative">
              <AnimatedAmount value={summary.loanMortgage} format={fmt} />
            </strong>
          </div>
        )}
        {summary.lenderMonthlyPayment > 0 && (
          <div>
            <span>
              {DEAL_ANALYZER_TEXT.additionalLenderPayment}
              {summary.lenders.length} {DEAL_ANALYZER_TEXT.lender}
              {summary.lenders.length !== 1 ? "s" : ""})
            </span>
            <strong className="deal-analyzer-return-negative">
              <AnimatedAmount
                value={summary.lenderMonthlyPayment}
                format={fmt}
              />
            </strong>
          </div>
        )}
        {summary.cashHelocMonthlyPayment > 0 && (
          <div>
            <span>
              {DEAL_ANALYZER_TEXT.cashToBuyHelocPaymentInterest2}{" "}
              {summary.cashHelocRatePct}%)
            </span>
            <strong className="deal-analyzer-return-negative">
              <AnimatedAmount
                value={summary.cashHelocMonthlyPayment}
                format={fmt}
              />
            </strong>
          </div>
        )}
        <div>
          <span>
            {DEAL_ANALYZER_TEXT.propertyManagement2}
            {PROP_MGMT_PCT}%)
          </span>
          <strong className="deal-analyzer-return-negative">
            <AnimatedAmount value={summary.propMgmtFee} format={fmt} />
          </strong>
        </div>
        {summary.monthlyMiscExpense > 0 && (
          <div>
            <span>
              {DEAL_ANALYZER_TEXT.miscExpensesAnnual}{" "}
              {fmt(summary.annualMiscExpense)} ÷ 12)
            </span>
            <strong className="deal-analyzer-return-negative">
              <AnimatedAmount value={summary.monthlyMiscExpense} format={fmt} />
            </strong>
          </div>
        )}
        {summary.monthlyInsurance > 0 && (
          <div>
            <span>{DEAL_ANALYZER_TEXT.homeInsurance12Monthly}</span>
            <strong className="deal-analyzer-return-negative">
              <AnimatedAmount value={summary.monthlyInsurance} format={fmt} />
            </strong>
          </div>
        )}
        {summary.monthlyTaxes > 0 && (
          <div>
            <span>{DEAL_ANALYZER_TEXT.propertyTaxes12Monthly}</span>
            <strong className="deal-analyzer-return-negative">
              <AnimatedAmount value={summary.monthlyTaxes} format={fmt} />
            </strong>
          </div>
        )}
        {summary.monthlyHomeWarranty > 0 && (
          <div>
            <span>{DEAL_ANALYZER_TEXT.homeWarranty}</span>
            <strong className="deal-analyzer-return-negative">
              <AnimatedAmount
                value={summary.monthlyHomeWarranty}
                format={fmt}
              />
            </strong>
          </div>
        )}
        <HoaSummaryRow summary={summary} fmt={fmt} />
        <div>
          <span>{DEAL_ANALYZER_TEXT.totalMonthlyExpenses}</span>
          <strong className="deal-analyzer-return-negative">
            <AnimatedAmount value={summary.totalMonthlyExpenses} format={fmt} />
          </strong>
        </div>

        <div
          className="deal-analyzer-section-label"
          style={{ gridColumn: "1 / -1" }}
        >
          {DEAL_ANALYZER_TEXT.totalCashNeededToBuy}
        </div>
        <div>
          <span>
            {DEAL_ANALYZER_TEXT.downPayment3}
            {summary.downPct}
            {DEAL_ANALYZER_TEXT.ofPurchase}
            {summary.extraDownPaymentAmt > 0 && (
              <span
                className="deal-analyzer-auto-badge"
                style={{ marginLeft: "0.35rem" }}
              >
                {DEAL_ANALYZER_TEXT.base}
              </span>
            )}
          </span>
          <strong className="deal-analyzer-return-negative">
            <AnimatedAmount value={summary.downPayment} format={fmt} />
          </strong>
        </div>
        {summary.extraDownPaymentAmt > 0 && (
          <div>
            <span>{DEAL_ANALYZER_TEXT.extraDownPayment}</span>
            <strong className="deal-analyzer-return-negative">
              <AnimatedAmount
                value={summary.extraDownPaymentAmt}
                format={fmt}
              />
            </strong>
          </div>
        )}
        {summary.originationFees > 0 && (
          <div>
            <span>
              {DEAL_ANALYZER_TEXT.originationFees3}
              {summary.originationFeesPct}%)
            </span>
            <strong className="deal-analyzer-return-negative">
              <AnimatedAmount value={summary.originationFees} format={fmt} />
            </strong>
          </div>
        )}
        {summary.legalFees > 0 && (
          <div>
            <span>{DEAL_ANALYZER_TEXT.docFees}</span>
            <strong className="deal-analyzer-return-negative">
              <AnimatedAmount value={summary.legalFees} format={fmt} />
            </strong>
          </div>
        )}
        {summary.appraisalFees > 0 && (
          <div>
            <span>{DEAL_ANALYZER_TEXT.appraisalFees}</span>
            <strong className="deal-analyzer-return-negative">
              <AnimatedAmount value={summary.appraisalFees} format={fmt} />
            </strong>
          </div>
        )}
        <div>
          <span>{DEAL_ANALYZER_TEXT.closingCosts}</span>
          <strong className="deal-analyzer-return-negative">
            <AnimatedAmount value={summary.closingCosts} format={fmt} />
          </strong>
        </div>
        {summary.underwritingFees > 0 && (
          <div>
            <span>{DEAL_ANALYZER_TEXT.underwritingFees}</span>
            <strong className="deal-analyzer-return-negative">
              <AnimatedAmount value={summary.underwritingFees} format={fmt} />
            </strong>
          </div>
        )}
        {summary.agentCommissionAmt > 0 && (
          <div>
            <span>
              {DEAL_ANALYZER_TEXT.agentCommission2}
              {summary.agentCommissionPct}%)
            </span>
            <strong className="deal-analyzer-return-negative">
              <AnimatedAmount value={summary.agentCommissionAmt} format={fmt} />
            </strong>
          </div>
        )}
        {summary.rateBuyDownAmt > 0 && (
          <div>
            <span>
              {DEAL_ANALYZER_TEXT.rateBuyDown}
              {summary.rateBuyDownPct}
              {DEAL_ANALYZER_TEXT.ofLoan}
            </span>
            <strong className="deal-analyzer-return-negative">
              <AnimatedAmount value={summary.rateBuyDownAmt} format={fmt} />
            </strong>
          </div>
        )}
        <div>
          <span>{DEAL_ANALYZER_TEXT.inspectionCost}</span>
          <strong className="deal-analyzer-return-negative">
            <AnimatedAmount value={summary.inspectionCost} format={fmt} />
          </strong>
        </div>
        {summary.lenderTotal > 0 && (
          <>
            <div>
              <span>
                {DEAL_ANALYZER_TEXT.subtotalBeforeLenderContributions}
              </span>
              <strong>
                <AnimatedAmount value={summary.grossCashNeeded} format={fmt} />
              </strong>
            </div>
            <div>
              <span>
                {DEAL_ANALYZER_TEXT.additionalLenderContributions}
                {summary.lenders.length} {DEAL_ANALYZER_TEXT.lender}
                {summary.lenders.length !== 1 ? "s" : ""})
              </span>
              <strong className="deal-analyzer-return-positive">
                −<AnimatedAmount value={summary.lenderTotal} format={fmt} />
              </strong>
            </div>
          </>
        )}
        <div>
          <span>{DEAL_ANALYZER_TEXT.totalCashNeededToBuy}</span>
          <strong className="deal-analyzer-return-negative">
            <AnimatedAmount value={summary.totalFundsNeeded} format={fmt} />
          </strong>
        </div>

        <div
          className="deal-analyzer-section-label"
          style={{ gridColumn: "1 / -1" }}
        >
          {DEAL_ANALYZER_TEXT.returns}
        </div>
        <div>
          <span>{DEAL_ANALYZER_TEXT.monthlyCashFlow}</span>
          <strong
            className={
              summary.monthlyCashFlow >= 0
                ? "deal-analyzer-return-positive"
                : "deal-analyzer-return-negative"
            }
          >
            <AnimatedAmount value={summary.monthlyCashFlow} format={fmt} />
          </strong>
        </div>
        <div>
          <span>{DEAL_ANALYZER_TEXT.annualCashFlow}</span>
          <strong
            className={
              summary.annualCashFlow >= 0
                ? "deal-analyzer-return-positive"
                : "deal-analyzer-return-negative"
            }
          >
            <AnimatedAmount value={summary.annualCashFlow} format={fmt} />
          </strong>
        </div>
        {summary.loanMortgage > 0 && (
          <div>
            <span>{DEAL_ANALYZER_TEXT.dscr}</span>
            <strong
              className={
                summary.dscr >= 1
                  ? "deal-analyzer-return-positive"
                  : "deal-analyzer-return-negative"
              }
            >
              {summary.dscr.toFixed(2)}
            </strong>
          </div>
        )}
        <div>
          <span>{DEAL_ANALYZER_TEXT.cashOnCashReturn2}</span>
          <strong
            className={
              summary.cashOnCash >= 0
                ? "deal-analyzer-return-positive"
                : "deal-analyzer-return-negative"
            }
          >
            {summary.cashOnCash.toFixed(1)}%
          </strong>
        </div>
        <div>
          <span>{DEAL_ANALYZER_TEXT.capRate}</span>
          <strong
            className={
              summary.capRate >= 0
                ? "deal-analyzer-return-positive"
                : "deal-analyzer-return-negative"
            }
          >
            {summary.capRate.toFixed(1)}%
          </strong>
        </div>
      </div>

      <RentalPieChart summary={summary} />

      <div className="deal-analyzer-calculation" style={{ marginTop: "1rem" }}>
        {DEAL_ANALYZER_TEXT.monthlyCashFlowRentPropMgmt2}
        {summary.cashHelocMonthlyPayment > 0
          ? DEAL_ANALYZER_TEXT.cashHeloc
          : ""}
        {summary.monthlyMiscExpense > 0 ? DEAL_ANALYZER_TEXT.misc : ""}
        <span>
          {fmt(summary.monthlyRent)} − {fmt(summary.propMgmtFee)}
          {summary.loanMortgage > 0 ? ` − ${fmt(summary.loanMortgage)}` : ""}
          {summary.cashHelocMonthlyPayment > 0
            ? ` − ${fmt(summary.cashHelocMonthlyPayment)}`
            : ""}
          {summary.monthlyMiscExpense > 0
            ? ` − ${fmt(summary.monthlyMiscExpense)}`
            : ""}{" "}
          = {fmt(summary.monthlyCashFlow)}
        </span>
      </div>

      <div
        className="deal-analyzer-calculation"
        style={{ marginTop: "0.75rem" }}
      >
        {DEAL_ANALYZER_TEXT.annualCashFlowMonthlyCashFlow}
        <span>
          {fmt(summary.monthlyCashFlow)} × 12 = {fmt(summary.annualCashFlow)}
        </span>
      </div>

      <GenerateReportButton
        onClick={handleGenerateReport}
        exporting={exporting}
      />

      {exporting && <RentalDSCRPdfTemplate ref={printRef} summary={summary} />}

      <PdfReportPreviewModal
        previewImage={previewImage}
        onClose={closePreview}
        onDownload={downloadReport}
      />
    </div>
  );
}

export default RentalDSCRSummary;
