import { useState } from "react";
import { Bot } from "lucide-react";
import { toE164 } from "../../../utils/voiceShared";
import Spinner from "../../elements/Spinner";

// The leads to queue from a selection: one per phone number (a seller's
// several properties share a number, and they get one call), skipping
// leads without a valid number.
export function queueableLeads(selectedLeads) {
  const seen = new Set();
  const leads = [];
  let noPhone = 0;
  for (const lead of selectedLeads) {
    const phone = toE164(lead.phone);
    if (!phone) {
      noPhone += 1;
      continue;
    }
    if (seen.has(phone)) continue;
    seen.add(phone);
    leads.push(lead);
  }
  return { leads, noPhone };
}

// "Call with AI (N)" for a lead list's selected rows: one click starts a
// queue that calls them one after another.
export default function LeadAiQueueButton({
  selectedLeads,
  listState,
  onStart,
}) {
  const [starting, setStarting] = useState(false);
  if (!onStart || selectedLeads.length === 0) return null;
  const { leads, noPhone } = queueableLeads(selectedLeads);

  async function handleClick() {
    if (!leads.length) {
      alert("None of the selected leads has a valid phone number.");
      return;
    }
    const lines = [
      `Alex (AI) will call ${leads.length} lead${leads.length === 1 ? "" : "s"}, one at a time.`,
      "Voicemail or no answer → the next lead is called right away.",
      "If someone answers, the next call starts after that conversation ends.",
      noPhone
        ? `${noPhone} selected lead${noPhone === 1 ? " has" : "s have"} no valid phone and will be left out.`
        : "",
      "Leads without recorded consent, on Do Not Call, or outside calling hours are skipped automatically.",
    ].filter(Boolean);
    if (!window.confirm(`${lines.join("\n\n")}\n\nStart calling?`)) return;
    setStarting(true);
    try {
      if (await onStart(leads)) listState.clearSelection();
    } finally {
      setStarting(false);
    }
  }

  return (
    <button
      type="button"
      className="leads-ai-call-btn"
      onClick={handleClick}
      disabled={starting}
    >
      {starting ? (
        <Spinner size={13} decorative className="spinner--current" />
      ) : (
        <Bot size={13} />
      )}
      {starting ? "Starting…" : `Call with AI (${leads.length})`}
    </button>
  );
}
