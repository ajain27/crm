import { useState } from "react";
import { PhoneCall } from "lucide-react";
import { sellerNameOf } from "../leadUtils";
import { ActionButton } from "../../elements/ModalActions";
import { LEADS_TEXT } from "../../../constants/strings";

// Asks how a call went when one is added. Saving counts the call and adds
// what was typed to the lead's notes (with the date); Cancel doesn't
// count it.
export default function CallNotesModal({ lead, callNumber, onSave, onClose }) {
  const [details, setDetails] = useState("");

  function save() {
    onSave(details.trim());
    onClose();
  }

  return (
    <div className="ppc-bad-overlay" onClick={onClose}>
      <div
        className="ppc-bad-popup"
        role="dialog"
        aria-label={LEADS_TEXT.callNotes}
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="ppc-bad-popup-title">
          <PhoneCall size={15} /> {LEADS_TEXT.call} {callNumber}
        </h3>
        <p className="ppc-bad-popup-name">
          {sellerNameOf(lead) || lead.address || LEADS_TEXT.thisLead}
        </p>
        <label className="ppc-bad-popup-label" htmlFor="call-notes">
          {LEADS_TEXT.howDidTheCallGo}{" "}
          <span style={{ color: "var(--muted)", fontWeight: 400 }}>
            {LEADS_TEXT.addedToTheNotes}
          </span>
        </label>
        <textarea
          id="call-notes"
          className="ppc-bad-popup-textarea"
          placeholder={LEADS_TEXT.eGSpokeWithTheOwner}
          rows={4}
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          onKeyDown={(e) => {
            // Cmd/Ctrl+Enter saves.
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) save();
          }}
          autoFocus
        />
        <div className="ppc-bad-popup-actions">
          <ActionButton label={LEADS_TEXT.cancel} onClick={onClose} />
          <ActionButton
            label={LEADS_TEXT.saveCall}
            tone="primary"
            onClick={save}
          />
        </div>
      </div>
    </div>
  );
}
