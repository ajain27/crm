import { useState } from "react";
import { Field, AnimatedAmount } from "../../../elements/elements";
import {
  parseCurrency,
  parsePercent,
  fmt,
  fmtCurrencyInput,
} from "../fixAndFlip/fixAndFlipConfig";
import { calculateMonthlyPayment } from "../../../../utils/utils";
import DownPaymentPctField from "../downPaymentPct/DownPaymentPctField";
import MultiFamilyPdfTemplate from "./MultiFamilyPdfTemplate";
import { useGenerateReport } from "../pdfExport/useGenerateReport";
import GenerateReportButton from "../pdfExport/GenerateReportButton";
import PdfReportPreviewModal from "../pdfExport/PdfReportPreviewModal";
import { DEAL_ANALYZER_TEXT } from "../../../../constants/strings";

const CLOSING_COSTS_PCT = 2; // 2% of purchase price
const AGENT_COMMISSION_PCT = 3; // 3% of purchase price

const initialForm = {
  purchasePrice: "",
  numUnits: "",
  rentPerUnit: "",
  otherIncome: "",
  vacancyRate: "",
  rehabCost: "",
  additionalExpenses: "",
  interestRate: "",
  loanTermYears: "",
};

const CURRENCY_FIELDS = new Set([
  "purchasePrice",
  "rentPerUnit",
  "otherIncome",
  "rehabCost",
  "additionalExpenses",
]);

const PERCENT_FIELDS = new Set(["vacancyRate", "interestRate"]);

function MultiFamilyTab({ tab }) {
  const [form, setForm] = useState(initialForm);
  const [summary, setSummary] = useState(null);
  const [downPct, setDownPct] = useState(25);
  const {
    printRef,
    exporting,
    handleGenerateReport,
    previewImage,
    closePreview,
    downloadReport,
  } = useGenerateReport("multi-family-report");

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
    if (name === "numUnits" || name === "loanTermYears") {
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

  const isFormComplete =
    form.purchasePrice?.trim() &&
    form.numUnits?.trim() &&
    form.rentPerUnit?.trim() &&
    form.vacancyRate?.trim() &&
    form.interestRate?.trim() &&
    form.loanTermYears?.trim();

  function handleCalculate() {
    if (!isFormComplete) return;

    const purchasePrice = parseCurrency(form.purchasePrice);
    const numUnits = parseInt(form.numUnits || "0", 10) || 0;
    const rentPerUnit = parseCurrency(form.rentPerUnit);
    const otherIncome = parseCurrency(form.otherIncome);
    const vacancyPct = parsePercent(form.vacancyRate);
    const expenseRatioPct = 35;
    const additionalExpenses = parseCurrency(form.additionalExpenses);
    const rehabCost = parseCurrency(form.rehabCost);
    const closingCosts = purchasePrice * (CLOSING_COSTS_PCT / 100);
    const agentCommission = purchasePrice * (AGENT_COMMISSION_PCT / 100);
    const downPaymentPct = downPct;
    const annualInterestRate = parsePercent(form.interestRate) / 100;
    const loanTermYears = parseInt(form.loanTermYears || "0", 10) || 0;

    const grossMonthlyRent = rentPerUnit * numUnits;
    const grossMonthlyIncome = grossMonthlyRent + otherIncome;
    const vacancyLoss = grossMonthlyIncome * (vacancyPct / 100);
    const effectiveGrossIncome = grossMonthlyIncome - vacancyLoss;
    const totalMonthlyExpenses =
      effectiveGrossIncome * (expenseRatioPct / 100) + additionalExpenses;
    const monthlyNOI = effectiveGrossIncome - totalMonthlyExpenses;
    const annualNOI = monthlyNOI * 12;
    const capRate = purchasePrice > 0 ? (annualNOI / purchasePrice) * 100 : 0;
    const downPaymentAmount = purchasePrice * (downPaymentPct / 100);
    const loanAmount = purchasePrice - downPaymentAmount;
    const totalMonths = loanTermYears * 12;
    const monthlyMortgage = calculateMonthlyPayment(
      loanAmount,
      annualInterestRate,
      totalMonths,
    );
    const monthlyCashFlow = monthlyNOI - monthlyMortgage;
    const annualCashFlow = monthlyCashFlow * 12;
    const totalCashInvested =
      downPaymentAmount + closingCosts + agentCommission + rehabCost;
    const cocReturn =
      totalCashInvested > 0 ? (annualCashFlow / totalCashInvested) * 100 : null;
    const grm =
      grossMonthlyRent > 0 ? purchasePrice / (grossMonthlyRent * 12) : null;
    const pricePerUnit = numUnits > 0 ? purchasePrice / numUnits : 0;
    const isDeal =
      monthlyCashFlow > 0 &&
      cocReturn !== null &&
      cocReturn >= 8 &&
      capRate >= 5;

    setSummary({
      purchasePrice,
      numUnits,
      grossMonthlyRent,
      otherIncome,
      grossMonthlyIncome,
      vacancyPct,
      vacancyLoss,
      effectiveGrossIncome,
      expenseRatioPct,
      additionalExpenses,
      totalMonthlyExpenses,
      monthlyNOI,
      annualNOI,
      capRate,
      downPaymentPct,
      downPaymentAmount,
      closingCosts,
      agentCommission,
      loanAmount,
      loanTermYears,
      monthlyMortgage,
      monthlyCashFlow,
      annualCashFlow,
      totalCashInvested,
      cocReturn,
      grm,
      pricePerUnit,
      isDeal,
    });
  }

  return (
    <>
      <div className="deal-analyzer-hero">
        <span className="deal-analyzer-eyebrow">{tab.eyebrow}</span>
        <h2>{tab.title}</h2>
        <p>{tab.description}</p>
      </div>

      <div
        className="deal-analyzer-cards"
        data-reveal-group
        style={{ "--reveal-delay": "120ms" }}
      >
        {tab.prompts.map((prompt) => (
          <article key={prompt} className="deal-analyzer-card">
            <strong>{DEAL_ANALYZER_TEXT.reviewFocus}</strong>
            <p>{prompt}</p>
          </article>
        ))}
      </div>

      <section
        className="deal-analyzer-form"
        data-reveal="left"
        style={{ "--reveal-delay": "160ms" }}
      >
        <div className="panel-header deal-analyzer-form-header">
          <div>
            <h2>{DEAL_ANALYZER_TEXT.multiFamilyInputs}</h2>
            <p>
              {DEAL_ANALYZER_TEXT.enterAcquisitionIncomeExpenseAndFinancing}
            </p>
          </div>
        </div>

        {/* — Property & Acquisition */}
        <div className="deal-analyzer-section-label">
          {DEAL_ANALYZER_TEXT.propertyAcquisition}
        </div>
        <div className="deal-analyzer-form-grid">
          <Field
            currency
            label={DEAL_ANALYZER_TEXT.purchasePrice}
            name="purchasePrice"
            value={form.purchasePrice}
            onChange={handleChange}
            placeholder={DEAL_ANALYZER_TEXT.eG500000}
            required
          />
          <Field
            label={DEAL_ANALYZER_TEXT.numberOfUnits}
            name="numUnits"
            value={form.numUnits}
            onChange={handleChange}
            placeholder={DEAL_ANALYZER_TEXT.eG4}
            required
          />
          <Field
            currency
            label={DEAL_ANALYZER_TEXT.rehabCost}
            name="rehabCost"
            value={form.rehabCost}
            onChange={handleChange}
            placeholder={DEAL_ANALYZER_TEXT.eG20000}
          />
          <label className="field deal-analyzer-output">
            <span>
              {DEAL_ANALYZER_TEXT.closingCosts}{" "}
              <span className="deal-analyzer-auto-badge">
                {CLOSING_COSTS_PCT}
                {DEAL_ANALYZER_TEXT.ofPrice}
              </span>
            </span>
            <input
              value={
                form.purchasePrice
                  ? fmt(
                      parseCurrency(form.purchasePrice) *
                        (CLOSING_COSTS_PCT / 100),
                    )
                  : ""
              }
              readOnly
              tabIndex={-1}
            />
          </label>
          <label className="field deal-analyzer-output">
            <span>
              {DEAL_ANALYZER_TEXT.agentCommission}{" "}
              <span className="deal-analyzer-auto-badge">
                {AGENT_COMMISSION_PCT}
                {DEAL_ANALYZER_TEXT.ofPrice}
              </span>
            </span>
            <input
              value={
                form.purchasePrice
                  ? fmt(
                      parseCurrency(form.purchasePrice) *
                        (AGENT_COMMISSION_PCT / 100),
                    )
                  : ""
              }
              readOnly
              tabIndex={-1}
            />
          </label>
        </div>

        {/* — Rental Income */}
        <div className="deal-analyzer-section-label">
          {DEAL_ANALYZER_TEXT.rentalIncome}
        </div>
        <div className="deal-analyzer-form-grid">
          <Field
            currency
            label={DEAL_ANALYZER_TEXT.monthlyRentPerUnit}
            name="rentPerUnit"
            value={form.rentPerUnit}
            onChange={handleChange}
            placeholder={DEAL_ANALYZER_TEXT.eG1200}
            required
          />
          <Field
            currency
            label={DEAL_ANALYZER_TEXT.otherMonthlyIncome}
            name="otherIncome"
            value={form.otherIncome}
            onChange={handleChange}
            placeholder={DEAL_ANALYZER_TEXT.eG200ParkingLaundry}
          />
          <Field
            label={DEAL_ANALYZER_TEXT.vacancyRate}
            name="vacancyRate"
            value={form.vacancyRate}
            onChange={handleChange}
            onBlur={handleBlur}
            placeholder={DEAL_ANALYZER_TEXT.eG5}
            required
          />
        </div>

        {/* — Expenses */}
        <div className="deal-analyzer-section-label">
          {DEAL_ANALYZER_TEXT.expenses}
        </div>
        <div className="deal-analyzer-form-grid">
          <label className="field deal-analyzer-output">
            <span>{DEAL_ANALYZER_TEXT.expenseRatio}</span>
            <input value="35%" readOnly tabIndex={-1} />
          </label>
          <Field
            currency
            label={DEAL_ANALYZER_TEXT.additionalExpensesMonthly}
            name="additionalExpenses"
            value={form.additionalExpenses}
            onChange={handleChange}
            placeholder={DEAL_ANALYZER_TEXT.eG300}
          />
        </div>

        {/* — Financing */}
        <div className="deal-analyzer-section-label">
          {DEAL_ANALYZER_TEXT.financing}
        </div>
        <div className="deal-analyzer-form-grid">
          <DownPaymentPctField
            value={downPct}
            onChange={(val) => {
              setDownPct(val);
              setSummary(null);
            }}
          />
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
              className={`deal-analyzer-verdict ${summary.capRate >= 5 ? "deal-analyzer-verdict-positive" : "deal-analyzer-verdict-negative"}`}
            >
              <div>
                <span>{DEAL_ANALYZER_TEXT.capRate}</span>
                <strong
                  className={
                    summary.capRate >= 5
                      ? "deal-analyzer-return-positive"
                      : "deal-analyzer-return-negative"
                  }
                >
                  {summary.capRate.toFixed(2)}%
                </strong>
              </div>
              <strong>
                {summary.capRate >= 5
                  ? DEAL_ANALYZER_TEXT.meetsThreshold5
                  : DEAL_ANALYZER_TEXT.belowThreshold5}
              </strong>
            </div>

            <div
              className={`deal-analyzer-verdict ${summary.monthlyCashFlow >= 0 ? "deal-analyzer-verdict-positive" : "deal-analyzer-verdict-negative"}`}
              style={{ marginTop: "0.75rem" }}
            >
              <div>
                <span>{DEAL_ANALYZER_TEXT.monthlyCashFlow}</span>
                <strong>
                  <AnimatedAmount
                    value={summary.monthlyCashFlow}
                    format={fmt}
                  />
                </strong>
              </div>
              <strong>
                {summary.monthlyCashFlow >= 0
                  ? DEAL_ANALYZER_TEXT.positiveCashFlow
                  : DEAL_ANALYZER_TEXT.negativeCashFlow}
              </strong>
            </div>

            {/* Monthly */}
            <div
              className="deal-analyzer-section-label"
              style={{ marginTop: "2rem" }}
            >
              {DEAL_ANALYZER_TEXT.monthly}
            </div>
            <div className="deal-analyzer-summary-grid">
              <div>
                <span>
                  {DEAL_ANALYZER_TEXT.grossRent}
                  {summary.numUnits} {DEAL_ANALYZER_TEXT.units}
                </span>
                <strong>
                  <AnimatedAmount
                    value={summary.grossMonthlyRent}
                    format={fmt}
                  />
                </strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.otherIncome}</span>
                <strong>
                  <AnimatedAmount value={summary.otherIncome} format={fmt} />
                </strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.grossIncome}</span>
                <strong>
                  <AnimatedAmount
                    value={summary.grossMonthlyIncome}
                    format={fmt}
                  />
                </strong>
              </div>
              <div>
                <span>
                  {DEAL_ANALYZER_TEXT.vacancyLoss2}
                  {summary.vacancyPct}%)
                </span>
                <strong className="deal-analyzer-return-negative">
                  <AnimatedAmount value={summary.vacancyLoss} format={fmt} />
                </strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.effectiveGrossIncome}</span>
                <strong>
                  <AnimatedAmount
                    value={summary.effectiveGrossIncome}
                    format={fmt}
                  />
                </strong>
              </div>
              <div>
                <span>
                  {DEAL_ANALYZER_TEXT.operatingExpenses}
                  {summary.expenseRatioPct}
                  {DEAL_ANALYZER_TEXT.ofEgi}
                </span>
                <strong className="deal-analyzer-return-negative">
                  <AnimatedAmount
                    value={summary.totalMonthlyExpenses}
                    format={fmt}
                  />
                </strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.noi}</span>
                <strong
                  className={
                    summary.monthlyNOI >= 0
                      ? "deal-analyzer-return-positive"
                      : "deal-analyzer-return-negative"
                  }
                >
                  <AnimatedAmount value={summary.monthlyNOI} format={fmt} />
                </strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.mortgagePI}</span>
                <strong>
                  <AnimatedAmount
                    value={summary.monthlyMortgage}
                    format={fmt}
                  />
                </strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.cashFlow}</span>
                <strong
                  className={
                    summary.monthlyCashFlow >= 0
                      ? "deal-analyzer-return-positive"
                      : "deal-analyzer-return-negative"
                  }
                >
                  <AnimatedAmount
                    value={summary.monthlyCashFlow}
                    format={fmt}
                  />
                </strong>
              </div>
            </div>

            {/* Annual */}
            <div
              className="deal-analyzer-section-label"
              style={{ marginTop: "2rem" }}
            >
              {DEAL_ANALYZER_TEXT.annual}
            </div>
            <div className="deal-analyzer-summary-grid">
              <div>
                <span>{DEAL_ANALYZER_TEXT.noi}</span>
                <strong
                  className={
                    summary.annualNOI >= 0
                      ? "deal-analyzer-return-positive"
                      : "deal-analyzer-return-negative"
                  }
                >
                  <AnimatedAmount value={summary.annualNOI} format={fmt} />
                </strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.cashFlow}</span>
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
            </div>

            {/* Acquisition & Returns */}
            <div
              className="deal-analyzer-section-label"
              style={{ marginTop: "2rem" }}
            >
              {DEAL_ANALYZER_TEXT.acquisitionReturns}
            </div>
            <div className="deal-analyzer-summary-grid">
              <div>
                <span>{DEAL_ANALYZER_TEXT.purchasePrice}</span>
                <strong>
                  <AnimatedAmount value={summary.purchasePrice} format={fmt} />
                </strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.pricePerUnit}</span>
                <strong>
                  <AnimatedAmount value={summary.pricePerUnit} format={fmt} />
                </strong>
              </div>
              <div>
                <span>
                  {DEAL_ANALYZER_TEXT.downPayment3}
                  {summary.downPaymentPct}%)
                </span>
                <strong>
                  <AnimatedAmount
                    value={summary.downPaymentAmount}
                    format={fmt}
                  />
                </strong>
              </div>
              <div>
                <span>
                  {DEAL_ANALYZER_TEXT.closingCosts2}
                  {CLOSING_COSTS_PCT}
                  {DEAL_ANALYZER_TEXT.ofPrice2}
                </span>
                <strong>
                  <AnimatedAmount value={summary.closingCosts} format={fmt} />
                </strong>
              </div>
              <div>
                <span>
                  {DEAL_ANALYZER_TEXT.agentCommission2}
                  {AGENT_COMMISSION_PCT}
                  {DEAL_ANALYZER_TEXT.ofPrice2}
                </span>
                <strong>
                  <AnimatedAmount
                    value={summary.agentCommission}
                    format={fmt}
                  />
                </strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.loanAmount}</span>
                <strong>
                  <AnimatedAmount value={summary.loanAmount} format={fmt} />
                </strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.totalCashInvested}</span>
                <strong>
                  <AnimatedAmount
                    value={summary.totalCashInvested}
                    format={fmt}
                  />
                </strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.capRate}</span>
                <strong
                  className={
                    summary.capRate >= 5
                      ? "deal-analyzer-return-positive"
                      : "deal-analyzer-return-negative"
                  }
                >
                  {summary.capRate.toFixed(2)}%
                </strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.cashOnCashReturn}</span>
                <strong
                  className={
                    summary.cocReturn !== null && summary.cocReturn >= 8
                      ? "deal-analyzer-return-positive"
                      : "deal-analyzer-return-negative"
                  }
                >
                  {summary.cocReturn !== null
                    ? `${summary.cocReturn.toFixed(2)}%`
                    : "--"}
                </strong>
              </div>
              {summary.grm !== null && (
                <div>
                  <span>{DEAL_ANALYZER_TEXT.grossRentMultiplier}</span>
                  <strong>{summary.grm.toFixed(2)}x</strong>
                </div>
              )}
            </div>

            <div
              className="deal-analyzer-calculation"
              style={{ marginTop: "1rem" }}
            >
              {DEAL_ANALYZER_TEXT.cashOnCashReturnAnnualCash}
              <span>
                <AnimatedAmount value={summary.annualCashFlow} format={fmt} /> ÷{" "}
                <AnimatedAmount
                  value={summary.totalCashInvested}
                  format={fmt}
                />{" "}
                ={" "}
                {summary.cocReturn !== null
                  ? `${summary.cocReturn.toFixed(2)}%`
                  : "--"}
              </span>
            </div>

            <div
              className={`deal-analyzer-final-verdict ${summary.isDeal ? "deal-analyzer-verdict-positive" : "deal-analyzer-verdict-negative"}`}
            >
              <span>{DEAL_ANALYZER_TEXT.finalVerdict}</span>
              <strong>
                {summary.isDeal
                  ? DEAL_ANALYZER_TEXT.deal
                  : DEAL_ANALYZER_TEXT.noDeal}
              </strong>
            </div>

            <GenerateReportButton
              onClick={handleGenerateReport}
              exporting={exporting}
            />

            {exporting && (
              <MultiFamilyPdfTemplate ref={printRef} summary={summary} />
            )}
          </div>
        )}
      </section>

      <PdfReportPreviewModal
        previewImage={previewImage}
        onClose={closePreview}
        onDownload={downloadReport}
      />
    </>
  );
}

export default MultiFamilyTab;
