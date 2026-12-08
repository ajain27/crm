import { useEffect, useState } from "react";
import {
  Ban,
  Bot,
  CheckCircle2,
  PhoneCall,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { ActionButton } from "../../elements/ModalActions";
import {
  addToDoNotCall,
  recordConsent,
  revokeConsent,
  subscribeConsent,
  subscribeDoNotCall,
  subscribeLead,
  subscribeLeadCalls,
} from "../../../firebase/voiceAgentStore";
import { startAiCall } from "../../../services/voiceAgentService";
import { CallItem, ScoreBadge } from "../../voiceAgent/voiceUi";
import { activeConsent, toE164 } from "../../../utils/voiceShared";

const CONSENT_SOURCES = [
  ["website_form", "Website form (AI-call consent language)"],
  ["inbound_call", "Seller called us / asked for a call back"],
  ["written", "Signed written consent"],
  ["verbal_recorded", "Recorded verbal consent"],
  ["other", "Other"],
];

const today = () => new Date().toISOString().slice(0, 10);

function Facts({ lead }) {
  const ai = lead.aiVoice || {};
  const p = ai.property || {};
  const rows = [
    ["Property type", p.propertyType],
    [
      "Beds / baths",
      p.bedrooms != null || p.bathrooms != null
        ? `${p.bedrooms ?? "?"} / ${p.bathrooms ?? "?"}`
        : "",
    ],
    ["Sq ft", p.squareFeet?.toLocaleString?.()],
    ["Year built", p.yearBuilt],
    ["Condition", p.condition],
    ["Repairs", (p.repairsNeeded || []).join(", ")],
    ["Occupancy", p.occupancy],
    ["Timeline", p.sellingTimeline],
    ["Motivation", p.motivation],
    [
      "Mortgage balance",
      p.mortgageBalance ? `$${Number(p.mortgageBalance).toLocaleString()}` : "",
    ],
    ["Ownership", ai.ownershipStatus],
    [
      "Decision maker",
      ai.decisionMaker == null ? "" : ai.decisionMaker ? "Yes" : "No",
    ],
    ["Alternate phone", ai.alternatePhone],
  ].filter(([, v]) => v !== undefined && v !== null && v !== "");
  if (!rows.length) return null;
  return (
    <dl className="va-facts">
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

// The AI voice agent on a lead: its score, Do Not Call and consent status,
// the "Call with AI" button (the server decides whether the call is allowed),
// what the agent learned, and every AI call with summary and transcript.
export default function LeadAiCallPanel({ lead: openedLead, currentUserId }) {
  const [liveLead, setLiveLead] = useState(null);
  const lead = liveLead?.id === openedLead?.id ? liveLead : openedLead;
  const [calls, setCalls] = useState([]);
  const [consents, setConsents] = useState([]);
  const [dnc, setDnc] = useState(null);
  const [calling, setCalling] = useState(false);
  const [message, setMessage] = useState(null);
  const [consentOpen, setConsentOpen] = useState(false);
  const [form, setForm] = useState({
    consentSource: "website_form",
    consentDate: today(),
    aiVoiceConsent: true,
    recordingConsent: true,
    telemarketingConsent: false,
    evidence: "",
  });

  const phone = toE164(lead?.phone);
  useEffect(
    () =>
      openedLead?.id ? subscribeLead(openedLead.id, setLiveLead) : undefined,
    [openedLead?.id],
  );
  useEffect(
    () => (lead?.id ? subscribeLeadCalls(lead.id, setCalls) : undefined),
    [lead?.id],
  );
  useEffect(() => subscribeConsent(phone, setConsents), [phone]);
  useEffect(() => subscribeDoNotCall(phone, setDnc), [phone]);

  if (!lead?.id) return null;
  const ai = lead.aiVoice || {};
  const consent = activeConsent(consents);
  const isDnc = Boolean(lead.doNotCall || dnc);

  async function handleCall() {
    if (!window.confirm(`Alex (AI) will call ${lead.phone} now. Continue?`))
      return;
    setCalling(true);
    setMessage(null);
    try {
      await startAiCall({ leadId: lead.id, userId: currentUserId });
      setMessage({
        ok: true,
        text: "Calling… the result appears here when the call ends.",
      });
    } catch (err) {
      setMessage({ ok: false, text: err.message, reasons: err.reasons });
    } finally {
      setCalling(false);
    }
  }

  async function handleSaveConsent() {
    try {
      await recordConsent({
        lead,
        userId: currentUserId,
        consentSource: form.consentSource,
        consentTimestamp: new Date(
          `${form.consentDate}T12:00:00`,
        ).toISOString(),
        aiVoiceConsent: form.aiVoiceConsent,
        recordingConsent: form.recordingConsent,
        telemarketingConsent: form.telemarketingConsent,
        evidence: form.evidence.trim(),
      });
      setConsentOpen(false);
    } catch (err) {
      setMessage({ ok: false, text: err.message });
    }
  }

  async function handleDnc() {
    if (
      !window.confirm(
        `Add ${lead.phone} to Do Not Call? This can't be undone from the CRM.`,
      )
    )
      return;
    try {
      await addToDoNotCall(lead, currentUserId);
    } catch (err) {
      setMessage({ ok: false, text: err.message });
    }
  }

  return (
    <div className="ldm-section va-panel">
      <div className="ldm-section-label">
        <Bot size={12} style={{ verticalAlign: "-2px" }} /> AI Voice Agent
      </div>

      <div className="va-row">
        <ScoreBadge score={ai.leadScore} temperature={ai.leadTemperature} />
        {isDnc ? (
          <span className="va-status va-status--bad">
            <Ban size={14} /> Do Not Call
          </span>
        ) : consent ? (
          <span className="va-status va-status--ok">
            <ShieldCheck size={14} /> AI-call consent on file (
            {consent.consentSource},{" "}
            {String(consent.consentTimestamp).slice(0, 10)})
            <button
              type="button"
              className="va-link"
              onClick={() => revokeConsent(consent.id, currentUserId)}
            >
              Revoke
            </button>
          </span>
        ) : (
          <span className="va-status va-status--bad">
            <ShieldAlert size={14} /> No AI-call consent recorded
          </span>
        )}
      </div>

      {ai.qualificationSummary && (
        <p className="va-call-summary">{ai.qualificationSummary}</p>
      )}

      <div className="va-row">
        <ActionButton
          busy={calling}
          icon={PhoneCall}
          label={calling ? "Starting call…" : "Call with AI"}
          tone="primary"
          onClick={handleCall}
          disabled={calling || isDnc || !phone}
          title={
            !phone
              ? "Add a valid phone number first"
              : isDnc
                ? "On the Do Not Call list"
                : ""
          }
        />
        {!isDnc && phone && (
          <ActionButton
            icon={CheckCircle2}
            label={consentOpen ? "Close consent form" : "Record consent"}
            onClick={() => setConsentOpen((v) => !v)}
          />
        )}
        {!isDnc && phone && (
          <ActionButton
            icon={Ban}
            label="Add to Do Not Call"
            tone="danger"
            onClick={handleDnc}
          />
        )}
      </div>

      {message && (
        <div>
          <p
            className={message.ok ? "va-status va-status--ok" : "va-error-text"}
          >
            {message.text}
          </p>
          {message.reasons?.length > 0 && (
            <ul className="va-reasons">
              {message.reasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {consentOpen && (
        <div className="va-consent-form">
          <label>
            How consent was given
            <select
              className="ldm-input"
              value={form.consentSource}
              onChange={(e) =>
                setForm({ ...form, consentSource: e.target.value })
              }
            >
              {CONSENT_SOURCES.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </label>
          <label>
            Date given
            <input
              type="date"
              className="ldm-input"
              max={today()}
              value={form.consentDate}
              onChange={(e) =>
                setForm({ ...form, consentDate: e.target.value })
              }
            />
          </label>
          <label className="va-wide">
            Evidence (form submission ID, recording, document…)
            <input
              className="ldm-input"
              value={form.evidence}
              onChange={(e) => setForm({ ...form, evidence: e.target.value })}
              placeholder="e.g. WordPress lead #1234, checkbox text v2"
            />
          </label>
          <label className="va-check">
            <input
              type="checkbox"
              checked={form.aiVoiceConsent}
              onChange={(e) =>
                setForm({ ...form, aiVoiceConsent: e.target.checked })
              }
            />
            AI / artificial-voice calls
          </label>
          <label className="va-check">
            <input
              type="checkbox"
              checked={form.recordingConsent}
              onChange={(e) =>
                setForm({ ...form, recordingConsent: e.target.checked })
              }
            />
            Call recording
          </label>
          <label className="va-check">
            <input
              type="checkbox"
              checked={form.telemarketingConsent}
              onChange={(e) =>
                setForm({ ...form, telemarketingConsent: e.target.checked })
              }
            />
            Written telemarketing consent
          </label>
          <div className="va-wide va-row">
            <ActionButton
              label="Save consent"
              tone="primary"
              onClick={handleSaveConsent}
              disabled={!form.evidence.trim()}
            />
            <span className="va-muted va-small">
              Only record consent the seller actually gave, with proof you can
              produce.
            </span>
          </div>
        </div>
      )}

      <Facts lead={lead} />

      {ai.conflicts?.length > 0 && (
        <div>
          <div className="va-muted va-small">
            The seller said something different from what's saved (your values
            were kept):
          </div>
          <ul className="va-conflicts">
            {ai.conflicts.slice(-5).map((c, i) => (
              <li key={`${c.field}-${i}`}>
                {c.field}: saved “{String(c.crmValue)}”, seller said “
                {String(c.aiValue)}”
              </li>
            ))}
          </ul>
        </div>
      )}

      {calls.length > 0 ? (
        <ul className="va-calls">
          {calls.map((c) => (
            <CallItem key={c.id} call={c} />
          ))}
        </ul>
      ) : (
        <p className="va-empty">No AI calls yet.</p>
      )}
    </div>
  );
}
