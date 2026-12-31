import { useEffect, useRef, useState } from "react";
import {
  moveCallToDeal,
  subscribeDialContacts,
} from "../../../firebase/dialContactStore";
import { pendingCallsOf } from "../../../utils/dialContactShared";
import { dealAddress, sameAddress } from "../leadDuplicates";

// Calls to a listing's agent are logged on the agent, who can have many
// listings. Once the home called about is a deal (it is already, or it's
// added to the CRM later), the call's notes go on the deal's notes too.
export default function useCallNotesToDeals({ userId, deals, enabled }) {
  const [contacts, setContacts] = useState([]);
  // Each call is tried once; a failed one again the next time the app loads.
  const tried = useRef(new Set());

  useEffect(() => {
    setContacts([]);
    if (!enabled || !userId) return undefined;
    return subscribeDialContacts(userId, setContacts, (err) =>
      console.error("Couldn't load the calls to agents", err),
    );
  }, [userId, enabled]);

  useEffect(() => {
    for (const contact of contacts) {
      for (const call of pendingCallsOf(contact)) {
        const deal = deals.find((d) =>
          sameAddress(dealAddress(d), call.address),
        );
        const key = `${contact.id}|${call.address}|${call.line}`;
        if (!deal || tried.current.has(key)) continue;
        tried.current.add(key);
        moveCallToDeal(contact.id, deal.id, call).catch((err) =>
          console.error("Couldn't add the call to the deal's notes", err),
        );
      }
    }
  }, [contacts, deals]);
}
