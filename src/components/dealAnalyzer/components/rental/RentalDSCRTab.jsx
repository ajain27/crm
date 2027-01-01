import { Field, Select } from "../../../elements/elements";
import { fmt } from "../../../../utils/utils";
import AdditionalLenders from "../additionalLenders/AdditionalLenders";
import DownPaymentPctField from "../downPaymentPct/DownPaymentPctField";
import RentalDSCRSummary from "./RentalDSCRSummary";
import {
  useDSCRCalculations,
  PROP_MGMT_PCT,
  DOWN_OPTIONS,
} from "./useDSCRCalculations";
import { HoaFields } from "./Hoa";
import { DEAL_ANALYZER_TEXT } from "../../../../constants/strings";

function RentalDSCRTab() {
  const {
    form,
    setSummary,
    lenders,
    setLenders,
    downPct,
    setDownPct,
    isCashNeededHeloc,
    setIsCashNeededHeloc,
    handleChange,
    handleBlur,
    handleCalculate,
    summary,
    isFormComplete,
    agentCommissionAmt,
    downPayment,
    lenderFunds,
    extraDownPaymentAmt,
    effectiveLoanAmount,
    loanMortgage,
    lenderCosts,
    cashHelocMonthlyPayment,
    propMgmtFee,
    monthlyMiscExpense,
    rateBuyDownPct,
    rateBuyDownAmt,
  } = useDSCRCalculations();

  return (
    <section
      className="deal-analyzer-form"
      data-reveal="left"
      style={{ "--reveal-delay": "160ms" }}
    >
      <div className="panel-header deal-analyzer-form-header">
        <div>
          <h2>{DEAL_ANALYZER_TEXT.rentalInputs}</h2>
          <p>{DEAL_ANALYZER_TEXT.enterPurchaseDetailsDscrLoanTerms}</p>
        </div>
      </div>

      <div className="deal-analyzer-section-label">
        {DEAL_ANALYZER_TEXT.purchaseAcquisition}
      </div>
      <div className="deal-analyzer-form-grid">
        <Field
          currency
          label={DEAL_ANALYZER_TEXT.purchasePrice}
          name="purchasePrice"
          value={form.purchasePrice}
          onChange={handleChange}
          placeholder={DEAL_ANALYZER_TEXT.eG200000}
          required
        />
        <Field
          label={DEAL_ANALYZER_TEXT.agentCommission4}
          name="agentCommission"
          value={form.agentCommission}
          onChange={handleChange}
          onBlur={handleBlur}
          placeholder={DEAL_ANALYZER_TEXT.eG3}
        />
        {agentCommissionAmt > 0 && (
          <label className="field deal-analyzer-output">
            <span>{DEAL_ANALYZER_TEXT.agentCommissionAmount}</span>
            <input value={fmt(agentCommissionAmt)} readOnly tabIndex={-1} />
          </label>
        )}
        <Field
          currency
          label={DEAL_ANALYZER_TEXT.closingCosts}
          name="closingCosts"
          value={form.closingCosts}
          onChange={handleChange}
          placeholder={DEAL_ANALYZER_TEXT.eG4000}
        />
      </div>

      <div className="deal-analyzer-section-label">
        {DEAL_ANALYZER_TEXT.dscrLoan}
      </div>
      <div className="deal-analyzer-form-grid">
        <DownPaymentPctField
          value={downPct}
          onChange={setDownPct}
          options={DOWN_OPTIONS}
        />
        <label className="field deal-analyzer-output">
          <span>
            {DEAL_ANALYZER_TEXT.downPayment4}{" "}
            <span className="deal-analyzer-auto-badge">{downPct}%</span>
          </span>
          <input
            value={downPayment > 0 ? fmt(downPayment) : ""}
            readOnly
            tabIndex={-1}
          />
        </label>
        <label
          className={`field deal-analyzer-output${lenderFunds > 0 && lenderFunds < 50000 ? " deal-analyzer-output-red" : ""}`}
        >
          <span>{DEAL_ANALYZER_TEXT.loanAmount}</span>
          <input
            value={lenderFunds > 0 ? fmt(lenderFunds) : ""}
            readOnly
            tabIndex={-1}
          />
        </label>
        <Field
          currency
          label={DEAL_ANALYZER_TEXT.extraDownPayment}
          name="extraDownPayment"
          value={form.extraDownPayment}
          onChange={handleChange}
          placeholder={DEAL_ANALYZER_TEXT.eG10000}
        />
        {extraDownPaymentAmt > 0 && (
          <label className="field deal-analyzer-output">
            <span>
              {DEAL_ANALYZER_TEXT.effectiveLoanAmount}{" "}
              <span className="deal-analyzer-auto-badge">
                {DEAL_ANALYZER_TEXT.auto}
              </span>
            </span>
            <input value={fmt(effectiveLoanAmount)} readOnly tabIndex={-1} />
          </label>
        )}
        <Field
          label={DEAL_ANALYZER_TEXT.interestRateYear}
          name="interestRate"
          value={form.interestRate}
          onChange={handleChange}
          onBlur={handleBlur}
          placeholder={DEAL_ANALYZER_TEXT.eG7}
          required
        />
        <Field
          label={DEAL_ANALYZER_TEXT.loanTermYears}
          name="loanTermYears"
          value={form.loanTermYears}
          onChange={handleChange}
          placeholder={DEAL_ANALYZER_TEXT.eG30}
          required
        />
        <Field
          label={DEAL_ANALYZER_TEXT.originationFees4}
          name="originationFeesPct"
          value={form.originationFeesPct}
          onChange={handleChange}
          onBlur={handleBlur}
          placeholder={DEAL_ANALYZER_TEXT.eG15}
        />
        <Field
          currency
          label={DEAL_ANALYZER_TEXT.docFees}
          name="legalFees"
          value={form.legalFees}
          onChange={handleChange}
          placeholder={DEAL_ANALYZER_TEXT.eG1000}
        />
        <Field
          currency
          label={DEAL_ANALYZER_TEXT.appraisalFees}
          name="appraisalFees"
          value={form.appraisalFees}
          onChange={handleChange}
          placeholder={DEAL_ANALYZER_TEXT.eG500}
        />
        <Field
          currency
          label={DEAL_ANALYZER_TEXT.underwritingFees}
          name="underwritingFees"
          value={form.underwritingFees}
          onChange={handleChange}
          placeholder={DEAL_ANALYZER_TEXT.eG500}
        />
        <Field
          label={DEAL_ANALYZER_TEXT.rateBuyDown2}
          name="rateBuyDown"
          value={form.rateBuyDown}
          onChange={handleChange}
          onBlur={handleBlur}
          placeholder={DEAL_ANALYZER_TEXT.eG1}
        />
        <label className="field deal-analyzer-output">
          <span>
            {DEAL_ANALYZER_TEXT.rateBuyDownAmount}{" "}
            <span className="deal-analyzer-auto-badge">
              {DEAL_ANALYZER_TEXT.auto}
            </span>
          </span>
          <input
            value={rateBuyDownAmt > 0 ? fmt(rateBuyDownAmt) : ""}
            readOnly
            tabIndex={-1}
          />
        </label>
        {lenderCosts > 0 && (
          <label className="field deal-analyzer-output deal-analyzer-output-red">
            <span>{DEAL_ANALYZER_TEXT.totalLenderCost}</span>
            <input value={fmt(lenderCosts)} readOnly tabIndex={-1} />
          </label>
        )}
        <div className="dscr-mortgage-heloc-row">
          <label
            className="field deal-analyzer-output"
            style={{ flex: 1, minWidth: 0 }}
          >
            <span>
              {DEAL_ANALYZER_TEXT.monthlyMortgage}{" "}
              <span className="deal-analyzer-auto-badge">
                {DEAL_ANALYZER_TEXT.auto}
              </span>
            </span>
            <input
              value={loanMortgage > 0 ? fmt(loanMortgage) : ""}
              readOnly
              tabIndex={-1}
            />
          </label>
          <div className="field dscr-heloc-field">
            <span>{DEAL_ANALYZER_TEXT.usingHeloc}</span>
            <select
              value={isCashNeededHeloc ? "Yes" : "No"}
              onChange={(e) => setIsCashNeededHeloc(e.target.value === "Yes")}
              className="dscr-down-pct-select"
              aria-label={DEAL_ANALYZER_TEXT.usingHeloc}
            >
              <option value="No">{DEAL_ANALYZER_TEXT.no}</option>
              <option value="Yes">{DEAL_ANALYZER_TEXT.yes}</option>
            </select>
          </div>
        </div>
        {isCashNeededHeloc && (
          <Field
            label={DEAL_ANALYZER_TEXT.helocInterestRateYear}
            name="cashHelocRate"
            value={form.cashHelocRate}
            onChange={handleChange}
            onBlur={handleBlur}
            placeholder={DEAL_ANALYZER_TEXT.eG8}
            required
          />
        )}
        {isCashNeededHeloc && cashHelocMonthlyPayment > 0 && (
          <label className="field deal-analyzer-output">
            <span>
              {DEAL_ANALYZER_TEXT.monthlyHelocPaymentInterestOnly}{" "}
              <span className="deal-analyzer-auto-badge">
                {DEAL_ANALYZER_TEXT.auto}
              </span>
            </span>
            <input
              value={fmt(cashHelocMonthlyPayment)}
              readOnly
              tabIndex={-1}
            />
          </label>
        )}
      </div>

      <AdditionalLenders
        lenders={lenders}
        setLenders={setLenders}
        onMutate={() => setSummary(null)}
        newLenderRate={form.interestRate}
        newLenderTerm={form.loanTermYears}
      />

      <div className="deal-analyzer-section-label">
        {DEAL_ANALYZER_TEXT.incomeExpenses}
      </div>
      <div className="deal-analyzer-form-grid">
        <Field
          currency
          label={DEAL_ANALYZER_TEXT.estimatedMonthlyRent}
          name="monthlyRent"
          value={form.monthlyRent}
          onChange={handleChange}
          placeholder={DEAL_ANALYZER_TEXT.eG18002}
          required
        />
        <label className="field deal-analyzer-output deal-analyzer-inline-badge-output">
          <span>
            {DEAL_ANALYZER_TEXT.propertyManagement}
            <span
              className="deal-analyzer-auto-badge"
              style={{ fontSize: "10px" }}
            >
              {PROP_MGMT_PCT}
              {DEAL_ANALYZER_TEXT.rent}
            </span>
          </span>
          <input
            value={propMgmtFee > 0 ? fmt(propMgmtFee) : ""}
            readOnly
            tabIndex={-1}
          />
        </label>
        <Field
          currency
          label={DEAL_ANALYZER_TEXT.yearlyHomeInsurance}
          name="yearlyInsurance"
          value={form.yearlyInsurance}
          onChange={handleChange}
          placeholder={DEAL_ANALYZER_TEXT.eG1200}
        />
        <Field
          currency
          label={DEAL_ANALYZER_TEXT.yearlyPropertyTaxes}
          name="yearlyTaxes"
          value={form.yearlyTaxes}
          onChange={handleChange}
          placeholder={DEAL_ANALYZER_TEXT.eG3000}
        />
        <Field
          currency
          label={DEAL_ANALYZER_TEXT.annualMiscellaneousExpense}
          name="annualMiscExpense"
          value={form.annualMiscExpense}
          onChange={handleChange}
          placeholder={DEAL_ANALYZER_TEXT.eG1200}
        />
        {monthlyMiscExpense > 0 && (
          <label className="field deal-analyzer-output">
            <span>
              {DEAL_ANALYZER_TEXT.miscExpenseMonth}{" "}
              <span className="deal-analyzer-auto-badge">÷ 12</span>
            </span>
            <input value={fmt(monthlyMiscExpense)} readOnly tabIndex={-1} />
          </label>
        )}
        <Field
          currency
          label={DEAL_ANALYZER_TEXT.monthlyHomeWarranty}
          name="monthlyHomeWarranty"
          value={form.monthlyHomeWarranty}
          onChange={handleChange}
          placeholder={DEAL_ANALYZER_TEXT.eG50}
        />
        <HoaFields form={form} onChange={handleChange} />
        <div style={{ gridColumn: "1 / -1" }}>
          <a
            href="https://www.huduser.gov/portal/datasets/fmr/fmrs/FY2026_code/select_Geography.odn"
            target="_blank"
            rel="noopener noreferrer"
            className="deal-analyzer-rent-estimate-btn"
          >
            {DEAL_ANALYZER_TEXT.getRentEstimate}
          </a>
        </div>
      </div>

      <div className="deal-analyzer-actions">
        <button
          className="primary-btn form-btn"
          type="button"
          onClick={handleCalculate}
          disabled={!isFormComplete}
        >
          {DEAL_ANALYZER_TEXT.calculate}
        </button>
      </div>

      {summary && <RentalDSCRSummary summary={summary} />}
    </section>
  );
}

export default RentalDSCRTab;
