import { useEffect, useState } from "react";
import {
  Check,
  CheckCheck,
  Copy,
  ExternalLink,
  MessageSquare,
  Phone,
  PhoneCall,
  PhoneOff,
  ThumbsDown,
  ThumbsUp,
  Trash2,
} from "lucide-react";
import { displayPhone, formatDate } from "../../../utils/utils";
import { cashOfferText, redfinUrl, zillowUrl } from "../leadUtils";
import { requestRedfinUrl } from "../../../services/compsService";
import PhoneResult from "./PhoneResult";
import UnreadSmsBadge from "../../sms/UnreadSmsBadge";
import DialLink from "../dialer/DialLink";
import { useCanSms } from "../../sms/smsAccessContext";
import CompsNoteView from "../../crm/components/data/comps/CompsNoteView";
import { LEADS_TEXT } from "../../../constants/strings";

const EMPTY = "—";

function stopPropagation(e) {
  e.stopPropagation();
}

const INTERACTIVE = "a, button, input, select, textarea, label";

// A <td> holding links or buttons inside a clickable row: clicking those
// doesn't also open the row, but clicking the rest of the cell does.
// `guardWholeCell` keeps the whole cell from opening the row — for small
// cells (a checkbox, a delete button) where a near miss shouldn't open it.
export function ActionCell({ className, children, guardWholeCell, ...props }) {
  return (
    <td
      className={className}
      onClick={(e) => {
        if (guardWholeCell || e.target.closest(INTERACTIVE)) {
          e.stopPropagation();
        }
      }}
      {...props}
    >
      {children}
    </td>
  );
}

// `url` is the home's own Zillow page, when known; else a search for the
// address, which opens its page.
export function ZillowLink({ address, url }) {
  const href = url || zillowUrl(address);
  return href ? (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="leads-mls-link"
      title={LEADS_TEXT.viewOnZillow(address)}
      onClick={stopPropagation}
    >
      <ExternalLink size={12} />
      {LEADS_TEXT.zillow}
    </a>
  ) : null;
}

// `url` is the Redfin page comps found, when they've been run. Without
// it, a click opens a tab straight away (so it isn't blocked as a pop-up),
// looks the property's Redfin page up, and sends the tab there — to a
// search for it only when Redfin has no page for the address.
export function RedfinLink({ address, url }) {
  const href = redfinUrl(address, url);
  const known = href && href === url;

  async function handleClick(e) {
    e.stopPropagation();
    if (known) return;
    e.preventDefault();
    const tab = window.open("", "_blank");
    const found = await requestRedfinUrl(address);
    const target = found || href;
    if (tab) {
      tab.opener = null;
      tab.location.href = target;
    } else {
      window.open(target, "_blank", "noopener,noreferrer");
    }
  }

  return href ? (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="leads-mls-link"
      title={LEADS_TEXT.viewOnRedfin(address)}
      onClick={handleClick}
    >
      <ExternalLink size={12} />
      {LEADS_TEXT.redfin}
    </a>
  ) : null;
}

// Copies `text` to the clipboard; a check shows for a moment once it has.
export function CopyButton({ text, label }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return undefined;
    const timer = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(timer);
  }, [copied]);

  async function handleClick(e) {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      // No clipboard access (e.g. not a secure page): nothing to show.
    }
  }

  return (
    <button
      type="button"
      className="leads-text-link leads-copy-btn"
      onClick={handleClick}
      title={copied ? LEADS_TEXT.copied : label}
      aria-label={copied ? LEADS_TEXT.copied : label}
    >
      {copied ? <Check size={14} /> : <Copy size={14} />}
    </button>
  );
}

export function EmailLink({ email }) {
  return email ? (
    <span className="leads-phone">
      <a href={`mailto:${email}`} className="leads-contact-link">
        {email}
      </a>
      <CopyButton text={email} label={LEADS_TEXT.copy(email)} />
    </span>
  ) : (
    EMPTY
  );
}

const currentUserAgent = () =>
  typeof navigator === "undefined" ? "" : navigator.userAgent || "";

// "sms:+12146630735" — US numbers without a country code get +1, so the
// Messages app matches them to the right contact.
// `body` prefills the message, written the way the device reads it: Apple's
// Messages (iPhone, iPad and Mac) wants "&body=" and drops the text with
// anything else; Android wants "?body=".
export function smsHref(phone, body = "", userAgent = currentUserAgent()) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return "";
  const to = digits.length === 10 ? `sms:+1${digits}` : `sms:+${digits}`;
  if (!body) return to;
  const apple = /iPhone|iPad|iPod|Macintosh|Mac OS X/i.test(userAgent);
  return `${to}${apple ? "&" : "?"}body=${encodeURIComponent(body)}`;
}

// Opens the device's Messages app, so the text goes out from the user's own
// number (calls don't: see DialLink).
// `body` (optional) is written into the message, and copied too: a
// Messages app that leaves it out (some versions do) can have it pasted.
// Given a `lead` (any lead, deal or record with an address) instead, the
// message is the cash-offer text for it, so wherever a lead's number shows
// its Text button opens the same message.
export function TextLink({ phone, body: bodyProp = "", lead }) {
  const canSms = useCanSms();
  const body = bodyProp || (lead ? cashOfferText(lead) : "");
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return undefined;
    const timer = setTimeout(() => setCopied(false), 2500);
    return () => clearTimeout(timer);
  }, [copied]);

  if (!canSms) return null;
  const href = smsHref(phone, body);
  if (!href) return null;

  function handleClick(e) {
    e.stopPropagation();
    if (!body) return;
    navigator.clipboard
      ?.writeText(body)
      .then(() => setCopied(true))
      .catch(() => {
        // No clipboard access (e.g. not a secure page): the link still
        // carries the message.
      });
  }

  return (
    <span className="leads-text-link-wrap">
      <a
        href={href}
        className="leads-text-link"
        title={
          body
            ? LEADS_TEXT.textTheMessageIsCopiedToo(phone)
            : LEADS_TEXT.text(phone)
        }
        aria-label={LEADS_TEXT.text(phone)}
        onClick={handleClick}
      >
        <MessageSquare size={14} />
      </a>
      {copied && (
        <span className="leads-text-copied" role="status">
          {LEADS_TEXT.messageCopied}
        </span>
      )}
    </span>
  );
}

// Clicking the number calls it through the power dialer (see DialLink for
// `onDial` and `contact`).
export function PhoneLink({
  phone,
  textBody,
  lead,
  results,
  onDial,
  contact = { lead },
}) {
  return phone ? (
    <span className="leads-phone">
      <DialLink phone={phone} contact={contact} onDial={onDial} />
      <PhoneResult phone={phone} results={results} />
      <TextLink phone={phone} body={textBody} lead={lead} />
      <CopyButton text={displayPhone(phone)} label={LEADS_TEXT.copy(phone)} />
    </span>
  ) : (
    EMPTY
  );
}

export function EmailCell({ email, className }) {
  return (
    <ActionCell className={className} data-label={LEADS_TEXT.email}>
      <EmailLink email={email} />
    </ActionCell>
  );
}

// A second number (`phone2`, e.g. from an import) shows under the first;
// `phones` lists any number of them instead. `lead` (the lead or deal the
// numbers belong to) prefills the cash-offer text each number's Text button
// opens; `textBody` sets a different message. `onDial`, optional, adds a
// Call button that opens the page's power dialer; it's given the number when
// that's what was clicked. `results`, the lead's own unless given, says
// how the last call to each number went (`phoneResults`).
export function PhoneCell({
  phone,
  phone2,
  phones,
  className,
  textBody,
  lead,
  onDial,
  onChat,
  results = lead?.phoneResults,
}) {
  const canSms = useCanSms();
  const allowChat = canSms && Boolean(onChat);
  const all = (phones || [phone, phone2]).filter(Boolean);
  const links =
    all.length > 1 ? (
      <span className="leads-phone-stack">
        {all.map((p, i) => (
          <PhoneLink
            key={i}
            phone={p}
            textBody={textBody}
            lead={lead}
            results={results}
            onDial={onDial}
          />
        ))}
      </span>
    ) : (
      <PhoneLink
        phone={all[0]}
        textBody={textBody}
        lead={lead}
        results={results}
        onDial={onDial}
      />
    );
  const hasActions = (onDial || allowChat) && all.length > 0;
  return (
    <ActionCell className={className} data-label={LEADS_TEXT.phone}>
      {hasActions ? (
        <span className="leads-phone-dial">
          {links}
          <span className="leads-phone-actions">
            {onDial && (
              <button
                type="button"
                className="lead-call-btn lead-dial-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  onDial();
                }}
                title={LEADS_TEXT.callThroughThePowerDialerFrom}
              >
                <Phone size={13} />
                {LEADS_TEXT.call}
              </button>
            )}
            {allowChat && (
              <button
                type="button"
                className="lead-call-btn lead-chat-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  onChat();
                }}
                title={LEADS_TEXT.openLiveSmsChatWithThis}
              >
                <MessageSquare size={13} />
                {LEADS_TEXT.chat}
                <UnreadSmsBadge phones={all} />
              </button>
            )}
          </span>
        </span>
      ) : (
        links
      )}
    </ActionCell>
  );
}

// Columns from an imported file the app has no field for, shown as
// label / value rows (read-only).
export function ExtraDetails({
  fields,
  className = "ldm-section",
  labelClassName = "ldm-section-label",
}) {
  const entries = Object.entries(fields || {}).filter(([, v]) =>
    String(v ?? "").trim(),
  );
  if (!entries.length) return null;
  return (
    <div className={className}>
      <div className={labelClassName}>{LEADS_TEXT.moreDetails}</div>
      <dl className="notes-qa-table ldm-extra-details">
        {entries.map(([label, value]) => (
          <div key={label} className="notes-qa-row">
            <dt>{label}</dt>
            <dd>
              {/^https?:\/\//i.test(value) ? (
                <a href={value} target="_blank" rel="noopener noreferrer">
                  {value}
                </a>
              ) : (
                value
              )}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function SourceCell({ source }) {
  return (
    <td data-label={LEADS_TEXT.source}>
      {source ? <span className="leads-source-badge">{source}</span> : EMPTY}
    </td>
  );
}

// `record`: the lead or deal the notes are on (see CompsNoteView).
export function NotesCell({ notes, record, className = "" }) {
  return (
    <td
      className={`leads-notes-cell acc-col-block ${className}`.trim()}
      data-label={LEADS_TEXT.notes}
    >
      {notes ? (
        <>
          <span className="leads-notes-preview" title={notes}>
            {notes}
          </span>
          {/* Shown instead of the preview in the expanded card */}
          <CompsNoteView
            notes={notes}
            record={record}
            className="leads-notes-full"
          />
        </>
      ) : (
        EMPTY
      )}
    </td>
  );
}

export function DateAddedCell({ date }) {
  return (
    <td className="leads-date-cell" data-label={LEADS_TEXT.added}>
      {formatDate(date)}
    </td>
  );
}

// "2 properties" beside a seller with more than one lead in the list.
export function SellerPropertiesBadge({ count }) {
  return count > 1 ? (
    <span className="leads-seller-properties">
      {count} {LEADS_TEXT.properties}
    </span>
  ) : null;
}

// A seller's property addresses, one per line.
export function SellerAddresses({ leads }) {
  if (leads.length === 1) return leads[0].address || "—";
  return (
    <span className="leads-seller-addresses">
      {leads.map((lead) => (
        <span key={lead.id}>{lead.address || "—"}</span>
      ))}
    </span>
  );
}

export function DeleteCell({ onDelete }) {
  return (
    <ActionCell className="acc-col-action-mobile" guardWholeCell>
      <button
        className="leads-delete-btn acc-delete-btn"
        title={LEADS_TEXT.deleteLead}
        onClick={onDelete}
      >
        <Trash2 size={14} />
        <span className="acc-delete-label">{LEADS_TEXT.delete}</span>
      </button>
    </ActionCell>
  );
}

// "Add to CRM" button. Leads marked bad have to be marked good first.
export function CrmCell({ isBad = false, onAdd }) {
  return (
    <ActionCell className="acc-col-action-mobile">
      <button
        className="leads-crm-btn"
        title={
          isBad
            ? LEADS_TEXT.markLeadAsGoodBeforeAdding
            : LEADS_TEXT.addToCrmPipeline
        }
        disabled={isBad}
        onClick={onAdd}
      >
        <CheckCheck size={14} />
        {LEADS_TEXT.crm}
      </button>
    </ActionCell>
  );
}

// Start/stop the email follow-up sequence. Starting needs an email address
// (and a lead not marked bad); `requireEmailToStop` also disables Stop for
// leads without one.
export function AutomationCell({
  lead,
  isBad = false,
  requireEmailToStop = false,
  onRun,
  onStop,
}) {
  const running = lead.emailSequence?.status === "running";
  return (
    <ActionCell className="acc-col-action-mobile">
      {running ? (
        <button
          className="leads-automation-btn leads-automation-btn--stop"
          title={LEADS_TEXT.stopEmailAutomation}
          onClick={onStop}
          disabled={requireEmailToStop && !lead.email}
        >
          {LEADS_TEXT.stopAutomation}
        </button>
      ) : (
        <button
          className="leads-automation-btn"
          title={
            isBad
              ? LEADS_TEXT.markLeadAsGoodBeforeRestarting
              : lead.email
                ? LEADS_TEXT.startTheEmailFollowUpSequence
                : LEADS_TEXT.addAnEmailAddressToEnable
          }
          onClick={onRun}
          disabled={!lead.email || isBad}
        >
          {LEADS_TEXT.runAutomation}
        </button>
      )}
    </ActionCell>
  );
}

// Clicking the thumb that's already selected clears the rating.
export function QualityCell({ quality, onMarkGood, onMarkBad, onClear }) {
  const isGood = quality === "good";
  const isBad = quality === "bad";
  return (
    <ActionCell className="ppc-quality-cell acc-col-action-mobile">
      <div className="ppc-quality-btns">
        <button
          className={`ppc-quality-btn ppc-quality-good${isGood ? " ppc-quality-active" : ""}`}
          title={
            isGood ? LEADS_TEXT.clearGoodRating : LEADS_TEXT.markAsGoodLead
          }
          aria-pressed={isGood}
          onClick={isGood ? onClear : onMarkGood}
        >
          <ThumbsUp size={13} />
        </button>
        <button
          className={`ppc-quality-btn ppc-quality-bad${isBad ? " ppc-quality-active" : ""}`}
          title={isBad ? LEADS_TEXT.clearBadRating : LEADS_TEXT.markAsBadLead}
          aria-pressed={isBad}
          onClick={isBad ? onClear : onMarkBad}
        >
          <ThumbsDown size={13} />
        </button>
      </div>
    </ActionCell>
  );
}

// A row tinted by its lead's good / bad rating.
export function qualityRowClass(quality) {
  return quality === "bad"
    ? " ppc-row-bad"
    : quality === "good"
      ? " ppc-row-good"
      : "";
}

// Whether the seller has been called, and how many times: "Not called"
// until the first call, then − / + to change the count (back to 0 is
// "Not called" again). `onChange(count)` saves it.
export function CallCell({ count, onChange }) {
  const calls = Number(count) || 0;
  return (
    <ActionCell
      className="lead-call-cell"
      data-label={LEADS_TEXT.called}
      guardWholeCell
    >
      {calls === 0 ? (
        <button
          type="button"
          className="lead-call-btn"
          onClick={() => onChange(1)}
          title={LEADS_TEXT.markAsCalled}
        >
          <PhoneOff size={13} />
          {LEADS_TEXT.notCalled}
        </button>
      ) : (
        <span
          className="lead-call-stepper"
          role="group"
          aria-label={LEADS_TEXT.calls}
        >
          <button
            type="button"
            onClick={() => onChange(calls - 1)}
            aria-label={LEADS_TEXT.oneCallFewer}
          >
            −
          </button>
          <span className="lead-call-count">
            <PhoneCall size={13} />
            {LEADS_TEXT.called} {calls}×
          </span>
          <button
            type="button"
            onClick={() => onChange(calls + 1)}
            aria-label={LEADS_TEXT.oneMoreCall}
          >
            +
          </button>
        </span>
      )}
    </ActionCell>
  );
}

export function SelectCell({ checked, onToggle }) {
  return (
    <ActionCell
      className="buyer-checkbox-cell acc-col-hide-mobile"
      guardWholeCell
    >
      <input
        type="checkbox"
        className="buyer-checkbox"
        checked={checked}
        onChange={onToggle}
      />
    </ActionCell>
  );
}

// The same row checkbox for card view, passed as AccordionHeaderCell's
// `leading` so it sits beside the collapsed card.
export function CardSelectCheckbox({ checked, onToggle }) {
  return (
    <input
      type="checkbox"
      className="buyer-checkbox"
      checked={checked}
      onChange={onToggle}
      aria-label={LEADS_TEXT.selectLead}
    />
  );
}

// Selects every lead matching the filters (`ids`), on all pages, and only
// those; ticked when exactly they are selected, and then clears. A dash means
// the selection is something else.
export function SelectAllCheckbox({ ids, selectedLeads, listState, label }) {
  const selected = new Set(selectedLeads.map((l) => l.id));
  const exact =
    ids.length > 0 &&
    selected.size === ids.length &&
    ids.every((id) => selected.has(id));
  return (
    <input
      type="checkbox"
      className="buyer-checkbox"
      aria-label={label}
      checked={exact}
      ref={(el) => {
        if (el) el.indeterminate = !exact && selected.size > 0;
      }}
      onChange={() =>
        exact ? listState.clearSelection() : listState.selectOnly(ids)
      }
    />
  );
}

// Adds the current page's leads (`ids`) to the selection, or takes them out
// when all of them are in it; leads picked on other pages stay selected.
export function SelectPageCheckbox({ ids, listState }) {
  const count = ids.filter((id) => listState.selectedIds.has(id)).length;
  const all = ids.length > 0 && count === ids.length;
  return (
    <input
      type="checkbox"
      className="buyer-checkbox"
      checked={all}
      ref={(el) => {
        if (el) el.indeterminate = !all && count > 0;
      }}
      onChange={() => listState.setManySelected(ids, !all)}
    />
  );
}

export function SelectAllHeader(props) {
  return (
    <th className="buyer-checkbox-cell">
      <SelectAllCheckbox {...props} label={LEADS_TEXT.selectAllLeads} />
    </th>
  );
}
