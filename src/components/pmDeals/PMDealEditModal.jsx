import { useState, useEffect } from "react";
import { Check, Eye, Loader2, Pencil, Trash2, Upload } from "lucide-react";
import Modal from "../modal/Modal";
import { fmt, formatDate } from "../../utils/utils";
import "./PMDealsTable.css";
import CurrencyInput from "../elements/CurrencyInput";
import ModalActions, { ActionButton } from "../elements/ModalActions";
import { PM_DEALS_TEXT } from "../../constants/strings";

function ReadOnlyField({ label, value }) {
  return (
    <div className="pm-record-detail">
      <span className="pm-detail-label">{label}:</span>
      <span className="pm-detail-value">{value || "—"}</span>
    </div>
  );
}

export default function PMDealEditModal({
  editingDeal,
  editForm,
  editSaving,
  dueDate,
  lateDays = 0,
  interest = 0,
  lateFee = 0,
  totalPayout = 0,
  isUploading,
  onOpenFile,
  onFileUpload,
  onClose,
  onSave,
  onChange,
  onBlur,
  onDelete,
}) {
  const fileCount = editingDeal?.files?.length ?? 0;
  const [isEditing, setIsEditing] = useState(false);

  // PMDealEditModal stays mounted between opens (only the inner <Modal>
  // conditionally renders), so this toggle must be reset explicitly —
  // otherwise re-opening the modal resumes edit mode from last time.
  useEffect(() => {
    setIsEditing(false);
  }, [editingDeal]);

  return (
    <Modal
      isOpen={!!editingDeal}
      onClose={onClose}
      title={
        editForm?.borrowerName ||
        editingDeal?.borrowerName ||
        PM_DEALS_TEXT.editPmDeal
      }
      className="pm-deal-edit-modal"
      style={{ maxWidth: 760, width: "min(760px, 96vw)" }}
      actions={
        <ModalActions
          start={
            <ActionButton
              icon={Trash2}
              label={PM_DEALS_TEXT.deleteDeal}
              tone="danger"
              onClick={onDelete}
            />
          }
          end={
            <>
              <ActionButton label={PM_DEALS_TEXT.cancel} onClick={onClose} />
              <ActionButton
                busy={editSaving}
                label={
                  editSaving ? PM_DEALS_TEXT.saving : PM_DEALS_TEXT.saveChanges
                }
                tone="primary"
                onClick={onSave}
                disabled={editSaving}
              />
            </>
          }
        />
      }
    >
      {editForm && (
        <form
          className="add-form pm-deals-form pm-deal-edit-form"
          onSubmit={(e) => {
            e.preventDefault();
            onSave();
          }}
        >
          <div className="pm-section-header">
            <span className="pm-section-label">{PM_DEALS_TEXT.dealInfo}</span>
            <button
              type="button"
              className="pm-edit-toggle-btn"
              onClick={() => setIsEditing((v) => !v)}
              title={isEditing ? PM_DEALS_TEXT.doneEditing : PM_DEALS_TEXT.edit}
            >
              {isEditing ? <Check size={14} /> : <Pencil size={14} />}
            </button>
          </div>

          {isEditing ? (
            <>
              <div className="field">
                <span>{PM_DEALS_TEXT.borrowerName}</span>
                <input
                  name="borrowerName"
                  value={editForm.borrowerName}
                  onChange={onChange}
                  onBlur={onBlur}
                  placeholder={PM_DEALS_TEXT.johnSmith}
                />
              </div>
              <div className="field">
                <span>{PM_DEALS_TEXT.borrowerCompany}</span>
                <input
                  name="borrowerCompany"
                  value={editForm.borrowerCompany}
                  onChange={onChange}
                  onBlur={onBlur}
                  placeholder={PM_DEALS_TEXT.acmeLlc}
                />
              </div>
              <div className="field">
                <span>{PM_DEALS_TEXT.amountLent}</span>
                <CurrencyInput
                  name="amountLent"
                  value={editForm.amountLent}
                  onChange={onChange}
                  placeholder="$100,000"
                />
              </div>
              <div className="field">
                <span>{PM_DEALS_TEXT.interestRate}</span>
                <input
                  name="interestRate"
                  value={editForm.interestRate}
                  onChange={onChange}
                  onBlur={onBlur}
                  placeholder={PM_DEALS_TEXT.eG225}
                />
              </div>
              <div className="field">
                <span>{PM_DEALS_TEXT.months}</span>
                <input
                  name="months"
                  value={editForm.months}
                  onChange={onChange}
                  inputMode="numeric"
                  placeholder={PM_DEALS_TEXT.eG12}
                />
              </div>
              <div className="field">
                <span>{PM_DEALS_TEXT.lendDate}</span>
                <input
                  type="date"
                  name="lendDate"
                  value={editForm.lendDate}
                  onChange={onChange}
                />
              </div>
            </>
          ) : (
            <div className="pm-readonly-card">
              <div className="pm-record-details">
                <ReadOnlyField
                  label={PM_DEALS_TEXT.borrowerName}
                  value={editForm.borrowerName}
                />
                <ReadOnlyField
                  label={PM_DEALS_TEXT.borrowerCompany}
                  value={editForm.borrowerCompany}
                />
                <ReadOnlyField
                  label={PM_DEALS_TEXT.amountLent}
                  value={editForm.amountLent}
                />
                <ReadOnlyField
                  label={PM_DEALS_TEXT.interestRate}
                  value={editForm.interestRate}
                />
                <ReadOnlyField
                  label={PM_DEALS_TEXT.months}
                  value={editForm.months}
                />
                <ReadOnlyField
                  label={PM_DEALS_TEXT.lendDate}
                  value={editForm.lendDate ? formatDate(editForm.lendDate) : ""}
                />
              </div>
            </div>
          )}

          <label className="field">
            <span>{PM_DEALS_TEXT.dueDate}</span>
            <span
              className="readonly-input"
              style={
                lateDays > 0 ? { color: "#dc2626", fontWeight: 600 } : undefined
              }
            >
              {dueDate ? formatDate(dueDate) : "—"}
            </span>
          </label>
          <label className="field">
            <span>{PM_DEALS_TEXT.daysLate}</span>
            <span
              className="readonly-input"
              style={
                lateDays > 0 ? { color: "#dc2626", fontWeight: 600 } : undefined
              }
            >
              {lateDays}
            </span>
          </label>
          <label className="field">
            <span>{PM_DEALS_TEXT.interest}</span>
            <span
              className="readonly-input"
              style={{ color: "#16a34a", fontWeight: 600 }}
            >
              {fmt(interest)}
            </span>
          </label>
          <label className="field">
            <span>{PM_DEALS_TEXT.lateFee}</span>
            <span
              className="readonly-input"
              style={
                lateFee > 0 ? { color: "#dc2626", fontWeight: 600 } : undefined
              }
            >
              {fmt(lateFee)}
            </span>
          </label>
          <label className="field">
            <span>{PM_DEALS_TEXT.totalPayout}</span>
            <span
              className="readonly-input"
              style={{ color: "#16a34a", fontWeight: 600 }}
            >
              {fmt(totalPayout)}
            </span>
          </label>
          <div className="field">
            <span>{PM_DEALS_TEXT.files}</span>
            <div className="contract-actions">
              {fileCount > 0 && (
                <button
                  type="button"
                  className="secondary-btn contract-action-btn"
                  onClick={() => onOpenFile(editingDeal)}
                  title={PM_DEALS_TEXT.fileUploaded(
                    fileCount,
                    fileCount !== 1 ? "s" : "",
                  )}
                  aria-label={PM_DEALS_TEXT.viewFilesFor(
                    editingDeal.borrowerName,
                  )}
                >
                  <Eye size={16} />
                  {fileCount > 1 && (
                    <span style={{ fontSize: 11, marginLeft: 2 }}>
                      {fileCount}
                    </span>
                  )}
                </button>
              )}
              <label
                htmlFor="pm-deal-modal-upload"
                className="secondary-btn contract-action-btn"
                title={
                  isUploading
                    ? PM_DEALS_TEXT.uploading
                    : PM_DEALS_TEXT.uploadFile
                }
                aria-label={
                  isUploading
                    ? PM_DEALS_TEXT.uploading
                    : PM_DEALS_TEXT.uploadFileFor(editingDeal.borrowerName)
                }
                style={
                  isUploading
                    ? { opacity: 0.5, pointerEvents: "none" }
                    : undefined
                }
              >
                {isUploading ? (
                  <Loader2 size={16} className="spin" />
                ) : (
                  <Upload size={16} />
                )}
              </label>
              <input
                id="pm-deal-modal-upload"
                type="file"
                className="contract-upload-input"
                accept=".pdf,.odt,.odf,image/*"
                disabled={isUploading}
                onChange={(e) => onFileUpload(editingDeal, e)}
              />
            </div>
          </div>
        </form>
      )}
    </Modal>
  );
}
