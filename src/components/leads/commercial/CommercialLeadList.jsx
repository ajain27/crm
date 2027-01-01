import TableRow from "../../elements/TableRow";
import { Globe } from "lucide-react";
import { AccordionHeaderCell } from "../../elements/elements";
import LeadListPanel, {
  LeadCallFilter,
  LeadQualityFilter,
  LeadClearFilters,
  LeadSearchInput,
  LeadStateFilter,
} from "../components/LeadListPanel";
import {
  CallCell,
  DeleteCell,
  EmailCell,
  PhoneCell,
  QualityCell,
  qualityRowClass,
  CardSelectCheckbox,
  SelectAllHeader,
  SelectCell,
  SourceCell,
} from "../components/LeadTableCells";
import LeadImportButton from "../components/LeadImportButton";
import AddLeadButton from "../components/AddLeadButton";
import LeadDedupeButton from "../components/LeadDedupeButton";
import LeadExportButton from "../components/LeadExportButton";
import PowerDialButton from "../dialer/PowerDialButton";
import LeadBulkDeleteButton from "../components/LeadBulkDeleteButton";
import {
  leadMatchesSearch,
  matchesCallFilter,
  matchesQualityFilter,
  matchesStateFilter,
  sellerNameOf,
} from "../leadUtils";
import AnalysisPill from "../../museAnalysis/AnalysisPill";
import UnreadSmsBadge from "../../sms/UnreadSmsBadge";
import { LEADS_TEXT } from "../../../constants/strings";

export default function CommercialLeadList({
  leads,
  listState,
  onImport,
  onRemoveDuplicates,
  onAddLead,
  onOpen,
  onDelete,
  onBulkDelete,
  onSetCalls,
  onSetLeadQuality,
  onStartDialer,
  onChat,
}) {
  const { selectedIds } = listState;
  const filtered = leads.filter(
    (l) =>
      leadMatchesSearch(l, listState.search) &&
      matchesStateFilter(l, listState.filters.state) &&
      matchesCallFilter(l, listState.filters.called) &&
      matchesQualityFilter(l, listState.filters.quality),
  );
  const selectedLeads = leads.filter((l) => selectedIds.has(l.id));

  const selectAll = { ids: filtered.map((l) => l.id), selectedLeads };

  const filterBar = (
    <>
      <LeadSearchInput
        value={listState.search}
        onChange={listState.setSearch}
        placeholder={LEADS_TEXT.searchAnythingNameAddressCityZip}
      />
      <LeadStateFilter listState={listState} leads={leads} />
      <LeadCallFilter listState={listState} />
      <LeadQualityFilter listState={listState} />
      <LeadClearFilters listState={listState} />
    </>
  );

  const listActions = (
    <>
      {onAddLead && <AddLeadButton onClick={onAddLead} />}
      <LeadImportButton onImport={onImport} />
      {onRemoveDuplicates && (
        <LeadDedupeButton leads={leads} onRemove={onRemoveDuplicates} />
      )}
    </>
  );

  const selectionActions = (
    <>
      {onStartDialer && (
        <PowerDialButton
          selectedLeads={selectedLeads}
          uncalledLeads={filtered.filter((l) => !(Number(l.callCount) > 0))}
          onStart={(queue) => {
            listState.clearSelection();
            onStartDialer(queue);
          }}
        />
      )}
      <LeadBulkDeleteButton
        selectedLeads={selectedLeads}
        listState={listState}
        onDelete={onBulkDelete}
      />
      <LeadExportButton
        selectedLeads={selectedLeads}
        listTitle={LEADS_TEXT.commercialLeads}
      />
    </>
  );

  return (
    <LeadListPanel
      title={LEADS_TEXT.commercialLeadList}
      totalCount={leads.length}
      filteredLeads={filtered}
      listState={listState}
      filters={filterBar}
      actions={listActions}
      selectionActions={selectionActions}
      selectAll={selectAll}
      noLeadsSubtitle={LEADS_TEXT.noCommercialLeadsYet}
      noLeadsMessage={LEADS_TEXT.addYourFirstCommercialLeadAbove}
      revealDelay="140ms"
      resizeKey="Commercial Leads"
    >
      {(pageLeads) => (
        <>
          <thead>
            <TableRow>
              <SelectAllHeader {...selectAll} listState={listState} />
              <th></th>
              <th data-column="keep">{LEADS_TEXT.name}</th>
              <th>{LEADS_TEXT.sellerName}</th>
              <th>{LEADS_TEXT.address}</th>
              <th>{LEADS_TEXT.state}</th>
              <th>{LEADS_TEXT.source}</th>
              <th>{LEADS_TEXT.website}</th>
              <th>{LEADS_TEXT.email}</th>
              <th>{LEADS_TEXT.phone}</th>
              <th>{LEADS_TEXT.called}</th>
              <th>{LEADS_TEXT.quality}</th>
            </TableRow>
          </thead>
          <tbody>
            {pageLeads.map((lead) => (
              <TableRow
                key={lead.id}
                className={qualityRowClass(lead.quality).trim() || undefined}
                onClick={() => onOpen(lead)}
                style={{ cursor: "pointer" }}
              >
                <SelectCell
                  checked={selectedIds.has(lead.id)}
                  onToggle={() => listState.toggleSelected(lead.id)}
                />
                <DeleteCell onDelete={() => onDelete(lead.id)} />
                <AccordionHeaderCell
                  leading={
                    <CardSelectCheckbox
                      checked={selectedIds.has(lead.id)}
                      onToggle={() => listState.toggleSelected(lead.id)}
                    />
                  }
                  id={lead.id}
                  label={LEADS_TEXT.name}
                  value={
                    <>
                      {lead.name || "—"}
                      <AnalysisPill records={[lead]} />
                      <UnreadSmsBadge phones={[lead.phone, lead.phone2]} />
                    </>
                  }
                  card={{
                    title: (
                      <>
                        {sellerNameOf(lead) || lead.name || "—"}
                        <AnalysisPill records={[lead]} />
                        <UnreadSmsBadge phones={[lead.phone, lead.phone2]} />
                      </>
                    ),
                    subtitle: lead.address,
                  }}
                />
                <td data-label={LEADS_TEXT.sellerName}>
                  {sellerNameOf(lead) || "—"}
                </td>
                <td
                  className="leads-address-cell"
                  data-label={LEADS_TEXT.address}
                >
                  {lead.address}
                </td>
                <td data-label={LEADS_TEXT.state}>{lead.state || "—"}</td>
                <SourceCell source={lead.source} />
                <td data-label={LEADS_TEXT.website}>
                  {lead.website ? (
                    <a
                      href={lead.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="leads-mls-link"
                      title={lead.website}
                      // Open the site without also opening the lead.
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Globe size={12} />
                      {LEADS_TEXT.site}
                    </a>
                  ) : (
                    "—"
                  )}
                </td>
                <EmailCell email={lead.sellerEmail || lead.email} />
                <PhoneCell
                  phone={lead.phone}
                  phone2={lead.phone2}
                  lead={lead}
                  onChat={
                    onChat
                      ? () =>
                          onChat({
                            lead,
                            phones: [lead.phone, lead.phone2].filter(Boolean),
                          })
                      : undefined
                  }
                />
                <CallCell
                  count={lead.callCount}
                  onChange={(count) => onSetCalls(lead, count)}
                />
                <QualityCell
                  quality={lead.quality}
                  onMarkGood={() => onSetLeadQuality(lead, "good")}
                  onMarkBad={() => onSetLeadQuality(lead, "bad")}
                  onClear={() => onSetLeadQuality(lead, "")}
                />
              </TableRow>
            ))}
          </tbody>
        </>
      )}
    </LeadListPanel>
  );
}
