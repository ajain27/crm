import { useEffect } from "react";
import { createPortal } from "react-dom";
import { MessageSquare, X } from "lucide-react";
import SmsChatPanel from "./SmsChatPanel";
import { displayPhone } from "../../utils/utils";
import { SMS_TEXT } from "../../constants/strings";

// Docked right-side slide-over SMS drawer so users can read the listing/lead
// side by side while chatting, like a real CRM messenger.
export default function SmsChatDrawer({
  isOpen,
  onClose,
  title,
  subtitle,
  phones = [],
  userId = "",
  recordType = "",
  recordId = "",
  address = "",
  contactName = "",
}) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const heading =
    title ||
    contactName ||
    (phones[0] ? displayPhone(phones[0]) || phones[0] : SMS_TEXT.smsChat);

  return createPortal(
    <aside
      className="sms-drawer"
      role="dialog"
      aria-label={SMS_TEXT.smsChatWith(heading)}
    >
      <div className="sms-drawer-header">
        <div className="sms-drawer-title">
          <span className="sms-drawer-icon" aria-hidden="true">
            <MessageSquare size={16} />
          </span>
          <div>
            <strong>{heading}</strong>
            <span>{subtitle || address || SMS_TEXT.sms2184007188}</span>
          </div>
        </div>
        <button
          type="button"
          className="sms-drawer-close"
          onClick={onClose}
          aria-label={SMS_TEXT.closeChatDrawer}
        >
          <X size={18} />
        </button>
      </div>

      <div className="sms-drawer-body">
        <SmsChatPanel
          phones={phones}
          userId={userId}
          recordType={recordType}
          recordId={recordId}
          address={address}
          contactName={contactName}
        />
      </div>
    </aside>,
    document.body,
  );
}
