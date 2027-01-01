// Search across every lead list at once: Residential, Commercial, PPC, PPL,
// Cold Calling, Bad Leads and County Records, and the CRM's deals (where a
// lead goes when it's added to the CRM).

import {
  leadAddress,
  leadMatchesSearch,
  leadTabOf,
  matchesQuery,
  sellerNameOf,
} from "./leadUtils";
import {
  countyRecordFields,
  phoneNumbers,
} from "./countyRecords/countyRecordDeal";
import { LEADS_TEXT } from "../../constants/strings.js";

// Result groups, in the Leads page's tab order.
export const SEARCH_GROUPS = [
  { id: "residential", label: LEADS_TEXT.residential },
  { id: "commercial", label: LEADS_TEXT.commercial },
  { id: "ppc", label: LEADS_TEXT.ppc },
  { id: "ppl", label: LEADS_TEXT.ppl },
  { id: "coldcall", label: LEADS_TEXT.coldCalling },
  { id: "badleads", label: LEADS_TEXT.badLeads },
  { id: "county", label: LEADS_TEXT.countyRecords },
  { id: "crm", label: LEADS_TEXT.inCrm },
];

// What a CRM deal is searched by: its address, the seller and the notes
// (not its prices, so a phone number doesn't match an ARV).
export function dealSearchValues(deal) {
  return [
    deal.address,
    deal.city,
    deal.state,
    deal.zipCode,
    deal.sellerFirstName,
    deal.sellerLastName,
    deal.sellerPhone,
    ...(deal.sellerPhones || []),
    deal.sellerEmail,
    ...(deal.sellerEmails || []),
    deal.notes,
    deal.source,
  ].filter((v) => typeof v === "string" || typeof v === "number");
}

// CRM deals matching `query`, to show beside the leads.
export function searchDeals(deals, query) {
  return (deals || [])
    .filter((deal) => matchesQuery(dealSearchValues(deal), query))
    .map((deal) => ({
      key: `deal-${deal.id}`,
      group: "crm",
      deal,
      name: [deal.sellerFirstName, deal.sellerLastName]
        .filter(Boolean)
        .join(" "),
      address: [deal.address, deal.city, deal.state].filter(Boolean).join(", "),
      phones: [deal.sellerPhone, ...(deal.sellerPhones || [])].filter(Boolean),
    }));
}

export { matchesQuery };

// Leads (from every tab) matching `query` in any field, each with its
// tab.
export function searchLeads(leads, query) {
  return leads
    .filter((lead) => leadMatchesSearch(lead, query))
    .map((lead) => ({
      key: `lead-${lead.id}`,
      group: leadTabOf(lead),
      lead,
      name: sellerNameOf(lead) || lead.name || "",
      address: leadAddress(lead),
      phones: [lead.phone, lead.phone2].filter(Boolean),
    }));
}

// County records matching `query` in any column. `lists` are
// { id, name, columns, rows, deletedRows }.
export function searchCountyRecords(lists, query) {
  return lists.flatMap((list) => {
    const deleted = new Set(list.deletedRows || []);
    return list.rows.flatMap((row, rowIndex) => {
      if (deleted.has(rowIndex) || !matchesQuery(row, query)) return [];
      const fields = countyRecordFields(list.columns, row);
      return [
        {
          key: `county-${list.id}-${rowIndex}`,
          group: "county",
          importId: list.id,
          rowIndex,
          listName: list.name,
          name: fields.ownerName,
          address: fields.address,
          phones: fields.phones.length
            ? fields.phones
            : phoneNumbers(fields.phone),
        },
      ];
    });
  });
}
