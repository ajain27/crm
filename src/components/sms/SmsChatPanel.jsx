import { useEffect, useMemo, useRef, useState } from "react";
import { MessageSquare, Send } from "lucide-react";
import { subscribeToSmsThread } from "../../firebase/smsStore";
import { requestSendSms } from "../../services/smsService";
import {
  buildIntroSmsMessage,
  normalizeSmsPhones,
} from "../../utils/smsShared";
import UnreadSmsBadge from "./UnreadSmsBadge";
import { useUnreadSms } from "./unreadSmsContext";
import { displayPhone } from "../../utils/utils";
import "./SmsChatPanel.css";
import { SMS_TEXT } from "../../constants/strings";

function formatMsgTime(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function SmsChatPanel({
  phones = [],
  userId = "",
  recordType = "",
  recordId = "",
  address = "",
  contactName = "",
}) {
  const options = useMemo(() => normalizeSmsPhones(phones), [phones]);
  const unread = useUnreadSms();
  // Opens on the number with a reply waiting.
  const [selectedKey, setSelectedKey] = useState(
    () =>
      (options.find((o) => unread?.countFor(o.key)) || options[0])?.key || "",
  );
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef(null);
  const prefilledKeysRef = useRef(new Set());
  const draftDirtyRef = useRef(false);

  useEffect(() => {
    if (!options.some((o) => o.key === selectedKey)) {
      setSelectedKey(options[0]?.key || "");
    }
  }, [options, selectedKey]);

  const activeOption =
    options.find((o) => o.key === selectedKey) || options[0] || null;

  useEffect(() => {
    if (!activeOption) {
      setMessages([]);
      return undefined;
    }
    draftDirtyRef.current = false;
    return subscribeToSmsThread(
      [activeOption.number],
      (items) => {
        setMessages(items);
        if (
          items.length === 0 &&
          !draftDirtyRef.current &&
          !prefilledKeysRef.current.has(activeOption.key)
        ) {
          prefilledKeysRef.current.add(activeOption.key);
          setDraft(buildIntroSmsMessage({ contactName, address }));
        }
      },
      () => {},
    );
  }, [activeOption?.key, contactName, address]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView?.({ behavior: "smooth" });
  }, [messages.length]);

  // The replies on screen are read, once the tab is looked at.
  const activeKey = activeOption?.key;
  const waiting = unread?.countFor(activeKey) || 0;
  const markRead = unread?.markRead;
  useEffect(() => {
    if (!waiting) return undefined;
    const newest = messages
      .filter(
        (m) =>
          m.direction === "inbound" && (m.threadKey || activeKey) === activeKey,
      )
      .reduce((at, m) => (m.createdAt > at ? m.createdAt : at), "");
    function read() {
      if (!document.hidden) markRead(activeKey, newest);
    }
    read();
    document.addEventListener("visibilitychange", read);
    return () => document.removeEventListener("visibilitychange", read);
  }, [waiting, messages, activeKey, markRead]);

  async function handleSend(e) {
    e?.preventDefault();
    const body = draft.trim();
    if (!activeOption || !body || sending) return;
    setSending(true);
    setError("");
    try {
      const resp = await requestSendSms({
        userId,
        to: activeOption.number,
        body,
        recordType,
        recordId,
        address,
        contactName,
      });
      if (resp?.message) {
        setMessages((prev) =>
          prev.some((m) => m.id === resp.message.id)
            ? prev
            : [...prev, resp.message],
        );
      }
      setDraft("");
      draftDirtyRef.current = false;
    } catch (err) {
      setError(err.message || SMS_TEXT.couldNotSendMessage);
    } finally {
      setSending(false);
    }
  }

  function handleKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  if (!options.length) {
    return (
      <div className="sms-chat">
        <div className="sms-chat-empty">{SMS_TEXT.addAPhoneNumberToThis}</div>
      </div>
    );
  }

  return (
    <div className="sms-chat">
      <div className="sms-chat-head">
        <span className="sms-chat-from">
          <MessageSquare size={14} />
          {SMS_TEXT.textingFrom} <strong>(218) 400-7188</strong>
        </span>
        {options.length > 1 && (
          <div
            className="sms-chat-phones"
            role="tablist"
            aria-label={SMS_TEXT.recipientPhone}
          >
            {options.map((opt) => (
              <button
                key={opt.key}
                type="button"
                role="tab"
                aria-selected={activeOption?.key === opt.key}
                className={`sms-phone-pill${
                  activeOption?.key === opt.key ? " is-active" : ""
                }`}
                onClick={() => setSelectedKey(opt.key)}
              >
                {displayPhone(opt.number) || opt.number}
                <UnreadSmsBadge phones={[opt.number]} />
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="sms-chat-thread" role="log" aria-live="polite">
        {messages.length === 0 ? (
          <div className="sms-chat-empty">
            {SMS_TEXT.noMessagesWith}{" "}
            <strong>
              {displayPhone(activeOption.number) || activeOption.number}
            </strong>{" "}
            {SMS_TEXT.yetSendTheFirstTextBelow}
          </div>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={`sms-msg sms-msg--${
                m.direction === "inbound" ? "inbound" : "outbound"
              }`}
            >
              <div>{m.body}</div>
              <div className="sms-msg-meta">
                <span>{formatMsgTime(m.createdAt)}</span>
                {m.direction === "outbound" && m.status && (
                  <span>· {m.status}</span>
                )}
              </div>
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>

      {error && <p className="sms-chat-error">{error}</p>}

      <form className="sms-chat-composer" onSubmit={handleSend}>
        <textarea
          className="sms-chat-input"
          rows={2}
          value={draft}
          onChange={(e) => {
            draftDirtyRef.current = true;
            setDraft(e.target.value);
          }}
          onKeyDown={handleKeyDown}
          placeholder={SMS_TEXT.textEnterToSend(
            displayPhone(activeOption.number) || activeOption.number,
          )}
          maxLength={1600}
        />
        <button
          type="submit"
          className="primary-btn sms-chat-send"
          disabled={sending || !draft.trim()}
        >
          <Send size={14} />
          {sending ? SMS_TEXT.sending : SMS_TEXT.send}
        </button>
      </form>
    </div>
  );
}
