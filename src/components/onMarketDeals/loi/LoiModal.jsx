import { useRef, useState } from "react";
import { CheckCircle, Eye, Plus, Send, Trash2 } from "lucide-react";
import Modal from "../../modal/Modal";
import CurrencyInput from "../../elements/CurrencyInput";
import ModalActions, { ActionButton } from "../../elements/ModalActions";
import { trimFieldOnBlur } from "../../../utils/utils";
import {
  blobBase64,
  defaultMessage,
  defaultSubject,
  initialLoiForm,
  loadLoiDefaults,
  loiFilename,
  loiProblems,
  saveLoiDefaults,
} from "./loiLetter";
import LoiPdfTemplate from "./LoiPdfTemplate";
import { renderElementToPdfAssets } from "../../../utils/pdfExport";
import "./LoiModal.css";
import { ON_MARKET_DEALS_TEXT } from "../../../constants/strings";

// Sends through the app's email API, from the business Gmail, with the
// user as reply-to (and copied, if they ask).
async function sendLoiEmail(payload) {
  const options = {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  };
  let res = await fetch("/api/send-email", options);
  const isLocalhost =
    typeof window !== "undefined" &&
    ["localhost", "127.0.0.1"].includes(window.location.hostname);
  if (res.status === 404 && isLocalhost) {
    res = await fetch("http://localhost:3001/api/send-email", options);
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(
      err.error || err.message || ON_MARKET_DEALS_TEXT.http(res.status),
    );
  }
}

function Field({ label, wide, hint, children }) {
  return (
    <label className={`field loi-field${wide ? " loi-wide" : ""}`}>
      <span>{label}</span>
      {children}
      {hint && <small className="loi-hint">{hint}</small>}
    </label>
  );
}

function Section({ title, note, children }) {
  return (
    <section className="loi-section">
      <h3 className="loi-section-title">
        {title}
        {note && <span className="loi-section-note">{note}</span>}
      </h3>
      <div className="loi-grid">{children}</div>
    </section>
  );
}

// The letter of intent for one listing: every detail asked for (filled in
// from the listing and the last letter), previewed as a PDF, and emailed
// to the listing agent with the PDF attached.
export default function LoiModal({ listing, contacts = [], onClose, onSent }) {
  const [form, setForm] = useState(() =>
    initialLoiForm(listing, contacts, loadLoiDefaults()),
  );
  // The subject and message follow the form until the user edits them.
  const [edited, setEdited] = useState({ subject: false, message: false });
  const [status, setStatus] = useState("idle"); // idle | sending | sent
  const [error, setError] = useState("");

  const subject = edited.subject ? form.subject : defaultSubject(form);
  const message = edited.message ? form.message : defaultMessage(form);
  const busy = status === "sending";

  const set = (name, value) => setForm((f) => ({ ...f, [name]: value }));
  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    if (name === "subject" || name === "message") {
      setEdited((prev) => ({ ...prev, [name]: true }));
    }
    set(name, type === "checkbox" ? checked : value);
  };
  const trim = trimFieldOnBlur(handleChange);
  const input = (name, props = {}) => (
    <input
      name={name}
      value={form[name]}
      onChange={handleChange}
      onBlur={trim}
      disabled={busy}
      {...props}
    />
  );

  const setTerm = (index, key, value) =>
    set(
      "extraTerms",
      form.extraTerms.map((t, i) => (i === index ? { ...t, [key]: value } : t)),
    );

  const pdfRef = useRef(null);
  const finalForm = { ...form, subject, message };

  async function handlePreview() {
    setError("");
    try {
      const { blob } = await renderElementToPdfAssets(pdfRef.current);
      const url = URL.createObjectURL(blob);
      const opened = window.open(url, "_blank");
      if (!opened) {
        const link = document.createElement("a");
        link.href = url;
        link.download = loiFilename(finalForm);
        link.click();
      }
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err) {
      setError(ON_MARKET_DEALS_TEXT.couldntMakeThePdf(err.message));
    }
  }

  async function handleSend() {
    const problems = loiProblems(finalForm);
    if (problems.length) {
      setError(ON_MARKET_DEALS_TEXT.pleaseAdd(problems.join(", ")));
      return;
    }
    setError("");
    setStatus("sending");
    try {
      const { blob } = await renderElementToPdfAssets(pdfRef.current);
      const content = await blobBase64(blob);
      const signerEmail = form.signerEmail.trim();
      await sendLoiEmail({
        toEmail: form.toEmail.trim(),
        subject: subject.trim() || defaultSubject(form),
        textContent: message,
        fromName: form.company.trim() || form.signerName.trim(),
        ...(signerEmail ? { replyTo: signerEmail } : {}),
        ...(signerEmail && form.ccMe ? { cc: signerEmail } : {}),
        attachments: [
          {
            filename: loiFilename(finalForm),
            contentType: "application/pdf",
            content,
          },
        ],
      });
      saveLoiDefaults(form);
      setStatus("sent");
      onSent?.({
        sentAt: new Date().toISOString(),
        toEmail: form.toEmail.trim(),
        price: form.price.trim(),
      });
    } catch (err) {
      setStatus("idle");
      setError(ON_MARKET_DEALS_TEXT.theLetterWasntSent(err.message));
    }
  }

  const agentEmails = contacts.filter((c) => c.email);

  if (status === "sent") {
    return (
      <Modal
        isOpen
        onClose={onClose}
        title={ON_MARKET_DEALS_TEXT.letterOfIntentSent}
        className="loi-modal"
        style={{ width: "min(480px, 94vw)", height: "auto" }}
        actions={
          <ActionButton
            label={ON_MARKET_DEALS_TEXT.done}
            tone="primary"
            onClick={onClose}
          />
        }
      >
        <div className="loi-sent">
          <CheckCircle size={28} />
          <p>
            {ON_MARKET_DEALS_TEXT.sentTo2}{" "}
            <strong>{form.toEmail.trim()}</strong>
            {form.signerEmail.trim() && form.ccMe
              ? ON_MARKET_DEALS_TEXT.withACopyTo(form.signerEmail.trim())
              : ""}
            {ON_MARKET_DEALS_TEXT.theirReplyComesTo}{" "}
            {form.signerEmail.trim() || ON_MARKET_DEALS_TEXT.theBusinessInbox}.
          </p>
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      isOpen
      onClose={busy ? () => {} : onClose}
      closeOnOverlayClick={false}
      title={ON_MARKET_DEALS_TEXT.sendLetterOfIntent}
      className="loi-modal"
      style={{ width: "min(820px, 96vw)", maxWidth: "min(820px, 96vw)" }}
      actions={
        <ModalActions
          start={
            <ActionButton
              icon={Eye}
              label={ON_MARKET_DEALS_TEXT.previewPdf}
              onClick={handlePreview}
              disabled={busy}
            />
          }
          end={
            <>
              <ActionButton
                label={ON_MARKET_DEALS_TEXT.cancel}
                onClick={onClose}
                disabled={busy}
              />
              <ActionButton
                busy={busy}
                icon={Send}
                label={
                  busy
                    ? ON_MARKET_DEALS_TEXT.sending
                    : ON_MARKET_DEALS_TEXT.sendLoi
                }
                tone="primary"
                onClick={handleSend}
                disabled={busy}
              />
            </>
          }
        />
      }
    >
      <LoiPdfTemplate ref={pdfRef} form={finalForm} />
      <div className="loi-body">
        {error && <div className="loi-error">{error}</div>}

        <Section title={ON_MARKET_DEALS_TEXT.sendTo}>
          <Field label={ON_MARKET_DEALS_TEXT.agentsEmail}>
            {input("toEmail", {
              type: "email",
              list: "loi-agent-emails",
              placeholder: "agent@example.com",
            })}
            <datalist id="loi-agent-emails">
              {agentEmails.map((c) => (
                <option key={c.email} value={c.email}>
                  {c.name}
                </option>
              ))}
            </datalist>
          </Field>
          <Field label={ON_MARKET_DEALS_TEXT.agentsName}>
            {input("agentName", {
              placeholder: ON_MARKET_DEALS_TEXT.janeSmith,
            })}
          </Field>
        </Section>

        <Section title={ON_MARKET_DEALS_TEXT.propertyAndSeller}>
          <Field label={ON_MARKET_DEALS_TEXT.propertyAddress} wide>
            {input("address")}
          </Field>
          <Field label={ON_MARKET_DEALS_TEXT.description} wide>
            {input("description", {
              placeholder: ON_MARKET_DEALS_TEXT.n3Bed1BathSingleFamily,
            })}
          </Field>
          <Field
            label={ON_MARKET_DEALS_TEXT.sellersName}
            hint={ON_MARKET_DEALS_TEXT.leaveBlankIfYouDontKnow}
          >
            {input("sellerName", { placeholder: ON_MARKET_DEALS_TEXT.seller })}
          </Field>
          <Field label={ON_MARKET_DEALS_TEXT.letterDate}>
            {input("date", { type: "date" })}
          </Field>
        </Section>

        <Section
          title={ON_MARKET_DEALS_TEXT.offerTerms}
          note={ON_MARKET_DEALS_TEXT.savedForYourNextLetter}
        >
          <Field label={ON_MARKET_DEALS_TEXT.purchasePrice}>
            <CurrencyInput
              name="price"
              value={form.price}
              onChange={handleChange}
              disabled={busy}
            />
          </Field>
          <Field label={ON_MARKET_DEALS_TEXT.earnestMoney}>
            <CurrencyInput
              name="earnestMoney"
              value={form.earnestMoney}
              onChange={handleChange}
              disabled={busy}
            />
          </Field>
          <Field label={ON_MARKET_DEALS_TEXT.earnestMoneyTerms} wide>
            {input("earnestTiming")}
          </Field>
          <Field label={ON_MARKET_DEALS_TEXT.titleCompany}>
            {input("titleCompany", {
              placeholder: ON_MARKET_DEALS_TEXT.firstAmericanTitle,
            })}
          </Field>
          <Field label={ON_MARKET_DEALS_TEXT.titleCompanyCity}>
            {input("titleCompanyCity", {
              placeholder: ON_MARKET_DEALS_TEXT.edmondOklahoma,
            })}
          </Field>
          <Field label={ON_MARKET_DEALS_TEXT.inspectionPeriodDays}>
            {input("inspectionDays", { inputMode: "numeric" })}
          </Field>
          <Field label={ON_MARKET_DEALS_TEXT.closeWithinDays}>
            {input("closingDays", { inputMode: "numeric" })}
          </Field>
          <Field label={ON_MARKET_DEALS_TEXT.closingCosts} wide>
            {input("closingCosts")}
          </Field>
          <Field label={ON_MARKET_DEALS_TEXT.commission} wide>
            {input("commission")}
          </Field>
          <Field label={ON_MARKET_DEALS_TEXT.condition}>
            {input("condition")}
          </Field>
          <Field label={ON_MARKET_DEALS_TEXT.possession}>
            {input("possession")}
          </Field>

          {form.extraTerms.map((term, i) => (
            <div className="loi-extra-term loi-wide" key={i}>
              <input
                aria-label={ON_MARKET_DEALS_TEXT.termName}
                placeholder={ON_MARKET_DEALS_TEXT.termEGFinancing}
                value={term.label}
                onChange={(e) => setTerm(i, "label", e.target.value)}
                disabled={busy}
              />
              <input
                aria-label={ON_MARKET_DEALS_TEXT.termDetails}
                placeholder={ON_MARKET_DEALS_TEXT.detailsEGCashNoFinancing}
                value={term.value}
                onChange={(e) => setTerm(i, "value", e.target.value)}
                disabled={busy}
              />
              <button
                type="button"
                className="loi-icon-btn"
                aria-label={ON_MARKET_DEALS_TEXT.removeTerm}
                onClick={() =>
                  set(
                    "extraTerms",
                    form.extraTerms.filter((_, j) => j !== i),
                  )
                }
                disabled={busy}
              >
                <Trash2 size={15} />
              </button>
            </div>
          ))}
          <div className="loi-wide">
            <ActionButton
              icon={Plus}
              label={ON_MARKET_DEALS_TEXT.addATerm}
              onClick={() =>
                set("extraTerms", [
                  ...form.extraTerms,
                  { label: "", value: "" },
                ])
              }
              disabled={busy}
            />
          </div>
        </Section>

        <Section
          title={ON_MARKET_DEALS_TEXT.letterWording}
          note={ON_MARKET_DEALS_TEXT.companyAndTitlecompanyFillInBy}
        >
          <Field label={ON_MARKET_DEALS_TEXT.openingParagraph} wide>
            <textarea
              name="intro"
              rows={3}
              value={form.intro}
              onChange={handleChange}
              disabled={busy}
            />
          </Field>
          <Field label={ON_MARKET_DEALS_TEXT.closingParagraph} wide>
            <textarea
              name="closingText"
              rows={4}
              value={form.closingText}
              onChange={handleChange}
              disabled={busy}
            />
          </Field>
        </Section>

        <Section
          title={ON_MARKET_DEALS_TEXT.youTheBuyer}
          note={ON_MARKET_DEALS_TEXT.savedForYourNextLetter}
        >
          <Field
            label={ON_MARKET_DEALS_TEXT.company}
            hint={ON_MARKET_DEALS_TEXT.shownAsCompanyAndOrAssigns}
          >
            {input("company", {
              placeholder: ON_MARKET_DEALS_TEXT.youWinEstates,
            })}
          </Field>
          <Field label={ON_MARKET_DEALS_TEXT.yourName}>
            {input("signerName", {
              placeholder: ON_MARKET_DEALS_TEXT.yourFullName,
            })}
          </Field>
          <Field label={ON_MARKET_DEALS_TEXT.yourTitle}>
            {input("signerTitle", { placeholder: ON_MARKET_DEALS_TEXT.owner })}
          </Field>
          <Field label={ON_MARKET_DEALS_TEXT.phone}>
            {input("signerPhone", {
              type: "tel",
              placeholder: "(405) 555-0100",
            })}
          </Field>
          <Field
            label={ON_MARKET_DEALS_TEXT.email}
            hint={ON_MARKET_DEALS_TEXT.theAgentsReplyComesHere}
          >
            {input("signerEmail", {
              type: "email",
              placeholder: "you@company.com",
            })}
          </Field>
        </Section>

        <Section title={ON_MARKET_DEALS_TEXT.email}>
          <Field label={ON_MARKET_DEALS_TEXT.subject} wide>
            <input
              name="subject"
              value={subject}
              onChange={handleChange}
              disabled={busy}
            />
          </Field>
          <Field label={ON_MARKET_DEALS_TEXT.message} wide>
            <textarea
              name="message"
              rows={9}
              value={message}
              onChange={handleChange}
              disabled={busy}
            />
          </Field>
          <label className="loi-check loi-wide">
            <input
              type="checkbox"
              name="ccMe"
              checked={Boolean(form.ccMe)}
              onChange={handleChange}
              disabled={busy}
            />
            {ON_MARKET_DEALS_TEXT.sendMeACopy}
            {form.signerEmail.trim() ? ` (${form.signerEmail.trim()})` : ""}
          </label>
        </Section>
      </div>
    </Modal>
  );
}
