import { PhoneForwarded } from "lucide-react";
import { buildDialQueue } from "./dialerQueue";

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
          ? "None of the selected leads has a phone number that can be dialed."
          : "Every lead in this list has been called (or has no number to dial).",
      );
      return;
    }
    const left = [
      noPhone && `${noPhone} with no valid phone number`,
      doNotCall && `${doNotCall} marked Do Not Call`,
    ].filter(Boolean);
    const lines = [
      `Call ${queue.length} ${selectedLeads.length ? "selected" : "uncalled"} lead${queue.length === 1 ? "" : "s"}, one after another. You talk through this computer's microphone (a headset works best).`,
      "After each call, pick how it went; it's added to the lead's notes. A lead's numbers are called one by one until you talk to someone, then the next lead is dialed. Unanswered calls are logged as \"No answer\".",
      left.length ? `Left out: ${left.join(", ")}.` : "",
    ].filter(Boolean);
    if (window.confirm(`${lines.join("\n\n")}\n\nStart dialing?`))
      onStart(queue);
  }

  return (
    <button
      type="button"
      className="leads-ai-call-btn"
      onClick={handleClick}
      title="Call these leads one after another, through this computer"
    >
      <PhoneForwarded size={13} />
      {selectedLeads.length
        ? `Power dial selected (${queue.length})`
        : `Power dial (${queue.length})`}
    </button>
  );
}
