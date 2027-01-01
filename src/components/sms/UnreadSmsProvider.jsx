import { useCallback, useEffect, useMemo, useState } from "react";
import {
  saveSmsThreadRead,
  subscribeToInboundSms,
  subscribeToListingSms,
  subscribeToSmsReads,
} from "../../firebase/smsStore";
import { dealAddressMatcher } from "../leads/leadDuplicates";
import { smsThreadKey } from "../../utils/smsShared";
import { UnreadSmsContext } from "./unreadSmsContext";

const later = (a = "", b = "") => (a > b ? a : b);
const threadOf = (m) => m.threadKey || smsThreadKey(m.phone);

// Keeps count, live, of the text replies this user hasn't read, for the
// badges on leads, deals and homes. A conversation is read up to the newest
// reply on screen when its chat is open, and when it's answered.
export default function UnreadSmsProvider({ userId, enabled, children }) {
  const on = Boolean(enabled && userId);
  const [inbound, setInbound] = useState([]);
  // Texts sent about listed homes, which have no phone number of their own.
  const [sentAboutHomes, setSentAboutHomes] = useState([]);
  // When each conversation was read, by phone key; null until loaded.
  const [reads, setReads] = useState(null);
  // The same, from this tab, in case saving it fails.
  const [readHere, setReadHere] = useState({});

  useEffect(() => {
    setInbound([]);
    setSentAboutHomes([]);
    setReads(null);
    setReadHere({});
    if (!on) return undefined;
    const stops = [
      subscribeToInboundSms(setInbound),
      subscribeToListingSms(setSentAboutHomes),
      subscribeToSmsReads(userId, setReads),
    ];
    return () => stops.forEach((stop) => stop?.());
  }, [on, userId]);

  const unread = useMemo(() => {
    const threads = new Map();
    if (!reads) return threads;
    for (const m of inbound) {
      const key = threadOf(m);
      if (!key || m.createdAt <= later(reads[key], readHere[key])) continue;
      const thread = threads.get(key) || { count: 0, first: m.createdAt };
      thread.count += 1;
      if (m.createdAt < thread.first) thread.first = m.createdAt;
      threads.set(key, thread);
    }
    return threads;
  }, [inbound, reads, readHere]);

  // An agent's reply belongs to the home they were last texted about
  // before it.
  const homes = useMemo(
    () =>
      [...unread].flatMap(([key, { count, first }]) => {
        const last = sentAboutHomes
          .filter(
            (m) => m.address && threadOf(m) === key && m.createdAt <= first,
          )
          .reduce((a, b) => (a && a.createdAt > b.createdAt ? a : b), null);
        return last
          ? [{ count, isAt: dealAddressMatcher([{ address: last.address }]) }]
          : [];
      }),
    [unread, sentAboutHomes],
  );

  const markRead = useCallback(
    (key, upTo) => {
      if (!on || !key || !upTo) return;
      setReadHere((prev) => ({ ...prev, [key]: later(prev[key], upTo) }));
      saveSmsThreadRead(userId, key, upTo).catch((err) =>
        console.error("Couldn't save that the messages were read", err),
      );
    },
    [on, userId],
  );

  const value = useMemo(
    () =>
      on
        ? {
            countFor: (key) => unread.get(key)?.count || 0,
            countForListing: (address) =>
              homes.reduce((n, h) => (h.isAt(address) ? n + h.count : n), 0),
            markRead,
          }
        : null,
    [on, unread, homes, markRead],
  );
  return (
    <UnreadSmsContext.Provider value={value}>
      {children}
    </UnreadSmsContext.Provider>
  );
}
