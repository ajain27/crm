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
import { PUBLIC_RECORDS_TEXT } from "../../constants/strings";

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
        text: err.message || PUBLIC_RECORDS_TEXT.skipTraceRequestFailed,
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
        text: PUBLIC_RECORDS_TEXT.noPhoneNumbersOrEmailsDetected,
      });
      return;
    }

    mergeParsedContacts(parsed, PUBLIC_RECORDS_TEXT.freeSitePaste);
    setPasteText("");
    setStatusBanner({
      kind: "success",
      text: PUBLIC_RECORDS_TEXT.extractedPhoneAndEmailFromPasted(
        parsed.phones.length,
        parsed.phones.length === 1 ? "" : "s",
        parsed.emails.length,
        parsed.emails.length === 1 ? "" : "s",
      ),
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
      title={PUBLIC_RECORDS_TEXT.skipTracePropertyOwner}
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
                  {record.county} {PUBLIC_RECORDS_TEXT.county2} {record.state}
                </span>
              )}
              {record.parcelId && (
                <span>
                  {PUBLIC_RECORDS_TEXT.parcel} {record.parcelId}
                </span>
              )}
              {record.amountDue > 0 && (
                <span className="pr-amount-due">
                  {PUBLIC_RECORDS_TEXT.due2} {formatMoney(record.amountDue)}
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
              <h4>{PUBLIC_RECORDS_TEXT.n1FreeSkipTraceLookup}</h4>
              <p>{PUBLIC_RECORDS_TEXT.runAnAutomatedLookupOrOpen}</p>
            </div>
            <button
              type="button"
              className="primary-btn pr-btn-sm"
              onClick={handleAutoSkipTrace}
              disabled={runningAuto}
            >
              {runningAuto ? <Spinner size={14} /> : <Sparkles size={15} />}
              {runningAuto
                ? PUBLIC_RECORDS_TEXT.searching
                : phones.length > 0 || emails.length > 0
                  ? PUBLIC_RECORDS_TEXT.skipTraceAgain
                  : PUBLIC_RECORDS_TEXT.autoSkipTrace}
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
                <span>
                  {PUBLIC_RECORDS_TEXT.cyberbackgroundchecksPreferred}
                </span>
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
                <span>{PUBLIC_RECORDS_TEXT.truepeoplesearchAddress}</span>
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
                <span>{PUBLIC_RECORDS_TEXT.truepeoplesearchOwnerName}</span>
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
                <span>{PUBLIC_RECORDS_TEXT.fastpeoplesearchAddress}</span>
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
                <span>{PUBLIC_RECORDS_TEXT.fastpeoplesearchOwnerName}</span>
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
                <span>{PUBLIC_RECORDS_TEXT.usphonebook}</span>
                <ExternalLink size={13} />
              </a>
            )}
          </div>
        </div>

        {/* Step 2: Smart Paste Auto-Extractor */}
        <div className="pr-skip-section">
          <div className="pr-skip-section-head">
            <div>
              <h4>
                {
                  PUBLIC_RECORDS_TEXT.n2SmartPasteFromTruepeoplesearchFastpeoplesearch
                }
              </h4>
              <p>{PUBLIC_RECORDS_TEXT.copyTheOwnerProfileTextFrom}</p>
            </div>
          </div>
          <div className="pr-paste-row">
            <textarea
              rows={3}
              className="pr-textarea"
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder={PUBLIC_RECORDS_TEXT.pasteCopiedProfileTextHereE}
            />
            <button
              type="button"
              className="secondary-btn pr-paste-btn"
              onClick={handleParsePaste}
              disabled={!pasteText.trim()}
            >
              <ClipboardPaste size={15} />
              {PUBLIC_RECORDS_TEXT.parseFill}
            </button>
          </div>
        </div>

        {/* Step 3: Contact Details Form */}
        <div className="pr-skip-section">
          <h4>{PUBLIC_RECORDS_TEXT.n3VerifiedOwnerContactInfo}</h4>
          <div className="pr-form-grid">
            <label className="pr-field">
              <span>{PUBLIC_RECORDS_TEXT.ownerName}</span>
              <input
                type="text"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder={PUBLIC_RECORDS_TEXT.propertyOwnerFullName}
              />
            </label>
            <label className="pr-field">
              <span>{PUBLIC_RECORDS_TEXT.mailingAddress}</span>
              <input
                type="text"
                value={mailingAddress}
                onChange={(e) => setMailingAddress(e.target.value)}
                placeholder={PUBLIC_RECORDS_TEXT.currentMailingAddress}
              />
            </label>
          </div>

          {/* Phones list */}
          <div className="pr-contact-group">
            <label className="pr-field-label">
              {PUBLIC_RECORDS_TEXT.phoneNumbers}
              {phones.length})
            </label>
            {phones.length > 0 && (
              <div className="pr-contact-chips">
                {phones.map((p, idx) => (
                  <div key={`${p.number}-${idx}`} className="pr-contact-chip">
                    <Phone size={13} />
                    <strong>{p.number}</strong>
                    <span className="pr-chip-tag">
                      {p.type || PUBLIC_RECORDS_TEXT.unknown}
                    </span>
                    <button
                      type="button"
                      className="pr-chip-remove"
                      onClick={() =>
                        setPhones((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label={PUBLIC_RECORDS_TEXT.remove(p.number)}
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
                aria-label={PUBLIC_RECORDS_TEXT.phoneType}
              >
                <option value="Wireless">{PUBLIC_RECORDS_TEXT.wireless}</option>
                <option value="Landline">{PUBLIC_RECORDS_TEXT.landline}</option>
                <option value="Unknown">{PUBLIC_RECORDS_TEXT.unknown}</option>
              </select>
              <button
                type="button"
                className="secondary-btn pr-btn-sm"
                onClick={handleAddPhone}
              >
                <Plus size={14} /> {PUBLIC_RECORDS_TEXT.add}
              </button>
            </div>
          </div>

          {/* Emails list */}
          <div className="pr-contact-group">
            <label className="pr-field-label">
              {PUBLIC_RECORDS_TEXT.emailAddresses}
              {emails.length})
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
                      aria-label={PUBLIC_RECORDS_TEXT.remove(email)}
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
                placeholder={PUBLIC_RECORDS_TEXT.ownerExampleCom}
              />
              <button
                type="button"
                className="secondary-btn pr-btn-sm"
                onClick={handleAddEmail}
              >
                <Plus size={14} /> {PUBLIC_RECORDS_TEXT.add}
              </button>
            </div>
          </div>

          <label className="pr-field">
            <span>{PUBLIC_RECORDS_TEXT.notes}</span>
            <textarea
              rows={2}
              className="pr-textarea"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={
                PUBLIC_RECORDS_TEXT.callNotesMotivationHeirContactInfo
              }
            />
          </label>
        </div>

        {/* Footer actions */}
        <div className="pr-modal-footer">
          <button type="button" className="secondary-btn" onClick={onClose}>
            {PUBLIC_RECORDS_TEXT.cancel}
          </button>
          <div className="pr-modal-footer-right">
            <button
              type="button"
              className="secondary-btn"
              onClick={handleSave}
              disabled={saving}
            >
              {saving
                ? PUBLIC_RECORDS_TEXT.saving
                : PUBLIC_RECORDS_TEXT.saveSkipTrace}
            </button>
            {onSendToLeads && (
              <button
                type="button"
                className="primary-btn"
                onClick={handleSaveAndSendToLeads}
                disabled={saving}
              >
                <Send size={15} />
                {PUBLIC_RECORDS_TEXT.saveSendToLeads}
              </button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
