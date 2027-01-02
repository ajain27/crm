import { useRef, useState } from "react";
import { FileText } from "lucide-react";
import Modal from "../../../modal/Modal";
import ModalActions, { ActionButton } from "../../../elements/ModalActions";
import { useMuseAnalysis } from "../../../museAnalysis/useMuseAnalysis";
import {
  buyerReportAddress,
  buyerReportRecordId,
  museRecordIds,
} from "../../../museAnalysis/museRecordIds";
import { agentDetails, ASSIGNMENT_FEE, reportPrice } from "./agentReport";
import { leadComps } from "../../../leads/comps/leadComps";
import {
  downloadPdfBlob,
  renderElementToPdfAssets,
} from "../../../../utils/pdfExport";
import LeadReportPdf from "./LeadReportPdf";
import PdfReportPreviewModal from "../pdfExport/PdfReportPreviewModal";
import { loadFrontImage, reportFilename } from "./leadReport";
import CurrencyInput from "../../../elements/CurrencyInput";
import { parseCurrency } from "../../../../utils/utils";
import {
  analysisDefaults,
  estimateRepairs,
  novationNumbers,
  NOVATION_RESERVE,
  wholesaleNumbers,
} from "./quickAnalysis";
import "./DealAnalysisModal.css";
import { DEAL_ANALYZER_TEXT } from "../../../../constants/strings";

// The work a property can need, as the Analyze window asks it.
const WORK_OPTIONS = [
  {
    value: "no-rehab",
    label: DEAL_ANALYZER_TEXT.none,
    hint: DEAL_ANALYZER_TEXT.moveInReady,
  },
  {
    value: "light",
    label: DEAL_ANALYZER_TEXT.light,
    hint: DEAL_ANALYZER_TEXT.carpetAndPaint,
  },
  {
    value: "average",
    label: DEAL_ANALYZER_TEXT.average,
    hint: DEAL_ANALYZER_TEXT.plusKitchenAndBaths,
  },
  {
    value: "heavy",
    label: DEAL_ANALYZER_TEXT.heavy,
    hint: DEAL_ANALYZER_TEXT.gutJobRoofSidingWindows,
  },
];

function money(n) {
  const rounded = Math.round(n);
  return `${rounded < 0 ? "−" : ""}$${Math.abs(rounded).toLocaleString("en-US")}`;
}

// One line of a breakdown: "− Repairs   $40,000".
function Line({ label, value, sign, total }) {
  return (
    <div className={`qa-line${total ? " qa-line--total" : ""}`}>
      <span>
        {sign && <span className="qa-sign">{sign}</span>}
        {label}
      </span>
      <strong>{money(value)}</strong>
    </div>
  );
}

// Where the ARV goes, as a bar: the seller's share, then each cost.
function SplitBar({ arv, parts }) {
  if (!(arv > 0)) return null;
  return (
    <div className="qa-bar" aria-hidden="true">
      {parts
        .filter((part) => part.value > 0)
        .map((part) => (
          <span
            key={part.label}
            className={`qa-bar-part qa-bar-part--${part.tone}`}
            style={{ width: `${(part.value / arv) * 100}%` }}
            title={`${part.label}: ${money(part.value)}`}
          />
        ))}
    </div>
  );
}

// How the offer compares with what the seller is asking.
function AskingNote({ offer, askingPrice }) {
  if (!(askingPrice > 0)) return null;
  const gap = offer - askingPrice;
  return (
    <p
      className={`qa-asking ${gap >= 0 ? "qa-asking--ok" : "qa-asking--short"}`}
    >
      {DEAL_ANALYZER_TEXT.sellerAsks} {money(askingPrice)}:{" "}
      {gap >= 0
        ? DEAL_ANALYZER_TEXT.ofRoomUnderThisOffer(money(gap))
        : DEAL_ANALYZER_TEXT.moreThanThisOffer(money(-gap))}
    </p>
  );
}

function ResultCard({
  title,
  offerLabel,
  offer,
  lines,
  bar,
  askingPrice,
  footer,
}) {
  return (
    <section className="qa-card" aria-label={title}>
      <header className="qa-card-head">
        <span className="qa-card-title">{title}</span>
        <span className="qa-card-offer-label">{offerLabel}</span>
        <strong className={`qa-card-offer${offer < 0 ? " qa-negative" : ""}`}>
          {money(offer)}
        </strong>
      </header>
      {bar}
      <div className="qa-lines">{lines}</div>
      {offer < 0 && (
        <p className="qa-asking qa-asking--short">
          {DEAL_ANALYZER_TEXT.theNumbersDontWorkAtThis}
        </p>
      )}
      {offer >= 0 && <AskingNote offer={offer} askingPrice={askingPrice} />}
      {footer}
    </section>
  );
}

// Analyze a deal or lead from its window: asks how much work the property
// needs and what it'll cost, then lays out the wholesale and novation
// numbers from its ARV. `item` is the deal or lead (its draft).
// View report shows a PDF report of the property, its comps, what Muse found
// out about it and the price to buy it at (nothing about the seller, a fee or
// an assignment: it may go to the listing agent), to download from there; its front picture is the item's main photo (`photos[0]` from
// `photoStore`, owned by `ownerId`), else Street View.
export default function DealAnalysisModal({
  isOpen,
  onClose,
  item,
  address,
  photoStore,
  ownerId,
  photos,
  // What its Muse analyses are kept under, when that isn't the item itself.
  record = item,
}) {
  const [defaults] = useState(() => analysisDefaults(item));
  // A vacant lot has no ARV, repairs or novation: only its own value.
  const valueLabel = defaults.isLot
    ? DEAL_ANALYZER_TEXT.lotValue
    : DEAL_ANALYZER_TEXT.arv;
  const [arv, setArv] = useState(defaults.arv ? String(defaults.arv) : "");
  const [rehabType, setRehabType] = useState(defaults.rehabType);
  const [repairCost, setRepairCost] = useState(
    defaults.repairCost === "" ? "" : String(defaults.repairCost),
  );
  // Each strategy has its own fee: what you'd make on a cash offer
  // (assigned to a buyer) and on a novation.
  const [cashFee, setCashFee] = useState(String(defaults.wholesaleFee));
  const [novationFee, setNovationFee] = useState(String(defaults.novationFee));
  const [buyersProfit, setBuyersProfit] = useState(
    String(defaults.buyersProfitPct),
  );

  const estimate = rehabType
    ? estimateRepairs(rehabType, defaults.sqft, defaults.state)
    : null;
  // The cost typed in, else the estimate for the work picked.
  const repairs =
    repairCost.trim() !== ""
      ? parseCurrency(repairCost)
      : rehabType === "no-rehab"
        ? 0
        : (estimate ?? 0);
  const answered =
    rehabType !== "" && (repairCost.trim() !== "" || estimate !== null);

  const inputs = {
    arv: parseCurrency(arv),
    repairs,
    cashFee: parseCurrency(cashFee),
    novationFee: parseCurrency(novationFee),
    buyersProfitPct: Math.min(99, Number(buyersProfit) || 0),
  };
  const wholesale = wholesaleNumbers({
    ...inputs,
    wholesaleFee: inputs.cashFee,
  });
  const novation = novationNumbers({
    ...inputs,
    wholesaleFee: inputs.novationFee,
  });
  const showNumbers = inputs.arv > 0 && answered;

  const { lastDone: analysis } = useMuseAnalysis(
    museRecordIds({ ...record, id: record?.id || ownerId }),
  );
  const { lastDone: buyerReport } = useMuseAnalysis([
    ...new Set(
      [address, buyerReportAddress(record)]
        .map(buyerReportRecordId)
        .filter(Boolean),
    ),
  ]);
  const museReport = buyerReport?.buyerReport;
  const suggested = reportPrice({
    analysis,
    report: museReport,
    windowTop: showNumbers ? wholesale.buyerPrice : null,
  });
  // The price the report shows: the one typed (none when emptied), else the
  // one worked out.
  const [typedPrice, setTypedPrice] = useState(null);
  const priceText = typedPrice ?? String(suggested.price ?? "");
  const price = parseCurrency(priceText);
  const leaves = suggested.buyerTop - price;
  const priceHint = !(price > 0)
    ? DEAL_ANALYZER_TEXT.noPriceInTheReport
    : suggested.buyerTop === null
      ? DEAL_ANALYZER_TEXT.priceNotCheckedAgainstABuyer
      : leaves < ASSIGNMENT_FEE.least
        ? DEAL_ANALYZER_TEXT.priceLeavesTooLittle(
            money(leaves),
            money(suggested.buyerTop),
            money(Math.max(0, suggested.most)),
          )
        : DEAL_ANALYZER_TEXT.priceLeavesYou(
            money(leaves),
            money(suggested.buyerTop),
            money(suggested.most),
          );
  // Without comps of its own, the report uses the ones Muse found for it.
  const comps =
    leadComps(item) ||
    (museReport
      ? leadComps({
          address,
          compsResult: {
            runAt: buyerReport.completedAt,
            address,
            arvEstimate: museReport.arv,
            lot: museReport.lot,
            rentEstimate: museReport.rent,
            property: museReport.property,
            topComps: museReport.comps,
            summary: museReport.summary,
          },
        })
      : null);

  // The report, mounted off-screen only while it's being captured.
  const reportRef = useRef(null);
  const [report, setReport] = useState(null);
  const [reportBusy, setReportBusy] = useState(false);
  const [reportError, setReportError] = useState("");
  // The finished report: { image } to show, { blob } to download.
  const [preview, setPreview] = useState(null);

  async function viewReport() {
    setReportBusy(true);
    setReportError("");
    try {
      const frontImage = await loadFrontImage({
        photoStore,
        ownerId,
        photos,
        address,
      });
      setReport({ frontImage });
      // Let the report render before it's captured.
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      );
      const assets = await renderElementToPdfAssets(reportRef.current);
      if (!assets) throw new Error(DEAL_ANALYZER_TEXT.nothingToCapture);
      setPreview({ image: assets.imgDataUrl, blob: assets.blob });
    } catch (err) {
      console.error("Property report failed", err);
      setReportError(DEAL_ANALYZER_TEXT.couldntMakeTheReportTryAgain);
    } finally {
      setReport(null);
      setReportBusy(false);
    }
  }

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={
          <span className="qa-title">
            <span>{DEAL_ANALYZER_TEXT.analyzeDeal}</span>
            {address && <span className="qa-title-address">{address}</span>}
          </span>
        }
        className="deal-analysis-modal"
        style={{ width: "min(1040px, 96vw)", maxWidth: "min(1040px, 96vw)" }}
        actions={
          <ModalActions
            start={
              reportError && (
                <span className="qa-report-error">{reportError}</span>
              )
            }
            end={
              <>
                <ActionButton
                  label={DEAL_ANALYZER_TEXT.close}
                  onClick={onClose}
                />
                <ActionButton
                  busy={reportBusy}
                  icon={FileText}
                  tone="primary"
                  label={
                    reportBusy
                      ? DEAL_ANALYZER_TEXT.makingReport
                      : DEAL_ANALYZER_TEXT.viewReport
                  }
                  onClick={viewReport}
                  disabled={reportBusy}
                  title={DEAL_ANALYZER_TEXT.aPdfReportOfTheProperty}
                />
              </>
            }
          />
        }
      >
        <div className="qa-body">
          <div className="qa-questions">
            {defaults.isLot ? (
              <p className="qa-lot-note">
                {defaults.lot
                  ? DEAL_ANALYZER_TEXT.vacantLotNewBuildsNearbySold(
                      money(defaults.lot.newBuildAverage),
                      defaults.lot.newBuildCount,
                      Math.round(defaults.lot.share * 100),
                    )
                  : DEAL_ANALYZER_TEXT.vacantLotClickRunCompsTo}
              </p>
            ) : (
              <>
                <div className="qa-question">
                  <span className="qa-question-label">
                    {DEAL_ANALYZER_TEXT.howMuchWorkDoesTheProperty}
                  </span>
                  <div
                    className="qa-work"
                    role="radiogroup"
                    aria-label={DEAL_ANALYZER_TEXT.workNeeded}
                  >
                    {WORK_OPTIONS.map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        role="radio"
                        aria-checked={rehabType === option.value}
                        className={`qa-work-option${rehabType === option.value ? " is-active" : ""}`}
                        onClick={() => setRehabType(option.value)}
                      >
                        <strong>{option.label}</strong>
                        <span>{option.hint}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <label className="qa-question">
                  <span className="qa-question-label">
                    {DEAL_ANALYZER_TEXT.whatWillTheWorkCost}
                  </span>
                  <CurrencyInput
                    value={repairCost}
                    onValueChange={setRepairCost}
                    placeholder={estimate !== null ? money(estimate) : "$0"}
                    aria-label={DEAL_ANALYZER_TEXT.repairCost}
                  />
                  <span className="qa-hint">
                    {estimate !== null && rehabType !== "no-rehab"
                      ? DEAL_ANALYZER_TEXT.estimateUsedWhenThisIsEmpty(
                          money(estimate),
                          defaults.sqft
                            ? DEAL_ANALYZER_TEXT.forSqFt(
                                defaults.sqft.toLocaleString("en-US"),
                              )
                            : "",
                        )
                      : rehabType && rehabType !== "no-rehab"
                        ? DEAL_ANALYZER_TEXT.noEstimateForThisPropertyEnter
                        : ""}
                  </span>
                </label>
              </>
            )}

            <div className="qa-assumptions">
              <label className="qa-field">
                <span>{valueLabel}</span>
                <CurrencyInput
                  value={arv}
                  onValueChange={setArv}
                  aria-label={valueLabel}
                />
              </label>
              <label className="qa-field">
                <span>{DEAL_ANALYZER_TEXT.cashOfferFee}</span>
                <CurrencyInput
                  value={cashFee}
                  onValueChange={setCashFee}
                  aria-label={DEAL_ANALYZER_TEXT.cashOfferFee}
                />
              </label>
              {!defaults.isLot && (
                <label className="qa-field">
                  <span>{DEAL_ANALYZER_TEXT.novationFee}</span>
                  <CurrencyInput
                    value={novationFee}
                    onValueChange={setNovationFee}
                    aria-label={DEAL_ANALYZER_TEXT.novationFee}
                  />
                </label>
              )}
              <label className="qa-field">
                <span>{DEAL_ANALYZER_TEXT.buyersProfit}</span>
                <span className="qa-pct">
                  <input
                    inputMode="decimal"
                    value={buyersProfit}
                    onChange={(e) =>
                      setBuyersProfit(e.target.value.replace(/[^0-9.]/g, ""))
                    }
                    aria-label={DEAL_ANALYZER_TEXT.buyersProfit2}
                  />
                  <span>%</span>
                </span>
              </label>
            </div>
          </div>

          <label className="qa-question qa-report-price">
            <span className="qa-question-label">
              {DEAL_ANALYZER_TEXT.priceInTheReport}
            </span>
            <CurrencyInput
              value={priceText}
              onValueChange={setTypedPrice}
              aria-label={DEAL_ANALYZER_TEXT.priceInTheReport}
            />
            <span
              className={`qa-hint${price > 0 && suggested.buyerTop !== null && leaves < ASSIGNMENT_FEE.least ? " qa-hint--warn" : ""}`}
            >
              {priceHint}{" "}
              {!museReport && DEAL_ANALYZER_TEXT.analyzeWithAiForDetails}
            </span>
          </label>

          {report && (
            <LeadReportPdf
              ref={reportRef}
              address={address}
              frontImage={report.frontImage}
              comps={comps}
              arv={inputs.arv || museReport?.arv}
              price={price}
              details={agentDetails(museReport)}
            />
          )}
          {!(inputs.arv > 0) ? (
            <p className="qa-empty">
              {DEAL_ANALYZER_TEXT.enterThe}{" "}
              {defaults.isLot
                ? DEAL_ANALYZER_TEXT.lotValue2
                : DEAL_ANALYZER_TEXT.arv}{" "}
              {DEAL_ANALYZER_TEXT.toSeeTheNumbers}
            </p>
          ) : !answered ? (
            <p className="qa-empty">
              {DEAL_ANALYZER_TEXT.pickTheWorkNeededAndIts}
            </p>
          ) : (
            <div
              className={`qa-results${defaults.isLot ? " qa-results--single" : ""}`}
            >
              <ResultCard
                title={DEAL_ANALYZER_TEXT.wholesale}
                offerLabel={DEAL_ANALYZER_TEXT.maxOfferToTheSellerMao}
                offer={wholesale.mao}
                askingPrice={defaults.askingPrice}
                bar={
                  <SplitBar
                    arv={wholesale.arv}
                    parts={[
                      {
                        label: DEAL_ANALYZER_TEXT.seller,
                        value: wholesale.mao,
                        tone: "offer",
                      },
                      {
                        label: DEAL_ANALYZER_TEXT.repairs,
                        value: wholesale.repairs,
                        tone: "repairs",
                      },
                      {
                        label: DEAL_ANALYZER_TEXT.yourFee,
                        value: wholesale.wholesaleFee,
                        tone: "fee",
                      },
                      {
                        label: DEAL_ANALYZER_TEXT.buyersProfit,
                        value: wholesale.buyersProfit,
                        tone: "reserve",
                      },
                    ]}
                  />
                }
                lines={
                  <>
                    <Line label={valueLabel} value={wholesale.arv} />
                    <Line
                      sign="−"
                      label={DEAL_ANALYZER_TEXT.buyersProfit3(
                        inputs.buyersProfitPct,
                      )}
                      value={wholesale.buyersProfit}
                    />
                    {!defaults.isLot && (
                      <Line
                        sign="−"
                        label={DEAL_ANALYZER_TEXT.repairs}
                        value={wholesale.repairs}
                      />
                    )}
                    <Line
                      sign="−"
                      label={DEAL_ANALYZER_TEXT.yourWholesaleFee}
                      value={wholesale.wholesaleFee}
                    />
                    <Line
                      total
                      label={DEAL_ANALYZER_TEXT.maxOfferMao}
                      value={wholesale.mao}
                    />
                  </>
                }
                footer={
                  <div className="qa-footer">
                    <span>{DEAL_ANALYZER_TEXT.assignToYourBuyerAt}</span>
                    <strong>{money(wholesale.buyerPrice)}</strong>
                  </div>
                }
              />
              {!defaults.isLot && (
                <ResultCard
                  title={DEAL_ANALYZER_TEXT.novation}
                  offerLabel={DEAL_ANALYZER_TEXT.offerToTheSeller}
                  offer={novation.offer}
                  askingPrice={defaults.askingPrice}
                  bar={
                    <SplitBar
                      arv={novation.arv}
                      parts={[
                        {
                          label: DEAL_ANALYZER_TEXT.seller,
                          value: novation.offer,
                          tone: "offer",
                        },
                        {
                          label: DEAL_ANALYZER_TEXT.repairs,
                          value: novation.repairs,
                          tone: "repairs",
                        },
                        {
                          label: DEAL_ANALYZER_TEXT.yourFee,
                          value: novation.wholesaleFee,
                          tone: "fee",
                        },
                        {
                          label: DEAL_ANALYZER_TEXT.sellingCosts,
                          value: novation.arv * 0.1,
                          tone: "reserve",
                        },
                      ]}
                    />
                  }
                  lines={
                    <>
                      <Line
                        label={DEAL_ANALYZER_TEXT.arvSoldOnTheMarket}
                        value={novation.arv}
                      />
                      {NOVATION_RESERVE.map(({ key, label, pct }) => (
                        <Line
                          key={key}
                          sign="−"
                          label={`${label} (${pct}%)`}
                          value={novation[key]}
                        />
                      ))}
                      <Line
                        sign="−"
                        label={DEAL_ANALYZER_TEXT.repairs}
                        value={novation.repairs}
                      />
                      <Line
                        sign="−"
                        label={DEAL_ANALYZER_TEXT.yourFee}
                        value={novation.wholesaleFee}
                      />
                      <Line
                        total
                        label={DEAL_ANALYZER_TEXT.offerToSeller}
                        value={novation.offer}
                      />
                    </>
                  }
                  footer={
                    <div className="qa-footer">
                      <span>{DEAL_ANALYZER_TEXT.yourProfitAtClosing}</span>
                      <strong>{money(novation.wholesaleFee)}</strong>
                    </div>
                  }
                />
              )}
              <div className="qa-legend" aria-hidden="true">
                <span className="qa-legend-item qa-bar-part--offer">
                  {DEAL_ANALYZER_TEXT.seller}
                </span>
                {!defaults.isLot && (
                  <span className="qa-legend-item qa-bar-part--repairs">
                    {DEAL_ANALYZER_TEXT.repairs}
                  </span>
                )}
                <span className="qa-legend-item qa-bar-part--fee">
                  {DEAL_ANALYZER_TEXT.yourFee}
                </span>
                <span className="qa-legend-item qa-bar-part--reserve">
                  {DEAL_ANALYZER_TEXT.buyersProfit}
                  {!defaults.isLot && DEAL_ANALYZER_TEXT.sellingCosts2}
                </span>
              </div>
            </div>
          )}
        </div>
      </Modal>
      <PdfReportPreviewModal
        title={DEAL_ANALYZER_TEXT.propertyReport}
        scroll
        previewImage={preview?.image}
        onClose={() => setPreview(null)}
        onDownload={() =>
          downloadPdfBlob(preview.blob, reportFilename(address))
        }
      />
    </>
  );
}
