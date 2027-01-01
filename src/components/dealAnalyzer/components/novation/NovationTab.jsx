import { useState } from "react";
import { Field, AnimatedAmount } from "../../../elements/elements";
import {
  parseCurrency,
  fmt,
  fmtCurrencyInput,
} from "../fixAndFlip/fixAndFlipConfig";
import TabReport from "../pdfExport/TabReport";
import { DEAL_ANALYZER_TEXT } from "../../../../constants/strings";

const CURRENCY_FIELDS = new Set(["arv", "repairs", "wholesaleFee"]);

const initialForm = {
  arv: "",
  repairs: "",
  wholesaleFee: "",
};

function NovationTab({ tab }) {
  const [form, setForm] = useState(initialForm);
  const [summary, setSummary] = useState(null);

  function handleChange(e) {
    const { name, value } = e.target;
    setSummary(null);
    if (CURRENCY_FIELDS.has(name)) {
      setForm((prev) => ({ ...prev, [name]: fmtCurrencyInput(value) }));
      return;
    }
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  const arv = parseCurrency(form.arv);
  const repairs = parseCurrency(form.repairs);
  const wholesaleFee = parseCurrency(form.wholesaleFee);
  const offerPrice = arv * 0.9 - repairs - wholesaleFee;

  const isFormComplete =
    form.arv?.trim() && form.repairs?.trim() && form.wholesaleFee?.trim();

  function handleCalculate() {
    if (!isFormComplete) return;
    setSummary({
      arv,
      repairs,
      wholesaleFee,
      offerPrice,
      agentCommission: arv * 0.06,
      buffer: arv * 0.03,
      closingCosts: arv * 0.01,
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
            <h2>{DEAL_ANALYZER_TEXT.novationInputs}</h2>
            <p>{DEAL_ANALYZER_TEXT.enterTheArvRepairCostsAnd}</p>
          </div>
        </div>

        <div className="deal-analyzer-section-label">
          {DEAL_ANALYZER_TEXT.propertyDeal}
        </div>
        <div className="deal-analyzer-form-grid">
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
            label={DEAL_ANALYZER_TEXT.repairs}
            name="repairs"
            value={form.repairs}
            onChange={handleChange}
            placeholder={DEAL_ANALYZER_TEXT.eG20000}
            required
          />
          <Field
            currency
            label={DEAL_ANALYZER_TEXT.assignmentFee}
            name="wholesaleFee"
            value={form.wholesaleFee}
            onChange={handleChange}
            placeholder={DEAL_ANALYZER_TEXT.eG10000}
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
            {DEAL_ANALYZER_TEXT.calculateOfferPrice}
          </button>
        </div>

        {summary && (
          <div className="deal-analyzer-summary">
            <div
              className={`deal-analyzer-verdict ${summary.offerPrice > 0 ? "deal-analyzer-verdict-positive" : "deal-analyzer-verdict-negative"}`}
            >
              <div>
                <span>{DEAL_ANALYZER_TEXT.offerPrice}</span>
                <strong>
                  <AnimatedAmount value={summary.offerPrice} format={fmt} />
                </strong>
              </div>
              <strong>
                {summary.offerPrice > 0
                  ? DEAL_ANALYZER_TEXT.offerAvailable
                  : DEAL_ANALYZER_TEXT.noOfferPossible}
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
                <span>{DEAL_ANALYZER_TEXT.n90OfArv}</span>
                <strong>
                  <AnimatedAmount value={summary.arv * 0.9} format={fmt} />
                </strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.repairs}</span>
                <strong className="deal-analyzer-return-negative">
                  <AnimatedAmount value={summary.repairs} format={fmt} />
                </strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.assignmentFee}</span>
                <strong className="deal-analyzer-return-positive">
                  <AnimatedAmount value={summary.wholesaleFee} format={fmt} />
                </strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.offerPrice}</span>
                <strong
                  className={
                    summary.offerPrice >= 0
                      ? "deal-analyzer-return-positive"
                      : "deal-analyzer-return-negative"
                  }
                >
                  <AnimatedAmount value={summary.offerPrice} format={fmt} />
                </strong>
              </div>
            </div>

            <div
              className="deal-analyzer-calculation"
              style={{ marginTop: "1rem" }}
            >
              {DEAL_ANALYZER_TEXT.offerPriceArv90RepairsAssignment}
              <span>
                ({fmt(summary.arv)} × 90%) − {fmt(summary.repairs)} −{" "}
                {fmt(summary.wholesaleFee)} = {fmt(summary.offerPrice)}
              </span>
            </div>

            <div
              className="deal-analyzer-summary-grid"
              style={{ marginTop: "1.25rem" }}
            >
              <div
                className="deal-analyzer-section-label"
                style={{ gridColumn: "1 / -1", marginTop: 0 }}
              >
                {DEAL_ANALYZER_TEXT.n10ArvReserveBreakdown}
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.agentCommissions6}</span>
                <strong className="deal-analyzer-return-negative">
                  <AnimatedAmount
                    value={summary.agentCommission}
                    format={fmt}
                  />
                </strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.buffer3}</span>
                <strong className="deal-analyzer-return-negative">
                  <AnimatedAmount value={summary.buffer} format={fmt} />
                </strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.closingCosts1}</span>
                <strong className="deal-analyzer-return-negative">
                  <AnimatedAmount value={summary.closingCosts} format={fmt} />
                </strong>
              </div>
            </div>

            <TabReport
              filename="novation-report"
              tagline="Novation Deal Summary"
              verdict={{
                label: DEAL_ANALYZER_TEXT.offerPrice,
                value: fmt(summary.offerPrice),
                positive: summary.offerPrice > 0,
              }}
              sections={[
                {
                  title: DEAL_ANALYZER_TEXT.breakdown,
                  rows: [
                    {
                      label: DEAL_ANALYZER_TEXT.arv,
                      value: fmt(summary.arv),
                      tone: "positive",
                    },
                    {
                      label: DEAL_ANALYZER_TEXT.n90OfArv,
                      value: fmt(summary.arv * 0.9),
                    },
                    {
                      label: DEAL_ANALYZER_TEXT.repairs,
                      value: fmt(summary.repairs),
                      tone: "negative",
                    },
                    {
                      label: DEAL_ANALYZER_TEXT.assignmentFee,
                      value: fmt(summary.wholesaleFee),
                      tone: "positive",
                    },
                    {
                      label: DEAL_ANALYZER_TEXT.offerPrice,
                      value: fmt(summary.offerPrice),
                      bold: true,
                      tone: summary.offerPrice >= 0 ? "positive" : "negative",
                    },
                  ],
                },
                {
                  title: DEAL_ANALYZER_TEXT.n10ArvReserveBreakdown,
                  rows: [
                    {
                      label: DEAL_ANALYZER_TEXT.agentCommissions6,
                      value: fmt(summary.agentCommission),
                      tone: "negative",
                    },
                    {
                      label: DEAL_ANALYZER_TEXT.buffer3,
                      value: fmt(summary.buffer),
                      tone: "negative",
                    },
                    {
                      label: DEAL_ANALYZER_TEXT.closingCosts1,
                      value: fmt(summary.closingCosts),
                      tone: "negative",
                    },
                  ],
                },
              ]}
              formula={{
                text: DEAL_ANALYZER_TEXT.offerPriceArv90RepairsAssignment,
                calc: `(${fmt(summary.arv)} × 90%) − ${fmt(summary.repairs)} − ${fmt(summary.wholesaleFee)} = ${fmt(summary.offerPrice)}`,
              }}
            />
          </div>
        )}
      </section>
    </>
  );
}

export default NovationTab;
