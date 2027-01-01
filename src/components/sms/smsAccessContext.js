import { createContext, useContext } from "react";

// Controls whether Text (sms:) and live SMS Chat buttons/drawers are enabled
// for the current user. Defaults to true so standalone component tests work.
export const SmsAccessContext = createContext(true);

export function useCanSms() {
  return useContext(SmsAccessContext);
}
