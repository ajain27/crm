import { Download } from "lucide-react";
import Modal from "../../../modal/Modal";
import ModalActions, { ActionButton } from "../../../elements/ModalActions";
import { DEAL_ANALYZER_TEXT } from "../../../../constants/strings";

// The rendered report to look over before saving it: `onDownload` saves
// the PDF. With `scroll`, the report shows at full width and scrolls
// (for long reports) instead of being shrunk to fit.
export default function PdfReportPreviewModal({
  previewImage,
  onClose,
  onDownload,
  title = DEAL_ANALYZER_TEXT.report,
  scroll = false,
}) {
  return (
    <Modal
      isOpen={!!previewImage}
      onClose={onClose}
      title={title}
      className={`pdf-report-preview-dialog${scroll ? " pdf-report-preview-dialog--scroll" : ""}`}
      headerActions={
        <button
          type="button"
          className="modal-header-icon-btn"
          onClick={onDownload}
          aria-label={DEAL_ANALYZER_TEXT.downloadReport}
          title={DEAL_ANALYZER_TEXT.downloadReport}
        >
          <Download size={20} />
        </button>
      }
      actions={
        <ModalActions
          end={
            <>
              <ActionButton
                label={DEAL_ANALYZER_TEXT.close}
                onClick={onClose}
              />
              <ActionButton
                icon={Download}
                tone="primary"
                label={DEAL_ANALYZER_TEXT.downloadPdf}
                onClick={onDownload}
              />
            </>
          }
        />
      }
    >
      {previewImage && (
        <div className="pdf-report-preview-body">
          <img
            src={previewImage}
            alt={DEAL_ANALYZER_TEXT.reportPreview}
            className="pdf-report-preview-image"
          />
        </div>
      )}
    </Modal>
  );
}
