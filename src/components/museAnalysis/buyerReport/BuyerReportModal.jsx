import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Download, RefreshCw } from "lucide-react";
import Modal from "../../modal/Modal";
import ModalActions, { ActionButton } from "../../elements/ModalActions";
import CurrencyInput from "../../elements/CurrencyInput";
import { requestListingPhoto } from "../../../services/listingPhotoService";
import { downloadPdfBlob } from "../../../utils/pdfExport";
import { trimFieldOnBlur } from "../../../utils/utils";
import {
  isRental,
  paysAt,
  priceLimits,
} from "../../../utils/buyerReportShared";
import { moneyRange } from "../../../utils/museArvShared";
import BuyerReportPages from "./BuyerReportPages";
import { buyerReportFilename, buyerReportPdf } from "./buyerReportPdf";
import { MUSE_ANALYSIS_TEXT } from "../../../constants/strings";

const CONTACT_KEY = "buyerReportContact";
const DEFAULT_CONTACT = MUSE_ANALYSIS_TEXT.youWinEstatesYouwinestatesGmailCom;
const PAGE_WIDTH = 816;

// The user's own fee, kept for each property. It stays in this browser.
const feeKey = (address) => `buyerReportFee:${address.toLowerCase()}`;

function savedFee(address) {
  try {
    return localStorage.getItem(feeKey(address)) || "";
  } catch {
    return "";
  }
}

const dollars = (n) => `$${n.toLocaleString("en-US")}`;

const amount = (text) => Number(String(text).replace(/[^\d.]/g, "")) || 0;

function savedContact() {
  try {
    return localStorage.getItem(CONTACT_KEY) || DEFAULT_CONTACT;
  } catch {
    return DEFAULT_CONTACT;
  }
}

// The end-buyer report to look over and download. The buyer pays the
// analysis's best number (`bestNumber`, the price to contract at with the
// seller) plus the user's own fee; without an analysis, Muse's range for the
// buyer. Either can be typed over, and the profit is worked out again. The
// best number and the fee only show here, never in the report.
export default function BuyerReportModal({
  report,
  bestNumber,
  address,
  completedAt,
  onRefresh,
  refreshing,
  onClose,
}) {
  const contract = moneyRange(bestNumber);
  const [fee, setFee] = useState(() => savedFee(address));
  const buyerPays = (end, withFee) =>
    String(contract ? contract[end] + amount(withFee) : report.buyRange[end]);
  const [low, setLow] = useState(() => buyerPays("low", fee));
  const [high, setHigh] = useState(() => buyerPays("high", fee));
  const [contact, setContact] = useState(savedContact);
  const [photo, setPhoto] = useState(undefined);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [zoom, setZoom] = useState(1);
  const previewRef = useRef(null);
  const printRef = useRef(null);

  // The photo comes through the server: the capture can't read one straight
  // from Zillow or Redfin.
  useEffect(() => {
    let current = true;
    requestListingPhoto(address, report.photoUrl)
      .then((found) => current && setPhoto(found?.data || null))
      .catch((err) => {
        console.warn("No photo for the buyer report:", err.message);
        if (current) setPhoto(null);
      });
    return () => {
      current = false;
    };
  }, [address, report.photoUrl]);

  const buyRange = { low: amount(low), high: amount(high) };
  const rental = isRental(report);
  const limits = priceLimits(report);
  // The most the fee can be: for a good deal, and before it stops paying.
  const goodFee = contract ? limits.good - contract.high : 0;
  const maxFee = contract ? limits.limit - contract.high : 0;
  const losing = () => {
    if (contract) {
      return maxFee > 0
        ? MUSE_ANALYSIS_TEXT.feeIsTooHigh(
            dollars(buyRange.high),
            bestNumber,
            dollars(maxFee),
          )
        : MUSE_ANALYSIS_TEXT.noFeeWorks(bestNumber, dollars(limits.limit));
    }
    return rental
      ? MUSE_ANALYSIS_TEXT.atTheHighestPriceTheLandlord
      : MUSE_ANALYSIS_TEXT.atTheHighestPriceTheBuyer;
  };
  const problem =
    contract && !fee
      ? MUSE_ANALYSIS_TEXT.enterYourFee(bestNumber)
      : !(buyRange.low > 0 && buyRange.high > 0)
        ? MUSE_ANALYSIS_TEXT.enterBothPrices
        : buyRange.low > buyRange.high
          ? MUSE_ANALYSIS_TEXT.theLowestPriceIsAboveThe
          : !paysAt(report, buyRange.high)
            ? losing()
            : "";
  // Typed over, the buyer's price can leave less than the fee.
  const short =
    !problem && contract && buyRange.high < contract.high + amount(fee);

  // Fits the page's width to the window.
  useEffect(() => {
    function fit() {
      const width = previewRef.current?.clientWidth;
      if (width) setZoom(Math.min(1, width / PAGE_WIDTH));
    }
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [problem]);

  const pages = {
    report: { ...report, buyRange },
    address,
    photo,
    contact: contact.trim() || DEFAULT_CONTACT,
  };

  function handleContact(e) {
    setContact(e.target.value);
    try {
      localStorage.setItem(CONTACT_KEY, e.target.value);
    } catch {
      // Without storage it's just not remembered.
    }
  }

  function handleFee(value) {
    setFee(value);
    if (contract) {
      setLow(buyerPays("low", value));
      setHigh(buyerPays("high", value));
    }
    try {
      localStorage.setItem(feeKey(address), value);
    } catch {
      // Without storage it's just not remembered.
    }
  }

  async function download() {
    setSaving(true);
    setError("");
    try {
      const blob = await buyerReportPdf(
        printRef.current,
        MUSE_ANALYSIS_TEXT.investmentPropertyReport(address),
      );
      downloadPdfBlob(blob, buyerReportFilename(address));
    } catch (err) {
      console.error("Couldn't make the buyer PDF", err);
      setError(MUSE_ANALYSIS_TEXT.couldntMakeThePdfTryAgain);
    } finally {
      setSaving(false);
    }
  }

  const loadingPhoto = photo === undefined;
  return (
    <Modal
      isOpen
      onClose={onClose}
      title={MUSE_ANALYSIS_TEXT.buyerPdf}
      className="br-modal"
      style={{ width: "min(900px, 96vw)", maxWidth: "min(900px, 96vw)" }}
      actions={
        <ModalActions
          start={
            <ActionButton
              icon={RefreshCw}
              label={
                refreshing
                  ? MUSE_ANALYSIS_TEXT.analyzing
                  : MUSE_ANALYSIS_TEXT.askMuseAgain
              }
              onClick={onRefresh}
              busy={refreshing}
              disabled={refreshing}
              title={MUSE_ANALYSIS_TEXT.haveMuseResearchThePropertyAgain}
            />
          }
          end={
            <>
              <ActionButton
                label={MUSE_ANALYSIS_TEXT.close}
                onClick={onClose}
              />
              <ActionButton
                icon={Download}
                tone="primary"
                label={
                  loadingPhoto
                    ? MUSE_ANALYSIS_TEXT.loadingPhoto
                    : MUSE_ANALYSIS_TEXT.downloadPdf
                }
                onClick={download}
                busy={saving || loadingPhoto}
                disabled={saving || loadingPhoto || Boolean(problem)}
              />
            </>
          }
        />
      }
    >
      <div>
        <div className="br-settings">
          {contract && (
            <label>
              {MUSE_ANALYSIS_TEXT.yourFee}
              <CurrencyInput value={fee} onValueChange={handleFee} />
            </label>
          )}
          <label>
            {MUSE_ANALYSIS_TEXT.buyerPaysFrom}
            <CurrencyInput value={low} onValueChange={setLow} />
          </label>
          <label>
            {MUSE_ANALYSIS_TEXT.upTo}
            <CurrencyInput value={high} onValueChange={setHigh} />
          </label>
          <label className="br-settings-wide">
            {MUSE_ANALYSIS_TEXT.yourContactLine}
            <input
              value={contact}
              onChange={handleContact}
              onBlur={trimFieldOnBlur(handleContact)}
              maxLength={90}
            />
          </label>
        </div>
        {(problem || error) && (
          <p className="muse-analysis-error" role="alert">
            {problem || error}
          </p>
        )}
        <p className="br-settings-note">
          {contract
            ? goodFee > 0
              ? (rental
                  ? MUSE_ANALYSIS_TEXT.goodFeeForALandlord
                  : MUSE_ANALYSIS_TEXT.goodFeeForAFlipper)(
                  bestNumber,
                  dollars(goodFee),
                )
              : MUSE_ANALYSIS_TEXT.anyFeeIsThin(bestNumber)
            : (rental
                ? MUSE_ANALYSIS_TEXT.mostALandlordCanPay
                : MUSE_ANALYSIS_TEXT.mostABuyerCanPay)(
                dollars(limits.good),
                dollars(limits.limit),
              )}
        </p>
        {short && (
          <p className="br-warning" role="status">
            {MUSE_ANALYSIS_TEXT.belowBestNumberAndFee(
              dollars(contract.high + amount(fee)),
            )}
          </p>
        )}
        <p className="br-settings-note">
          {MUSE_ANALYSIS_TEXT.researchedByMuseFromTheAddress}
          {completedAt &&
            MUSE_ANALYSIS_TEXT.on(
              new Date(completedAt).toLocaleDateString("en-US"),
            )}
          {MUSE_ANALYSIS_TEXT.nothingFromYourNotesTheSeller}
        </p>
        {!problem && (
          <div className="br-preview" ref={previewRef}>
            <div style={{ zoom }}>
              <BuyerReportPages {...pages} />
            </div>
          </div>
        )}
      </div>
      {createPortal(
        <div aria-hidden="true" className="br-print">
          {!problem && <BuyerReportPages {...pages} ref={printRef} />}
        </div>,
        document.body,
      )}
    </Modal>
  );
}
