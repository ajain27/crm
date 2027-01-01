import { useCallback, useEffect, useMemo, useState } from "react";
import {
  saveSmsThreadRead,
  subscribeToInboundSms,
  subscribeToSentSms,
  subscribeToSmsReads,
} from "../../firebase/smsStore";
import { dealAddressMatcher } from "../leads/leadDuplicates";
import { smsThreadKey } from "../../utils/smsShared";
import { UnreadSmsContext } from "./unreadSmsContext";

const later = (a = "", b = "") => (a > b ? a : b);
const threadOf = (m) => m.threadKey || smsThreadKey(m.phone);

// What texts about a listed home are saved as (On Market Deals, its Sniper).
const LISTING_RECORDS = ["on-market", "sniper"];

// Keeps count, live, of the text replies this user hasn't read, and of who
// was texted (by anyone), for the badges on leads, deals and homes. A conversation is read up to the newest
// reply on screen when its chat is open, and when it's answered.
export default function UnreadSmsProvider({ userId, enabled, children }) {
  const on = Boolean(enabled && userId);
  const [inbound, setInbound] = useState([]);
  const [sent, setSent] = useState([]);
  // When each conversation was read, by phone key; null until loaded.
  const [reads, setReads] = useState(null);
  // The same, from this tab, in case saving it fails.
  const [readHere, setReadHere] = useState({});

  useEffect(() => {
    setInbound([]);
    setSent([]);
    setReads(null);
    setReadHere({});
    if (!on) return undefined;
    const stops = [
      subscribeToInboundSms(setInbound),
      subscribeToSentSms(setSent),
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

  // Texts sent about listed homes, which have no phone number of their own.
  const sentAboutHomes = useMemo(
    () =>
      sent.filter((m) => m.address && LISTING_RECORDS.includes(m.recordType)),
    [sent],
  );

  // When each number, and each listed home, was last texted.
  const texted = useMemo(() => {
    const lastBy = (messages, keyOf) => {
      const last = new Map();
      for (const m of messages) {
        const key = keyOf(m);
        if (key) last.set(key, later(last.get(key), m.createdAt));
      }
      return last;
    };
    return {
      threads: lastBy(sent, threadOf),
      homes: [...lastBy(sentAboutHomes, (m) => m.address)].map(
        ([address, at]) => ({ at, isAt: dealAddressMatcher([{ address }]) }),
      ),
    };
  }, [sent, sentAboutHomes]);

  // An agent's reply belongs to the home they were last texted about
  // before it.
  const homes = useMemo(
    () =>
      [...unread].flatMap(([key, { count, first }]) => {
        const last = sentAboutHomes
          .filter((m) => threadOf(m) === key && m.createdAt <= first)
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
            textedAt: (key) => texted.threads.get(key) || "",
            textedAtForListing: (address) =>
              texted.homes.reduce(
                (at, h) => (h.isAt(address) ? later(at, h.at) : at),
                "",
              ),
            markRead,
          }
        : null,
    [on, unread, homes, texted, markRead],
  );
  return (
    <UnreadSmsContext.Provider value={value}>
      {children}
    </UnreadSmsContext.Provider>
  );
}
