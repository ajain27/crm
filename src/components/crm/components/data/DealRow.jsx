import TableRow from "../../../elements/TableRow";
import {
  ReadOnlyCell,
  AccordionHeaderCell,
  Badge,
} from "../../../elements/elements";
import { currency } from "../../../../utils/utils";
import {
  CallCell,
  EmailCell,
  NotesCell,
  PhoneCell,
  SellerPropertiesBadge,
} from "../../../leads/components/LeadTableCells";
import { callCountOf } from "./comps/notesTable";
import { dealLeadDetail, isDealRejected, isDealWithdrawn } from "../crmConfig";
import AnalysisPill from "../../../museAnalysis/AnalysisPill";
import SmsPills from "../../../sms/SmsPills";
import { dealPhones } from "../../../../utils/dealDialShared";
import { CRM_TEXT } from "../../../../constants/strings";

function formatFullAddress(deal) {
  const stateZip = [deal.state, deal.zipCode].filter(Boolean).join(" ");
  return [deal.address, deal.city, stateZip].filter(Boolean).join(", ");
}

// `onSetCalls(deal, count)` changes how many times the seller was called;
// `onDial(deal)`, optional, calls them through the power dialer.
// `group` is every property of this deal's seller on the tab; they share
// this row, which lists each address.
function DealRow({
  deal,
  group = [deal],
  index,
  onRowDetailClick,
  onSetCalls,
  onDial,
  onChat,
  showColdCaller = false,
  coldCallerName = "",
}) {
  const isRejected = isDealRejected(deal);
  // Made inactive by hand: greyed out like a withdrawn offer.
  const isWithdrawn = isDealWithdrawn(deal) || deal.inactive === true;

  // Expressed as a data attribute (not a className) so the row's React-controlled
  // className stays constant and never clobbers the imperatively-added
  // `is-revealed` reveal class when the deal's status changes.
  const rowStatus =
    (deal.closed || "No") === "Yes"
      ? "closed"
      : isRejected
        ? "rejected"
        : isWithdrawn
          ? "withdrawn"
          : undefined;

  const sellerName = [deal.sellerFirstName, deal.sellerLastName]
    .filter(Boolean)
    .join(" ");

  const statusPills = (
    <>
      <AnalysisPill records={group} />
      <SmsPills phones={group.flatMap(dealPhones)} />
    </>
  );

  // On smaller screens the address heads a card that opens to show the
  // rest; a click anywhere else (or on the table row) opens the deal.
  function handleTrClick(e) {
    const tag = e.target.tagName.toLowerCase();
    if (["button", "svg", "path"].includes(tag)) return;
    onRowDetailClick(deal);
  }

  return (
    <TableRow
      data-deal-id={deal.id}
      data-reveal
      data-status={rowStatus}
      style={{ "--reveal-delay": `${index * 35}ms` }}
      className="clickable-row"
      onClick={handleTrClick}
    >
      <AccordionHeaderCell
        id={deal.id}
        label={CRM_TEXT.address}
        value={
          <>
            {group.length > 1 ? (
              <span className="leads-seller-addresses">
                {group.map((d) => (
                  <span key={d.id}>{formatFullAddress(d) || "—"}</span>
                ))}
              </span>
            ) : (
              formatFullAddress(deal)
            )}
            {statusPills}
          </>
        }
        valueClassName="readonly-input addr-cell"
        card={{
          title: (
            <>
              {sellerName}
              <SellerPropertiesBadge count={group.length} />
              {statusPills}
            </>
          ),
          subtitle: group.map(formatFullAddress).join("  ·  "),
        }}
      />
      <ReadOnlyCell
        value={deal.arv ? currency(deal.arv) : "—"}
        label={CRM_TEXT.arv}
      />
      <ReadOnlyCell
        value={deal.mao ? currency(deal.mao) : "—"}
        label={CRM_TEXT.mao}
      />
      <ReadOnlyCell
        value={deal.rehabCost ? currency(deal.rehabCost) : "—"}
        label={CRM_TEXT.rehab}
      />
      <td data-label={CRM_TEXT.offerSent}>
        <Badge value={deal.offerStatus || "Not Sent"} />
      </td>
      {/* The seller heads the card, so only the table shows this. */}
      <td className="acc-col-hide-mobile" data-label={CRM_TEXT.seller}>
        <span className="readonly-input">
          {sellerName || "—"}
          <SellerPropertiesBadge count={group.length} />
        </span>
      </td>
      {/* Card-only, like the address and notes below. */}
      <EmailCell
        className="acc-col-card-only dt-card-contact"
        email={dealLeadDetail(deal, "sellerEmail")}
      />
      <PhoneCell
        className="dt-card-contact"
        phones={[
          deal.sellerPhone || deal.agentPhone,
          ...(deal.sellerPhones || []),
        ]}
        lead={deal}
        onDial={onDial ? (phone) => onDial(deal, phone) : undefined}
        onChat={
          onChat
            ? () =>
                onChat({
                  deal,
                  phones: [
                    deal.sellerPhone || deal.agentPhone,
                    ...(deal.sellerPhones || []),
                  ].filter(Boolean),
                })
            : undefined
        }
      />
      {onSetCalls && (
        <CallCell
          count={callCountOf(deal)}
          onChange={(count) => onSetCalls(deal, count)}
        />
      )}
      {showColdCaller && (
        <td data-label="Cold Caller">{coldCallerName || "—"}</td>
      )}
      {/* Card-only (an open card reads like a lead's): the address and the
          full notes. */}
      <td
        className="acc-col-card-only dt-card-contact"
        data-label={CRM_TEXT.address}
      >
        {group.map(formatFullAddress).filter(Boolean).join("  ·  ") || "—"}
      </td>
      <NotesCell
        className="acc-col-card-only"
        notes={deal.notes}
        record={deal}
      />
    </TableRow>
  );
}

export default DealRow;
