import { useState } from "react";
import { STATE_OPTIONS } from "../../../../constants/stateOptions";

const CLOSING_COSTS_PCT = 2;
const AGENT_COMMISSION_PCT = 3;
import { Field, AnimatedAmount } from "../../../elements/elements";
import FixAndFlipPieChart from "./FixAndFlipPieChart";
import TabReport from "../pdfExport/TabReport";
import {
  REHAB_OPTIONS,
  initialForm,
  CURRENCY_FIELDS,
  PERCENT_FIELDS,
  getAutoRehabCost,
  getRehabMultiplier,
  isCheapMarket,
  parseCurrency,
  parsePercent,
  fmt,
  fmtCurrencyInput,
} from "./fixAndFlipConfig";
import { DEAL_ANALYZER_TEXT } from "../../../../constants/strings";

function FixAndFlipTab({ tab }) {
  const [form, setForm] = useState(initialForm);
  const [summary, setSummary] = useState(null);

  function handleChange(event) {
    const { name, value } = event.target;
    setSummary(null);

    if (CURRENCY_FIELDS.has(name)) {
      setForm((prev) => ({ ...prev, [name]: fmtCurrencyInput(value) }));
      return;
    }
    if (PERCENT_FIELDS.has(name)) {
      setForm((prev) => ({ ...prev, [name]: value.replace(/[^0-9.]/g, "") }));
      return;
    }
    if (name === "durationMonths" || name === "squareFootage") {
      setForm((prev) => ({ ...prev, [name]: value.replace(/[^0-9]/g, "") }));
      return;
    }
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  function handleBlur(event) {
    const { name, value } = event.target;
    if (PERCENT_FIELDS.has(name) && value) {
      const numeric = value.replace(/[^0-9.]/g, "");
      if (numeric) setForm((prev) => ({ ...prev, [name]: `${numeric}%` }));
    }
  }

  // — Live derived values
  const arv = parseCurrency(form.arv);
  const purchasePrice = parseCurrency(form.purchasePrice);
  const sqft = parseInt(form.squareFootage || "0", 10) || 0;
  const rehabMultiplier = getRehabMultiplier(form.state);
  const cheapMarket = isCheapMarket(form.state);
  const autoRehabResult = getAutoRehabCost(form.rehabType, sqft);
  const autoRehabCost =
    autoRehabResult !== null
      ? Math.round(autoRehabResult.cost * rehabMultiplier)
      : null;
  const autoRehabEstimated = autoRehabResult?.estimated ?? false;
  const rehabCost =
    autoRehabCost !== null ? autoRehabCost : parseCurrency(form.rehabCost);
  const additionalRehab = parseCurrency(form.additionalRehabCost);
  const totalRehab = rehabCost + additionalRehab;
  const duration = parseInt(form.durationMonths || "0", 10) || 0;
  const pointsPct = parsePercent(form.points);
  const interestRatePct = parsePercent(form.interestRate);
  const originationFees = parseCurrency(form.originationFees);
  const legalFees = parseCurrency(form.legalFees);
  const appraisalFees = parseCurrency(form.appraisalFees);

  const closingCosts = arv * (CLOSING_COSTS_PCT / 100);
  const agentCommission = arv * (AGENT_COMMISSION_PCT / 100);
  const totalCapital = purchasePrice + totalRehab;
  const miscFees = originationFees + legalFees + appraisalFees;
  const ltvPct = arv > 0 ? (purchasePrice / arv) * 100 : 0;
  const ltvQualifies = arv > 0 && purchasePrice > 0 && ltvPct <= 70;
  const lenderFunds = totalCapital * 0.9;
  const pointsCost = lenderFunds * (pointsPct / 100);
  const monthlyInterest = lenderFunds * (interestRatePct / 100 / 12);
  const totalInterest = monthlyInterest * duration;
  const totalFinancingCost = pointsCost + totalInterest + miscFees;
  const outOfPocket = totalCapital - lenderFunds + totalFinancingCost;
  const netProfit =
    arv -
    purchasePrice -
    totalRehab -
    totalFinancingCost -
    closingCosts -
    agentCommission;
  const roi = totalCapital > 0 ? (netProfit / totalCapital) * 100 : 0;
  const longDurationLowProfit = duration > 6 && netProfit < 40000;
  const isDeal = ltvQualifies && netProfit > 0 && !longDurationLowProfit;
  const notDealReason = longDurationLowProfit
    ? DEAL_ANALYZER_TEXT.durationOfMonthsExceeds6Months(duration)
    : null;

  const rehabCostReady =
    form.rehabType === "no-rehab" ||
    autoRehabCost !== null ||
    form.rehabCost?.trim();
  // sqft > 5500 with a type selected means user must enter manually
  const isManualRehab = sqft > 5500 || !form.rehabType;

  const isFormComplete =
    form.arv?.trim() &&
    form.purchasePrice?.trim() &&
    rehabCostReady &&
    form.durationMonths?.trim() &&
    form.points?.trim() &&
    form.interestRate?.trim();

  function handleCalculate() {
    if (!isFormComplete) return;
    setSummary({
      arv,
      purchasePrice,
      rehabType: form.rehabType,
      sqft,
      rehabCost,
      additionalRehab,
      totalRehab,
      totalCapital,
      closingCosts,
      agentCommission,
      ltvPct,
      ltvQualifies,
      lenderFunds,
      pointsPct,
      pointsCost,
      interestRatePct,
      duration,
      monthlyInterest,
      totalInterest,
      originationFees,
      legalFees,
      appraisalFees,
      miscFees,
      totalFinancingCost,
      outOfPocket,
      netProfit,
      roi,
      isDeal,
      notDealReason,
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
            <h2>{DEAL_ANALYZER_TEXT.fixNFlipInputs}</h2>
            <p>{DEAL_ANALYZER_TEXT.enterAcquisitionRehabDurationAndHard}</p>
          </div>
        </div>

        {/* — Property & Deal */}
        <div className="deal-analyzer-section-label">
          {DEAL_ANALYZER_TEXT.propertyDeal}
        </div>
        <div className="deal-analyzer-form-grid">
          <label className="field">
            <span>{DEAL_ANALYZER_TEXT.state}</span>
            <select name="state" value={form.state} onChange={handleChange}>
              {STATE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <Field
            currency
            label={DEAL_ANALYZER_TEXT.arv}
            name="arv"
            value={form.arv}
            onChange={handleChange}
            placeholder={DEAL_ANALYZER_TEXT.eG250000}
            required
          />
          <Field
            currency
            label={DEAL_ANALYZER_TEXT.purchasePrice}
            name="purchasePrice"
            value={form.purchasePrice}
            onChange={handleChange}
            placeholder={DEAL_ANALYZER_TEXT.eG150000}
            required
          />

          <label className="field deal-analyzer-output">
            <span>
              {DEAL_ANALYZER_TEXT.closingCosts}{" "}
              <span className="deal-analyzer-auto-badge">
                {CLOSING_COSTS_PCT}
                {DEAL_ANALYZER_TEXT.ofArv}
              </span>
            </span>
            <input
              value={arv ? fmt(closingCosts) : ""}
              readOnly
              tabIndex={-1}
            />
          </label>
          <label className="field deal-analyzer-output">
            <span>
              {DEAL_ANALYZER_TEXT.agentCommission}{" "}
              <span className="deal-analyzer-auto-badge">
                {AGENT_COMMISSION_PCT}
                {DEAL_ANALYZER_TEXT.ofArv}
              </span>
            </span>
            <input
              value={arv ? fmt(agentCommission) : ""}
              readOnly
              tabIndex={-1}
            />
          </label>

          <Field
            label={DEAL_ANALYZER_TEXT.squareFootage}
            name="squareFootage"
            value={form.squareFootage}
            onChange={handleChange}
            placeholder={DEAL_ANALYZER_TEXT.eG1800}
          />

          {/* Rehab estimator */}
          <label className="field">
            <span>{DEAL_ANALYZER_TEXT.rehabType}</span>
            <select
              name="rehabType"
              value={form.rehabType}
              onChange={handleChange}
            >
              {REHAB_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>

          {form.rehabType !== "no-rehab" && (
            <>
              {autoRehabCost !== null ? (
                <label className="field deal-analyzer-output">
                  <span>
                    {DEAL_ANALYZER_TEXT.minRehabCost}
                    <span className="deal-analyzer-auto-badge">
                      {autoRehabEstimated
                        ? DEAL_ANALYZER_TEXT.estAvgSqft
                        : DEAL_ANALYZER_TEXT.auto}
                    </span>
                    {/* {cheapMarket && (
                      <span className="deal-analyzer-auto-badge">
                        Exp market ÷ 3
                      </span>
                    )} */}
                  </span>
                  <input value={fmt(autoRehabCost)} readOnly tabIndex={-1} />
                </label>
              ) : (
                <Field
                  currency
                  label={
                    isManualRehab && form.rehabType && sqft > 5500
                      ? DEAL_ANALYZER_TEXT.minRehabCostManualSqFt
                      : DEAL_ANALYZER_TEXT.minRehabCost
                  }
                  name="rehabCost"
                  value={form.rehabCost}
                  onChange={handleChange}
                  placeholder={DEAL_ANALYZER_TEXT.eG30000}
                  required
                />
              )}

              <Field
                currency
                label={DEAL_ANALYZER_TEXT.additionalRehabCost}
                name="additionalRehabCost"
                value={form.additionalRehabCost}
                onChange={handleChange}
                placeholder={DEAL_ANALYZER_TEXT.eG5000}
              />

              <label className="field deal-analyzer-output">
                <span>{DEAL_ANALYZER_TEXT.totalRehabCost}</span>
                <input
                  value={totalRehab > 0 ? fmt(totalRehab) : ""}
                  readOnly
                  tabIndex={-1}
                />
              </label>
            </>
          )}

          <Field
            label={DEAL_ANALYZER_TEXT.durationMonths}
            name="durationMonths"
            value={form.durationMonths}
            onChange={handleChange}
            placeholder={DEAL_ANALYZER_TEXT.eG6}
            required
          />
          <label className="field deal-analyzer-output">
            <span>{DEAL_ANALYZER_TEXT.totalCapitalNeeded}</span>
            <input
              value={totalCapital > 0 ? fmt(totalCapital) : ""}
              readOnly
              tabIndex={-1}
            />
          </label>
        </div>

        {/* — Hard Money Financing */}
        <div className="deal-analyzer-section-label">
          {DEAL_ANALYZER_TEXT.hardMoneyFinancing}
        </div>
        <div className="deal-analyzer-form-grid">
          <Field
            label={DEAL_ANALYZER_TEXT.points}
            name="points"
            value={form.points}
            onChange={handleChange}
            onBlur={handleBlur}
            placeholder={DEAL_ANALYZER_TEXT.eG2}
            required
          />
          <Field
            label={DEAL_ANALYZER_TEXT.interestRateYear}
            name="interestRate"
            value={form.interestRate}
            onChange={handleChange}
            onBlur={handleBlur}
            placeholder={DEAL_ANALYZER_TEXT.eG12}
            required
          />
          <Field
            currency
            label={DEAL_ANALYZER_TEXT.originationFees}
            name="originationFees"
            value={form.originationFees}
            onChange={handleChange}
            placeholder={DEAL_ANALYZER_TEXT.eG1500}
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
          <label className="field deal-analyzer-output">
            <span>{DEAL_ANALYZER_TEXT.totalMiscFees}</span>
            <input
              value={miscFees > 0 ? fmt(miscFees) : ""}
              readOnly
              tabIndex={-1}
            />
          </label>
          <label className="field deal-analyzer-output">
            <span>{DEAL_ANALYZER_TEXT.lenderFunds90Ltc}</span>
            <input
              value={lenderFunds > 0 ? fmt(lenderFunds) : ""}
              readOnly
              tabIndex={-1}
            />
          </label>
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
            {/* LTV Verdict banner */}
            <div
              className={`deal-analyzer-verdict ${summary.ltvQualifies ? "deal-analyzer-verdict-positive" : "deal-analyzer-verdict-negative"}`}
            >
              <div>
                <span>{DEAL_ANALYZER_TEXT.ltvPurchasePriceArv}</span>
                <strong>{summary.ltvPct.toFixed(1)}%</strong>
              </div>
              <strong>
                {summary.ltvQualifies
                  ? DEAL_ANALYZER_TEXT.qualifiesForLoan
                  : DEAL_ANALYZER_TEXT.doesNotQualifyLtv70}
              </strong>
            </div>

            <div
              className="deal-analyzer-summary-grid"
              style={{ marginTop: "1.25rem" }}
            >
              <div>
                <span>{DEAL_ANALYZER_TEXT.arv}</span>
                <strong>
                  <AnimatedAmount value={summary.arv} format={fmt} />
                </strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.purchasePrice}</span>
                <strong>
                  <AnimatedAmount value={summary.purchasePrice} format={fmt} />
                </strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.totalRehabCost}</span>
                <strong className="deal-analyzer-return-negative">
                  <AnimatedAmount value={summary.totalRehab} format={fmt} />
                </strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.totalCapitalNeeded}</span>
                <strong>
                  <AnimatedAmount value={summary.totalCapital} format={fmt} />
                </strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.lenderFunds90Ltc}</span>
                <strong>
                  <AnimatedAmount value={summary.lenderFunds} format={fmt} />
                </strong>
              </div>
              <div>
                <span>
                  {DEAL_ANALYZER_TEXT.pointsCost2}
                  {summary.pointsPct}%)
                </span>
                <strong>
                  <AnimatedAmount value={summary.pointsCost} format={fmt} />
                </strong>
              </div>
              <div>
                <span>
                  {DEAL_ANALYZER_TEXT.monthlyInterestLoan}{" "}
                  {summary.interestRatePct}% ÷ 12)
                </span>
                <strong>
                  <AnimatedAmount
                    value={summary.monthlyInterest}
                    format={fmt}
                  />
                </strong>
              </div>
              <div>
                <span>
                  {DEAL_ANALYZER_TEXT.totalInterest2}
                  {summary.duration} {DEAL_ANALYZER_TEXT.moMonthly}
                </span>
                <strong>
                  <AnimatedAmount value={summary.totalInterest} format={fmt} />
                </strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.originationFees}</span>
                <strong>
                  <AnimatedAmount
                    value={summary.originationFees}
                    format={fmt}
                  />
                </strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.docFees}</span>
                <strong>
                  <AnimatedAmount value={summary.legalFees} format={fmt} />
                </strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.appraisalFees}</span>
                <strong>
                  <AnimatedAmount value={summary.appraisalFees} format={fmt} />
                </strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.totalMiscFees}</span>
                <strong>
                  <AnimatedAmount value={summary.miscFees} format={fmt} />
                </strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.totalFinancingCost}</span>
                <strong>
                  <AnimatedAmount
                    value={summary.totalFinancingCost}
                    format={fmt}
                  />
                </strong>
              </div>
              <div>
                <span>
                  {DEAL_ANALYZER_TEXT.closingCosts2}
                  {CLOSING_COSTS_PCT}%)
                </span>
                <strong className="deal-analyzer-return-negative">
                  <AnimatedAmount value={summary.closingCosts} format={fmt} />
                </strong>
              </div>
              <div>
                <span>
                  {DEAL_ANALYZER_TEXT.agentCommission2}
                  {AGENT_COMMISSION_PCT}%)
                </span>
                <strong className="deal-analyzer-return-negative">
                  <AnimatedAmount
                    value={summary.agentCommission}
                    format={fmt}
                  />
                </strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.totalOutOfPocket}</span>
                <strong>
                  <AnimatedAmount value={summary.outOfPocket} format={fmt} />
                </strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.netProfit}</span>
                <strong
                  className={
                    summary.netProfit >= 0
                      ? "deal-analyzer-return-positive"
                      : "deal-analyzer-return-negative"
                  }
                >
                  <AnimatedAmount value={summary.netProfit} format={fmt} />
                </strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.roi}</span>
                <strong
                  className={
                    summary.roi >= 0
                      ? "deal-analyzer-return-positive"
                      : "deal-analyzer-return-negative"
                  }
                >
                  {summary.roi.toFixed(1)}%
                </strong>
              </div>
            </div>

            <FixAndFlipPieChart summary={summary} />

            <div
              className="deal-analyzer-calculation"
              style={{ marginTop: "1rem" }}
            >
              {DEAL_ANALYZER_TEXT.netProfitArvPurchasePriceTotal}
              <span>
                {fmt(summary.arv)} − {fmt(summary.purchasePrice)} −{" "}
                {fmt(summary.totalRehab)} − {fmt(summary.totalFinancingCost)} −{" "}
                {fmt(summary.closingCosts)} − {fmt(summary.agentCommission)} ={" "}
                {fmt(summary.netProfit)}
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
              {summary.notDealReason && (
                <p className="deal-analyzer-verdict-reason">
                  {summary.notDealReason}
                </p>
              )}
            </div>

            <TabReport
              filename="fix-and-flip-report"
              tagline="Fix & Flip Deal Summary"
              verdict={{
                label: DEAL_ANALYZER_TEXT.finalVerdict,
                value: `${summary.isDeal ? "Deal" : "No Deal"} · Net Profit ${fmt(summary.netProfit)}`,
                positive: summary.isDeal,
              }}
              sections={[
                {
                  title: DEAL_ANALYZER_TEXT.deal,
                  rows: [
                    {
                      label: DEAL_ANALYZER_TEXT.arv,
                      value: fmt(summary.arv),
                      tone: "positive",
                    },
                    {
                      label: DEAL_ANALYZER_TEXT.purchasePrice,
                      value: fmt(summary.purchasePrice),
                    },
                    {
                      label: DEAL_ANALYZER_TEXT.ltvPurchasePriceArv2,
                      value: `${summary.ltvPct.toFixed(1)}% — ${summary.ltvQualifies ? "Qualifies for Loan" : "Does Not Qualify (LTV > 70%)"}`,
                      tone: summary.ltvQualifies ? "positive" : "negative",
                    },
                    {
                      label: DEAL_ANALYZER_TEXT.totalRehabCost,
                      value: fmt(summary.totalRehab),
                      tone: "negative",
                    },
                    {
                      label: DEAL_ANALYZER_TEXT.totalCapitalNeeded,
                      value: fmt(summary.totalCapital),
                      bold: true,
                    },
                  ],
                },
                {
                  title: DEAL_ANALYZER_TEXT.financing,
                  rows: [
                    {
                      label: DEAL_ANALYZER_TEXT.lenderFunds90Ltc,
                      value: fmt(summary.lenderFunds),
                    },
                    {
                      label: DEAL_ANALYZER_TEXT.pointsCost3(summary.pointsPct),
                      value: fmt(summary.pointsCost),
                    },
                    {
                      label: DEAL_ANALYZER_TEXT.monthlyInterestLoan12(
                        summary.interestRatePct,
                      ),
                      value: fmt(summary.monthlyInterest),
                    },
                    {
                      label: DEAL_ANALYZER_TEXT.totalInterestMoMonthly(
                        summary.duration,
                      ),
                      value: fmt(summary.totalInterest),
                    },
                    {
                      label: DEAL_ANALYZER_TEXT.originationFees,
                      value: fmt(summary.originationFees),
                    },
                    {
                      label: DEAL_ANALYZER_TEXT.docFees,
                      value: fmt(summary.legalFees),
                    },
                    {
                      label: DEAL_ANALYZER_TEXT.appraisalFees,
                      value: fmt(summary.appraisalFees),
                    },
                    {
                      label: DEAL_ANALYZER_TEXT.totalMiscFees,
                      value: fmt(summary.miscFees),
                    },
                    {
                      label: DEAL_ANALYZER_TEXT.totalFinancingCost,
                      value: fmt(summary.totalFinancingCost),
                      bold: true,
                      tone: "negative",
                    },
                  ],
                },
                {
                  title: DEAL_ANALYZER_TEXT.sellingReturn,
                  rows: [
                    {
                      label:
                        DEAL_ANALYZER_TEXT.closingCosts3(CLOSING_COSTS_PCT),
                      value: fmt(summary.closingCosts),
                      tone: "negative",
                    },
                    {
                      label:
                        DEAL_ANALYZER_TEXT.agentCommission3(
                          AGENT_COMMISSION_PCT,
                        ),
                      value: fmt(summary.agentCommission),
                      tone: "negative",
                    },
                    {
                      label: DEAL_ANALYZER_TEXT.totalOutOfPocket,
                      value: fmt(summary.outOfPocket),
                    },
                    {
                      label: DEAL_ANALYZER_TEXT.netProfit,
                      value: fmt(summary.netProfit),
                      bold: true,
                      tone: summary.netProfit >= 0 ? "positive" : "negative",
                    },
                    {
                      label: DEAL_ANALYZER_TEXT.roi,
                      value: `${summary.roi.toFixed(1)}%`,
                      tone: summary.roi >= 0 ? "positive" : "negative",
                    },
                  ],
                },
              ]}
              formula={{
                text: DEAL_ANALYZER_TEXT.netProfitArvPurchasePriceTotal,
                calc: `${fmt(summary.arv)} − ${fmt(summary.purchasePrice)} − ${fmt(summary.totalRehab)} − ${fmt(summary.totalFinancingCost)} − ${fmt(summary.closingCosts)} − ${fmt(summary.agentCommission)} = ${fmt(summary.netProfit)}`,
              }}
              note={summary.notDealReason || ""}
            />
          </div>
        )}
      </section>
    </>
  );
}

export default FixAndFlipTab;
