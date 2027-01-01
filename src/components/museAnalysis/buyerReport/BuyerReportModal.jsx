import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Download, RefreshCw } from "lucide-react";
import Modal from "../../modal/Modal";
import ModalActions, { ActionButton } from "../../elements/ModalActions";
import CurrencyInput from "../../elements/CurrencyInput";
import { requestListingPhoto } from "../../../services/listingPhotoService";
import { downloadPdfBlob } from "../../../utils/pdfExport";
import { trimFieldOnBlur } from "../../../utils/utils";
import { buyerNumbers } from "../../../utils/buyerReportShared";
import BuyerReportPages from "./BuyerReportPages";
import { buyerReportFilename, buyerReportPdf } from "./buyerReportPdf";
import { MUSE_ANALYSIS_TEXT } from "../../../constants/strings";

const CONTACT_KEY = "buyerReportContact";
const DEFAULT_CONTACT = MUSE_ANALYSIS_TEXT.youWinEstatesYouwinestatesGmailCom;
const PAGE_WIDTH = 816;

const amount = (text) => Number(String(text).replace(/[^\d.]/g, "")) || 0;

function savedContact() {
  try {
    return localStorage.getItem(CONTACT_KEY) || DEFAULT_CONTACT;
  } catch {
    return DEFAULT_CONTACT;
  }
}

// The end-buyer report to look over and download. The price range starts as
// Muse's; changing it works the profit out again.
export default function BuyerReportModal({
  report,
  address,
  completedAt,
  onRefresh,
  refreshing,
  onClose,
}) {
  const [low, setLow] = useState(String(report.buyRange.low));
  const [high, setHigh] = useState(String(report.buyRange.high));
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

  // Fits the page's width to the window.
  useEffect(() => {
    function fit() {
      const width = previewRef.current?.clientWidth;
      if (width) setZoom(Math.min(1, width / PAGE_WIDTH));
    }
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  const buyRange = { low: amount(low), high: amount(high) };
  const profit = buyerNumbers(report, buyRange.high).profit;
  const problem = !(buyRange.low > 0 && buyRange.high > 0)
    ? MUSE_ANALYSIS_TEXT.enterBothPrices
    : buyRange.low > buyRange.high
      ? MUSE_ANALYSIS_TEXT.theLowestPriceIsAboveThe
      : profit <= 0
        ? MUSE_ANALYSIS_TEXT.atTheHighestPriceTheBuyer
        : "";
  const shown = problem ? report : { ...report, buyRange };
  const pages = {
    report: shown,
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
              label={MUSE_ANALYSIS_TEXT.askMuseAgain}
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
          {MUSE_ANALYSIS_TEXT.researchedByMuseFromTheAddress}
          {completedAt &&
            MUSE_ANALYSIS_TEXT.on(
              new Date(completedAt).toLocaleDateString("en-US"),
            )}
          {MUSE_ANALYSIS_TEXT.nothingFromYourNotesTheSeller}
        </p>
        <div className="br-preview" ref={previewRef}>
          <div style={{ zoom }}>
            <BuyerReportPages {...pages} />
          </div>
        </div>
      </div>
      {createPortal(
        <div aria-hidden="true" className="br-print">
          <BuyerReportPages {...pages} ref={printRef} />
        </div>,
        document.body,
      )}
    </Modal>
  );
}
