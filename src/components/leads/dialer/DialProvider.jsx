import { useCallback, useRef, useState } from "react";
import {
  openDialContact,
  saveDialContactCall,
} from "../../../firebase/dialContactStore";
import {
  LISTING_SOURCE,
  dealCallLine,
  dialContactId,
} from "../../../utils/dialContactShared";
import { toE164 } from "../../../utils/voiceShared";
import PowerDialer from "./PowerDialer";
import { DialContext } from "./dialContext";
import { CONTACT_OUTCOMES, callNoteLine } from "./dialerQueue";
import useCallNotesToDeals from "./useCallNotesToDeals";
import { LEADS_TEXT } from "../../../constants/strings";

const NO_DEALS = [];

const asDialLead = (contact) => ({
  id: dialContactId(contact.id),
  sellerName: contact.name,
  phone: contact.phone,
  address: contact.address,
  notes: contact.notes,
  phoneResults: contact.phoneResults,
});

// Lets anything in the app call a number through the power dialer, whoever
// it belongs to (see dialContext.js). `enabled`: whether the user may dial.
// `deals`: the Dashboard's, whose notes get the calls about their listing.
export default function DialProvider({
  currentUser,
  enabled,
  deals = NO_DEALS,
  children,
}) {
  const [contact, setContact] = useState(null);
  // One call at a time, from the first click.
  const openRef = useRef(false);
  const userId = currentUser?.id;
  useCallNotesToDeals({ userId, deals, enabled });

  const dial = useCallback(
    async ({ phone, name, address, state, source }) => {
      if (openRef.current) return;
      // Without an extension, which is typed on the dialer's keypad.
      const number = toE164(String(phone || "").replace(/\s*(x|ext).*$/i, ""));
      if (!number) {
        alert(LEADS_TEXT.isntAUsPhoneNumberThat(phone));
        return;
      }
      openRef.current = true;
      try {
        setContact(
          await openDialContact(userId, {
            phone: number,
            name: name || "",
            address: address || "",
            state: state || "",
            source: source || "",
          }),
        );
      } catch (err) {
        openRef.current = false;
        console.error("Couldn't open the dialer", err);
        alert(LEADS_TEXT.couldntOpenThePowerDialerCheck);
      }
    },
    [userId],
  );

  async function handleLog(_lead, { outcome, notes, phoneResults }) {
    const callCount = (Number(contact.callCount) || 0) + 1;
    const line = callNoteLine({ count: callCount, outcome, notes });
    const patch = {
      callCount,
      lastCalledAt: new Date().toISOString(),
      phoneResults: { ...contact.phoneResults, ...phoneResults },
      notes: [contact.notes, line].filter(Boolean).join("\n"),
    };
    await saveDialContactCall(
      contact.id,
      patch,
      contact.source === LISTING_SOURCE && contact.address
        ? {
            address: contact.address,
            line: dealCallLine(contact.name, line),
            outcome,
            at: patch.lastCalledAt,
          }
        : undefined,
    );
    setContact((prev) => prev && { ...prev, ...patch });
  }

  return (
    <DialContext.Provider value={enabled ? dial : null}>
      {children}
      {contact && (
        <PowerDialer
          queue={[asDialLead(contact)]}
          outcomes={CONTACT_OUTCOMES}
          currentUser={currentUser}
          getLead={() => asDialLead(contact)}
          onLog={handleLog}
          onClose={() => {
            openRef.current = false;
            setContact(null);
          }}
        />
      )}
    </DialContext.Provider>
  );
}
