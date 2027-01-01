import { Send } from "lucide-react";
import { SMS_TEXT } from "../../constants/strings";
import UnreadSmsBadge, { ListingUnreadBadge } from "./UnreadSmsBadge";
import { useTextedAt, useUnreadSms } from "./unreadSmsContext";

// "Texted", once someone was sent a text from the app; hovering says when.
function TextedPill({ at }) {
  return at ? (
    <span
      className="analysis-pill sms-texted-pill"
      title={SMS_TEXT.lastTexted(new Date(at).toLocaleDateString("en-US"))}
    >
      <Send size={11} aria-hidden="true" />
      {SMS_TEXT.texted}
    </span>
  ) : null;
}

// Where things stand by text, on a lead's row or card: whether any of its
// numbers was texted, and how many replies are unread.
export default function SmsPills({ phones }) {
  return (
    <>
      <TextedPill at={useTextedAt(phones)} />
      <UnreadSmsBadge phones={phones} />
    </>
  );
}

// For a listed home: "Texted" once its agent was texted about it.
export function ListingTextedPill({ address }) {
  return <TextedPill at={useUnreadSms()?.textedAtForListing(address)} />;
}

export function ListingSmsPills({ address }) {
  return (
    <>
      <ListingTextedPill address={address} />
      <ListingUnreadBadge address={address} />
    </>
  );
}
