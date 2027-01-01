import { Plus } from "lucide-react";
import { LEADS_TEXT } from "../../../constants/strings";

// "Add a lead" in a lead list's toolbar; opens that tab's add-lead window.
// It starts the toolbar's action buttons, which sit at its right end.
export default function AddLeadButton({ onClick }) {
  return (
    <button type="button" className="leads-export-btn" onClick={onClick}>
      <Plus size={13} />
      {LEADS_TEXT.addALead}
    </button>
  );
}
