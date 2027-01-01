import { createContext, useContext } from "react";
import { normalizeSmsPhones } from "../../utils/smsShared";

// Text replies the user hasn't read: { countFor(phoneKey), countForListing(
// address), markRead(phoneKey, upTo) }, and when someone was last texted:
// { textedAt(phoneKey), textedAtForListing(address) }, from UnreadSmsProvider. Null for
// users without text messages.
export const UnreadSmsContext = createContext(null);
export const useUnreadSms = () => useContext(UnreadSmsContext);

// How many unread replies came from any of these numbers.
export function useUnreadCount(phones) {
  const unread = useUnreadSms();
  if (!unread) return 0;
  return normalizeSmsPhones(phones).reduce(
    (total, { key }) => total + unread.countFor(key),
    0,
  );
}

// When any of these numbers was last texted, or "".
export function useTextedAt(phones) {
  const sms = useUnreadSms();
  if (!sms) return "";
  return normalizeSmsPhones(phones).reduce((last, { key }) => {
    const at = sms.textedAt(key);
    return at > last ? at : last;
  }, "");
}
