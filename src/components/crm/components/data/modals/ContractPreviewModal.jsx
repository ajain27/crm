import { Trash2 } from "lucide-react";
import YweSpinner from "../../../../loader/YweSpinner";
import useMinLoading from "../../../../loader/useMinLoading";
import Modal from "../../../../modal/Modal";

function ContractPreviewModal({
  isOpen,
  onClose,
  selectedContractDeal,
  contractVersions,
  selectedContractVersion,
  setSelectedContractVersionId,
  isFetchingContract,
  selectedContractData,
  isImageContract,
  isPdfContract,
  handleDeleteContractVersion,
}) {
  const showLoading = useMinLoading(Boolean(isFetchingContract));
  const contractPreviewTitle = selectedContractDeal?.address
    ? `Contract for ${selectedContractDeal.address}`
    : "Contract Preview";

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={contractPreviewTitle}
      className="contract-preview-dialog"
    >
      <div className="contract-preview-modal">
        {contractVersions.length > 0 ? (
          <div className="contract-preview-sidebar">
            <div className="contract-version-list">
              {contractVersions.map((version) => (
                <div
                  key={version.id}
                  className={`contract-version-item ${
                    selectedContractVersion?.id === version.id ? "active" : ""
                  }`}
                  onClick={() => setSelectedContractVersionId(version.id)}
                >
                  <div className="contract-version-select">
                    <div className="contract-version-copy">
                      <strong>{version.name}</strong>
                      <span>
                        {version.uploadedAt
                          ? new Date(version.uploadedAt).toLocaleString()
                          : "Uploaded contract"}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="secondary-btn contract-version-delete"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteContractVersion(
                        selectedContractDeal,
                        version.id,
                      );
                    }}
                    aria-label={`Delete ${version.name}`}
                    title={`Delete ${version.name}`}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        <div className="contract-preview-content">
          {selectedContractVersion?.name ? (
            <div className="contract-preview-meta">
              {selectedContractVersion.name}
            </div>
          ) : null}

          {showLoading ? (
            <div className="contract-preview-fallback">
              <YweSpinner label="Loading contract…" />
            </div>
          ) : selectedContractData ? (
            isImageContract ? (
              <img
                key={selectedContractVersion.id}
                src={selectedContractData}
                alt={selectedContractVersion.name || "Contract preview"}
                className="contract-preview-image"
              />
            ) : isPdfContract ? (
              <iframe
                key={selectedContractVersion.id}
                title={selectedContractVersion.name || "Contract preview"}
                src={selectedContractData}
                className="contract-preview-frame"
              />
            ) : (
              <object
                key={selectedContractVersion.id}
                data={selectedContractData}
                type={
                  selectedContractVersion.type || "application/octet-stream"
                }
                className="contract-preview-frame"
              >
                <div className="contract-preview-fallback">
                  Preview is limited for this file type.
                </div>
              </object>
            )
          ) : (
            <div className="contract-preview-fallback">
              {contractVersions.length > 0
                ? "Contract data could not be loaded. Delete this version and re-upload the file."
                : "No contract file has been uploaded for this deal."}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

export default ContractPreviewModal;
