import TableRow from "../../../elements/TableRow";
import { useState } from "react";
import Pagination from "../../../pagination/Pagination";
import { Select } from "../../../elements/elements";
import {
  createDealFormForSeller,
  getContractVersions,
  isDealInactive,
  isDealInProgress,
  isDealPotential,
  isDealRejected,
  isDealWithdrawn,
  months,
} from "../crmConfig";
import { useDealsSort } from "./hooks/useDealsSort";
import { useDealUpdater } from "./hooks/useDealUpdater";
import { useContractManager } from "./hooks/useContractManager";
import DealRow from "./DealRow";
import NotesModal from "./modals/NotesModal";
import ContractPreviewModal from "./modals/ContractPreviewModal";
import DealDetailModal from "./modals/DealDetailModal";
import LeadDedupeButton from "../../../leads/components/LeadDedupeButton";
import { dealAddress } from "../../../leads/leadDuplicates";
import { groupLeadsBySeller } from "../../../leads/leadUtils";
import DataTable from "../../../elements/DataTable";
import CallNotesModal from "../../../leads/components/CallNotesModal";
import { callCountOf } from "./comps/notesTable";
import { withNoteAdded } from "./comps/compsNote";
import PowerDialer from "../../../leads/dialer/PowerDialer";
import SmsChatDrawer from "../../../sms/SmsChatDrawer";
import {
  buildDialQueue,
  callNoteLine,
  DIAL_OUTCOMES,
  dialableNumbers,
} from "../../../leads/dialer/dialerQueue";
import { addNumbersToDoNotCall } from "../../../../firebase/doNotCallStore";
import {
  dealDialId,
  dealFullAddress,
  dealPhones,
  parseDealDialId,
} from "../../../../utils/dealDialShared";
import { CRM_TEXT } from "../../../../constants/strings";

// A deal's call ends the way a lead's does, except it's already in the CRM
// and isn't rated.
const DEAL_DIAL_OUTCOMES = DIAL_OUTCOMES.filter(
  (o) => !["crm", "bad"].includes(o.id),
);

// A deal as the power dialer shows and dials it.
function dealAsDialLead(deal) {
  const [phone = "", ...phones] = dealPhones(deal);
  return {
    id: dealDialId(deal.id),
    firstName: deal.sellerFirstName,
    lastName: deal.sellerLastName,
    address: dealFullAddress(deal),
    phone,
    phones,
    notes: deal.notes || "",
    doNotCall: deal.doNotCall === true,
  };
}

// Deals grouped by seller — the same phone, email or full name, as on the
// Leads page — in list order. Each group is an array of deals.
function groupDealsBySeller(deals) {
  const asSeller = (d) => ({
    id: d.id,
    source: d.source,
    firstName: d.sellerFirstName,
    lastName: d.sellerLastName,
    phone: d.sellerPhone,
    phone2: d.sellerPhones?.[0],
    email: d.sellerEmail,
  });
  const byId = new Map(deals.map((d) => [d.id, d]));
  return groupLeadsBySeller(deals.map(asSeller)).map((group) =>
    group.map((s) => byId.get(s.id)),
  );
}

function Wholesale_data({
  filteredDeals,
  filters,
  deals,
  deleteDeal,
  persist,
  saveDeal,
  fetchBuyers,
  saveBuyer,
  setFilters = () => {},
  saveContractVersion,
  fetchContractVersion,
  deleteContractById,
  currentUserId,
  photoStore,
  convertDealToRental,
  moveDealToLeads,
  leads = [],
  onRemoveDuplicates,
  canDial = false,
  showColdCaller = false,
  usersById = {},
}) {
  const [tab, setTab] = useState("active");
  const [selectedDeal, setSelectedDeal] = useState(null);
  const [notesDraft, setNotesDraft] = useState("");
  const [detailDealId, setDetailDealId] = useState(null);
  // The deal whose new call is being noted, and that call's number.
  const [callNotes, setCallNotes] = useState(null);
  // The deal being called through the power dialer (the Twilio number).
  const [dialerQueue, setDialerQueue] = useState(null);
  const [chatTarget, setChatTarget] = useState(null);
  // A property being added for a deal's seller: an unsaved deal shown as
  // its own tab in the deal window until it's saved.
  const [newProperty, setNewProperty] = useState(null);
  const detailDeal = detailDealId
    ? deals.find((d) => d.id === detailDealId) ||
      (newProperty?.draft.id === detailDealId ? newProperty.draft : null)
    : null;

  // The deal window's property tabs: every deal of this seller (same phone,
  // email or full name, as on the Leads page), plus one being added.
  function sellerPropertiesOf(deal) {
    if (!deal) return [];
    const anchorId = newProperty ? newProperty.sellerOfId : deal.id;
    const anchor = deals.find((d) => d.id === anchorId) || deal;
    const group = groupDealsBySeller(deals).find((g) =>
      g.some((d) => d.id === anchor.id),
    ) || [anchor];
    const unsaved =
      newProperty && !deals.some((d) => d.id === newProperty.draft.id);
    return unsaved ? [...group, newProperty.draft] : group;
  }

  // Opens a tab in the deal window for another property `deal`'s seller
  // owns, with their name, phones and emails filled in; it becomes a deal
  // when saved.
  function addPropertyTab(deal) {
    const draft = {
      ...createDealFormForSeller(deal),
      id: crypto.randomUUID(),
      userId: currentUserId || deal.userId || "",
      createdAt: new Date().toISOString(),
      isNewProperty: true,
    };
    setNewProperty({ draft, sellerOfId: newProperty?.sellerOfId || deal.id });
    setDetailDealId(draft.id);
  }

  // Saving anything on a property that's still being added (comps, an
  // offer, a photo) saves the whole property, not just that change.
  function patchDeal(id, patch) {
    if (newProperty?.draft.id === id && !deals.some((d) => d.id === id)) {
      const { isNewProperty, ...base } = newProperty.draft;
      return updateDealPatch(id, { ...base, ...patch });
    }
    return updateDealPatch(id, patch);
  }

  function closeDetail() {
    setDetailDealId(null);
    setNewProperty(null);
  }

  const isInactive = isDealInactive;

  const isClosed = (deal) => (deal.closed || "No") === "Yes";

  const inTab = (d, t) => {
    if (t === "closed") return isClosed(d);
    if (t === "inactive") return isInactive(d) && !isClosed(d);
    if (t === "inProgress") return isDealInProgress(d);
    if (t === "potential") return isDealPotential(d);
    return (
      !isInactive(d) &&
      !isClosed(d) &&
      !isDealInProgress(d) &&
      !isDealPotential(d)
    );
  };
  // A seller's properties on this tab share one row (the first listed);
  // the deal window opens with a tab for each of their properties.
  const sellerGroupsOn = (t) =>
    groupDealsBySeller(filteredDeals.filter((d) => inTab(d, t)));
  const sellerGroups = sellerGroupsOn(tab);
  const tabFilteredDeals = sellerGroups.map((g) => g[0]);
  const groupOf = new Map(sellerGroups.map((g) => [g[0].id, g]));

  const {
    currentDeals,
    currentPage,
    setCurrentPage,
    totalPages,
    renderSortableHeader,
  } = useDealsSort(tabFilteredDeals, filters);

  const { updateDeal, updateDealPatch } = useDealUpdater({
    deals,
    persist,
    saveDeal,
    fetchBuyers,
    saveBuyer,
    setFilters,
  });

  const {
    uploadingDealId,
    contractDataCache,
    isFetchingContract,
    selectedContractDealId,
    selectedContractVersionId,
    setSelectedContractVersionId,
    openContract,
    handleContractUpload,
    handleDeleteContractVersion,
    closeContractModal,
  } = useContractManager({
    deals,
    saveContractVersion,
    fetchContractVersion,
    deleteContractById,
    currentUserId,
    updateDealPatch,
  });

  function handleRowClick(deal) {
    setSelectedDeal(deal);
    setNotesDraft(deal.notes || "");
  }

  function saveNotes() {
    if (selectedDeal) {
      updateDeal(selectedDeal.id, "notes", notesDraft);
      setSelectedDeal(null);
    }
  }

  // A call more opens the call notes; fewer just saves the count.
  function handleSetCalls(deal, count) {
    const callCount = Math.max(0, count);
    if (callCount > callCountOf(deal)) {
      setCallNotes({ deal, count: callCount });
      return;
    }
    updateDealPatch(deal.id, { callCount });
  }

  // Counts the call and adds what was said to the deal's notes as
  // "Call 2 (11/6/2026): …", above any comps note.
  function handleSaveCall(details) {
    const { deal: asked, count } = callNotes;
    const deal = deals.find((d) => d.id === asked.id) || asked;
    const line = details
      ? `Call ${count} (${new Date().toLocaleDateString("en-US")}): ${details}`
      : "";
    updateDealPatch(deal.id, {
      callCount: count,
      lastCalledAt: new Date().toISOString(),
      ...(line ? { notes: withNoteAdded(deal.notes, line) } : {}),
    });
  }

  // Calls the deal's seller through the power dialer, from the same Twilio
  // number as the Leads page. `phone`: the number clicked, called first.
  function handleDialDeal(deal, phone) {
    const { queue } = buildDialQueue([dealAsDialLead(deal)]);
    if (!queue.length) {
      alert(
        deal.doNotCall
          ? CRM_TEXT.thisSellerIsMarkedDoNot
          : CRM_TEXT.thisDealHasNoPhoneNumber,
      );
      return;
    }
    setDialerQueue(queue.map((lead) => ({ ...lead, dialFirst: phone })));
  }

  const dealOfDialId = (id) => {
    const dealId = parseDealDialId(id);
    return deals.find((d) => d.id === dealId) || null;
  };

  // A call to the deal's seller was made (answered or rang out).
  function handleDealCalled(entry) {
    const deal = dealOfDialId(entry.id);
    if (!deal) return undefined;
    return updateDealPatch(deal.id, {
      callCount: callCountOf(deal) + 1,
      lastCalledAt: new Date().toISOString(),
    });
  }

  // How the call went, added to the deal's notes as "Call 2 (…): …"; Do
  // not call also puts the numbers on the Do Not Call list.
  async function handleDealDialLog(
    entry,
    { outcome, notes, counted, phoneResults },
  ) {
    const deal = dealOfDialId(entry.id);
    if (!deal) throw new Error(CRM_TEXT.thisDealIsNoLongerOn);
    const now = new Date();
    const calls = callCountOf(deal);
    const count = counted ? Math.max(calls, 1) : calls + 1;
    await updateDealPatch(deal.id, {
      callCount: count,
      lastCalledAt: now.toISOString(),
      lastCallOutcome: outcome,
      phoneResults: { ...deal.phoneResults, ...phoneResults },
      notes: withNoteAdded(
        deal.notes,
        callNoteLine({ count, outcome, notes, now }),
      ),
      ...(outcome === "dnc" ? { doNotCall: true } : {}),
    });
    if (outcome === "dnc") {
      await addNumbersToDoNotCall(dialableNumbers(entry), currentUserId);
    }
    return outcome;
  }

  function reactivateDeal(deal) {
    const patch = { inactive: false, potential: false };
    if (isDealRejected(deal)) patch.sellerAccepted = "Waiting";
    if (isDealWithdrawn(deal)) {
      patch.offerStatus = "Offer Sent";
      patch.sellerAccepted = "Waiting";
    }
    updateDealPatch(deal.id, patch);
  }

  // Moves an active deal to the Inactive tab; Make Active brings it back.
  function makeDealInactive(deal) {
    updateDealPatch(deal.id, { inactive: true });
  }

  // Moves a deal between the Active and Potential Deals tabs, with the
  // seller's other properties on its tab: they share one row, which would
  // otherwise stay behind.
  function setDealPotential(deal, potential) {
    const from = potential ? "active" : "potential";
    sellerPropertiesOf(deal)
      .filter((d) => !d.isNewProperty && inTab(d, from))
      .forEach((d) => updateDealPatch(d.id, { potential }));
  }

  const selectedContractDeal = deals.find(
    (d) => d.id === selectedContractDealId,
  );
  const contractVersions = selectedContractDeal
    ? getContractVersions(selectedContractDeal)
    : [];
  const selectedContractVersion =
    contractVersions.find((v) => v.id === selectedContractVersionId) ||
    contractVersions[0] ||
    null;
  const selectedContractData =
    contractDataCache[selectedContractVersion?.id] ||
    selectedContractVersion?.data ||
    "";
  const contractMimeType = selectedContractVersion?.type || "";

  // Each tab counts its rows: sellers, not properties.
  const activeCount = sellerGroupsOn("active").length;
  const potentialCount = sellerGroupsOn("potential").length;
  const inProgressCount = sellerGroupsOn("inProgress").length;
  const inactiveCount = sellerGroupsOn("inactive").length;
  const closedCount = sellerGroupsOn("closed").length;

  return (
    <div data-reveal="zoom" style={{ "--reveal-delay": "240ms" }}>
      <div
        className="deal-tab-bar"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div
          className="deal-tab-group"
          style={{ display: "flex", gap: "0.5rem" }}
        >
          <button
            className={`deal-tab-btn${tab === "active" ? " deal-tab-btn--active" : ""}`}
            onClick={() => {
              setTab("active");
              setCurrentPage(1);
            }}
          >
            {CRM_TEXT.active}
            <span className="deal-tab-count">{activeCount}</span>
          </button>
          <button
            className={`deal-tab-btn${tab === "potential" ? " deal-tab-btn--active" : ""}`}
            onClick={() => {
              setTab("potential");
              setCurrentPage(1);
            }}
          >
            {CRM_TEXT.potentialDeals}
            <span className="deal-tab-count">{potentialCount}</span>
          </button>
          <button
            className={`deal-tab-btn${tab === "inProgress" ? " deal-tab-btn--active" : ""}`}
            onClick={() => {
              setTab("inProgress");
              setCurrentPage(1);
            }}
          >
            {CRM_TEXT.inProgress}
            <span className="deal-tab-count">{inProgressCount}</span>
          </button>
          <button
            className={`deal-tab-btn${tab === "inactive" ? " deal-tab-btn--active" : ""}`}
            onClick={() => {
              setTab("inactive");
              setCurrentPage(1);
            }}
          >
            {CRM_TEXT.inactive}
            <span className="deal-tab-count">{inactiveCount}</span>
          </button>
          <button
            className={`deal-tab-btn${tab === "closed" ? " deal-tab-btn--active" : ""}`}
            onClick={() => {
              setTab("closed");
              setCurrentPage(1);
            }}
          >
            {CRM_TEXT.closed}
            <span className="deal-tab-count">{closedCount}</span>
          </button>
        </div>

        {onRemoveDuplicates && (
          <LeadDedupeButton
            leads={deals}
            addressOf={dealAddress}
            noun="deals"
            onRemove={onRemoveDuplicates}
          />
        )}

        {tab === "closed" && (
          <div style={{ minWidth: "200px" }}>
            <Select
              label={CRM_TEXT.closedIn}
              value={filters?.closedMonth || "All"}
              onChange={(e) => {
                setFilters({
                  ...filters,
                  closedMonth: e.target.value,
                });
              }}
              options={months}
            />
          </div>
        )}
      </div>

      {/* Collapses into cards at the same width as the Leads tables. */}
      <DataTable
        cards="wide"
        roomy
        resizeKey="deals"
        className="dt-table"
        wrapClassName="dt-table-container"
      >
        <thead>
          <TableRow>
            <th data-column="keep">{CRM_TEXT.address}</th>
            {renderSortableHeader("ARV", "arv")}
            {renderSortableHeader("MAO", "mao")}
            {renderSortableHeader("Rehab", "rehabCost")}
            <th>{CRM_TEXT.offerSent}</th>
            <th>{CRM_TEXT.seller}</th>
            <th>{CRM_TEXT.phone}</th>
            <th>{CRM_TEXT.called}</th>
            {showColdCaller && <th>Cold Caller</th>}
          </TableRow>
        </thead>
        <tbody>
          {currentDeals.map((deal, index) => (
            <DealRow
              key={deal.id}
              deal={deal}
              group={groupOf.get(deal.id)}
              index={index}
              onRowDetailClick={(d) => setDetailDealId(d.id)}
              onSetCalls={handleSetCalls}
              onDial={canDial ? handleDialDeal : undefined}
              onChat={setChatTarget}
              showColdCaller={showColdCaller}
              coldCallerName={
                deal.createdByName || usersById[deal.userId] || ""
              }
            />
          ))}
        </tbody>
      </DataTable>

      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        setCurrentPage={setCurrentPage}
      >
        <span>
          {CRM_TEXT.showing} {currentDeals.length} {CRM_TEXT.of}{" "}
          {tabFilteredDeals.length} {CRM_TEXT.results}
        </span>
      </Pagination>

      <DealDetailModal
        isOpen={!!detailDeal}
        onClose={closeDetail}
        deal={detailDeal}
        sellerProperties={sellerPropertiesOf(detailDeal)}
        onSwitchProperty={(property) => setDetailDealId(property.id)}
        updateDealPatch={patchDeal}
        deleteDeal={deleteDeal}
        convertDealToRental={convertDealToRental}
        moveDealToLeads={moveDealToLeads}
        onAddPropertyForSeller={addPropertyTab}
        existingDeals={deals}
        existingLeads={leads}
        openContract={openContract}
        handleContractUpload={handleContractUpload}
        handleDeleteContractVersion={handleDeleteContractVersion}
        uploadingDealId={uploadingDealId}
        photoStore={photoStore}
        currentUserId={currentUserId}
        onReactivate={
          detailDeal && isInactive(detailDeal)
            ? () => {
                reactivateDeal(detailDeal);
                setDetailDealId(null);
              }
            : undefined
        }
        onSetPotential={
          detailDeal &&
          !detailDeal.isNewProperty &&
          (inTab(detailDeal, "active") || isDealPotential(detailDeal))
            ? (potential) => {
                setDealPotential(detailDeal, potential);
                setDetailDealId(null);
              }
            : undefined
        }
        onMakeInactive={
          detailDeal && !isInactive(detailDeal) && !isClosed(detailDeal)
            ? () => {
                makeDealInactive(detailDeal);
                setDetailDealId(null);
              }
            : undefined
        }
      />

      {callNotes && (
        <CallNotesModal
          lead={{
            firstName: callNotes.deal.sellerFirstName,
            lastName: callNotes.deal.sellerLastName,
            address: callNotes.deal.address,
          }}
          callNumber={callNotes.count}
          onSave={handleSaveCall}
          onClose={() => setCallNotes(null)}
        />
      )}

      {dialerQueue && (
        <PowerDialer
          queue={dialerQueue}
          outcomes={DEAL_DIAL_OUTCOMES}
          currentUser={{ id: currentUserId }}
          getLead={(id) => {
            const deal = dealOfDialId(id);
            return deal ? dealAsDialLead(deal) : null;
          }}
          onLog={handleDealDialLog}
          onCalled={handleDealCalled}
          onClose={() => setDialerQueue(null)}
        />
      )}

      <SmsChatDrawer
        isOpen={Boolean(chatTarget)}
        onClose={() => setChatTarget(null)}
        phones={chatTarget?.phones || []}
        userId={currentUserId || ""}
        recordType="deal"
        recordId={chatTarget?.deal?.id || ""}
        address={chatTarget?.deal ? dealFullAddress(chatTarget.deal) : ""}
        contactName={
          [chatTarget?.deal?.sellerFirstName, chatTarget?.deal?.sellerLastName]
            .filter(Boolean)
            .join(" ") ||
          chatTarget?.deal?.sellerName ||
          chatTarget?.deal?.agentName ||
          ""
        }
      />

      <NotesModal
        isOpen={!!selectedDeal}
        onClose={() => setSelectedDeal(null)}
        selectedDeal={selectedDeal}
        notesDraft={notesDraft}
        setNotesDraft={setNotesDraft}
        saveNotes={saveNotes}
      />

      <ContractPreviewModal
        isOpen={!!selectedContractDeal}
        onClose={closeContractModal}
        selectedContractDeal={selectedContractDeal}
        contractVersions={contractVersions}
        selectedContractVersion={selectedContractVersion}
        setSelectedContractVersionId={setSelectedContractVersionId}
        isFetchingContract={isFetchingContract}
        selectedContractData={selectedContractData}
        isImageContract={contractMimeType.startsWith("image/")}
        isPdfContract={contractMimeType === "application/pdf"}
        handleDeleteContractVersion={handleDeleteContractVersion}
      />
    </div>
  );
}

export default Wholesale_data;
