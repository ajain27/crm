import { useEffect, useState } from "react";
import { ArrowUpRight, Check, MessageSquare, Send, X } from "lucide-react";
import { subscribeToIncomingSms } from "../../firebase/smsStore";
import { requestSendSms } from "../../services/smsService";
import { smsThreadKey } from "../../utils/smsShared";
import { dealPhones } from "../../utils/dealDialShared";
import { useUnreadSms } from "./unreadSmsContext";
import { displayPhone } from "../../utils/utils";
import { SMS_TEXT } from "../../constants/strings";

function findMatchByPhone(phone, deals = [], leads = []) {
  const key = smsThreadKey(phone);
  if (!key) return null;
  const hasPhone = (item) =>
    [
      // A deal keeps its seller's numbers in fields of its own.
      ...dealPhones(item),
      item?.phone,
      item?.phone2,
      ...(Array.isArray(item?.phones) ? item.phones : []),
    ].some((p) => smsThreadKey(p) === key);
  const deal = deals.find(hasPhone);
  if (deal) {
    return {
      kind: "deal",
      item: deal,
      address: deal.address || "",
      name:
        deal.sellerName ||
        [
          deal.sellerFirstName || deal.firstName,
          deal.sellerLastName || deal.lastName,
        ]
          .filter(Boolean)
          .join(" "),
    };
  }
  const lead = leads.find(hasPhone);
  if (lead) {
    return {
      kind: "lead",
      item: lead,
      address: lead.address || "",
      name:
        lead.sellerName ||
        [lead.firstName, lead.lastName].filter(Boolean).join(" "),
    };
  }
  return null;
}

// Listens globally for newly arriving inbound SMS messages and shows a popup
// toast where users can reply inline without leaving their current page, or
// click "Take me to the lead" to jump to the matching lead/deal.
export default function SmsToastNotifier({
  currentUserId,
  deals = [],
  leads = [],
  onOpenDeal,
  onOpenLead,
}) {
  const unread = useUnreadSms();
  const [toasts, setToasts] = useState([]);
  const [replyOpenId, setReplyOpenId] = useState("");
  const [drafts, setDrafts] = useState({});
  const [sendingId, setSendingId] = useState("");
  const [sentIds, setSentIds] = useState({});
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (!currentUserId) return undefined;
    return subscribeToIncomingSms(
      (msg) => {
        setToasts((prev) => [msg, ...prev].slice(0, 3));
        if (
          typeof document !== "undefined" &&
          !document.title.startsWith("💬")
        ) {
          const originalTitle = document.title;
          document.title = SMS_TEXT.newSms(originalTitle);
          setTimeout(() => {
            if (document.title.startsWith("💬 New SMS · ")) {
              document.title = originalTitle;
            }
          }, 8000);
        }
      },
      () => {},
    );
  }, [currentUserId]);

  const dismiss = (id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
    if (replyOpenId === id) setReplyOpenId("");
  };

  async function handleSendInline(toast, match) {
    const body = String(drafts[toast.id] || "").trim();
    if (!body || sendingId) return;
    setSendingId(toast.id);
    setErrors((p) => ({ ...p, [toast.id]: "" }));
    try {
      await requestSendSms({
        userId: currentUserId,
        to: toast.phone,
        body,
        recordType: match?.kind || "",
        recordId: match?.item?.id || "",
        address: match?.address || toast.address || "",
        contactName: match?.name || toast.contactName || "",
      });
      unread?.markRead(smsThreadKey(toast.phone), toast.createdAt);
      setSentIds((p) => ({ ...p, [toast.id]: true }));
      setDrafts((p) => ({ ...p, [toast.id]: "" }));
      setTimeout(() => dismiss(toast.id), 1400);
    } catch (err) {
      setErrors((p) => ({
        ...p,
        [toast.id]: err.message || SMS_TEXT.couldNotSendReply,
      }));
    } finally {
      setSendingId("");
    }
  }

  if (toasts.length === 0) return null;

  return (
    <div className="sms-toast-stack" role="status" aria-live="polite">
      {toasts.map((t) => {
        const match = findMatchByPhone(t.phone, deals, leads);
        const isReplying = replyOpenId === t.id;
        const isSent = Boolean(sentIds[t.id]);
        const heading =
          match?.name || t.contactName || displayPhone(t.phone) || t.phone;

        return (
          <div key={t.id} className="sms-toast">
            <div className="sms-toast-head">
              <span className="sms-toast-label">
                <MessageSquare size={14} />
                {SMS_TEXT.newSms2} {heading}
              </span>
              <button
                type="button"
                className="sms-toast-close"
                onClick={() => dismiss(t.id)}
                aria-label={SMS_TEXT.dismissSmsNotification}
              >
                <X size={14} />
              </button>
            </div>

            {match?.address && (
              <span className="sms-toast-sub">
                {displayPhone(t.phone)} · {match.address}
              </span>
            )}

            <p className="sms-toast-body">{t.body}</p>

            {isSent ? (
              <div className="sms-toast-sent">
                <Check size={14} /> {SMS_TEXT.replySent}
              </div>
            ) : (
              <>
                {isReplying && (
                  <form
                    className="sms-toast-inline-form"
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSendInline(t, match);
                    }}
                  >
                    <textarea
                      className="sms-toast-input"
                      rows={2}
                      autoFocus
                      value={drafts[t.id] || ""}
                      onChange={(e) =>
                        setDrafts((p) => ({ ...p, [t.id]: e.target.value }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          handleSendInline(t, match);
                        }
                      }}
                      placeholder={SMS_TEXT.typeYourReplyEnterToSend}
                      maxLength={1600}
                    />
                    <button
                      type="submit"
                      className="primary-btn sms-toast-send"
                      disabled={
                        sendingId === t.id || !String(drafts[t.id] || "").trim()
                      }
                      aria-label={SMS_TEXT.sendReply}
                    >
                      <Send size={13} />
                    </button>
                  </form>
                )}

                {errors[t.id] && (
                  <p className="sms-toast-error">{errors[t.id]}</p>
                )}

                <div className="sms-toast-actions">
                  {match && (
                    <button
                      type="button"
                      className="sms-toast-link-btn"
                      onClick={() => {
                        dismiss(t.id);
                        if (match.kind === "deal") onOpenDeal?.(match.item);
                        else onOpenLead?.(match.item);
                      }}
                    >
                      <ArrowUpRight size={13} />
                      {SMS_TEXT.takeMeToTheLead}
                    </button>
                  )}
                  <button
                    type="button"
                    className="primary-btn sms-toast-reply"
                    onClick={() =>
                      setReplyOpenId((prev) => (prev === t.id ? "" : t.id))
                    }
                  >
                    {isReplying ? SMS_TEXT.hideReply : SMS_TEXT.reply}
                  </button>
                </div>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
