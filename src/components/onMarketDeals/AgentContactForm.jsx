import { useState } from "react";
import { Pencil, Plus, X } from "lucide-react";
import { ActionButton } from "../elements/ModalActions";
import { trimFieldOnBlur } from "../../utils/utils";
import { hasAgentDetails, readAgentForm } from "./agentContact";
import { ON_MARKET_DEALS_TEXT } from "../../constants/strings";

// Adds the agent's phone numbers and email when the listing's page doesn't
// give them, or changes what was added. `agent`: what was typed before;
// `askName`: the page doesn't name the agent; `save(agent)` keeps it.
export default function AgentContactForm({ agent, askName, save }) {
  const [form, setForm] = useState(null); // null = closed
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const added = hasAgentDetails(agent);

  if (!form) {
    return (
      <ActionButton
        className="omd-agent-open"
        icon={added ? Pencil : Plus}
        label={
          added
            ? ON_MARKET_DEALS_TEXT.editAgentDetails
            : ON_MARKET_DEALS_TEXT.addAgentDetails
        }
        onClick={() => {
          setError("");
          setForm({
            name: agent?.name || "",
            phones: agent?.phones?.length ? agent.phones : [""],
            email: agent?.email || "",
          });
        }}
      />
    );
  }

  const set = (patch) => setForm((prev) => ({ ...prev, ...patch }));
  const setPhone = (index, value) =>
    setForm((prev) => ({
      ...prev,
      phones: prev.phones.map((p, i) => (i === index ? value : p)),
    }));
  const field = (onValue) => {
    const onChange = (e) => onValue(e.target.value);
    return { onChange, onBlur: trimFieldOnBlur(onChange) };
  };

  async function handleSubmit(e) {
    e.preventDefault();
    const read = readAgentForm(form);
    setError(read.error || "");
    if (read.error) return;
    setSaving(true);
    try {
      await save(read.agent);
      setForm(null);
    } catch (err) {
      console.error("Couldn't save the agent's details", err);
      setError(ON_MARKET_DEALS_TEXT.couldntSaveAgentDetails);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="omd-agent-form" onSubmit={handleSubmit} noValidate>
      {askName && (
        <label className="omd-notes-field">
          <span>{ON_MARKET_DEALS_TEXT.agentName}</span>
          <input
            type="text"
            value={form.name}
            {...field((name) => set({ name }))}
          />
        </label>
      )}
      {form.phones.map((phone, i) => (
        <div key={i} className="omd-agent-phone">
          <label className="omd-notes-field">
            <span>{ON_MARKET_DEALS_TEXT.agentPhone(i + 1)}</span>
            <input
              type="tel"
              value={phone}
              placeholder="(313) 555-0100"
              {...field((value) => setPhone(i, value))}
            />
          </label>
          {form.phones.length > 1 && (
            <ActionButton
              icon={X}
              aria-label={ON_MARKET_DEALS_TEXT.removeAgentPhone(i + 1)}
              onClick={() =>
                set({ phones: form.phones.filter((_, j) => j !== i) })
              }
            />
          )}
        </div>
      ))}
      <ActionButton
        className="omd-agent-open"
        icon={Plus}
        label={ON_MARKET_DEALS_TEXT.addAnotherNumber}
        onClick={() => set({ phones: [...form.phones, ""] })}
      />
      <label className="omd-notes-field">
        <span>{ON_MARKET_DEALS_TEXT.agentEmail}</span>
        <input
          type="email"
          value={form.email}
          {...field((email) => set({ email }))}
        />
      </label>
      {error && (
        <span className="omd-over omd-notes-problem" role="alert">
          {error}
        </span>
      )}
      <div className="omd-contact-actions">
        <ActionButton
          type="submit"
          tone="primary"
          label={ON_MARKET_DEALS_TEXT.saveAgentDetails}
          busy={saving}
          disabled={saving}
        />
        <ActionButton
          label={ON_MARKET_DEALS_TEXT.cancelAgentDetails}
          disabled={saving}
          onClick={() => setForm(null)}
        />
      </div>
    </form>
  );
}
