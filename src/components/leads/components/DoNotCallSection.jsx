import { useEffect, useState } from "react";
import { Ban } from "lucide-react";
import { ActionButton } from "../../elements/ModalActions";
import {
  addToDoNotCall,
  subscribeDoNotCall,
} from "../../../firebase/doNotCallStore";
import { toE164 } from "../../../utils/voiceShared";

// Whether the lead is on the Do Not Call list, with a button to put it there.
// The power dialer never calls a number on the list.
export default function DoNotCallSection({ lead, currentUserId }) {
  const [listed, setListed] = useState(null);
  const [error, setError] = useState("");
  const phone = toE164(lead?.phone);
  useEffect(() => subscribeDoNotCall(phone, setListed), [phone]);

  if (!lead?.id || !phone) return null;
  const isDnc = Boolean(lead.doNotCall || listed);

  async function handleAdd() {
    if (
      !window.confirm(
        `Add ${lead.phone} to Do Not Call? This can't be undone from the CRM.`,
      )
    )
      return;
    try {
      setError("");
      await addToDoNotCall(lead, currentUserId);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="ldm-section ldm-dnc">
      {isDnc ? (
        <span className="ldm-dnc-status">
          <Ban size={14} aria-hidden="true" /> On the Do Not Call list
        </span>
      ) : (
        <ActionButton
          icon={Ban}
          label="Add to Do Not Call"
          tone="danger"
          onClick={handleAdd}
        />
      )}
      {error && <p className="ldm-dnc-error">{error}</p>}
    </div>
  );
}
