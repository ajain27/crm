import TableRow from "../../elements/TableRow";
import { useState } from "react";
import { AccordionHeaderCell } from "../../elements/elements";
import { formatDate } from "../../../utils/utils";
import LeadListPanel, {
  LeadCallFilter,
  LeadQualityFilter,
  LeadClearFilters,
  LeadSearchInput,
  LeadStateFilter,
} from "../components/LeadListPanel";
import {
  AutomationCell,
  CrmCell,
  DateAddedCell,
  DeleteCell,
  EmailCell,
  NotesCell,
  PhoneCell,
  CallCell,
  QualityCell,
  qualityRowClass,
  CardSelectCheckbox,
  SelectAllHeader,
  SelectCell,
  SellerAddresses,
  SellerPropertiesBadge,
} from "../components/LeadTableCells";
import MarkBadLeadModal from "../components/MarkBadLeadModal";
import LeadExportButton from "../components/LeadExportButton";
import LeadImportButton from "../components/LeadImportButton";
import AddLeadButton from "../components/AddLeadButton";
import LeadDedupeButton from "../components/LeadDedupeButton";
import LeadBulkDeleteButton from "../components/LeadBulkDeleteButton";
import PowerDialButton from "../dialer/PowerDialButton";
import {
  groupLeadsBySeller,
  leadMatchesSearch,
  matchesCallFilter,
  matchesQualityFilter,
  matchesStateFilter,
  sellerGroupPhoneResults,
  sellerGroupPhones,
  sellerNameOf,
} from "../leadUtils";
import AnalysisPill from "../../museAnalysis/AnalysisPill";
import UnreadSmsBadge from "../../sms/UnreadSmsBadge";
import { LEADS_TEXT } from "../../../constants/strings";

// PPC leads are tinted by their PPC rating, the others by their own.
function rowClassName(lead, clickable, isPpc, readOnly) {
  const quality = readOnly
    ? ""
    : qualityRowClass(isPpc ? lead.ppcQuality : lead.quality);
  return `${clickable ? "clickable-row" : ""}${quality}`;
}

// Campaign lead list, shared by the PPC, PPL and Cold Calling tabs. `readOnly` (for
// PPC-only users) hides selection, quality, delete, CRM and automation, and
// stops rows from opening the detail modal. On the PPC tab
// (`onSetQuality`), leads are rated with a reason when bad, and bad ones
// don't open; on the others the thumbs (`onSetLeadQuality`) just mark them.
// `badLeads`: this list's bad leads when they're kept on another tab (Cold
// Calling's Bad Leads); the "Bad leads" rating filter shows them here.
export default function CampaignLeadList({
  title,
  leads,
  badLeads = [],
  listState,
  readOnly = false,
  statusMessage,
  noLeadsSubtitle,
  noLeadsMessage,
  onOpen,
  onDelete,
  onBulkDelete,
  onSetQuality,
  onSetLeadQuality,
  onSetCalls,
  onAddToCrm,
  onRunAutomation,
  onStopAutomation,
  onImport,
  onRemoveDuplicates,
  onAddLead,
  onStartDialer,
  onChat,
}) {
  const [badModalLead, setBadModalLead] = useState(null);
  const { selectedIds } = listState;
  const isPpc = Boolean(onSetQuality);
  const showQuality = !readOnly && (isPpc || Boolean(onSetLeadQuality));
  const showCalls = !readOnly && Boolean(onSetCalls);
  const qualityField = isPpc ? "ppcQuality" : "quality";

  const showingBad = showQuality && listState.filters.quality === "bad";
  const rows = showingBad ? [...leads, ...badLeads] : leads;

  const filtered = rows.filter(
    (l) =>
      leadMatchesSearch(l, listState.search) &&
      matchesStateFilter(l, listState.filters.state) &&
      (!showCalls || matchesCallFilter(l, listState.filters.called)) &&
      (!showQuality ||
        matchesQualityFilter(l, listState.filters.quality, qualityField)),
  );

  const selectedLeads = rows.filter((l) => selectedIds.has(l.id));
  // A seller's properties share one row (the first listed), opening to a
  // tab for each.
  const sellerGroups = groupLeadsBySeller(filtered);
  const groupOf = new Map(sellerGroups.map((g) => [g[0].id, g]));

  const selectAll = {
    ids: filtered.map((l) => l.id),
    selectedLeads,
    idsOfRow: (lead) => groupOf.get(lead.id).map((g) => g.id),
  };

  const filterBar = (
    <>
      <LeadSearchInput
        value={listState.search}
        onChange={listState.setSearch}
        placeholder={LEADS_TEXT.searchAnythingNameAddressCityZip}
      />
      <LeadStateFilter listState={listState} leads={rows} />
      {showCalls && <LeadCallFilter listState={listState} />}
      {showQuality && <LeadQualityFilter listState={listState} />}
      <LeadClearFilters listState={listState} />
    </>
  );

  const listActions = (
    <>
      {onAddLead && <AddLeadButton onClick={onAddLead} />}
      {onImport && <LeadImportButton onImport={onImport} />}
      {onRemoveDuplicates && (
        <LeadDedupeButton leads={leads} onRemove={onRemoveDuplicates} />
      )}
    </>
  );

  const selectionActions = (
    <>
      {onStartDialer && !showingBad && (
        <PowerDialButton
          selectedLeads={selectedLeads}
          uncalledLeads={sellerGroups
            .map((g) => g[0])
            .filter((l) => !(Number(l.callCount) > 0))}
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
        listTitle={title}
        includeAgent={false}
      />
    </>
  );

  return (
    <>
      <LeadListPanel
        title={title}
        totalCount={rows.length}
        filteredLeads={sellerGroups.map((g) => g[0])}
        matchCount={filtered.length}
        listState={listState}
        filters={filterBar}
        actions={readOnly ? undefined : listActions}
        selectionActions={selectionActions}
        selectAll={readOnly ? undefined : selectAll}
        statusMessage={statusMessage}
        noLeadsSubtitle={noLeadsSubtitle}
        noLeadsMessage={noLeadsMessage}
        resizeKey={title}
      >
        {(pageLeads) => (
          <>
            <thead>
              <TableRow>
                {!readOnly && (
                  <>
                    <SelectAllHeader {...selectAll} listState={listState} />
                    <th></th>
                  </>
                )}
                <th data-column="keep">{LEADS_TEXT.sellerName}</th>
                <th>{LEADS_TEXT.email}</th>
                <th>{LEADS_TEXT.phone}</th>
                <th>{LEADS_TEXT.address}</th>
                <th>{LEADS_TEXT.notes}</th>
                <th>{LEADS_TEXT.added}</th>
                {!readOnly && (
                  <>
                    {showCalls && <th>{LEADS_TEXT.called}</th>}
                    {showQuality && <th>{LEADS_TEXT.quality}</th>}
                    <th></th>
                    <th></th>
                  </>
                )}
              </TableRow>
            </thead>
            <tbody>
              {pageLeads.map((lead) => {
                const isBad = isPpc && !readOnly && lead.ppcQuality === "bad";
                const clickable = !readOnly && !isBad;
                const group = groupOf.get(lead.id);
                const groupIds = group.map((g) => g.id);
                const selected = groupIds.every((id) => selectedIds.has(id));
                const toggle = () =>
                  listState.setManySelected(groupIds, !selected);
                const name = (
                  <>
                    {sellerNameOf(lead) || "—"}
                    <SellerPropertiesBadge count={group.length} />
                    <AnalysisPill records={group} />
                    <UnreadSmsBadge phones={sellerGroupPhones(group)} />
                  </>
                );
                return (
                  <TableRow
                    key={lead.id}
                    onClick={clickable ? () => onOpen(lead) : undefined}
                    className={rowClassName(lead, clickable, isPpc, readOnly)}
                  >
                    {!readOnly && (
                      <>
                        <SelectCell checked={selected} onToggle={toggle} />
                        <DeleteCell
                          onDelete={() =>
                            group.length > 1
                              ? onBulkDelete(group)
                              : onDelete(lead.id)
                          }
                        />
                      </>
                    )}
                    <AccordionHeaderCell
                      leading={
                        !readOnly && (
                          <CardSelectCheckbox
                            checked={selected}
                            onToggle={toggle}
                          />
                        )
                      }
                      id={lead.id}
                      label={LEADS_TEXT.sellerName}
                      value={name}
                      card={{
                        title: name,
                        subtitle: group.map((g) => g.address).join("  ·  "),
                        aside: (
                          <span className="leads-accordion-date">
                            {formatDate(lead.dateAdded)}
                          </span>
                        ),
                      }}
                    />
                    <EmailCell email={lead.email} />
                    <PhoneCell
                      phones={sellerGroupPhones(group)}
                      results={sellerGroupPhoneResults(group)}
                      lead={lead}
                      onChat={
                        onChat && !readOnly
                          ? () =>
                              onChat({
                                lead,
                                phones: sellerGroupPhones(group),
                              })
                          : undefined
                      }
                    />
                    <td
                      className="leads-address-cell"
                      data-label={LEADS_TEXT.address}
                    >
                      <SellerAddresses leads={group} />
                    </td>
                    <NotesCell notes={lead.notes} />
                    <DateAddedCell date={lead.dateAdded} />
                    {!readOnly && (
                      <>
                        {showCalls && (
                          <CallCell
                            count={lead.callCount}
                            onChange={(count) => onSetCalls(lead, count)}
                          />
                        )}
                        {showQuality &&
                          (isPpc ? (
                            <QualityCell
                              quality={lead.ppcQuality}
                              onMarkGood={() => onSetQuality(lead, "good")}
                              onMarkBad={() => setBadModalLead(lead)}
                              onClear={() => onSetQuality(lead, "")}
                            />
                          ) : (
                            <QualityCell
                              quality={lead.quality}
                              onMarkGood={() => onSetLeadQuality(lead, "good")}
                              onMarkBad={() => onSetLeadQuality(lead, "bad")}
                              onClear={() => onSetLeadQuality(lead, "")}
                            />
                          ))}
                        <CrmCell
                          isBad={isBad}
                          onAdd={() => onAddToCrm(lead.id)}
                        />
                        <AutomationCell
                          lead={lead}
                          isBad={isBad}
                          onRun={() => onRunAutomation(lead)}
                          onStop={() => onStopAutomation(lead)}
                        />
                      </>
                    )}
                  </TableRow>
                );
              })}
            </tbody>
          </>
        )}
      </LeadListPanel>

      {badModalLead && (
        <MarkBadLeadModal
          lead={badModalLead}
          onConfirm={(reason) => onSetQuality(badModalLead, "bad", reason)}
          onClose={() => setBadModalLead(null)}
        />
      )}
    </>
  );
}
