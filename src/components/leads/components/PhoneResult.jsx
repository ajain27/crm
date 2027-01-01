import { phoneResultKey, phoneResultLabel } from "../dialer/dialerQueue";
import { LEADS_TEXT } from "../../../constants/strings";

// A small tag beside a phone number: how the power dialer's last call to it
// went ("Wrong number", "No answer"…). Nothing for a number not called.
export default function PhoneResult({ phone, results }) {
  const outcome = results?.[phoneResultKey(phone)];
  const label = phoneResultLabel(outcome);
  return label ? (
    <span
      className={`phone-result phone-result--${outcome}`}
      title={LEADS_TEXT.lastCallToThisNumber(label)}
    >
      {label}
    </span>
  ) : null;
}
