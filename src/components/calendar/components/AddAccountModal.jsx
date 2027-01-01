import { X } from "lucide-react";
import { CALENDAR_TEXT } from "../../../constants/strings";

export function AddAccountModal({
  isOpen,
  accountName,
  onAccountNameChange,
  onConfirm,
  onClose,
}) {
  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-content add-account-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h3>{CALENDAR_TEXT.addAccountToCalendar}</h3>
          <button
            className="ghost-btn"
            onClick={onClose}
            title={CALENDAR_TEXT.close}
          >
            <X size={20} />
          </button>
        </div>

        <div className="add-account-form">
          <div className="field">
            <label>{CALENDAR_TEXT.accountNameOrEmail}</label>
            <input
              type="text"
              placeholder={CALENDAR_TEXT.enterAccountNameOrEmail}
              value={accountName}
              onChange={(e) => onAccountNameChange(e.target.value)}
              onKeyPress={(e) => {
                if (e.key === "Enter") onConfirm();
              }}
            />
          </div>

          <div className="modal-actions">
            <button className="secondary-btn" onClick={onClose}>
              {CALENDAR_TEXT.cancel}
            </button>
            <button
              className="primary-btn"
              onClick={onConfirm}
              disabled={!accountName.trim()}
            >
              {CALENDAR_TEXT.addAccount}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
