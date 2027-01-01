import { useMemo, useState } from "react";
import { calculateMonthlyPayment } from "../../utils/utils";
import CurrencyInput from "../elements/CurrencyInput";
import { MORTGAGE_CALCULATOR_TEXT } from "../../constants/strings";

function sanitizeNumericInput(value, { allowDecimal = false, maxLength } = {}) {
  let s = value.replace(/[^\d.]/g, "");
  if (!allowDecimal) {
    s = s.replace(/\./g, "");
  } else {
    const parts = s.split(".");
    s = parts.length > 1 ? `${parts[0]}.${parts.slice(1).join("")}` : s;
  }
  if (typeof maxLength === "number") {
    const [whole = "", decimal] = s.split(".");
    const w = whole.slice(0, maxLength);
    s = decimal !== undefined ? `${w}.${decimal}` : w;
  }
  return s;
}

function parseNum(value) {
  return value === "" ? 0 : parseFloat(value.replace(/[^0-9.]/g, "")) || 0;
}

function fmt(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(value);
}

function MortgageCalculator() {
  const [homePrice, setHomePrice] = useState("");
  const [downPaymentPercent, setDownPaymentPercent] = useState("");
  const [interestRate, setInterestRate] = useState("");
  const [loanTerm, setLoanTerm] = useState("");
  const [propertyTax, setPropertyTax] = useState("");
  const [homeInsurance, setHomeInsurance] = useState("");
  const [hoa, setHoa] = useState("");
  const [hasCalculated, setHasCalculated] = useState(false);

  const downPaymentPreview = useMemo(() => {
    const price = parseFloat(homePrice.replace(/[^0-9.]/g, ""));
    const pct = parseNum(downPaymentPercent);
    if (
      !homePrice ||
      !downPaymentPercent ||
      isNaN(price) ||
      price <= 0 ||
      pct < 0
    )
      return "";
    return fmt((price * pct) / 100);
  }, [homePrice, downPaymentPercent]);

  const validationMessage = useMemo(() => {
    const price = parseFloat(homePrice.replace(/[^0-9.]/g, ""));
    const downPct = parseNum(downPaymentPercent);
    const rate = parseFloat(interestRate.replace(/[^0-9.]/g, ""));
    const years = parseInt(loanTerm.replace(/[^\d]/g, ""), 10);

    if (!homePrice || isNaN(price) || price <= 0)
      return MORTGAGE_CALCULATOR_TEXT.enterAHomePriceGreaterThan;
    if (downPaymentPercent && (isNaN(downPct) || downPct < 0 || downPct > 100))
      return MORTGAGE_CALCULATOR_TEXT.downPaymentMustBeBetween0;
    if (!interestRate || isNaN(rate) || rate < 0)
      return MORTGAGE_CALCULATOR_TEXT.enterAValidInterestRate;
    if (!loanTerm || isNaN(years) || years <= 0)
      return MORTGAGE_CALCULATOR_TEXT.enterALoanTermGreaterThan;
    if (propertyTax && parseNum(propertyTax) < 0)
      return MORTGAGE_CALCULATOR_TEXT.propertyTaxCannotBeNegative;
    if (homeInsurance && parseNum(homeInsurance) < 0)
      return MORTGAGE_CALCULATOR_TEXT.homeInsuranceCannotBeNegative;
    if (hoa && parseNum(hoa) < 0)
      return MORTGAGE_CALCULATOR_TEXT.hoaCannotBeNegative;
    return "";
  }, [
    homePrice,
    downPaymentPercent,
    interestRate,
    loanTerm,
    propertyTax,
    homeInsurance,
    hoa,
  ]);

  const breakdown = useMemo(() => {
    if (validationMessage) return null;
    const price = parseFloat(homePrice.replace(/[^0-9.]/g, ""));
    const downPct = parseNum(downPaymentPercent);
    const annualRate = parseFloat(interestRate.replace(/[^0-9.]/g, ""));
    const years = parseInt(loanTerm.replace(/[^\d]/g, ""), 10);
    const annualTax = parseNum(propertyTax);
    const annualIns = parseNum(homeInsurance);
    const monthlyHoa = parseNum(hoa);

    const downAmt = (price * downPct) / 100;
    const loanAmt = price - downAmt;
    const n = years * 12;
    const pi = calculateMonthlyPayment(loanAmt, annualRate / 100, n);

    const monthlyTax = annualTax / 12;
    const monthlyIns = annualIns / 12;
    const total = pi + monthlyTax + monthlyIns + monthlyHoa;
    const totalPI = pi * n;
    const totalExtras = (monthlyTax + monthlyIns + monthlyHoa) * n;

    return {
      downAmt,
      loanAmt,
      pi,
      monthlyTax,
      monthlyIns,
      monthlyHoa,
      total,
      totalPI,
      totalExtras,
      totalMortgage: totalPI + totalExtras,
      totalInterest: totalPI - loanAmt,
      payments: n,
    };
  }, [
    validationMessage,
    homePrice,
    downPaymentPercent,
    interestRate,
    loanTerm,
    propertyTax,
    homeInsurance,
    hoa,
  ]);

  const canCalculate = !validationMessage;

  function handleCalculate() {
    setHasCalculated(true);
  }

  return (
    <>
      <section
        className="panel mc-panel"
        data-reveal="left"
        style={{ "--reveal-delay": "80ms" }}
      >
        <div className="panel-header">
          <div>
            <h2>{MORTGAGE_CALCULATOR_TEXT.loanDetails}</h2>
            <p>
              {MORTGAGE_CALCULATOR_TEXT.enterYourPurchasePriceFinancingTerms}
            </p>
          </div>
        </div>

        <div className="mc-section-label">
          {MORTGAGE_CALCULATOR_TEXT.purchaseFinancing}
        </div>
        <div className="mc-form-grid">
          <label className="field">
            <span>{MORTGAGE_CALCULATOR_TEXT.homePrice}</span>
            <CurrencyInput
              value={homePrice}
              onValueChange={(v) => {
                setHomePrice(sanitizeNumericInput(v, { allowDecimal: true }));
                setHasCalculated(false);
              }}
              placeholder={MORTGAGE_CALCULATOR_TEXT.eG350000}
            />
          </label>

          <label className="field">
            <span>
              {MORTGAGE_CALCULATOR_TEXT.downPayment}
              {downPaymentPreview && (
                <span className="mc-field-hint"> — {downPaymentPreview}</span>
              )}
            </span>
            <input
              type="text"
              inputMode="numeric"
              value={downPaymentPercent}
              onChange={(e) => {
                setDownPaymentPercent(
                  sanitizeNumericInput(e.target.value, { maxLength: 2 }),
                );
                setHasCalculated(false);
              }}
              placeholder={MORTGAGE_CALCULATOR_TEXT.eG20}
              maxLength={2}
            />
          </label>

          <label className="field">
            <span>{MORTGAGE_CALCULATOR_TEXT.interestRateYear}</span>
            <input
              type="text"
              inputMode="decimal"
              value={interestRate}
              onChange={(e) => {
                setInterestRate(
                  sanitizeNumericInput(e.target.value, { allowDecimal: true }),
                );
                setHasCalculated(false);
              }}
              placeholder={MORTGAGE_CALCULATOR_TEXT.eG65}
            />
          </label>

          <label className="field">
            <span>{MORTGAGE_CALCULATOR_TEXT.loanTermYears}</span>
            <input
              type="text"
              inputMode="numeric"
              value={loanTerm}
              onChange={(e) => {
                setLoanTerm(sanitizeNumericInput(e.target.value));
                setHasCalculated(false);
              }}
              placeholder={MORTGAGE_CALCULATOR_TEXT.eG30}
            />
          </label>
        </div>

        <div className="mc-form-grid">
          <label className="field">
            <span>{MORTGAGE_CALCULATOR_TEXT.annualPropertyTax}</span>
            <CurrencyInput
              value={propertyTax}
              onValueChange={(v) => {
                setPropertyTax(sanitizeNumericInput(v, { allowDecimal: true }));
                setHasCalculated(false);
              }}
              placeholder={MORTGAGE_CALCULATOR_TEXT.eG4200}
            />
          </label>

          <label className="field">
            <span>{MORTGAGE_CALCULATOR_TEXT.annualHomeInsurance}</span>
            <CurrencyInput
              value={homeInsurance}
              onValueChange={(v) => {
                setHomeInsurance(
                  sanitizeNumericInput(v, { allowDecimal: true }),
                );
                setHasCalculated(false);
              }}
              placeholder={MORTGAGE_CALCULATOR_TEXT.eG1800}
            />
          </label>

          <label className="field">
            <span>{MORTGAGE_CALCULATOR_TEXT.monthlyHoa}</span>
            <CurrencyInput
              value={hoa}
              onValueChange={(v) => {
                setHoa(sanitizeNumericInput(v, { allowDecimal: true }));
                setHasCalculated(false);
              }}
              placeholder={MORTGAGE_CALCULATOR_TEXT.eG200}
            />
          </label>
        </div>

        <div className="mc-actions">
          <button
            type="button"
            className="primary-btn form-btn"
            onClick={handleCalculate}
            disabled={!canCalculate}
          >
            {MORTGAGE_CALCULATOR_TEXT.calculateMortgage}
          </button>
          {hasCalculated && !breakdown && (
            <p className="mc-error">{validationMessage}</p>
          )}
        </div>

        {hasCalculated && breakdown && (
          <div className="mc-results">
            {/* Monthly payment banner */}
            <div className="mc-summary-banner">
              <div>
                <span>{MORTGAGE_CALCULATOR_TEXT.estimatedMonthlyPayment}</span>
                <strong>{fmt(breakdown.total)}</strong>
              </div>
              <div className="mc-banner-meta">
                <span>
                  {fmt(breakdown.loanAmt)} {MORTGAGE_CALCULATOR_TEXT.loan}
                </span>
                <span>·</span>
                <span>
                  {loanTerm} {MORTGAGE_CALCULATOR_TEXT.yr} {interestRate}%
                </span>
              </div>
            </div>

            {/* Breakdown cards */}
            <div
              className="mc-section-label"
              style={{ padding: "1.25rem 0 0.5rem" }}
            >
              {MORTGAGE_CALCULATOR_TEXT.monthlyBreakdown}
            </div>
            <div className="mc-breakdown-grid">
              {[
                {
                  label: MORTGAGE_CALCULATOR_TEXT.principalInterest,
                  value: breakdown.pi,
                },
                {
                  label: MORTGAGE_CALCULATOR_TEXT.propertyTaxMo,
                  value: breakdown.monthlyTax,
                },
                {
                  label: MORTGAGE_CALCULATOR_TEXT.homeInsuranceMo,
                  value: breakdown.monthlyIns,
                },
                {
                  label: MORTGAGE_CALCULATOR_TEXT.hoaMo,
                  value: breakdown.monthlyHoa,
                },
                {
                  label: MORTGAGE_CALCULATOR_TEXT.downPayment2,
                  value: breakdown.downAmt,
                },
                {
                  label: MORTGAGE_CALCULATOR_TEXT.loanAmount,
                  value: breakdown.loanAmt,
                },
              ].map(({ label, value }) => (
                <div key={label} className="mc-breakdown-card">
                  <span>{label}</span>
                  <strong>{fmt(value)}</strong>
                </div>
              ))}
            </div>

            <div
              className="mc-section-label"
              style={{ padding: "1.25rem 0 0.5rem" }}
            >
              {MORTGAGE_CALCULATOR_TEXT.lifetimeTotals}
            </div>
            <div className="mc-breakdown-grid">
              {[
                {
                  label: MORTGAGE_CALCULATOR_TEXT.totalInterestPaid,
                  value: breakdown.totalInterest,
                },
                {
                  label: MORTGAGE_CALCULATOR_TEXT.totalPrincipalInterest,
                  value: breakdown.totalPI,
                },
                {
                  label: MORTGAGE_CALCULATOR_TEXT.totalCarryingCosts,
                  value: breakdown.totalExtras,
                },
                {
                  label: MORTGAGE_CALCULATOR_TEXT.totalMortgagePaid,
                  value: breakdown.totalMortgage,
                },
              ].map(({ label, value }) => (
                <div key={label} className="mc-breakdown-card">
                  <span>{label}</span>
                  <strong>{fmt(value)}</strong>
                </div>
              ))}
              <div className="mc-breakdown-card">
                <span>{MORTGAGE_CALCULATOR_TEXT.numberOfPayments}</span>
                <strong>{breakdown.payments}</strong>
              </div>
            </div>

            {/* Monthly cost table */}
            <div className="mc-table">
              <div className="mc-table-header">
                <span>{MORTGAGE_CALCULATOR_TEXT.monthlyCostBreakdown}</span>
                <span>{MORTGAGE_CALCULATOR_TEXT.amount}</span>
              </div>
              {[
                {
                  label: MORTGAGE_CALCULATOR_TEXT.principalInterest,
                  value: breakdown.pi,
                },
                {
                  label: MORTGAGE_CALCULATOR_TEXT.propertyTax,
                  value: breakdown.monthlyTax,
                },
                {
                  label: MORTGAGE_CALCULATOR_TEXT.homeInsurance,
                  value: breakdown.monthlyIns,
                },
                {
                  label: MORTGAGE_CALCULATOR_TEXT.hoa,
                  value: breakdown.monthlyHoa,
                },
              ].map(({ label, value }) => (
                <div key={label} className="mc-table-row">
                  <span>{label}</span>
                  <span>{fmt(value)}</span>
                </div>
              ))}
              <div className="mc-table-row mc-table-total">
                <span>{MORTGAGE_CALCULATOR_TEXT.totalMonthlyPayment}</span>
                <span>{fmt(breakdown.total)}</span>
              </div>
            </div>
          </div>
        )}
      </section>
    </>
  );
}

export default MortgageCalculator;
