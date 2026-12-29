import { createContext, useContext } from "react";

// How a phone number shown in the app is called: a function ({ phone, lead,
// name, address, state, source }) that opens the power dialer on it, or null
// for users who can't dial. No number is ever called from the user's own
// phone. The app's DialProvider calls anyone; a page with its own dialer
// (Leads) puts its own function here, so the call is logged on the lead.
export const DialContext = createContext(null);
export const useDial = () => useContext(DialContext);
