import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  ClipboardPaste,
  ExternalLink,
  Mail,
  Phone,
  Plus,
  Search,
  Send,
  Sparkles,
  Trash2,
  AlertTriangle,
} from "lucide-react";
import Modal from "../modal/Modal";
import Spinner from "../elements/Spinner";
import {
  CATEGORY_BY_ID,
  buildSkipTraceUrls,
  cleanViolationReason,
  formatUsPhone,
  parseSkipTraceText,
} from "../../utils/publicRecordsShared";
import { requestSkipTraceRecord } from "../../services/publicRecordsService";
import { formatMoney } from "./publicRecordsHelpers";

export default function SkipTraceModal({
  record,
  userId,
  isOpen,
  onClose,
  onSaveSkipTrace,
  onSendToLeads,
}) {
  const [ownerName, setOwnerName] = useState("");
  const [mailingAddress, setMailingAddress] = useState("");
  const [phones, setPhones] = useState([]);
  const [emails, setEmails] = useState([]);
  const [notes, setNotes] = useState("");
  const [pasteText, setPasteText] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newPhoneType, setNewPhoneType] = useState("Wireless");
  const [newEmail, setNewEmail] = useState("");

  const [runningAuto, setRunningAuto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusBanner, setStatusBanner] = useState(null);

  useEffect(() => {
    if (!record || !isOpen) return;
    const st = record.skipTrace || {};
    setOwnerName(st.ownerName || record.ownerName || "");
    setMailingAddress(st.mailingAddress || record.mailingAddress || "");
    setPhones(
      Array.isArray(st.phones)
        ? st.phones.map((p) =>
            typeof p === "string"
              ? { number: formatUsPhone(p), type: "Unknown", source: "Saved" }
              : {
                  number: formatUsPhone(p.number),
                  type: p.type || "Unknown",
                  source: p.source || "",
                },
          )
        : [],
    );
    setEmails(Array.isArray(st.emails) ? st.emails : []);
    setNotes(record.notes || "");
    setPasteText("");
    setNewPhone("");
    setNewEmail("");
    setStatusBanner(
      st.message
        ? {
            kind: st.status === "found" ? "success" : "info",
            text: st.message,
          }
        : null,
    );
  }, [record, isOpen]);

  const urls = useMemo(() => {
    if (!record) return {};
    return buildSkipTraceUrls({
      ownerName: ownerName || record.ownerName,
      street: record.street,
      address: record.address,
      city: record.city,
      state: record.state,
      zip: record.zip,
      sourceName: record.sourceName,
    });
  }, [record, ownerName]);

  if (!record) return null;

  function mergeParsedContacts(parsed, sourceLabel) {
    if (parsed.ownerName && !ownerName) {
      setOwnerName(parsed.ownerName);
    }
    if (parsed.mailingAddress && !mailingAddress) {
      setMailingAddress(parsed.mailingAddress);
    }
    if (parsed.phones.length > 0) {
      setPhones((prev) => {
        const seen = new Set(
          prev.map((p) => p.number.replace(/\D/g, "").slice(-10)),
        );
        const merged = [...prev];
        for (const p of parsed.phones) {
          const digits = String(p.number || "")
            .replace(/\D/g, "")
            .slice(-10);
          if (digits.length !== 10 || seen.has(digits)) continue;
          seen.add(digits);
          merged.push({
            number: formatUsPhone(digits),
            type: p.type || "Unknown",
            source: p.source || sourceLabel,
          });
        }
        return merged;
      });
    }
    if (parsed.emails.length > 0) {
      setEmails((prev) => Array.from(new Set([...prev, ...parsed.emails])));
    }
  }

  async function handleAutoSkipTrace() {
    setRunningAuto(true);
    setStatusBanner(null);
    try {
      const res = await requestSkipTraceRecord(
        {
          ...record,
          ownerName: ownerName || record.ownerName,
        },
        userId,
      );
      const st = res?.skipTrace;
      if (st) {
        // When re-tracing and fresh phones are found, replace the old list so
        // inaccurate numbers (e.g. old toll-free ads) are cleared out.
        if (Array.isArray(st.phones) && st.phones.length > 0) {
          setPhones(
            st.phones.slice(0, 5).map((p) => ({
              number: formatUsPhone(p.number),
              type: p.type || "Unknown",
              source: p.source || "CyberBackgroundChecks",
            })),
          );
        }
        if (Array.isArray(st.emails) && st.emails.length > 0) {
          setEmails(st.emails);
        }
        if (st.ownerName) setOwnerName(st.ownerName);
        if (st.mailingAddress) setMailingAddress(st.mailingAddress);
        setStatusBanner({
          kind:
            st.status === "found"
              ? "success"
              : st.status === "manual_lookup_required"
                ? "warn"
                : "info",
          text: st.message,
        });
      }
    } catch (err) {
      setStatusBanner({
        kind: "error",
        text: err.message || "Skip trace request failed.",
      });
    } finally {
      setRunningAuto(false);
    }
  }

  function handleParsePaste() {
    const parsed = parseSkipTraceText(pasteText);
    const totalFound =
      parsed.phones.length +
      parsed.emails.length +
      (parsed.ownerName ? 1 : 0) +
      (parsed.mailingAddress ? 1 : 0);

    if (totalFound === 0) {
      setStatusBanner({
        kind: "warn",
        text: "No phone numbers or emails detected in the pasted text. Copy the profile section from TruePeopleSearch or FastPeopleSearch and try again.",
      });
      return;
    }

    mergeParsedContacts(parsed, "Free Site Paste");
    setPasteText("");
    setStatusBanner({
      kind: "success",
      text: `Extracted ${parsed.phones.length} phone${parsed.phones.length === 1 ? "" : "s"} and ${parsed.emails.length} email${parsed.emails.length === 1 ? "" : "s"} from pasted profile.`,
    });
  }

  function handleAddPhone() {
    const digits = newPhone.replace(/\D/g, "").slice(-10);
    if (digits.length !== 10) return;
    const formatted = formatUsPhone(digits);
    setPhones((prev) => {
      if (prev.some((p) => p.number.replace(/\D/g, "").slice(-10) === digits)) {
        return prev;
      }
      return [
        ...prev,
        { number: formatted, type: newPhoneType, source: "Manual" },
      ];
    });
    setNewPhone("");
  }

  function handleAddEmail() {
    const clean = newEmail.trim().toLowerCase();
    if (!clean || !clean.includes("@")) return;
    setEmails((prev) => Array.from(new Set([...prev, clean])));
    setNewEmail("");
  }

  async function persistSkipTrace() {
    setSaving(true);
    try {
      const skipTrace = {
        status: phones.length > 0 || emails.length > 0 ? "found" : "checked",
        checkedAt: new Date().toISOString(),
        ownerName: ownerName.trim(),
        mailingAddress: mailingAddress.trim(),
        phones,
        emails,
        urls,
      };
      const trimmedNotes = notes.trim();
      const notesChanged = trimmedNotes !== String(record.notes || "").trim();
      const updated = await onSaveSkipTrace(record.id, {
        ownerName: ownerName.trim() || record.ownerName || "",
        mailingAddress: mailingAddress.trim() || record.mailingAddress || "",
        // Only write notes when edited here, so saving skip trace from another
        // tab never wipes out call notes saved by the Power Dialer.
        ...(notesChanged ? { notes: trimmedNotes } : {}),
        skipTrace,
      });
      return updated;
    } finally {
      setSaving(false);
    }
  }

  async function handleSave() {
    await persistSkipTrace();
    onClose();
  }

  async function handleSaveAndSendToLeads() {
    const updated = await persistSkipTrace();
    if (onSendToLeads) {
      await onSendToLeads(updated || record);
    }
    onClose();
  }

  const categories = record.categories?.length
    ? record.categories
    : [record.category];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Skip Trace Property Owner"
      className="pr-skip-modal"
      style={{
        width: "min(820px, 96vw)",
        maxWidth: "min(820px, 96vw)",
        height: "auto",
      }}
    >
      <div className="pr-modal-body">
        {/* Property Summary Header */}
        <div className="pr-skip-summary">
          <div>
            <h3 className="pr-skip-address">{record.address}</h3>
            <div className="pr-skip-meta">
              {record.county && (
                <span>
                  {record.county} County, {record.state}
                </span>
              )}
              {record.parcelId && <span>Parcel: {record.parcelId}</span>}
              {record.amountDue > 0 && (
                <span className="pr-amount-due">
                  Due: {formatMoney(record.amountDue)}
                </span>
              )}
            </div>
            {cleanViolationReason(record.violationOrReason) && (
              <p className="pr-skip-reason">
                {cleanViolationReason(record.violationOrReason)}
              </p>
            )}
          </div>
          <div className="pr-badges-row">
            {categories.map((catId) => {
              const cat = CATEGORY_BY_ID[catId];
              return (
                <span
                  key={catId}
                  className={`pr-badge pr-badge--${cat?.color || "blue"}`}
                >
                  {cat?.label || catId}
                </span>
              );
            })}
          </div>
        </div>

        {/* Step 1: Automated Lookup + Direct Free Skip-Trace Site Links */}
        <div className="pr-skip-section">
          <div className="pr-skip-section-head">
            <div>
              <h4>1. Free Skip-Trace Lookup</h4>
              <p>
                Run an automated lookup or open pre-filled free people-search
                profiles on TruePeopleSearch & FastPeopleSearch.
              </p>
            </div>
            <button
              type="button"
              className="primary-btn pr-btn-sm"
              onClick={handleAutoSkipTrace}
              disabled={runningAuto}
            >
              {runningAuto ? <Spinner size={14} /> : <Sparkles size={15} />}
              {runningAuto
                ? "Searching..."
                : phones.length > 0 || emails.length > 0
                  ? "Skip Trace Again"
                  : "Auto Skip Trace"}
            </button>
          </div>

          {statusBanner && (
            <div className={`pr-alert pr-alert--${statusBanner.kind}`}>
              {statusBanner.kind === "success" ? (
                <CheckCircle2 size={16} />
              ) : (
                <AlertTriangle size={16} />
              )}
              <span>{statusBanner.text}</span>
            </div>
          )}

          <div className="pr-free-links-grid">
            {urls.cyberBackgroundAddress && (
              <a
                href={urls.cyberBackgroundAddress}
                target="_blank"
                rel="noopener noreferrer"
                className="pr-site-link pr-site-link--primary"
              >
                <Search size={14} />
                <span>CyberBackgroundChecks (Preferred)</span>
                <ExternalLink size={13} />
              </a>
            )}
            {urls.truePeopleAddress && (
              <a
                href={urls.truePeopleAddress}
                target="_blank"
                rel="noopener noreferrer"
                className="pr-site-link"
              >
                <Search size={14} />
                <span>TruePeopleSearch (Address)</span>
                <ExternalLink size={13} />
              </a>
            )}
            {urls.truePeopleName && (
              <a
                href={urls.truePeopleName}
                target="_blank"
                rel="noopener noreferrer"
                className="pr-site-link"
              >
                <Search size={14} />
                <span>TruePeopleSearch (Owner Name)</span>
                <ExternalLink size={13} />
              </a>
            )}
            {urls.fastPeopleAddress && (
              <a
                href={urls.fastPeopleAddress}
                target="_blank"
                rel="noopener noreferrer"
                className="pr-site-link"
              >
                <Search size={14} />
                <span>FastPeopleSearch (Address)</span>
                <ExternalLink size={13} />
              </a>
            )}
            {urls.fastPeopleName && (
              <a
                href={urls.fastPeopleName}
                target="_blank"
                rel="noopener noreferrer"
                className="pr-site-link"
              >
                <Search size={14} />
                <span>FastPeopleSearch (Owner Name)</span>
                <ExternalLink size={13} />
              </a>
            )}
            {urls.usPhoneBookAddress && (
              <a
                href={urls.usPhoneBookAddress}
                target="_blank"
                rel="noopener noreferrer"
                className="pr-site-link"
              >
                <Phone size={14} />
                <span>USPhoneBook</span>
                <ExternalLink size={13} />
              </a>
            )}
          </div>
        </div>

        {/* Step 2: Smart Paste Auto-Extractor */}
        <div className="pr-skip-section">
          <div className="pr-skip-section-head">
            <div>
              <h4>2. Smart Paste from TruePeopleSearch / FastPeopleSearch</h4>
              <p>
                Copy the owner profile text from the opened site and paste it
                here to auto-extract every phone number (wireless/landline),
                email, and mailing address.
              </p>
            </div>
          </div>
          <div className="pr-paste-row">
            <textarea
              rows={3}
              className="pr-textarea"
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder="Paste copied profile text here (e.g., John Doe, Age 62 • (313) 555-0192 - Wireless • john@email.com)..."
            />
            <button
              type="button"
              className="secondary-btn pr-paste-btn"
              onClick={handleParsePaste}
              disabled={!pasteText.trim()}
            >
              <ClipboardPaste size={15} />
              Parse & Fill
            </button>
          </div>
        </div>

        {/* Step 3: Contact Details Form */}
        <div className="pr-skip-section">
          <h4>3. Verified Owner & Contact Info</h4>
          <div className="pr-form-grid">
            <label className="pr-field">
              <span>Owner Name</span>
              <input
                type="text"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder="Property owner full name"
              />
            </label>
            <label className="pr-field">
              <span>Mailing Address</span>
              <input
                type="text"
                value={mailingAddress}
                onChange={(e) => setMailingAddress(e.target.value)}
                placeholder="Current mailing address"
              />
            </label>
          </div>

          {/* Phones list */}
          <div className="pr-contact-group">
            <label className="pr-field-label">
              Phone Numbers ({phones.length})
            </label>
            {phones.length > 0 && (
              <div className="pr-contact-chips">
                {phones.map((p, idx) => (
                  <div key={`${p.number}-${idx}`} className="pr-contact-chip">
                    <Phone size={13} />
                    <strong>{p.number}</strong>
                    <span className="pr-chip-tag">{p.type || "Unknown"}</span>
                    <button
                      type="button"
                      className="pr-chip-remove"
                      onClick={() =>
                        setPhones((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label={`Remove ${p.number}`}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <div className="pr-inline-add">
              <input
                type="tel"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddPhone();
                  }
                }}
                placeholder="(313) 555-0199"
              />
              <select
                value={newPhoneType}
                onChange={(e) => setNewPhoneType(e.target.value)}
                aria-label="Phone type"
              >
                <option value="Wireless">Wireless</option>
                <option value="Landline">Landline</option>
                <option value="Unknown">Unknown</option>
              </select>
              <button
                type="button"
                className="secondary-btn pr-btn-sm"
                onClick={handleAddPhone}
              >
                <Plus size={14} /> Add
              </button>
            </div>
          </div>

          {/* Emails list */}
          <div className="pr-contact-group">
            <label className="pr-field-label">
              Email Addresses ({emails.length})
            </label>
            {emails.length > 0 && (
              <div className="pr-contact-chips">
                {emails.map((email) => (
                  <div key={email} className="pr-contact-chip">
                    <Mail size={13} />
                    <span>{email}</span>
                    <button
                      type="button"
                      className="pr-chip-remove"
                      onClick={() =>
                        setEmails((prev) => prev.filter((e) => e !== email))
                      }
                      aria-label={`Remove ${email}`}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <div className="pr-inline-add">
              <input
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddEmail();
                  }
                }}
                placeholder="owner@example.com"
              />
              <button
                type="button"
                className="secondary-btn pr-btn-sm"
                onClick={handleAddEmail}
              >
                <Plus size={14} /> Add
              </button>
            </div>
          </div>

          <label className="pr-field">
            <span>Notes</span>
            <textarea
              rows={2}
              className="pr-textarea"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Call notes, motivation, heir contact info..."
            />
          </label>
        </div>

        {/* Footer actions */}
        <div className="pr-modal-footer">
          <button type="button" className="secondary-btn" onClick={onClose}>
            Cancel
          </button>
          <div className="pr-modal-footer-right">
            <button
              type="button"
              className="secondary-btn"
              onClick={handleSave}
              disabled={saving}
            >
              {saving ? "Saving..." : "Save Skip Trace"}
            </button>
            {onSendToLeads && (
              <button
                type="button"
                className="primary-btn"
                onClick={handleSaveAndSendToLeads}
                disabled={saving}
              >
                <Send size={15} />
                Save & Send to Leads
              </button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
