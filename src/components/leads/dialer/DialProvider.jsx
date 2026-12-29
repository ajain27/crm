import { useCallback, useRef, useState } from "react";
import {
  openDialContact,
  saveDialContactCall,
} from "../../../firebase/dialContactStore";
import { dialContactId } from "../../../utils/dialContactShared";
import { toE164 } from "../../../utils/voiceShared";
import PowerDialer from "./PowerDialer";
import { DialContext } from "./dialContext";
import { CONTACT_OUTCOMES, callNoteLine } from "./dialerQueue";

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
export default function DialProvider({ currentUser, enabled, children }) {
  const [contact, setContact] = useState(null);
  // One call at a time, from the first click.
  const openRef = useRef(false);
  const userId = currentUser?.id;

  const dial = useCallback(
    async ({ phone, name, address, state, source }) => {
      if (openRef.current) return;
      // Without an extension, which is typed on the dialer's keypad.
      const number = toE164(String(phone || "").replace(/\s*(x|ext).*$/i, ""));
      if (!number) {
        alert(`${phone} isn't a US phone number that can be dialed.`);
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
        alert("Couldn't open the power dialer. Check your connection.");
      }
    },
    [userId],
  );

  async function handleLog(_lead, { outcome, notes, phoneResults }) {
    const callCount = (Number(contact.callCount) || 0) + 1;
    const patch = {
      callCount,
      lastCalledAt: new Date().toISOString(),
      phoneResults: { ...contact.phoneResults, ...phoneResults },
      notes: [contact.notes, callNoteLine({ count: callCount, outcome, notes })]
        .filter(Boolean)
        .join("\n"),
    };
    await saveDialContactCall(contact.id, patch);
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
