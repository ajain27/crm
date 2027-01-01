import { displayPhone } from "../../../utils/utils";
import { useDial } from "./dialContext";
import { LEADS_TEXT } from "../../../constants/strings";

// A phone number that calls through the power dialer when clicked. `onDial`
// (given the number) opens a page's own dialer; without it the number is
// dialed as `contact` ({ lead } or { name, address, state, source }). Plain
// text for users who can't dial. Not a <button>: some show inside one.
export default function DialLink({
  phone,
  contact,
  onDial,
  className = "leads-contact-link",
  children,
}) {
  const dialContact = useDial();
  const dial =
    onDial || (dialContact && ((p) => dialContact({ ...contact, phone: p })));
  const text = children || displayPhone(phone);
  if (!dial) return <span>{text}</span>;

  function handle(e) {
    // Neither the row it's in nor the field it labels.
    e.preventDefault();
    e.stopPropagation();
    dial(phone);
  }
  return (
    <span
      role="button"
      tabIndex={0}
      className={`${className} dial-link`}
      title={LEADS_TEXT.callThroughThePowerDialer(displayPhone(phone))}
      onClick={handle}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") handle(e);
      }}
    >
      {text}
    </span>
  );
}
