import { useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  PhoneIncoming,
  PhoneOutgoing,
} from "lucide-react";
import "./VoiceAgent.css";

export const OUTCOME_LABELS = {
  qualified: "Qualified",
  followup_scheduled: "Follow-up scheduled",
  appointment_booked: "Appointment booked",
  callback_requested: "Callback requested",
  not_interested: "Not interested",
  do_not_call: "Do Not Call",
  wrong_number: "Wrong number",
  voicemail: "Voicemail",
  no_conversation: "No conversation",
  other: "Other",
};

const STATUS_LABELS = {
  initiating: "Dialing…",
  ringing: "Ringing…",
  in_progress: "In progress",
  completed: "Completed",
  failed: "Failed",
};

export function ScoreBadge({ score, temperature }) {
  if (score == null || !temperature) return null;
  return (
    <span className={`va-score va-score--${temperature}`}>
      {score}/100 <strong>{String(temperature).toUpperCase()}</strong>
    </span>
  );
}

export function formatWhen(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatDuration(secs) {
  if (secs == null) return "";
  const m = Math.floor(secs / 60);
  const s = Math.round(secs % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

// One AI call: when, direction, outcome, score and summary; the transcript
// opens on click.
export function CallItem({ call, title }) {
  const [open, setOpen] = useState(false);
  const Icon = call.direction === "inbound" ? PhoneIncoming : PhoneOutgoing;
  const live = ["initiating", "ringing", "in_progress"].includes(call.status);
  return (
    <li className="va-call">
      <div className="va-call-head">
        <Icon size={14} aria-hidden="true" />
        <span className="va-call-when">
          {formatWhen(call.startedAt || call.createdAt)}
        </span>
        {title && <span className="va-call-title">{title}</span>}
        <span
          className={`va-chip${live ? " va-chip--live" : call.status === "failed" ? " va-chip--bad" : ""}`}
        >
          {call.status === "completed"
            ? OUTCOME_LABELS[call.outcome] || "Completed"
            : STATUS_LABELS[call.status] || call.status}
        </span>
        {call.durationSeconds != null && (
          <span className="va-muted">
            {formatDuration(call.durationSeconds)}
          </span>
        )}
        <ScoreBadge score={call.leadScore} temperature={call.leadTemperature} />
      </div>
      {call.failureReason && (
        <p className="va-error-text">{call.failureReason}</p>
      )}
      {call.callSummary && (
        <p className="va-call-summary">{call.callSummary}</p>
      )}
      {call.transcript && (
        <>
          <button
            type="button"
            className="va-link"
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
            {open ? "Hide transcript" : "Show transcript"}
          </button>
          {open && <pre className="va-transcript">{call.transcript}</pre>}
        </>
      )}
      {call.hasAudio && call.conversationId && (
        <p className="va-muted va-small">
          Recording: ElevenLabs → Agents → Call history, conversation{" "}
          {call.conversationId}
        </p>
      )}
    </li>
  );
}
