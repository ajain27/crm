import { CopyButton, TextLink } from "../components/LeadTableCells";
import DialLink from "../dialer/DialLink";
import PhoneResult from "../components/PhoneResult";
import { displayPhone } from "../../../utils/utils";
import { PHONE_NUMBER } from "./countyRecordDeal";
import { LEADS_TEXT } from "../../../constants/strings";

// Phone text as links that call through the power dialer (`onDial`, given
// the number), each with a text link. Every number in
// it is linked (some exports put several in one cell); other text stays as
// is. `textBody` prefills the text message, as on deals and leads;
// `results` says how the last call to each number went.
export default function PhoneLinks({ value, textBody, results, onDial }) {
  const text = String(value || "");
  const parts = [];
  let last = 0;
  for (const match of text.matchAll(PHONE_NUMBER)) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    parts.push(
      <span key={match.index} className="leads-phone">
        <DialLink phone={match[0]} onDial={onDial} />
        <PhoneResult phone={match[0]} results={results} />
        <TextLink phone={match[0]} body={textBody} />
        <CopyButton
          text={displayPhone(match[0])}
          label={LEADS_TEXT.copy(match[0])}
        />
      </span>,
    );
    last = match.index + match[0].length;
  }
  if (parts.length === 0) return text;
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}
