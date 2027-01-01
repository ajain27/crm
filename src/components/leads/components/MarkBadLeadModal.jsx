import { useState } from "react";
import { ThumbsDown } from "lucide-react";
import { ActionButton } from "../../elements/ModalActions";
import { LEADS_TEXT } from "../../../constants/strings";

// Confirms marking a PPC/PPL lead as bad, with an optional reason. Starts
// from the lead's previous reason if it had one.
export default function MarkBadLeadModal({ lead, onConfirm, onClose }) {
  const [reason, setReason] = useState(lead.ppcBadReason || "");

  return (
    <div className="ppc-bad-overlay" onClick={onClose}>
      <div className="ppc-bad-popup" onClick={(e) => e.stopPropagation()}>
        <h3 className="ppc-bad-popup-title">
          <ThumbsDown size={15} /> {LEADS_TEXT.markLeadAsBad}
        </h3>
        <p className="ppc-bad-popup-name">
          {lead.sellerName || LEADS_TEXT.thisLead}
        </p>
        <label className="ppc-bad-popup-label">
          {LEADS_TEXT.whyIsThisLeadBad}{" "}
          <span style={{ color: "var(--muted)", fontWeight: 400 }}>
            {LEADS_TEXT.optional}
          </span>
        </label>
        <textarea
          className="ppc-bad-popup-textarea"
          placeholder={LEADS_TEXT.eGNotMotivatedWrongPrice}
          rows={4}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          autoFocus
        />
        <div className="ppc-bad-popup-actions">
          <ActionButton label={LEADS_TEXT.cancel} onClick={onClose} />
          <ActionButton
            label={LEADS_TEXT.confirmBadLead}
            tone="danger"
            onClick={() => {
              onConfirm(reason);
              onClose();
            }}
          />
        </div>
      </div>
    </div>
  );
}
