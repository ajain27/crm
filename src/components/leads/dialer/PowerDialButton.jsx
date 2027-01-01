import { PhoneForwarded } from "lucide-react";
import { buildDialQueue } from "./dialerQueue";
import { LEADS_TEXT } from "../../../constants/strings";

// "Power dial (N)": the selected leads, or with none selected, every lead
// in the list (as filtered) that hasn't been called yet.
export default function PowerDialButton({
  selectedLeads,
  uncalledLeads,
  onStart,
}) {
  const source = selectedLeads.length ? selectedLeads : uncalledLeads;
  const { queue, noPhone, doNotCall } = buildDialQueue(source);

  function handleClick() {
    if (!queue.length) {
      alert(
        selectedLeads.length
          ? LEADS_TEXT.noneOfTheSelectedLeadsHas
          : LEADS_TEXT.everyLeadInThisListHas,
      );
      return;
    }
    const left = [
      noPhone && `${noPhone} with no valid phone number`,
      doNotCall && `${doNotCall} marked Do Not Call`,
    ].filter(Boolean);
    const lines = [
      LEADS_TEXT.callLeadOneAfterAnotherYou(
        queue.length,
        selectedLeads.length ? "selected" : "uncalled",
        queue.length === 1 ? "" : "s",
      ),
      LEADS_TEXT.afterEachCallPickHowIt,
      left.length ? LEADS_TEXT.leftOut(left.join(", ")) : "",
    ].filter(Boolean);
    if (window.confirm(LEADS_TEXT.startDialing(lines.join("\n\n"))))
      onStart(queue);
  }

  return (
    <button
      type="button"
      className="leads-ai-call-btn"
      onClick={handleClick}
      title={LEADS_TEXT.callTheseLeadsOneAfterAnother}
    >
      <PhoneForwarded size={13} />
      {selectedLeads.length
        ? LEADS_TEXT.powerDialSelected(queue.length)
        : LEADS_TEXT.powerDial(queue.length)}
    </button>
  );
}
