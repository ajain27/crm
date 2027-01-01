import { useState } from "react";
import { Field, AnimatedAmount } from "../../../elements/elements";
import {
  parseCurrency,
  parsePercent,
  fmt,
  fmtCurrencyInput,
} from "../../../../utils/utils";
import {
  SellerCreditCarrybackField,
  SellerCreditCarrybackSummaryRow,
} from "./SellerCreditCarryback";
import RentalPieChart from "./RentalPieChart";
import TabReport from "../pdfExport/TabReport";
import { rentalReportProps } from "./rentalReport";
import {
  HOA_FORM_DEFAULTS,
  HoaFields,
  HoaSummaryRow,
  monthlyHoaFrom,
} from "./Hoa";
import { DEAL_ANALYZER_TEXT } from "../../../../constants/strings";

const PROP_MGMT_PCT = 10;
const FIRST_MONTH_PROP_MGMT_PCT = 50;
const INSPECTION_COST = 375;

function calcPMT(annualRatePct, termYears, principal) {
  if (annualRatePct <= 0 || termYears <= 0 || principal <= 0) return 0;
  const r = annualRatePct / 100 / 12;
  const n = termYears * 12;
  const factor = Math.pow(1 + r, n);
  return (principal * r * factor) / (factor - 1);
}

const CURRENCY_FIELDS = new Set([
  "purchasePrice",
  "closingCosts",
  "monthlyRent",
  "yearlyInsurance",
  "yearlyTaxes",
  "annualMiscExpense",
  "monthlyHomeWarranty",
  "monthlyHoa",
]);

const PERCENT_FIELDS = new Set([
  "helocInterestRate",
  "agentCommission",
  "sellerCarryback",
]);

const initialForm = {
  purchasePrice: "",
  agentCommission: "",
  closingCosts: "",
  helocInterestRate: "",
  helocTermYears: "",
  monthlyRent: "",
  yearlyInsurance: "",
  yearlyTaxes: "",
  annualMiscExpense: "",
  monthlyHomeWarranty: "",
  sellerCarryback: "",
  ...HOA_FORM_DEFAULTS,
};

function RentalHELOCTab() {
  const [form, setForm] = useState(initialForm);
  const [summary, setSummary] = useState(null);

  function handleChange(e) {
    const { name, value } = e.target;
    setSummary(null);
    if (CURRENCY_FIELDS.has(name)) {
      setForm((prev) => ({ ...prev, [name]: fmtCurrencyInput(value) }));
      return;
    }
    if (PERCENT_FIELDS.has(name)) {
      setForm((prev) => ({ ...prev, [name]: value.replace(/[^0-9.]/g, "") }));
      return;
    }
    if (name === "helocTermYears") {
      setForm((prev) => ({ ...prev, [name]: value.replace(/[^0-9]/g, "") }));
      return;
    }
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  function handleBlur(e) {
    const { name, value } = e.target;
    if (PERCENT_FIELDS.has(name) && value) {
      const numeric = value.replace(/[^0-9.]/g, "");
      if (numeric) setForm((prev) => ({ ...prev, [name]: `${numeric}%` }));
    }
  }

  const purchasePrice = parseCurrency(form.purchasePrice);
  const agentCommissionPct = parsePercent(form.agentCommission);
  const agentCommissionAmt = purchasePrice * (agentCommissionPct / 100);
  const closingCosts = parseCurrency(form.closingCosts);
  const helocInterestRatePct = parsePercent(form.helocInterestRate);
  const helocTermYears = parseInt(form.helocTermYears || "0", 10) || 0;
  const monthlyRent = parseCurrency(form.monthlyRent);
  const yearlyInsurance = parseCurrency(form.yearlyInsurance);
  const yearlyTaxes = parseCurrency(form.yearlyTaxes);
  const annualMiscExpense = parseCurrency(form.annualMiscExpense);
  const monthlyMiscExpense = annualMiscExpense / 12;
  const monthlyInsurance = yearlyInsurance / 12;
  const monthlyTaxes = yearlyTaxes / 12;
  const monthlyHomeWarranty = parseCurrency(form.monthlyHomeWarranty);
  const monthlyHoa = monthlyHoaFrom(form);
  const sellerCarrybackPct = parsePercent(form.sellerCarryback);
  const sellerCarryback = purchasePrice * (sellerCarrybackPct / 100);
  const propMgmtFee = monthlyRent * (PROP_MGMT_PCT / 100);

  // HELOC finances the full purchase price, amortized over the term.
  const helocPayment = calcPMT(
    helocInterestRatePct,
    helocTermYears,
    purchasePrice,
  );

  const noi =
    monthlyRent -
    propMgmtFee -
    monthlyMiscExpense -
    monthlyInsurance -
    monthlyTaxes -
    monthlyHomeWarranty -
    monthlyHoa;
  const totalMonthlyExpenses =
    helocPayment +
    propMgmtFee +
    monthlyMiscExpense +
    monthlyInsurance +
    monthlyTaxes +
    monthlyHomeWarranty +
    monthlyHoa;
  const monthlyCashFlow = monthlyRent - totalMonthlyExpenses;
  const annualCashFlow = monthlyCashFlow * 12;
  // HELOC finances the full purchase price, so cash to close is the upfront
  // acquisition costs rather than the property itself.
  const totalFundsNeeded = Math.max(
    0,
    purchasePrice +
      closingCosts +
      agentCommissionAmt +
      INSPECTION_COST -
      sellerCarryback,
  );
  const cashOnCash =
    totalFundsNeeded > 0 ? (annualCashFlow / totalFundsNeeded) * 100 : 0;
  const capRate = purchasePrice > 0 ? ((noi * 12) / purchasePrice) * 100 : 0;
  const dscr = helocPayment > 0 ? noi / helocPayment : 0;

  const isFormComplete =
    form.purchasePrice?.trim() &&
    form.monthlyRent?.trim() &&
    form.helocInterestRate?.trim() &&
    form.helocTermYears?.trim();

  function handleCalculate() {
    if (!isFormComplete) return;
    setSummary({
      purchasePrice,
      agentCommissionPct,
      agentCommissionAmt,
      closingCosts,
      helocInterestRatePct,
      helocTermYears,
      helocPayment,
      monthlyRent,
      propMgmtFee,
      monthlyInsurance,
      monthlyTaxes,
      annualMiscExpense,
      monthlyMiscExpense,
      monthlyHomeWarranty,
      monthlyHoa,
      sellerCarrybackPct,
      sellerCarryback,
      noi,
      totalMonthlyExpenses,
      monthlyCashFlow,
      annualCashFlow,
      totalFundsNeeded,
      cashOnCash,
      capRate,
      dscr,
      inspectionCost: INSPECTION_COST,
    });
  }

  return (
    <section
      className="deal-analyzer-form"
      data-reveal="left"
      style={{ "--reveal-delay": "160ms" }}
    >
      <div className="panel-header deal-analyzer-form-header">
        <div>
          <h2>{DEAL_ANALYZER_TEXT.rentalInputs}</h2>
          <p>{DEAL_ANALYZER_TEXT.enterPurchaseDetailsHelocTermsAnd}</p>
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
          currency
          label={DEAL_ANALYZER_TEXT.closingCosts}
          name="closingCosts"
          value={form.closingCosts}
          onChange={handleChange}
          placeholder={DEAL_ANALYZER_TEXT.eG4000}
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
        <SellerCreditCarrybackField
          value={form.sellerCarryback}
          purchasePrice={purchasePrice}
          onChange={handleChange}
          onBlur={handleBlur}
          fmt={fmt}
        />
      </div>

      <div className="deal-analyzer-section-label">
        {DEAL_ANALYZER_TEXT.heloc}
      </div>
      <div className="deal-analyzer-form-grid">
        <Field
          label={DEAL_ANALYZER_TEXT.helocInterestRateYear}
          name="helocInterestRate"
          value={form.helocInterestRate}
          onChange={handleChange}
          onBlur={handleBlur}
          placeholder={DEAL_ANALYZER_TEXT.eG8}
          required
        />
        <Field
          label={DEAL_ANALYZER_TEXT.termYears}
          name="helocTermYears"
          value={form.helocTermYears}
          onChange={handleChange}
          placeholder={DEAL_ANALYZER_TEXT.eG10}
          required
        />
        <label className="field deal-analyzer-output">
          <span>
            {DEAL_ANALYZER_TEXT.monthlyHelocPayment}{" "}
            <span className="deal-analyzer-auto-badge">
              {DEAL_ANALYZER_TEXT.auto}
            </span>
          </span>
          <input
            value={helocPayment > 0 ? fmt(helocPayment) : ""}
            readOnly
            tabIndex={-1}
          />
        </label>
      </div>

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
        {annualMiscExpense > 0 && (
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

      {summary && (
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
            {summary.helocPayment > 0 && (
              <div>
                <span>
                  {DEAL_ANALYZER_TEXT.monthlyHelocPayment2}
                  {summary.helocInterestRatePct}%, {summary.helocTermYears}{" "}
                  {DEAL_ANALYZER_TEXT.yr2}
                </span>
                <strong className="deal-analyzer-return-negative">
                  <AnimatedAmount value={summary.helocPayment} format={fmt} />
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
            {summary.monthlyInsurance > 0 && (
              <div>
                <span>
                  {DEAL_ANALYZER_TEXT.insuranceAnnual}{" "}
                  {fmt(summary.yearlyInsurance)} ÷ 12)
                </span>
                <strong className="deal-analyzer-return-negative">
                  <AnimatedAmount
                    value={summary.monthlyInsurance}
                    format={fmt}
                  />
                </strong>
              </div>
            )}
            {summary.monthlyTaxes > 0 && (
              <div>
                <span>
                  {DEAL_ANALYZER_TEXT.taxesAnnual} {fmt(summary.yearlyTaxes)} ÷
                  12)
                </span>
                <strong className="deal-analyzer-return-negative">
                  <AnimatedAmount value={summary.monthlyTaxes} format={fmt} />
                </strong>
              </div>
            )}
            {summary.monthlyMiscExpense > 0 && (
              <div>
                <span>
                  {DEAL_ANALYZER_TEXT.miscExpensesAnnual}{" "}
                  {fmt(summary.annualMiscExpense)} ÷ 12)
                </span>
                <strong className="deal-analyzer-return-negative">
                  <AnimatedAmount
                    value={summary.monthlyMiscExpense}
                    format={fmt}
                  />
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
                <AnimatedAmount
                  value={summary.totalMonthlyExpenses}
                  format={fmt}
                />
              </strong>
            </div>

            <div
              className="deal-analyzer-section-label"
              style={{ gridColumn: "1 / -1" }}
            >
              {DEAL_ANALYZER_TEXT.cashNeededToClose}
            </div>
            <div>
              <span>{DEAL_ANALYZER_TEXT.purchasePrice}</span>
              <strong className="deal-analyzer-return-negative">
                <AnimatedAmount value={summary.purchasePrice} format={fmt} />
              </strong>
            </div>
            <div>
              <span>{DEAL_ANALYZER_TEXT.closingCosts}</span>
              <strong className="deal-analyzer-return-negative">
                <AnimatedAmount value={summary.closingCosts} format={fmt} />
              </strong>
            </div>
            {summary.agentCommissionAmt > 0 && (
              <div>
                <span>
                  {DEAL_ANALYZER_TEXT.agentCommission2}
                  {summary.agentCommissionPct}%)
                </span>
                <strong className="deal-analyzer-return-negative">
                  <AnimatedAmount
                    value={summary.agentCommissionAmt}
                    format={fmt}
                  />
                </strong>
              </div>
            )}
            <div>
              <span>{DEAL_ANALYZER_TEXT.inspectionCost}</span>
              <strong className="deal-analyzer-return-negative">
                <AnimatedAmount value={summary.inspectionCost} format={fmt} />
              </strong>
            </div>
            <SellerCreditCarrybackSummaryRow
              pct={summary.sellerCarrybackPct}
              amount={summary.sellerCarryback}
              fmt={fmt}
            />
            <div>
              <span>{DEAL_ANALYZER_TEXT.totalCashNeededToClose}</span>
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
            {summary.helocPayment > 0 && (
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

          <div
            className="deal-analyzer-calculation"
            style={{ marginTop: "1rem" }}
          >
            {DEAL_ANALYZER_TEXT.monthlyCashFlowRentHelocPayment}
            {summary.monthlyInsurance > 0 ? DEAL_ANALYZER_TEXT.insurance : ""}
            {summary.monthlyTaxes > 0 ? DEAL_ANALYZER_TEXT.taxes : ""}
            {summary.monthlyMiscExpense > 0 ? DEAL_ANALYZER_TEXT.misc : ""}
            {summary.monthlyHomeWarranty > 0 ? DEAL_ANALYZER_TEXT.warranty : ""}
            {summary.monthlyHoa > 0 ? DEAL_ANALYZER_TEXT.hoa2 : ""}
            <span>
              {fmt(summary.monthlyRent)}
              {summary.helocPayment > 0
                ? ` − ${fmt(summary.helocPayment)}`
                : ""}{" "}
              − {fmt(summary.propMgmtFee)}
              {summary.monthlyInsurance > 0
                ? ` − ${fmt(summary.monthlyInsurance)}`
                : ""}
              {summary.monthlyTaxes > 0
                ? ` − ${fmt(summary.monthlyTaxes)}`
                : ""}
              {summary.monthlyMiscExpense > 0
                ? ` − ${fmt(summary.monthlyMiscExpense)}`
                : ""}
              {summary.monthlyHomeWarranty > 0
                ? ` − ${fmt(summary.monthlyHomeWarranty)}`
                : ""}
              {summary.monthlyHoa > 0 ? ` − ${fmt(summary.monthlyHoa)}` : ""} ={" "}
              {fmt(summary.monthlyCashFlow)}
            </span>
          </div>

          <div
            className="deal-analyzer-calculation"
            style={{ marginTop: "0.75rem" }}
          >
            {DEAL_ANALYZER_TEXT.annualCashFlowMonthlyCashFlow}
            <span>
              {fmt(summary.monthlyCashFlow)} × 12 ={" "}
              {fmt(summary.annualCashFlow)}
            </span>
          </div>
          <TabReport
            {...rentalReportProps(summary, {
              heloc: true,
              propMgmtPct: PROP_MGMT_PCT,
            })}
          />
        </div>
      )}
    </section>
  );
}

export default RentalHELOCTab;
