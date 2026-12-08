import { useEffect, useMemo, useState } from "react";
import {
  CalendarClock,
  Check,
  ListTodo,
  PhoneForwarded,
  Sparkles,
  X,
} from "lucide-react";
import {
  setAppointmentStatus,
  setHumanAvailable,
  setTaskStatus,
  subscribeAgentStatus,
  subscribeAppointments,
  subscribeFollowupTasks,
  subscribeUserCalls,
} from "../../firebase/voiceAgentStore";
import { fetchVoiceStatus } from "../../services/voiceAgentService";
import { ActionButton } from "../elements/ModalActions";
import { CallItem, ScoreBadge, formatWhen } from "./voiceUi";
import AiCallQueueBar from "./AiCallQueueBar";
import "./VoiceAgent.css";

const TASK_LABELS = {
  acquisitions_callback: "Callback",
  seller_followup: "Follow-up",
  review_ai_call: "Review call",
};

const sellerOf = (lead) =>
  [lead?.firstName, lead?.lastName].filter(Boolean).join(" ") ||
  lead?.sellerName ||
  "Unknown seller";

// The AI voice agent's dashboard: how many calls, who qualified, what the
// team needs to do next, booked appointments and the latest calls.
export default function AiCalls({ currentUser, leads = [] }) {
  const userId = currentUser?.id;
  const [calls, setCalls] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [agentStatus, setAgentStatus] = useState({});
  const [config, setConfig] = useState(null);
  const [configError, setConfigError] = useState("");

  useEffect(
    () => (userId ? subscribeUserCalls(userId, setCalls) : undefined),
    [userId],
  );
  useEffect(
    () => (userId ? subscribeFollowupTasks(userId, setTasks) : undefined),
    [userId],
  );
  useEffect(
    () => (userId ? subscribeAppointments(userId, setAppointments) : undefined),
    [userId],
  );
  useEffect(
    () => (userId ? subscribeAgentStatus(userId, setAgentStatus) : undefined),
    [userId],
  );
  useEffect(() => {
    fetchVoiceStatus()
      .then(setConfig)
      .catch((err) => setConfigError(err.message));
  }, []);

  const leadById = useMemo(() => new Map(leads.map((l) => [l.id, l])), [leads]);

  const scored = useMemo(
    () =>
      leads
        .filter((l) => l.aiVoice?.leadScore != null)
        .sort((a, b) =>
          String(b.aiVoice.scoredAt || "").localeCompare(
            String(a.aiVoice.scoredAt || ""),
          ),
        ),
    [leads],
  );
  const pendingTasks = tasks
    .filter((t) => t.status === "pending")
    .sort((a, b) => {
      const rank = { urgent: 0, high: 1, normal: 2 };
      return (
        (rank[a.priority] ?? 2) - (rank[b.priority] ?? 2) ||
        String(a.dueAt).localeCompare(String(b.dueAt))
      );
    });
  const now = new Date().toISOString();
  const upcoming = appointments
    .filter(
      (a) =>
        a.type === "appointment" &&
        a.status === "confirmed" &&
        a.startAt >= now,
    )
    .sort((a, b) => a.startAt.localeCompare(b.startAt));

  const stats = [
    ["Total calls", calls.length],
    [
      "Qualified leads",
      scored.filter((l) => ["hot", "warm"].includes(l.aiVoice.leadTemperature))
        .length,
    ],
    [
      "Hot leads",
      scored.filter((l) => l.aiVoice.leadTemperature === "hot").length,
    ],
    [
      "Callbacks needed",
      pendingTasks.filter((t) => t.taskType === "acquisitions_callback").length,
    ],
  ];

  return (
    <div className="va-page">
      <AiCallQueueBar currentUser={currentUser} leads={leads} />
      <section className="panel va-card" data-reveal="left">
        <div className="va-row" style={{ justifyContent: "space-between" }}>
          <div className="va-row">
            {config ? (
              <>
                <span
                  className={`va-status ${config.configured ? "va-status--ok" : "va-status--bad"}`}
                >
                  {config.configured
                    ? "Agent connected"
                    : "Agent not configured — see VOICE_AGENT_SETUP.md"}
                </span>
                <span className="va-chip">
                  Outbound {config.outboundEnabled ? "ON" : "OFF"}
                </span>
                <span className="va-muted va-small">
                  Calls allowed {config.callHours} seller time
                </span>
              </>
            ) : (
              <span className="va-muted va-small">
                {configError || "Checking agent…"}
              </span>
            )}
          </div>
          <label
            className="va-toggle"
            title={
              config && !config.transferConfigured
                ? "Set ACQUISITIONS_TRANSFER_NUMBER to enable transfers"
                : ""
            }
          >
            <input
              type="checkbox"
              checked={Boolean(agentStatus.humanAvailable)}
              disabled={config && !config.transferConfigured}
              onChange={(e) => setHumanAvailable(userId, e.target.checked)}
            />
            <PhoneForwarded size={15} /> I'm available for live transfers
          </label>
        </div>
      </section>

      <div className="va-stats">
        {stats.map(([label, value]) => (
          <div key={label} className="panel va-stat" data-reveal="zoom">
            <span className="va-stat-value">{value}</span>
            <span className="va-stat-label">{label}</span>
          </div>
        ))}
      </div>

      <div className="va-columns">
        <section className="panel va-card" data-reveal="left">
          <h2>
            <ListTodo size={16} style={{ verticalAlign: "-3px" }} /> To do
          </h2>
          {pendingTasks.length ? (
            <ul className="va-list">
              {pendingTasks.map((t) => {
                const lead = leadById.get(t.leadId);
                return (
                  <li key={t.id}>
                    <div className="va-list-main">
                      <strong>
                        <span className={`va-priority--${t.priority}`}>
                          {TASK_LABELS[t.taskType] || t.taskType}
                        </span>
                        {" · "}
                        {t.sellerName || sellerOf(lead)}
                      </strong>
                      <span>
                        {t.phone || lead?.phone} ·{" "}
                        {t.address || lead?.address || "No address yet"}
                      </span>
                      <span>
                        {t.reason}
                        {t.preferredCallbackTime
                          ? ` · prefers ${t.preferredCallbackTime}`
                          : ""}{" "}
                        · due {formatWhen(t.dueAt)}
                      </span>
                    </div>
                    <ActionButton
                      icon={Check}
                      label="Done"
                      onClick={() => setTaskStatus(t.id, "done", userId)}
                    />
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="va-empty">Nothing waiting.</p>
          )}
        </section>

        <section className="panel va-card" data-reveal="left">
          <h2>
            <CalendarClock size={16} style={{ verticalAlign: "-3px" }} />{" "}
            Upcoming appointments
          </h2>
          {upcoming.length ? (
            <ul className="va-list">
              {upcoming.map((a) => (
                <li key={a.id}>
                  <div className="va-list-main">
                    <strong>
                      {formatWhen(a.startAt)} ·{" "}
                      {a.sellerName || sellerOf(leadById.get(a.leadId))}
                    </strong>
                    <span>
                      {a.phone} · {a.address}
                    </span>
                  </div>
                  <ActionButton
                    icon={X}
                    label="Cancel"
                    tone="danger"
                    onClick={() =>
                      window.confirm("Cancel this appointment?") &&
                      setAppointmentStatus(a.id, "cancelled", userId)
                    }
                  />
                </li>
              ))}
            </ul>
          ) : (
            <p className="va-empty">No appointments booked.</p>
          )}
        </section>
      </div>

      <section className="panel va-card" data-reveal="left">
        <h2>
          <Sparkles size={16} style={{ verticalAlign: "-3px" }} /> AI-qualified
          sellers
        </h2>
        {scored.length ? (
          <ul className="va-list">
            {scored.slice(0, 25).map((l) => (
              <li key={l.id}>
                <div className="va-list-main">
                  <strong>{sellerOf(l)}</strong>
                  <span>{l.address || l.phone}</span>
                  {l.aiVoice.qualificationSummary && (
                    <span>{l.aiVoice.qualificationSummary}</span>
                  )}
                </div>
                <ScoreBadge
                  score={l.aiVoice.leadScore}
                  temperature={l.aiVoice.leadTemperature}
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className="va-empty">No sellers scored yet.</p>
        )}
      </section>

      <section className="panel va-card" data-reveal="left">
        <h2>Recent calls</h2>
        {calls.length ? (
          <ul className="va-calls">
            {calls.slice(0, 30).map((c) => {
              const lead = leadById.get(c.propertyId || c.leadId);
              return (
                <CallItem
                  key={c.id}
                  call={c}
                  title={
                    lead
                      ? `${sellerOf(lead)} · ${lead.address || ""}`
                      : c.customerPhone
                  }
                />
              );
            })}
          </ul>
        ) : (
          <p className="va-empty">No AI calls yet.</p>
        )}
      </section>
    </div>
  );
}
