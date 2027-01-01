import { useRef, useState } from "react";
import { Field, AnimatedAmount } from "../../../elements/elements";
import { STATE_OPTIONS } from "../../../../constants/stateOptions";
import { useAddressAutocomplete } from "../../../../hooks/useAddressAutocomplete";
import WholesalePieChart from "./WholesalePieChart";
import WholesalePdfTemplate from "./WholesalePdfTemplate";
import { useGenerateReport } from "../pdfExport/useGenerateReport";
import GenerateReportButton from "../pdfExport/GenerateReportButton";
import PdfReportPreviewModal from "../pdfExport/PdfReportPreviewModal";
import {
  REHAB_OPTIONS,
  getAutoRehabCost,
  getRehabMultiplier,
  isCheapMarket,
  parseCurrency,
  parsePercent,
  fmt,
  fmtCurrencyInput,
} from "../fixAndFlip/fixAndFlipConfig";
import { DEAL_ANALYZER_TEXT } from "../../../../constants/strings";

const initialForm = {
  propertyAddress: "",
  state: "",
  arv: "",
  rehabType: "",
  squareFootage: "",
  rehabCost: "",
  additionalRehabCost: "",
  wholesaleFee: "",
  buyersProfit: "",
};

function WholesaleTab({ tab }) {
  const [form, setForm] = useState(initialForm);
  const [result, setResult] = useState(null);
  const {
    printRef,
    exporting,
    handleGenerateReport,
    previewImage,
    closePreview,
    downloadReport,
  } = useGenerateReport("wholesale-report");

  const CURRENCY_FIELDS = new Set([
    "arv",
    "rehabCost",
    "additionalRehabCost",
    "wholesaleFee",
  ]);

  function handleChange(e) {
    const { name, value } = e.target;
    setResult(null);
    if (CURRENCY_FIELDS.has(name)) {
      setForm((prev) => ({ ...prev, [name]: fmtCurrencyInput(value) }));
      return;
    }
    if (name === "buyersProfit") {
      setForm((prev) => ({ ...prev, [name]: value.replace(/[^0-9.]/g, "") }));
      return;
    }
    if (name === "squareFootage") {
      setForm((prev) => ({ ...prev, [name]: value.replace(/[^0-9]/g, "") }));
      return;
    }
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  const addressInputRef = useRef(null);
  useAddressAutocomplete(addressInputRef, ({ formatted, state }) => {
    handleChange({ target: { name: "propertyAddress", value: formatted } });
    if (state) handleChange({ target: { name: "state", value: state } });
  });

  function handleBlur(e) {
    const { name, value } = e.target;
    if (name === "buyersProfit" && value) {
      const numeric = value.replace(/[^0-9.]/g, "");
      if (numeric) setForm((prev) => ({ ...prev, [name]: `${numeric}%` }));
    }
  }

  const sqft = parseInt(form.squareFootage || "0", 10) || 0;
  const rehabMultiplier = getRehabMultiplier(form.state);
  // const cheapMarket = isCheapMarket(form.state);
  const autoRehabResult = getAutoRehabCost(form.rehabType, sqft);
  const autoRehabCost =
    autoRehabResult !== null
      ? Math.round(autoRehabResult.cost * rehabMultiplier)
      : null;
  const autoRehabEstimated = autoRehabResult?.estimated ?? false;
  const isManualRehab = sqft > 5500 || !form.rehabType;
  const rehabCostReady =
    form.rehabType === "no-rehab" ||
    autoRehabCost !== null ||
    form.rehabCost?.trim();

  const isFormComplete =
    form.arv?.trim() &&
    rehabCostReady &&
    form.wholesaleFee?.trim() &&
    form.buyersProfit?.trim();

  function handleCalculate() {
    if (!isFormComplete) return;
    const arv = parseCurrency(form.arv);
    const baseRehab =
      autoRehabCost !== null ? autoRehabCost : parseCurrency(form.rehabCost);
    const additionalRehab = parseCurrency(form.additionalRehabCost);
    const rehab = baseRehab + additionalRehab;
    const wholesaleFee = parseCurrency(form.wholesaleFee);
    const buyersProfitPct = parsePercent(form.buyersProfit);
    const mao = arv * (1 - buyersProfitPct / 100) - rehab - wholesaleFee;

    setResult({
      propertyAddress: form.propertyAddress.trim(),
      arv,
      baseRehab,
      additionalRehab,
      rehab,
      wholesaleFee,
      buyersProfitPct,
      mao,
      assignDeal: mao + wholesaleFee,
      buyerMargin: arv * (buyersProfitPct / 100),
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
            <h2>{DEAL_ANALYZER_TEXT.wholesaleInputs}</h2>
            <p>{DEAL_ANALYZER_TEXT.enterTheDealValuesToCalculate}</p>
          </div>
        </div>

        <div className="deal-analyzer-form-grid">
          <Field
            ref={addressInputRef}
            label={DEAL_ANALYZER_TEXT.propertyAddress}
            name="propertyAddress"
            value={form.propertyAddress}
            onChange={handleChange}
            placeholder={DEAL_ANALYZER_TEXT.eG123MainStAustin}
            wrapperClassName="deal-analyzer-address"
          />
          <label className="field">
            <span>
              {DEAL_ANALYZER_TEXT.state}
              {form.state && (
                <span className="deal-analyzer-auto-badge">
                  {DEAL_ANALYZER_TEXT.auto}
                </span>
              )}
            </span>
            <select name="state" value={form.state} disabled>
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
            label={DEAL_ANALYZER_TEXT.squareFootage}
            name="squareFootage"
            value={form.squareFootage}
            onChange={handleChange}
            placeholder={DEAL_ANALYZER_TEXT.eG1800}
          />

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

          {form.rehabType !== "no-rehab" &&
            (autoRehabCost !== null ? (
              <label className="field deal-analyzer-output">
                <span>
                  {DEAL_ANALYZER_TEXT.rehabCost}
                  <span className="deal-analyzer-auto-badge">
                    {autoRehabEstimated
                      ? DEAL_ANALYZER_TEXT.estAvgSqft
                      : DEAL_ANALYZER_TEXT.auto}
                  </span>
                  {/* {cheapMarket && (
                    <span className="deal-analyzer-auto-badge">cheap market ÷3</span>
                  )} */}
                </span>
                <input value={fmt(autoRehabCost)} readOnly tabIndex={-1} />
              </label>
            ) : (
              <Field
                currency
                label={
                  isManualRehab && form.rehabType && sqft > 5500
                    ? DEAL_ANALYZER_TEXT.rehabCostManualSqFt3
                    : DEAL_ANALYZER_TEXT.rehabCost
                }
                name="rehabCost"
                value={form.rehabCost}
                onChange={handleChange}
                placeholder={DEAL_ANALYZER_TEXT.eG30000}
                required
              />
            ))}

          {form.rehabType !== "no-rehab" && (
            <Field
              currency
              label={DEAL_ANALYZER_TEXT.additionalRehabNeeded}
              name="additionalRehabCost"
              value={form.additionalRehabCost}
              onChange={handleChange}
              placeholder={DEAL_ANALYZER_TEXT.eG5000}
            />
          )}

          <Field
            currency
            label={DEAL_ANALYZER_TEXT.assignmentFee}
            name="wholesaleFee"
            value={form.wholesaleFee}
            onChange={handleChange}
            placeholder={DEAL_ANALYZER_TEXT.eG10000}
            required
          />

          <Field
            label={DEAL_ANALYZER_TEXT.buyersProfit5}
            name="buyersProfit"
            value={form.buyersProfit}
            onChange={handleChange}
            onBlur={handleBlur}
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
            {DEAL_ANALYZER_TEXT.calculateMao}
          </button>
        </div>

        {result && (
          <div className="deal-analyzer-summary">
            <div
              className={`deal-analyzer-verdict ${result.mao > 0 ? "deal-analyzer-verdict-positive" : "deal-analyzer-verdict-negative"}`}
            >
              <div>
                <span>{DEAL_ANALYZER_TEXT.maximumAllowableOfferMao}</span>
                <strong>
                  <AnimatedAmount value={result.mao} format={fmt} />
                </strong>
              </div>
              <strong>
                {result.mao > 0
                  ? DEAL_ANALYZER_TEXT.viableDeal
                  : DEAL_ANALYZER_TEXT.noRoom}
              </strong>
            </div>
            <div
              className="deal-analyzer-verdict deal-analyzer-verdict-positive"
              style={{ marginTop: "0.75rem" }}
            >
              <div>
                <span>{DEAL_ANALYZER_TEXT.assignDealMaoAssignmentFee}</span>
                <strong>
                  <AnimatedAmount value={result.assignDeal} format={fmt} />
                </strong>
              </div>
            </div>

            <div style={{ marginTop: "1.25rem" }}>
              <WholesalePieChart summary={result} />
            </div>

            <div
              className="deal-analyzer-summary-grid"
              style={{ marginTop: "1.25rem" }}
            >
              <div
                className="deal-analyzer-section-label"
                style={{ gridColumn: "1 / -1", marginTop: 0 }}
              >
                {DEAL_ANALYZER_TEXT.breakdown}
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.arv}</span>
                <strong className="deal-analyzer-return-positive">
                  <AnimatedAmount value={result.arv} format={fmt} />
                </strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.rehabCost}</span>
                <strong className="deal-analyzer-return-negative">
                  <AnimatedAmount value={result.baseRehab} format={fmt} />
                </strong>
              </div>
              {result.additionalRehab > 0 && (
                <div>
                  <span>{DEAL_ANALYZER_TEXT.additionalRehab}</span>
                  <strong className="deal-analyzer-return-negative">
                    <AnimatedAmount
                      value={result.additionalRehab}
                      format={fmt}
                    />
                  </strong>
                </div>
              )}
              <div>
                <span>{DEAL_ANALYZER_TEXT.totalRehab}</span>
                <strong className="deal-analyzer-return-negative">
                  <AnimatedAmount value={result.rehab} format={fmt} />
                </strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.assignmentFee}</span>
                <strong className="deal-analyzer-return-positive">
                  <AnimatedAmount value={result.wholesaleFee} format={fmt} />
                </strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.buyersProfit4}</span>
                <strong>{result.buyersProfitPct}%</strong>
              </div>
            </div>

            <GenerateReportButton
              onClick={handleGenerateReport}
              exporting={exporting}
            />

            {exporting && (
              <WholesalePdfTemplate ref={printRef} result={result} />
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

export default WholesaleTab;
