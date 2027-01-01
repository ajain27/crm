import { useState } from "react";
import Modal from "../../modal/Modal";
import ModalActions, { ActionButton } from "../../elements/ModalActions";
import { LEADS_TEXT } from "../../../constants/strings";

const MAX_NAME_LENGTH = 60;

// Names a County Records list — when importing a new one ("Save list") or
// renaming the current one. Names must be unique (ignoring case) so tabs
// can't be confused. Mount it only while open, so it starts from
// `initialName` without an empty first render.
export default function ListNameModal({
  title,
  initialName = "",
  takenNames = [],
  submitLabel,
  saving = false,
  detail,
  onSubmit,
  onClose,
}) {
  const [name, setName] = useState(initialName);

  const trimmed = name.trim().replace(/\s+/g, " ");
  const taken = takenNames.some(
    (n) => n.toLowerCase() === trimmed.toLowerCase(),
  );
  const error = !trimmed
    ? LEADS_TEXT.enterANameForThisList
    : taken
      ? LEADS_TEXT.youAlreadyHaveAListWith
      : "";

  function handleSubmit(e) {
    e?.preventDefault();
    if (!error && !saving) onSubmit(trimmed);
  }

  return (
    <Modal
      isOpen
      onClose={saving ? () => {} : onClose}
      title={title}
      style={{
        width: "min(440px, 95vw)",
        maxWidth: "min(440px, 95vw)",
        height: "auto",
      }}
      actions={
        <ModalActions
          end={
            <>
              <ActionButton
                label={LEADS_TEXT.cancel}
                onClick={onClose}
                disabled={saving}
              />
              <ActionButton
                busy={saving}
                label={saving ? LEADS_TEXT.saving : submitLabel}
                tone="primary"
                onClick={handleSubmit}
                disabled={!!error || saving}
              />
            </>
          }
        />
      }
    >
      <form className="county-list-name-form" onSubmit={handleSubmit}>
        <label className="field">
          <span>{LEADS_TEXT.listName}</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={MAX_NAME_LENGTH}
            placeholder={LEADS_TEXT.eG2026Delinquent}
            aria-label={LEADS_TEXT.listName}
            autoFocus
            disabled={saving}
          />
          {name && error && <span className="field-error">{error}</span>}
        </label>
        {detail && <p className="county-list-name-detail">{detail}</p>}
      </form>
    </Modal>
  );
}
