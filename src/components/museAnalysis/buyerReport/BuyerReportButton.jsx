import { useEffect, useRef, useState } from "react";
import { FileText } from "lucide-react";
import { ActionButton } from "../../elements/ModalActions";
import { dealAddress } from "../../leads/leadDuplicates";
import {
  requestBuyerReport,
  subscribeBuyerReport,
} from "../../../firebase/buyerReportStore";
import BuyerReportModal from "./BuyerReportModal";

const isWaiting = (r) => r?.status === "pending" || r?.status === "in-progress";

// The property's address on one line. Deals keep the city, state and ZIP
// apart; leads and listings have them in the address.
export function buyerReportAddress(record) {
  const address = String(record?.address || "").trim();
  return address.includes(",") ? address : dealAddress(record).trim();
}

// "Buyer PDF" beside an AI analysis: the report to send to end buyers.
// Without one it asks Muse; once Muse answers, it opens the report to look
// over and download. `autoAsk` asks by itself when the property has none
// yet; raising `askAgain` (a count) asks for a fresh one.
export default function BuyerReportButton({
  record,
  userId,
  autoAsk = false,
  askAgain = 0,
}) {
  const address = buyerReportAddress(record);
  const [state, setState] = useState({ loading: true });
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const { loading, latest, lastDone } = state;
  const waiting = isWaiting(latest);
  const report = lastDone?.buyerReport;

  async function ask() {
    setAsking(true);
    setError("");
    try {
      await requestBuyerReport(address, userId);
    } catch (err) {
      console.error("Couldn't ask Muse for the buyer report", err);
      setError("Couldn't send the request to Muse. Try again.");
    } finally {
      setAsking(false);
    }
  }

  useEffect(() => {
    setState({ loading: true });
    setOpen(false);
    if (!address) return undefined;
    let first = true;
    return subscribeBuyerReport(address, (newest, done, err) => {
      setState({ loading: false, latest: newest, lastDone: done });
      // Only when it's sure there's none.
      if (first && autoAsk && !newest && !err) ask();
      first = false;
    });
    // Once per property.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [address]);

  const askedAgain = useRef(askAgain);
  useEffect(() => {
    if (askAgain === askedAgain.current) return;
    askedAgain.current = askAgain;
    if (address && !loading && !waiting) ask();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [askAgain]);

  if (!address) return null;
  const failed = latest?.status === "failed" ? latest.error : "";
  const working = waiting || asking;
  return (
    <>
      <ActionButton
        icon={FileText}
        label={
          report
            ? "Buyer PDF"
            : working
              ? "Making buyer PDF…"
              : failed || error
                ? "Retry buyer PDF"
                : "Make buyer PDF"
        }
        busy={!report && working}
        disabled={loading || (!report && working)}
        onClick={report ? () => setOpen(true) : ask}
        title={
          report
            ? "The report to send to end buyers: look it over and download it"
            : working
              ? "Muse is researching it from the address. It takes a few minutes; you can close this window and come back."
              : failed ||
                error ||
                "Have Muse write a report on this deal to send to end buyers"
        }
      />
      {!report && (failed || error) && (
        <span className="br-button-error" role="alert">
          {error || `Buyer PDF: ${failed}`}
        </span>
      )}
      {open && report && (
        <BuyerReportModal
          // A newer report starts from its own price range.
          key={lastDone.id}
          report={report}
          address={address}
          completedAt={lastDone.completedAt}
          onRefresh={ask}
          refreshing={working}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
