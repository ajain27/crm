import { useState } from "react";
import { Field, Select, AnimatedAmount } from "../../../elements/elements";
import { calculateMonthlyPayment } from "../../../../utils/utils";
import TabReport from "../pdfExport/TabReport";
import { DEAL_ANALYZER_TEXT } from "../../../../constants/strings";

const initialSubToForm = {
  propertyValue: "",
  entryFee: "",
  rehabCost: "",
  mortgageBalance: "",
  hasArrears: "No",
  arrearsAmount: "",
  interest: "",
  termYears: "",
  insurance: "",
  tax: "",
  rentEstimate: "",
  cashFlow: "",
};

function SubToTab({ tab }) {
  const [form, setForm] = useState(initialSubToForm);
  const [analysisSummary, setAnalysisSummary] = useState(null);
  const currencyFields = [
    "propertyValue",
    "entryFee",
    "rehabCost",
    "mortgageBalance",
    "arrearsAmount",
    "insurance",
    "tax",
    "rentEstimate",
  ];
  const requiredValues = [
    form.propertyValue,
    form.entryFee,
    form.rehabCost,
    form.rentEstimate,
    form.mortgageBalance,
    form.hasArrears,
    form.termYears,
    form.insurance,
    form.tax,
    form.interest,
  ];
  const isFormComplete =
    requiredValues.every((value) => String(value || "").trim()) &&
    (form.hasArrears !== "Yes" || Boolean(form.arrearsAmount?.trim()));

  function parseAmount(value) {
    const normalized = String(value || "").replace(/[^0-9.-]/g, "");
    const parsed = Number.parseFloat(normalized);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  function formatAmount(value) {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 2,
    }).format(value);
  }

  function formatCurrencyInput(value) {
    const numericValue = String(value || "").replace(/[^0-9]/g, "");
    if (!numericValue) {
      return "";
    }

    return "$" + Number.parseInt(numericValue, 10).toLocaleString("en-US");
  }

  function handleChange(event) {
    const { name, value } = event.target;
    setAnalysisSummary(null);

    if (currencyFields.includes(name)) {
      setForm((prev) => ({ ...prev, [name]: formatCurrencyInput(value) }));
      return;
    }

    if (name === "interest") {
      const cleaned = value.replace(/[^0-9.%]/g, "");
      setForm((prev) => ({ ...prev, [name]: cleaned }));
      return;
    }

    if (name === "termYears") {
      const cleaned = value.replace(/[^0-9]/g, "");
      setForm((prev) => ({ ...prev, [name]: cleaned }));
      return;
    }

    if (name === "hasArrears") {
      setForm((prev) => ({
        ...prev,
        hasArrears: value,
        arrearsAmount: value === "Yes" ? prev.arrearsAmount : "",
      }));
      return;
    }

    setForm((prev) => ({ ...prev, [name]: value }));
  }

  function handleBlur(event) {
    const { name, value } = event.target;

    if (name === "interest" && value) {
      const numericValue = value.replace(/[^0-9.]/g, "");
      if (!numericValue) {
        return;
      }

      setForm((prev) => ({ ...prev, [name]: `${numericValue}%` }));
      return;
    }

    if (name === "termYears") {
      return;
    }

    if (!currencyFields.includes(name) || !value) {
      return;
    }
  }

  const mortgageBalanceAmount = parseAmount(form.mortgageBalance);
  const propertyValueAmount = parseAmount(form.propertyValue);
  const entryFeeAmount = parseAmount(form.entryFee);
  const rehabCostAmount = parseAmount(form.rehabCost);
  const arrearsAmount = parseAmount(form.arrearsAmount);
  const termYearsAmount = parseAmount(form.termYears);
  const insuranceAmount = parseAmount(form.insurance);
  const taxAmount = parseAmount(form.tax);
  const monthlyTaxAmount = taxAmount / 12;
  const monthlyInsuranceAmount = insuranceAmount / 12;
  const monthlyRentAmount = parseAmount(form.rentEstimate);
  const annualInterestRate = parseAmount(form.interest) / 100;
  const interestRatePercent = parseAmount(form.interest);
  const isEntryFeeHigh =
    propertyValueAmount > 0 && entryFeeAmount > propertyValueAmount * 0.1;
  const isInterestHigh = interestRatePercent > 5;
  const interestClass =
    interestRatePercent > 0 && !isInterestHigh
      ? "deal-analyzer-field-positive"
      : isInterestHigh
        ? "deal-analyzer-warning"
        : "";
  const totalPayments = termYearsAmount * 12;
  const amortizedMonthlyPayment = calculateMonthlyPayment(
    mortgageBalanceAmount,
    annualInterestRate,
    totalPayments,
  );
  const monthlyInterestAmount =
    mortgageBalanceAmount > 0
      ? mortgageBalanceAmount * (annualInterestRate / 12)
      : 0;
  const monthlyPrincipalAmount = Math.max(
    amortizedMonthlyPayment - monthlyInterestAmount,
    0,
  );
  const calculatedPrincipalValue =
    mortgageBalanceAmount > 0 && annualInterestRate >= 0 && totalPayments > 0
      ? formatAmount(amortizedMonthlyPayment)
      : "";
  const principalBreakdownValue = calculatedPrincipalValue
    ? `(${formatAmount(monthlyPrincipalAmount)} + ${formatAmount(monthlyInterestAmount)})`
    : "";
  const termMonthsValue = totalPayments > 0 ? `(${totalPayments})` : "";
  const monthlyPITI =
    amortizedMonthlyPayment + monthlyTaxAmount + monthlyInsuranceAmount;
  const calculatedCashFlow = monthlyRentAmount - monthlyPITI;
  const liveCashFlowValue = isFormComplete
    ? formatAmount(calculatedCashFlow)
    : "";
  const cashFlowToneClass = isFormComplete
    ? calculatedCashFlow < 0
      ? "deal-analyzer-output-negative"
      : "deal-analyzer-output-positive"
    : "";
  const cashOnCashToneClass =
    analysisSummary?.cashOnCashReturn == null
      ? ""
      : analysisSummary.cashOnCashReturn < 8
        ? "deal-analyzer-output-negative"
        : "deal-analyzer-output-positive";
  const cashFlowBreakdown = isFormComplete
    ? `${formatAmount(monthlyRentAmount)} - (${formatAmount(amortizedMonthlyPayment)} + ${formatAmount(monthlyTaxAmount)} + ${formatAmount(monthlyInsuranceAmount)}) = ${liveCashFlowValue}`
    : "";

  function handleCalculate() {
    if (!isFormComplete) {
      return;
    }

    const totalEntryAmount =
      entryFeeAmount +
      rehabCostAmount +
      (form.hasArrears === "Yes" ? arrearsAmount : 0);
    const calculatedCashOnCashReturn =
      totalEntryAmount > 0
        ? (calculatedCashFlow * 12 * 100) / totalEntryAmount
        : null;
    const isDeal =
      calculatedCashFlow > 0 &&
      calculatedCashOnCashReturn !== null &&
      calculatedCashOnCashReturn >= 8;

    setForm((prev) => ({
      ...prev,
      cashFlow: liveCashFlowValue,
    }));
    setAnalysisSummary({
      propertyValue: formatAmount(parseAmount(form.propertyValue)),
      entryFee: formatAmount(entryFeeAmount),
      rehabCost: formatAmount(rehabCostAmount),
      mortgageBalance: formatAmount(mortgageBalanceAmount),
      hasArrears: form.hasArrears,
      arrearsAmount:
        form.hasArrears === "Yes" ? formatAmount(arrearsAmount) : "--",
      interest: form.interest,
      termYears: form.termYears,
      totalMonths: totalPayments,
      principalAndInterest: calculatedPrincipalValue,
      principalBreakdown: principalBreakdownValue,
      tax: formatAmount(taxAmount),
      insurance: formatAmount(insuranceAmount),
      rentEstimate: formatAmount(monthlyRentAmount),
      cashFlow: liveCashFlowValue,
      totalEntryAmount: formatAmount(totalEntryAmount),
      cashOnCashReturn: calculatedCashOnCashReturn,
      cashOnCashValue:
        calculatedCashOnCashReturn !== null
          ? `${calculatedCashOnCashReturn.toFixed(2)}%`
          : "--",
      verdict: isDeal ? "DEAL" : "NO DEAL",
      raw: {
        propertyValue: parseAmount(form.propertyValue),
        entryFee: entryFeeAmount,
        rehabCost: rehabCostAmount,
        mortgageBalance: mortgageBalanceAmount,
        arrearsAmount: form.hasArrears === "Yes" ? arrearsAmount : 0,
        tax: taxAmount,
        insurance: insuranceAmount,
        rentEstimate: monthlyRentAmount,
        cashFlow: calculatedCashFlow,
        totalEntryAmount: totalEntryAmount,
        principalAndInterest: amortizedMonthlyPayment,
        piti: monthlyPITI,
      },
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
            <h2>{DEAL_ANALYZER_TEXT.subToInputs}</h2>
            <p>{DEAL_ANALYZER_TEXT.enterTheCoreLoanAndCarry}</p>
          </div>
        </div>

        <div className="deal-analyzer-form-grid">
          <Field
            currency
            label={DEAL_ANALYZER_TEXT.propertyValue}
            name="propertyValue"
            value={form.propertyValue}
            onChange={handleChange}
            onBlur={handleBlur}
            required
          />
          <Field
            currency
            label={DEAL_ANALYZER_TEXT.entryFee}
            name="entryFee"
            value={form.entryFee}
            onChange={handleChange}
            onBlur={handleBlur}
            wrapperClassName={isEntryFeeHigh ? "deal-analyzer-warning" : ""}
            required
          />
          <Field
            currency
            label={DEAL_ANALYZER_TEXT.rehabCost}
            name="rehabCost"
            value={form.rehabCost}
            onChange={handleChange}
            onBlur={handleBlur}
            wrapperClassName={
              rehabCostAmount > 0 ? "deal-analyzer-warning" : ""
            }
            required
          />
          <Field
            currency
            label={DEAL_ANALYZER_TEXT.mortgageBalance}
            name="mortgageBalance"
            value={form.mortgageBalance}
            onChange={handleChange}
            onBlur={handleBlur}
            wrapperClassName={
              mortgageBalanceAmount > 0 ? "deal-analyzer-warning" : ""
            }
            required
          />
          <Select
            label={DEAL_ANALYZER_TEXT.anyArrears}
            name="hasArrears"
            value={form.hasArrears}
            onChange={handleChange}
            options={["No", "Yes"]}
            required
          />
          {form.hasArrears === "Yes" ? (
            <Field
              currency
              label={DEAL_ANALYZER_TEXT.arrearsAmount}
              name="arrearsAmount"
              value={form.arrearsAmount}
              onChange={handleChange}
              onBlur={handleBlur}
              wrapperClassName={
                parseAmount(form.arrearsAmount) > 0
                  ? "deal-analyzer-warning"
                  : ""
              }
              required
            />
          ) : null}

          <Field
            label={DEAL_ANALYZER_TEXT.interest}
            name="interest"
            value={form.interest}
            onChange={handleChange}
            onBlur={handleBlur}
            wrapperClassName={interestClass}
            required
          />
          <label className="field deal-analyzer-term-field">
            <span>
              {DEAL_ANALYZER_TEXT.termInYears}
              <span className="required-marker">*</span>
            </span>
            <div className="deal-analyzer-term-shell">
              <input
                id="termYears"
                name="termYears"
                value={form.termYears}
                onChange={handleChange}
                inputMode="numeric"
                className="deal-analyzer-term-input"
                required
              />
              {termMonthsValue ? (
                <span className="deal-analyzer-term-suffix" aria-hidden="true">
                  <span className="deal-analyzer-term-suffix-label">
                    {DEAL_ANALYZER_TEXT.totalMonths}
                  </span>
                  {termMonthsValue}
                </span>
              ) : null}
            </div>
          </label>
          <Field
            currency
            label={DEAL_ANALYZER_TEXT.taxYr}
            name="tax"
            value={form.tax}
            onChange={handleChange}
            onBlur={handleBlur}
            required
          />
          <Field
            currency
            label={DEAL_ANALYZER_TEXT.insuranceYr}
            name="insurance"
            value={form.insurance}
            onChange={handleChange}
            onBlur={handleBlur}
            required
          />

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

          <Field
            currency
            label={DEAL_ANALYZER_TEXT.rentEstimate}
            name="rentEstimate"
            value={form.rentEstimate}
            onChange={handleChange}
            onBlur={handleBlur}
            required
          />
          <Field
            label={DEAL_ANALYZER_TEXT.cashFlow}
            name="cashFlow"
            value={liveCashFlowValue}
            readOnly
            wrapperClassName={`deal-analyzer-output ${cashFlowToneClass}`.trim()}
          />
          {cashFlowBreakdown ? (
            <div className="deal-analyzer-calculation">
              {DEAL_ANALYZER_TEXT.cashFlowMonthlyRentMonthlyPrincipal}
              <span>{cashFlowBreakdown}</span>
              {analysisSummary?.cashOnCashReturn != null ? (
                <span>
                  {DEAL_ANALYZER_TEXT.cashOnCashReturn3}
                  {liveCashFlowValue} x 12) / {analysisSummary.totalEntryAmount}{" "}
                  = {analysisSummary.cashOnCashValue}
                </span>
              ) : null}
              <span>
                {DEAL_ANALYZER_TEXT.monthlyPrincipalInterestIsCalculatedFrom}
              </span>
            </div>
          ) : null}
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
        {analysisSummary ? (
          <div className="deal-analyzer-summary">
            <div className="deal-analyzer-summary-grid">
              <div>
                <span>{DEAL_ANALYZER_TEXT.propertyValue}</span>
                <strong>
                  <AnimatedAmount
                    value={analysisSummary.raw.propertyValue}
                    format={formatAmount}
                  />
                </strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.entryFee}</span>
                <strong>
                  <AnimatedAmount
                    value={analysisSummary.raw.entryFee}
                    format={formatAmount}
                  />
                </strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.rehabCost}</span>
                <strong className="deal-analyzer-return-negative">
                  <AnimatedAmount
                    value={analysisSummary.raw.rehabCost}
                    format={formatAmount}
                  />
                </strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.mortgageBalance}</span>
                <strong className="deal-analyzer-return-negative">
                  <AnimatedAmount
                    value={analysisSummary.raw.mortgageBalance}
                    format={formatAmount}
                  />
                </strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.anyArrears}</span>
                <strong>{analysisSummary.hasArrears}</strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.arrearsAmount}</span>
                <strong className="deal-analyzer-return-negative">
                  {analysisSummary.hasArrears === "Yes" ? (
                    <AnimatedAmount
                      value={analysisSummary.raw.arrearsAmount}
                      format={formatAmount}
                    />
                  ) : (
                    "--"
                  )}
                </strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.interest}</span>
                <strong
                  className={
                    analysisSummary.cashOnCashReturn != null ||
                    analysisSummary.interest
                      ? parseFloat(analysisSummary.interest) < 5
                        ? "deal-analyzer-return-positive"
                        : "deal-analyzer-return-negative"
                      : ""
                  }
                >
                  {analysisSummary.interest}
                </strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.term}</span>
                <strong>
                  {analysisSummary.termYears} {DEAL_ANALYZER_TEXT.years2}
                  {analysisSummary.totalMonths} {DEAL_ANALYZER_TEXT.months}
                </strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.principalInterest}</span>
                <strong>
                  <AnimatedAmount
                    value={analysisSummary.raw.principalAndInterest}
                    format={formatAmount}
                  />
                </strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.principalInterestSplit}</span>
                <strong>{analysisSummary.principalBreakdown || "--"}</strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.totalPitiMo}</span>
                <strong className="deal-analyzer-return-negative">
                  <AnimatedAmount
                    value={analysisSummary.raw.piti}
                    format={formatAmount}
                  />
                </strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.taxYr}</span>
                <strong>
                  <AnimatedAmount
                    value={analysisSummary.raw.tax}
                    format={formatAmount}
                  />
                </strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.insuranceYr}</span>
                <strong>
                  <AnimatedAmount
                    value={analysisSummary.raw.insurance}
                    format={formatAmount}
                  />
                </strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.rentEstimate}</span>
                <strong>
                  <AnimatedAmount
                    value={analysisSummary.raw.rentEstimate}
                    format={formatAmount}
                  />
                </strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.cashFlow}</span>
                <strong className="deal-analyzer-return-positive">
                  <AnimatedAmount
                    value={analysisSummary.raw.cashFlow}
                    format={formatAmount}
                  />
                </strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.totalEntry}</span>
                <strong className="deal-analyzer-return-negative">
                  <AnimatedAmount
                    value={analysisSummary.raw.totalEntryAmount}
                    format={formatAmount}
                  />
                </strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.cashOnCashReturn}</span>
                <strong
                  className={
                    analysisSummary.cashOnCashReturn != null &&
                    analysisSummary.cashOnCashReturn < 8
                      ? "deal-analyzer-return-negative"
                      : "deal-analyzer-return-positive"
                  }
                >
                  {analysisSummary.cashOnCashValue}
                </strong>
              </div>
            </div>
            <div
              className={`deal-analyzer-verdict ${analysisSummary.verdict === "DEAL" ? "deal-analyzer-verdict-positive" : "deal-analyzer-verdict-negative"}`}
            >
              <span>{DEAL_ANALYZER_TEXT.finalVerdict}</span>
              <strong>{analysisSummary.verdict}</strong>
            </div>

            <TabReport
              filename="sub-to-report"
              tagline="Subject-To Deal Summary"
              verdict={{
                label: DEAL_ANALYZER_TEXT.finalVerdict,
                value: `${analysisSummary.verdict} · Cash on Cash ${analysisSummary.cashOnCashValue}`,
                positive: analysisSummary.verdict === "DEAL",
              }}
              sections={[
                {
                  title: DEAL_ANALYZER_TEXT.entry,
                  rows: [
                    {
                      label: DEAL_ANALYZER_TEXT.propertyValue,
                      value: analysisSummary.propertyValue,
                    },
                    {
                      label: DEAL_ANALYZER_TEXT.entryFee,
                      value: analysisSummary.entryFee,
                    },
                    {
                      label: DEAL_ANALYZER_TEXT.rehabCost,
                      value: analysisSummary.rehabCost,
                      tone: "negative",
                    },
                    {
                      label: DEAL_ANALYZER_TEXT.arrears,
                      value:
                        analysisSummary.hasArrears === "Yes"
                          ? analysisSummary.arrearsAmount
                          : "None",
                      tone:
                        analysisSummary.hasArrears === "Yes"
                          ? "negative"
                          : undefined,
                    },
                    {
                      label: DEAL_ANALYZER_TEXT.totalEntry,
                      value: analysisSummary.totalEntryAmount,
                      bold: true,
                      tone: "negative",
                    },
                  ],
                },
                {
                  title: DEAL_ANALYZER_TEXT.existingLoan,
                  rows: [
                    {
                      label: DEAL_ANALYZER_TEXT.mortgageBalance,
                      value: analysisSummary.mortgageBalance,
                    },
                    {
                      label: DEAL_ANALYZER_TEXT.interest,
                      value: analysisSummary.interest,
                      tone:
                        parseFloat(analysisSummary.interest) < 5
                          ? "positive"
                          : "negative",
                    },
                    {
                      label: DEAL_ANALYZER_TEXT.term,
                      value: `${analysisSummary.termYears} years (${analysisSummary.totalMonths} months)`,
                    },
                    {
                      label: DEAL_ANALYZER_TEXT.principalInterestMo,
                      value: formatAmount(
                        analysisSummary.raw.principalAndInterest,
                      ),
                    },
                    {
                      label: DEAL_ANALYZER_TEXT.principalInterestSplit,
                      value: analysisSummary.principalBreakdown || null,
                    },
                    {
                      label: DEAL_ANALYZER_TEXT.taxYr,
                      value: analysisSummary.tax,
                    },
                    {
                      label: DEAL_ANALYZER_TEXT.insuranceYr,
                      value: analysisSummary.insurance,
                    },
                    {
                      label: DEAL_ANALYZER_TEXT.totalPitiMo,
                      value: formatAmount(analysisSummary.raw.piti),
                      bold: true,
                      tone: "negative",
                    },
                  ],
                },
                {
                  title: DEAL_ANALYZER_TEXT.return,
                  rows: [
                    {
                      label: DEAL_ANALYZER_TEXT.rentEstimateMo,
                      value: analysisSummary.rentEstimate,
                    },
                    {
                      label: DEAL_ANALYZER_TEXT.cashFlowMo,
                      value: formatAmount(analysisSummary.raw.cashFlow),
                      tone:
                        analysisSummary.raw.cashFlow >= 0
                          ? "positive"
                          : "negative",
                    },
                    {
                      label: DEAL_ANALYZER_TEXT.cashOnCashReturn,
                      value: analysisSummary.cashOnCashValue,
                      bold: true,
                      tone:
                        analysisSummary.cashOnCashReturn != null &&
                        analysisSummary.cashOnCashReturn >= 8
                          ? "positive"
                          : "negative",
                    },
                  ],
                },
              ]}
              formula={{
                text: DEAL_ANALYZER_TEXT.cashFlowMonthlyRentPrincipalInterest,
                calc: `(${formatAmount(analysisSummary.raw.cashFlow)} × 12) ÷ ${analysisSummary.totalEntryAmount} = ${analysisSummary.cashOnCashValue}`,
              }}
            />
          </div>
        ) : null}
      </section>
    </>
  );
}

export default SubToTab;
