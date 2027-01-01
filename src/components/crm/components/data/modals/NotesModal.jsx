import Modal from "../../../../modal/Modal";
import ModalActions, { ActionButton } from "../../../../elements/ModalActions";
import { CRM_TEXT } from "../../../../../constants/strings";

function NotesModal({
  isOpen,
  onClose,
  selectedDeal,
  notesDraft,
  setNotesDraft,
  saveNotes,
}) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={CRM_TEXT.notesFor(selectedDeal?.address)}
      style={{ maxWidth: "500px" }}
      actions={
        <ModalActions
          end={
            <>
              <ActionButton label={CRM_TEXT.cancel} onClick={onClose} />
              <ActionButton
                label={CRM_TEXT.saveNotes}
                tone="primary"
                onClick={saveNotes}
              />
            </>
          }
        />
      }
    >
      <textarea
        value={notesDraft}
        onChange={(e) => setNotesDraft(e.target.value)}
        rows="6"
        placeholder={CRM_TEXT.addYourNotesHere}
      />
    </Modal>
  );
}

export default NotesModal;
