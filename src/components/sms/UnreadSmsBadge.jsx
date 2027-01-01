import { MessageSquare } from "lucide-react";
import { SMS_TEXT } from "../../constants/strings";
import { useUnreadCount, useUnreadSms } from "./unreadSmsContext";
import "../museAnalysis/AnalysisPill.css";
import "./UnreadSmsBadge.css";

// "2 unread": how many text replies are waiting, on the lead's row or card.
// Nothing when there are none.
function Badge({ count }) {
  return count > 0 ? (
    <span
      className="sms-unread-badge"
      title={SMS_TEXT.unreadReplies(count)}
      aria-label={SMS_TEXT.unreadReplies(count)}
      role="status"
    >
      <MessageSquare size={11} aria-hidden="true" />
      {SMS_TEXT.unread(count)}
    </span>
  ) : null;
}

export default function UnreadSmsBadge({ phones }) {
  return <Badge count={useUnreadCount(phones)} />;
}

// For a listed home, by its address.
export function ListingUnreadBadge({ address }) {
  return <Badge count={useUnreadSms()?.countForListing(address) || 0} />;
}
