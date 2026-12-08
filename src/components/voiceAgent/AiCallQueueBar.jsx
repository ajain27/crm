import { useEffect, useState } from "react";
import {
  Bot,
  ChevronDown,
  ChevronRight,
  Pause,
  Play,
  Square,
  X,
} from "lucide-react";
import { subscribeLatestQueue } from "../../firebase/voiceAgentStore";
import {
  checkAiQueue,
  resumeAiQueue,
  stopAiQueue,
} from "../../services/voiceAgentService";
import { ActionButton } from "../elements/ModalActions";
import "./VoiceAgent.css";

const ITEM_LABELS = {
  pending: "Waiting",
  calling: "On the call",
  answered: "Answered",
  voicemail: "Voicemail",
  no_answer: "No answer",
  skipped: "Skipped",
  failed: "Failed",
};

const CHECK_EVERY_MS = 2 * 60 * 1000;
const SHOW_FINISHED_FOR_MS = 30 * 60 * 1000;

const sellerOf = (lead) =>
  [lead?.firstName, lead?.lastName].filter(Boolean).join(" ") ||
  lead?.sellerName ||
  lead?.phone ||
  "Lead";

// The user's AI call queue: who's being called, progress, results per lead,
// and Stop / Resume. Shown on the Leads and AI Calls pages.
export default function AiCallQueueBar({ currentUser, leads = [] }) {
  const userId = currentUser?.id;
  const [queue, setQueue] = useState(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dismissedId, setDismissedId] = useState(null);

  useEffect(
    () => (userId ? subscribeLatestQueue(userId, setQueue) : undefined),
    [userId],
  );

  // Backstop for a call whose end was never reported: every couple of
  // minutes the server checks, and moves on only if that call is stale.
  const running = queue?.status === "running";
  const queueId = queue?.id;
  useEffect(() => {
    if (!running || !queueId) return undefined;
    const t = setInterval(
      () => checkAiQueue({ userId, queueId }).catch(() => {}),
      CHECK_EVERY_MS,
    );
    return () => clearInterval(t);
  }, [running, queueId, userId]);

  if (!queue || queue.id === dismissedId) return null;
  const finished = ["completed", "stopped"].includes(queue.status);
  if (
    finished &&
    Date.now() - Date.parse(queue.updatedAt) > SHOW_FINISHED_FOR_MS
  )
    return null;

  const byId = new Map(leads.map((l) => [l.id, l]));
  const items = queue.leadIds.map((id) => ({
    id,
    lead: byId.get(id),
    ...(queue.items?.[id] || { status: "pending" }),
  }));
  const done = items.filter(
    (i) => !["pending", "calling"].includes(i.status),
  ).length;
  const count = (s) => items.filter((i) => i.status === s).length;
  const current = queue.currentLeadId ? byId.get(queue.currentLeadId) : null;

  async function act(fn) {
    setBusy(true);
    setError("");
    try {
      await fn({ userId, queueId: queue.id });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  let headline;
  if (queue.status === "running") {
    headline = current
      ? `Calling ${sellerOf(current)}${current.address ? ` · ${current.address}` : ""}`
      : "Dialing the next lead…";
  } else if (queue.status === "paused") headline = "Paused";
  else if (queue.status === "stopped")
    headline = queue.currentCallRef
      ? "Stopped — the current call will finish"
      : "Stopped";
  else headline = "All calls done";

  return (
    <section className="panel va-queue" aria-live="polite">
      <div className="va-queue-head">
        <Bot
          size={18}
          className={queue.status === "running" ? "va-pulse" : ""}
        />
        <div className="va-queue-title">
          <strong>
            AI calling · {done} of {items.length}
          </strong>
          <span>{headline}</span>
        </div>
        <div className="va-row">
          {queue.status === "running" && (
            <ActionButton
              icon={Square}
              label="Stop"
              tone="danger"
              disabled={busy}
              onClick={() => act(stopAiQueue)}
            />
          )}
          {queue.status === "paused" && (
            <>
              <ActionButton
                icon={Play}
                label="Resume"
                tone="primary"
                disabled={busy}
                onClick={() => act(resumeAiQueue)}
              />
              <ActionButton
                icon={Square}
                label="Stop"
                disabled={busy}
                onClick={() => act(stopAiQueue)}
              />
            </>
          )}
          {finished && (
            <ActionButton
              icon={X}
              label="Close"
              onClick={() => setDismissedId(queue.id)}
            />
          )}
        </div>
      </div>

      <div
        className="va-progress"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={items.length}
        aria-valuenow={done}
      >
        <div
          style={{
            width: `${items.length ? (done / items.length) * 100 : 0}%`,
          }}
        />
      </div>

      {queue.status === "paused" && queue.pauseReason && (
        <p className="va-error-text">
          <Pause size={12} style={{ verticalAlign: "-1px" }} />{" "}
          {queue.pauseReason}
        </p>
      )}
      {error && <p className="va-error-text">{error}</p>}

      <div className="va-row va-small">
        <span className="va-chip">Answered {count("answered")}</span>
        <span className="va-chip">Voicemail {count("voicemail")}</span>
        <span className="va-chip">No answer {count("no_answer")}</span>
        <span className="va-chip">
          Skipped {count("skipped") + count("failed")}
        </span>
        <button
          type="button"
          className="va-link"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
          {open ? "Hide leads" : "Show leads"}
        </button>
      </div>

      {open && (
        <ul className="va-list">
          {items.map((i) => (
            <li key={i.id}>
              <div className="va-list-main">
                <strong>{sellerOf(i.lead)}</strong>
                <span>{i.lead?.address || i.lead?.phone || ""}</span>
                {i.reason && <span>{i.reason}</span>}
              </div>
              <span
                className={`va-chip${i.status === "calling" ? " va-chip--live" : ["skipped", "failed"].includes(i.status) ? " va-chip--bad" : ""}`}
              >
                {ITEM_LABELS[i.status] || i.status}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
