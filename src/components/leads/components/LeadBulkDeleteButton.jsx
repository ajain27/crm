import { Trash2, X } from "lucide-react";
import { LEADS_TEXT } from "../../../constants/strings";

// "Delete (N)" for a lead list's selected rows, and Cancel to unselect
// them. Hidden until something is selected. `onDelete` resolves true when the leads were deleted, which
// clears the selection.
export default function LeadBulkDeleteButton({
  selectedLeads,
  listState,
  onDelete,
}) {
  if (selectedLeads.length === 0) return null;

  async function handleClick() {
    if (await onDelete(selectedLeads)) listState.clearSelection();
  }

  return (
    <>
      <button
        type="button"
        className="leads-bulk-delete-btn"
        onClick={handleClick}
      >
        <Trash2 size={13} />
        {LEADS_TEXT.delete2}
        {selectedLeads.length})
      </button>
      <button
        type="button"
        className="leads-cancel-btn"
        onClick={listState.clearSelection}
      >
        <X size={13} />
        {LEADS_TEXT.cancel}
      </button>
    </>
  );
}
