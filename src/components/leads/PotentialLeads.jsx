import { useState, useEffect } from "react";
import Modal from "../modal/Modal";
import LeadDetailModal from "./LeadDetailModal";
import { preserveServerFields } from "./preserveServerFields";
import { addNumbersToDoNotCall } from "../../firebase/doNotCallStore";
import CommercialLeadDetailModal from "./CommercialLeadDetailModal";
import LeadsStatsRow from "./components/LeadsStatsRow";
import LeadsTabBar from "./components/LeadsTabBar";
import GlobalLeadSearch from "./components/GlobalLeadSearch";
import ResidentialLeadForm from "./residential/ResidentialLeadForm";
import ResidentialLeadList, {
  RESIDENTIAL_FILTERS,
} from "./residential/ResidentialLeadList";
import CommercialLeadForm from "./commercial/CommercialLeadForm";
import CommercialLeadList from "./commercial/CommercialLeadList";
import CampaignLeadList from "./campaign/CampaignLeadList";
import CountyRecords from "./countyRecords/CountyRecords";
import {
  csvToColdCallLeads,
  csvToCommercialLeads,
  csvToPplLeads,
  csvToResidentialLeads,
} from "./leadImport";
import { useLeadForm } from "./hooks/useLeadForm";
import { useLeadListState } from "./hooks/useLeadListState";
import { useWordPressLeadSync } from "./hooks/useWordPressLeadSync";
import { deleteWordPressLead } from "./wordpressLeadsApi";
import {
  buildDealFromLead,
  createEmptyCommercialForm,
  createEmptyResidentialForm,
  dedupeLeads,
  isBadColdCallLead,
  isColdCallLead,
  isCommercialLead,
  isPpcLead,
  isPplLead,
  isResidentialLead,
  groupLeadsBySeller,
  leadIdentityKeys,
  leadTabOf,
  todayStr,
  leadMatchesAnyKey,
  pluralizeLeads,
  sellerNameOf,
  uniqueById,
  sortNewestFirst,
} from "./leadUtils";
import {
  fetchUserStats,
  incrementPpcDeleted,
} from "../../firebase/firestoreService";
import {
  startEmailSequence,
  stopEmailSequence,
} from "../../constants/emailSequence";
import CallNotesModal from "./components/CallNotesModal";
import PowerDialer from "./dialer/PowerDialer";
import SmsChatDrawer from "../sms/SmsChatDrawer";
import { callNoteLine, dialOne, dialableNumbers } from "./dialer/dialerQueue";
import { DialContext } from "./dialer/dialContext";
import { toE164 } from "../../utils/voiceShared";
import { withNoteAdded } from "../crm/components/data/comps/compsNote";
import {
  addressConflictMessage,
  dealAddress,
  findAddressConflict,
  findAddressDuplicates,
  sameAddress,
} from "./leadDuplicates";
import LoadingScreen from "../loader/LoadingScreen";
import "./Leads.css";
import { LEADS_TEXT } from "../../constants/strings";

const ADD_LEAD_TITLES = {
  residential: LEADS_TEXT.addResidentialLead,
  commercial: LEADS_TEXT.addCommercialLead,
  ppc: LEADS_TEXT.addPpcLead,
  ppl: LEADS_TEXT.addPplLead,
  coldcall: LEADS_TEXT.addColdCallingLead,
};

export default function PotentialLeads({
  currentUser,
  leads,
  // The leads are still on their way from the database.
  leadsLoading = false,
  setLeads,
  saveLead,
  deleteLeadById,
  saveDeal,
  deals = [],
  setDeals,
  setActiveView,
  ppcOnly = false,
  initialTab = null,
  onTabChange,
  // Opens a CRM deal found by the search (on the Dashboard).
  onOpenDeal,
  leadPhotoStore,
  updateLeadPatch,
}) {
  const [activeTab, setActiveTab] = useState(
    ppcOnly ? "ppc" : initialTab || "residential",
  );
  const [detailLead, setDetailLead] = useState(null);
  const [commercialDetailLead, setCommercialDetailLead] = useState(null);
  const [ppcDeletedCount, setPpcDeletedCount] = useState(0);
  // The tab ("residential", "commercial", "ppc", "ppl" or "coldcall")
  // whose Add a lead window is open.
  const [addLeadTab, setAddLeadTab] = useState(null);
  // A county record picked in the search ({ importId, rowIndex }), opened
  // on the County Records tab.
  const [countyRecordToOpen, setCountyRecordToOpen] = useState(null);
  // A property added for a lead's seller in the lead window, not saved yet:
  // { draft, sellerOfId } (the lead it was added from).
  const [newProperty, setNewProperty] = useState(null);
  // The call being added ({ lead, count }), while its notes are asked for.
  const [callNotes, setCallNotes] = useState(null);
  // The leads the power dialer is calling, while it's open.
  const [dialerQueue, setDialerQueue] = useState(null);
  // The lead open in the right-side SMS chat drawer, if any.
  const [chatTarget, setChatTarget] = useState(null);

  const residentialList = useLeadListState(RESIDENTIAL_FILTERS);
  const commercialList = useLeadListState();
  const ppcList = useLeadListState();
  const pplList = useLeadListState();
  const coldCallList = useLeadListState();
  const badLeadsList = useLeadListState();

  const wpSync = useWordPressLeadSync({
    currentUser,
    leads,
    setLeads,
    saveLead,
  });

  useEffect(() => {
    if (!currentUser?.id) return;
    fetchUserStats(currentUser.id)
      .then((stats) => setPpcDeletedCount(stats.ppcDeletedCount || 0))
      .catch((err) => console.warn("[PPC stats] failed to load", err));
  }, [currentUser?.id]);

  useEffect(() => {
    if (ppcOnly && activeTab !== "ppc") setActiveTab("ppc");
  }, [ppcOnly, activeTab]);

  // The tab follows `initialTab` when it changes (Back to an earlier tab, or
  // a deal moved back to Leads), and reports the tab shown.
  useEffect(() => {
    if (initialTab && !ppcOnly) setActiveTab(initialTab);
  }, [initialTab, ppcOnly]);

  useEffect(() => {
    onTabChange?.(activeTab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  // ── Split leads by type ────────────────────────────────────────────────────
  // WordPress leads show in the PPC list straight from the sync, even before
  // (or without) being imported into the local lead list.
  // Match by id too: once a lead is edited its content no longer matches the
  // stale WordPress copy, which would otherwise show up as a second row.
  const localLeadKeys = new Set(leads.flatMap(leadIdentityKeys));
  const localLeadIds = new Set(leads.map((l) => l.id));
  const visibleLeads = [
    ...leads,
    ...wpSync.fetchedLeads.filter(
      (lead) =>
        !localLeadIds.has(lead.id) && !leadMatchesAnyKey(lead, localLeadKeys),
    ),
  ];
  const ppcLeads = sortNewestFirst(dedupeLeads(visibleLeads.filter(isPpcLead)));
  const pplLeads = sortNewestFirst(dedupeLeads(visibleLeads.filter(isPplLead)));
  // A thumbs down moves a cold calling lead to Bad Leads.
  const coldCallLeads = sortNewestFirst(
    leads.filter((l) => isColdCallLead(l) && !isBadColdCallLead(l)),
  );
  const badLeads = sortNewestFirst(leads.filter(isBadColdCallLead));
  const residentialLeads = leads.filter(isResidentialLead);
  const commercialLeads = leads.filter(isCommercialLead);

  const residentialForm = useLeadForm({
    createEmpty: createEmptyResidentialForm,
    leadType: "residential",
    existingLeads: leads,
    existingDeals: deals,
    currentUser,
    saveLead,
    setLeads,
    onSaved: closeAddLead,
  });
  // Added by hand on the PPC / PPL tabs: a residential lead with the source
  // fixed, which is what files it under that tab.
  const ppcForm = useLeadForm({
    createEmpty: () => ({ ...createEmptyResidentialForm(), source: "PPC" }),
    leadType: "residential",
    existingLeads: leads,
    existingDeals: deals,
    currentUser,
    saveLead,
    setLeads,
    onSaved: closeAddLead,
  });
  const pplForm = useLeadForm({
    createEmpty: () => ({ ...createEmptyResidentialForm(), source: "PPL" }),
    leadType: "residential",
    existingLeads: leads,
    existingDeals: deals,
    currentUser,
    saveLead,
    setLeads,
    onSaved: closeAddLead,
  });
  const coldCallForm = useLeadForm({
    createEmpty: () => ({
      ...createEmptyResidentialForm(),
      source: "Cold Call",
    }),
    leadType: "residential",
    existingLeads: leads,
    existingDeals: deals,
    currentUser,
    saveLead,
    setLeads,
    onSaved: closeAddLead,
  });
  const commercialForm = useLeadForm({
    createEmpty: createEmptyCommercialForm,
    leadType: "commercial",
    existingLeads: leads,
    existingDeals: deals,
    currentUser,
    saveLead,
    setLeads,
    onSaved: closeAddLead,
  });

  const addLeadForms = {
    residential: residentialForm,
    ppc: ppcForm,
    ppl: pplForm,
    coldcall: coldCallForm,
    commercial: commercialForm,
  };

  function closeAddLead() {
    setAddLeadTab(null);
  }

  // The lead window's property tabs: every lead of this seller on the same
  // tab of the Leads page, plus one being added.
  function sellerPropertiesOf(lead) {
    if (!lead) return [];
    const anchorId = newProperty ? newProperty.sellerOfId : lead.id;
    const anchor = visibleLeads.find((l) => l.id === anchorId) || lead;
    const group = sellerGroupOf(anchor);
    return newProperty ? [...group, newProperty.draft] : group;
  }

  // Every lead (property) of `lead`'s seller on its tab, `lead` included.
  function sellerGroupOf(lead) {
    const tabLeads =
      {
        residential: residentialLeads,
        ppc: ppcLeads,
        ppl: pplLeads,
        coldcall: coldCallLeads,
        badleads: badLeads,
      }[leadTabOf(lead)] || [];
    return (
      groupLeadsBySeller(tabLeads).find((g) =>
        g.some((l) => l.id === lead.id),
      ) || [lead]
    );
  }

  // Adds a tab to the lead window for another property `lead`'s seller
  // owns, with their name, phones and email filled in; it becomes a lead
  // (on the same tab of the Leads page) when saved.
  function addPropertyTab(lead) {
    const draft = {
      ...createEmptyResidentialForm(),
      id: crypto.randomUUID(),
      isNewProperty: true,
      leadType: "residential",
      source: lead.source || "",
      ppcSource: lead.ppcSource || false,
      pplSource: lead.pplSource || false,
      firstName: lead.firstName || "",
      lastName: lead.lastName || "",
      sellerName: lead.sellerName || "",
      phone: lead.phone || "",
      phone2: lead.phone2 || "",
      email: lead.email || "",
    };
    setNewProperty({ draft, sellerOfId: newProperty?.sellerOfId || lead.id });
    setDetailLead(draft);
  }

  function closeDetail() {
    setDetailLead(null);
    setNewProperty(null);
  }

  // The user's name, for signing automated emails.
  const senderName = [currentUser?.firstName, currentUser?.lastName]
    .filter(Boolean)
    .join(" ");

  // ── Shared lead actions ────────────────────────────────────────────────────
  // Deletes every local copy of the given leads (same id, or the same lead
  // under another id — see leadIdentityKeys) and drops them from all lists.
  async function removeLeads(leadsToRemove) {
    const ids = new Set(leadsToRemove.map((l) => l.id));
    const keys = new Set(leadsToRemove.flatMap(leadIdentityKeys));
    const matches = (l) => ids.has(l.id) || leadMatchesAnyKey(l, keys);
    const matchingLocalLeads = leads.filter(matches);

    await Promise.all(
      matchingLocalLeads.map((l) => deleteLeadById(l.id).catch(() => null)),
    );
    setLeads((prev) => prev.filter((l) => !matches(l)));
    wpSync.setFetchedLeads((prev) => prev.filter((l) => !matches(l)));

    const removedIds = [...ids, ...matchingLocalLeads.map((l) => l.id)];
    [
      residentialList,
      commercialList,
      ppcList,
      pplList,
      coldCallList,
      badLeadsList,
    ].forEach((list) => list.setManySelected(removedIds, false));
  }

  async function recordPpcDeleted(count) {
    await incrementPpcDeleted(currentUser.id, count);
    setPpcDeletedCount((prev) => prev + count);
  }

  function confirmBulkDelete(count) {
    return window.confirm(
      LEADS_TEXT.deleteSelected(count, pluralizeLeads(count)),
    );
  }

  async function handleDelete(id) {
    if (ppcOnly) return;
    if (!window.confirm(LEADS_TEXT.deleteThisLead)) return;
    const lead = visibleLeads.find((l) => l.id === id);
    const isPpc = isPpcLead(lead);
    // PPC leads must be gone from WordPress first, or the next sync would
    // just re-import them.
    if (isPpc && !(await deleteWordPressLead(lead))) return;
    await removeLeads([lead]);
    if (isPpc) {
      await recordPpcDeleted(1);
    } else {
      deleteWordPressLead(lead);
    }
  }

  async function handlePpcBulkDelete(selected) {
    if (ppcOnly || selected.length === 0) return false;
    if (!confirmBulkDelete(selected.length)) return false;
    const wpResults = await Promise.all(selected.map(deleteWordPressLead));
    const synced = selected.filter((_, index) => wpResults[index]);
    if (synced.length === 0) return false;
    await removeLeads(synced);
    await recordPpcDeleted(synced.length);
    return true;
  }

  // Saves leads parsed from a CSV — new ones, and existing ones with blank
  // details filled in from the file — and reports what happened, including
  // whether the list (`listLeads`, before the import) now has leads
  // sharing an address.
  async function importCsvLeads(result, listLeads) {
    if (result.error) {
      alert(result.error);
      return;
    }
    const { leads: parsed, updates = [], skippedEmpty } = result;
    // Properties already in the CRM aren't added to Leads again.
    const imported = parsed.filter(
      (lead) => !deals.some((d) => sameAddress(dealAddress(d), lead.address)),
    );
    const inCrm = parsed.length - imported.length;
    const skippedDuplicates = (result.skippedDuplicates || 0) + inCrm;

    // Saved a few at a time so a large file doesn't flood Firestore.
    async function saveAll(list) {
      const saved = [];
      for (let i = 0; i < list.length; i += 20) {
        const batch = list.slice(i, i + 20);
        const results = await Promise.allSettled(
          batch.map((lead) => saveLead(lead)),
        );
        batch.forEach((lead, j) => {
          if (results[j].status === "fulfilled") saved.push(lead);
        });
      }
      return saved;
    }

    const saved = await saveAll(imported);
    const savedUpdates = await saveAll(updates);
    if (saved.length || savedUpdates.length) {
      const byId = new Map(savedUpdates.map((l) => [l.id, l]));
      setLeads((prev) => [...saved, ...prev.map((l) => byId.get(l.id) || l)]);
    }

    const failed =
      imported.length - saved.length + (updates.length - savedUpdates.length);
    const byId = new Map(savedUpdates.map((l) => [l.id, l]));
    const listAfter = uniqueById([
      ...saved,
      ...listLeads.map((l) => byId.get(l.id) || l),
    ]);
    const sharedAddress = findAddressDuplicates(listAfter).reduce(
      (n, group) => n + group.duplicates.length,
      0,
    );
    const duplicatesNote = sharedAddress
      ? `${sharedAddress} ${pluralizeLeads(sharedAddress)} in this list share an address with another — use Remove duplicates to clean them up.`
      : !skippedDuplicates && !savedUpdates.length
        ? LEADS_TEXT.noDuplicatesFound
        : LEADS_TEXT.noOtherDuplicatesInThisList;
    alert(
      [
        LEADS_TEXT.imported(saved.length, pluralizeLeads(saved.length)),
        savedUpdates.length &&
          LEADS_TEXT.filledInMissingDetailsOnAlready(
            savedUpdates.length,
            pluralizeLeads(savedUpdates.length),
          ),
        skippedDuplicates &&
          LEADS_TEXT.skippedAlreadyInYourLeadsOr(skippedDuplicates),
        skippedEmpty &&
          LEADS_TEXT.skippedWithNoNameEmailPhone(
            skippedEmpty,
            skippedEmpty === 1 ? "row" : "rows",
          ),
        failed && LEADS_TEXT.couldntBeSavedTryImportingAgain(failed),
        duplicatesNote,
      ]
        .filter(Boolean)
        .join("\n"),
    );
  }

  // Removes leads in `listLeads` that share an address, keeping one per
  // address with any details the others had. Deleted by id only — the
  // kept lead shares their address (and maybe phone/email), so matching
  // by those would delete it too.
  async function handleRemoveDuplicates(listLeads) {
    const groups = findAddressDuplicates(listLeads);
    const count = groups.reduce((n, g) => n + g.duplicates.length, 0);
    if (count === 0) {
      alert(LEADS_TEXT.noLeadsShareAnAddressIn);
      return;
    }
    const confirmed = window.confirm(
      LEADS_TEXT.removeDuplicate(count, pluralizeLeads(count)) +
        LEADS_TEXT.moreThanOneLead(
          groups.length,
          groups.length === 1
            ? LEADS_TEXT.addressHas
            : LEADS_TEXT.addressesHave,
        ) +
        LEADS_TEXT.theLeadWithTheMostDetails,
    );
    if (!confirmed) return;

    const saved = [];
    const removedIds = [];
    let failed = 0;
    for (const { keep, changed, duplicates } of groups) {
      if (changed) {
        try {
          await saveLead(keep);
          saved.push(keep);
        } catch {
          // The merged details didn't save: keep the duplicates, so
          // nothing is lost.
          failed += duplicates.length;
          continue;
        }
      }
      // Never delete the record being kept.
      const others = duplicates.filter((l) => l.id !== keep.id);
      const results = await Promise.allSettled(
        others.map((l) => deleteLeadById(l.id)),
      );
      others.forEach((l, i) => {
        if (results[i].status === "fulfilled") removedIds.push(l.id);
        else failed += 1;
      });
    }

    const removed = new Set(removedIds);
    const byId = new Map(saved.map((l) => [l.id, l]));
    setLeads((prev) =>
      prev.filter((l) => !removed.has(l.id)).map((l) => byId.get(l.id) || l),
    );
    [
      residentialList,
      commercialList,
      ppcList,
      pplList,
      coldCallList,
      badLeadsList,
    ].forEach((list) => list.setManySelected(removedIds, false));

    alert(
      [
        LEADS_TEXT.removedDuplicate(
          removedIds.length,
          pluralizeLeads(removedIds.length),
        ),
        saved.length &&
          LEADS_TEXT.copiedMissingDetailsTo(
            saved.length,
            pluralizeLeads(saved.length),
          ),
        failed && LEADS_TEXT.couldntBeRemovedTryAgain(failed),
      ]
        .filter(Boolean)
        .join("\n"),
    );
  }

  function handlePplImport(text) {
    return importCsvLeads(
      csvToPplLeads(text, { existingLeads: leads, userId: currentUser.id }),
      pplLeads,
    );
  }

  function handleColdCallImport(text) {
    return importCsvLeads(
      csvToColdCallLeads(text, {
        existingLeads: leads,
        userId: currentUser.id,
      }),
      coldCallLeads,
    );
  }

  function handleResidentialImport(text) {
    return importCsvLeads(
      csvToResidentialLeads(text, {
        existingLeads: leads,
        userId: currentUser.id,
      }),
      residentialLeads,
    );
  }

  function handleCommercialImport(text) {
    return importCsvLeads(
      csvToCommercialLeads(text, {
        existingLeads: commercialLeads,
        userId: currentUser.id,
      }),
      commercialLeads,
    );
  }

  async function handlePplBulkDelete(selected) {
    if (selected.length === 0) return false;
    if (!confirmBulkDelete(selected.length)) return false;
    await removeLeads(selected);
    return true;
  }

  // Lead photos save on their own, as they're added, removed or moved.
  async function handleLeadPhotosChange(leadId, photos) {
    await updateLeadPatch(leadId, { photos });
    setLeads((prev) =>
      prev.map((l) => (l.id === leadId ? { ...l, photos } : l)),
    );
  }
  const photoProps =
    leadPhotoStore && updateLeadPatch
      ? {
          photoStore: leadPhotoStore,
          currentUserId: currentUser.id,
          onPhotosChange: handleLeadPhotosChange,
        }
      : {};

  // A lead's property history saves as soon as it's looked up, so it's
  // there the next time the lead opens.
  async function handleLeadHistoryLoaded(leadId, propertyHistory) {
    if (updateLeadPatch) await updateLeadPatch(leadId, { propertyHistory });
    setLeads((prev) =>
      prev.map((l) => (l.id === leadId ? { ...l, propertyHistory } : l)),
    );
  }

  // Returns false (without saving) when the lead's address was changed to
  // one already in Leads or the CRM.
  async function handleLeadSave(updated) {
    if (updated.isNewProperty) return saveNewProperty(updated);
    const before = leads.find((l) => l.id === updated.id);
    if (!sameAddress(before?.address, updated.address)) {
      const conflict = findAddressConflict({
        address: updated.address,
        leads,
        deals,
        excludeId: updated.id,
      });
      if (conflict) {
        alert(addressConflictMessage(updated.address, conflict));
        return false;
      }
    }
    const loaded =
      detailLead?.id === updated.id
        ? detailLead
        : commercialDetailLead?.id === updated.id
          ? commercialDetailLead
          : undefined;
    const toSave = preserveServerFields(updated, before, loaded);
    await saveLead(toSave);
    setLeads((prev) => prev.map((l) => (l.id === updated.id ? toSave : l)));
    return true;
  }

  // A property added in the lead window: saved as a new lead.
  async function saveNewProperty({ isNewProperty: _, ...draft }) {
    const address = String(draft.address || "").trim();
    if (!address) {
      alert(LEADS_TEXT.enterThePropertysAddress);
      return false;
    }
    const conflict = findAddressConflict({ address, leads, deals });
    if (conflict) {
      alert(addressConflictMessage(address, conflict));
      return false;
    }
    const lead = {
      ...draft,
      address,
      userId: currentUser.id,
      dateAdded: todayStr(),
      dateAddedAt: new Date().toISOString(),
    };
    await saveLead(lead);
    setLeads((prev) => [lead, ...prev]);
    setNewProperty(null);
    return true;
  }

  async function handleSetQuality(lead, quality, reason = "") {
    if (ppcOnly) return;
    await patchLead(lead, {
      ppcQuality: quality,
      ppcBadReason: reason,
    });
  }

  // Saves a few fields of a lead, showing them straight away (so quick
  // clicks, like + + on calls, each count) and undoing them if the save
  // fails.
  async function patchLead(lead, patch) {
    if (ppcOnly) return false;
    setLeads((prev) =>
      prev.map((l) => (l.id === lead.id ? { ...l, ...patch } : l)),
    );
    try {
      if (updateLeadPatch) await updateLeadPatch(lead.id, patch);
      else await saveLead({ ...lead, ...patch });
      return true;
    } catch (err) {
      console.error("Failed to save lead", err);
      setLeads((prev) => prev.map((l) => (l.id === lead.id ? lead : l)));
      alert(LEADS_TEXT.couldntSaveThatChangePleaseTry);
      return false;
    }
  }

  // How many times the seller has been called (0 = not called). Adding a
  // call first asks how it went (see handleSaveCall); taking one off saves
  // straight away.
  function handleSetCalls(lead, count) {
    const callCount = Math.max(0, count);
    if (callCount > (lead.callCount || 0)) {
      setCallNotes({ lead, count: callCount });
      return undefined;
    }
    return patchLead(lead, { callCount });
  }

  // Counts the call, notes when, and adds what was said to the lead's
  // notes as "Call 2 (11/4/2026): …".
  function handleSaveCall(details) {
    const { lead: asked, count } = callNotes;
    const lead = leads.find((l) => l.id === asked.id) || asked;
    const line = details
      ? `Call ${count} (${new Date().toLocaleDateString("en-US")}): ${details}`
      : "";
    return patchLead(lead, {
      callCount: count,
      lastCalledAt: new Date().toISOString(),
      ...(line ? { notes: withNoteAdded(lead.notes, line) } : {}),
    });
  }

  // Thumbs up / down on any lead ("good", "bad" or "" to clear). PPC leads
  // keep their own rating (ppcQuality, with a reason when bad).
  function handleSetLeadQuality(lead, quality) {
    return patchLead(lead, { quality });
  }

  // On Cold Calling and Bad Leads a row is a seller, so the rating goes on
  // all their properties and they move between the tabs together.
  function handleSetSellerQuality(lead, quality) {
    return Promise.all(
      sellerGroupOf(lead).map((property) => patchLead(property, { quality })),
    );
  }

  // A number clicked in a list: calls the seller's lead that has it,
  // starting with that number.
  function dialLeadNumber({ phone, lead }) {
    const target =
      [lead, ...sellerGroupOf(lead)].find((l) =>
        dialableNumbers(l).includes(toE164(phone)),
      ) || lead;
    const { queue, problem } = dialOne(target, phone);
    if (problem) alert(problem);
    else setDialerQueue(queue);
  }

  // A power-dialer call: counted, noted with how it went, and for a bad
  // lead or Do Not Call, marked on all the seller's properties. Leads count
  // the call only here, once an outcome is picked (or on Skip / closing the
  // dialer), not when it's answered: counting it mid-call took it out of a
  // "Not called" list while the seller was still on the line.
  async function handleDialerLog(lead, { outcome, notes, phoneResults }) {
    const latest = leads.find((l) => l.id === lead.id) || lead;
    const now = new Date();
    const count = (Number(latest.callCount) || 0) + 1;
    const patch = (loggedAs) => ({
      callCount: count,
      lastCalledAt: now.toISOString(),
      lastCallOutcome: loggedAs,
      phoneResults: { ...latest.phoneResults, ...phoneResults },
      notes: withNoteAdded(
        latest.notes,
        callNoteLine({ count, outcome: loggedAs, notes, now }),
      ),
      ...(loggedAs === "dnc" ? { doNotCall: true } : {}),
    });
    // Failing here keeps the dialer on this lead, with the notes typed.
    const saveCall = async (loggedAs) => {
      if (!(await patchLead(latest, patch(loggedAs))))
        throw new Error(LEADS_TEXT.theCallWasntSaved);
    };
    if (outcome === "crm") {
      // The deal is made from the lead with this call already on it.
      const moved = await moveToCrm(
        sellerGroupOf(latest).map((l) =>
          l.id === latest.id ? { ...l, ...patch("crm") } : l,
        ),
      );
      if (moved.some((l) => l.id === latest.id)) return "crm";
      // It stays in Leads (moveToCrm said why), so log the call there.
      await saveCall("talked");
      return "talked";
    }
    await saveCall(outcome);
    // Bad lead and Wrong number both rate the lead thumbs down (bad), which
    // moves a cold-call seller to Bad Leads. PPC leads keep their own
    // rating; the rest rate the whole seller.
    if (outcome === "bad" || outcome === "wrong_number") {
      if (isPpcLead(latest))
        await patchLead(latest, {
          ppcQuality: "bad",
          ppcBadReason:
            outcome === "wrong_number"
              ? LEADS_TEXT.wrongNumberPowerDialer
              : LEADS_TEXT.markedInThePowerDialer,
        });
      else await handleSetSellerQuality(latest, "bad");
    }
    if (outcome === "dnc") {
      const group = sellerGroupOf(latest);
      const others = group.filter((l) => l.id !== latest.id);
      await Promise.all(others.map((l) => patchLead(l, { doNotCall: true })));
      // The list the dialer's server checks, so no copy of the lead is called.
      await addNumbersToDoNotCall(
        group.flatMap((l) => [l.phone, l.phone2]),
        currentUser.id,
      ).catch((err) => console.error("Couldn't add to Do Not Call", err));
    }
    return outcome;
  }

  async function handleRunAutomation(lead) {
    await handleLeadSave({
      ...lead,
      emailSequence: startEmailSequence(senderName),
    });
  }

  async function handleStopAutomation(lead) {
    await handleLeadSave({
      ...lead,
      emailSequence: stopEmailSequence(lead.emailSequence),
    });
  }

  // Moves the whole lead to the CRM: a seller with several properties
  // becomes a deal per property, and all of them leave Leads together.
  async function handleAddToCrm(leadId) {
    const lead = visibleLeads.find((l) => l.id === leadId);
    if (!lead) return;
    const group = sellerGroupOf(lead);

    if (
      !window.confirm(
        group.length > 1
          ? LEADS_TEXT.addThisLeadAndAllOf(group.length)
          : LEADS_TEXT.addThisLeadToTheCrm,
      )
    )
      return;

    const moved = await moveToCrm(group);
    if (moved.length) setActiveView("dashboard");
  }

  // Makes a deal of each of a seller's properties (`group`) and takes them
  // out of Leads; returns the ones moved. Ones with no address, or already in
  // the CRM (or twice in this lead), stay, and an alert says why.
  async function moveToCrm(group) {
    const moved = [];
    const newDeals = [];
    const problems = [];
    for (const property of group) {
      const deal = buildDealFromLead(property, currentUser.id);
      if (!deal) {
        problems.push(
          `${property.address?.trim() || "A property"} has no usable property address.`,
        );
        continue;
      }
      const conflict = findAddressConflict({
        address: property.address,
        deals: [...newDeals, ...deals],
      });
      if (conflict) {
        problems.push(addressConflictMessage(property.address, conflict));
        continue;
      }
      moved.push(property);
      newDeals.push(deal);
    }

    if (problems.length) {
      const skipped =
        group.length > 1
          ? `${moved.length ? LEADS_TEXT.theseWerentAdded : LEADS_TEXT.nothingWasAdded}:\n\n${problems.join("\n")}`
          : LEADS_TEXT.itWasntAddedToCrm(problems[0]);
      alert(skipped);
    }
    if (!newDeals.length) return [];

    await Promise.all(newDeals.map((deal) => saveDeal(deal)));
    await Promise.all(
      moved.filter(isPpcLead).map((property) => deleteWordPressLead(property)),
    );
    setDeals((prev) => [...newDeals, ...prev]);
    await removeLeads(moved);
    return moved;
  }

  // Residential and commercial bulk delete: same as deleting each one —
  // gone locally first, then any WordPress copy.
  async function handleBulkDelete(selected) {
    if (ppcOnly || selected.length === 0) return false;
    if (!confirmBulkDelete(selected.length)) return false;
    await removeLeads(selected);
    selected.forEach((lead) => deleteWordPressLead(lead));
    return true;
  }

  async function handleCommercialLeadDelete(id) {
    if (!window.confirm(LEADS_TEXT.deleteThisCommercialLead)) return;
    const lead = leads.find((l) => l.id === id);
    await deleteLeadById(id);
    setLeads((prev) => prev.filter((l) => l.id !== id));
    setCommercialDetailLead(null);
    deleteWordPressLead(lead);
  }

  const leadActions = {
    onOpen: setDetailLead,
    onDelete: handleDelete,
    onAddToCrm: handleAddToCrm,
    onSetCalls: handleSetCalls,
    onSetLeadQuality: handleSetLeadQuality,
    onRunAutomation: handleRunAutomation,
    onStopAutomation: handleStopAutomation,
  };

  // A lead picked in the search: its tab, with it open.
  function openSearchedLead(lead) {
    const tab = leadTabOf(lead);
    setActiveTab(tab);
    if (tab === "commercial") setCommercialDetailLead(lead);
    else setDetailLead(lead);
  }

  function openSearchedCountyRecord(record) {
    setActiveTab("county");
    // A new object each time, so picking the same record again reopens it.
    setCountyRecordToOpen({ ...record });
  }

  const tabs = [
    ...(ppcOnly
      ? []
      : [
          { id: "residential", label: LEADS_TEXT.residential },
          { id: "commercial", label: LEADS_TEXT.commercial },
        ]),
    { id: "ppc", label: LEADS_TEXT.ppcLeads, count: ppcLeads.length },
    { id: "ppl", label: LEADS_TEXT.pplLeads, count: pplLeads.length },
    ...(ppcOnly
      ? []
      : [
          {
            id: "coldcall",
            label: LEADS_TEXT.coldCalling,
            count: coldCallLeads.length,
          },
          {
            id: "badleads",
            label: LEADS_TEXT.badLeads,
            count: badLeads.length,
          },
          { id: "county", label: LEADS_TEXT.countyRecords },
        ]),
  ];

  return (
    <DialContext.Provider value={ppcOnly ? null : dialLeadNumber}>
      <LeadsStatsRow
        showTypeStats={!ppcOnly}
        residentialCount={residentialLeads.length}
        commercialCount={commercialLeads.length}
        ppcActiveCount={ppcLeads.length}
        ppcDeletedCount={ppcDeletedCount}
        pplCount={pplLeads.length}
      />

      {!ppcOnly && (
        <GlobalLeadSearch
          leads={[
            ...residentialLeads,
            ...commercialLeads,
            ...ppcLeads,
            ...pplLeads,
            ...coldCallLeads,
            ...badLeads,
          ]}
          currentUser={currentUser}
          onOpenLead={openSearchedLead}
          onOpenCountyRecord={openSearchedCountyRecord}
          deals={deals}
          onOpenDeal={onOpenDeal}
        />
      )}

      <LeadsTabBar tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      <LoadingScreen
        isLoading={leadsLoading && activeTab !== "county"}
        loadingContent="Loading leads…"
      >
        {activeTab === "residential" && (
          <>
            <ResidentialLeadList
              leads={residentialLeads}
              listState={residentialList}
              onBulkDelete={handleBulkDelete}
              onImport={handleResidentialImport}
              onRemoveDuplicates={() =>
                handleRemoveDuplicates(residentialLeads)
              }
              onAddLead={() => setAddLeadTab("residential")}
              {...leadActions}
              onStartDialer={setDialerQueue}
              onChat={setChatTarget}
            />
          </>
        )}

        {activeTab === "commercial" && (
          <>
            <CommercialLeadList
              leads={commercialLeads}
              listState={commercialList}
              onBulkDelete={handleBulkDelete}
              onImport={handleCommercialImport}
              onRemoveDuplicates={() => handleRemoveDuplicates(commercialLeads)}
              onAddLead={() => setAddLeadTab("commercial")}
              onOpen={setCommercialDetailLead}
              onDelete={handleDelete}
              onSetCalls={handleSetCalls}
              onSetLeadQuality={handleSetLeadQuality}
              onStartDialer={setDialerQueue}
              onChat={setChatTarget}
            />
          </>
        )}

        {activeTab === "ppc" && (
          <CampaignLeadList
            title={LEADS_TEXT.ppcLeads}
            leads={ppcLeads}
            listState={ppcList}
            readOnly={ppcOnly}
            statusMessage={wpSync.status}
            noLeadsSubtitle={LEADS_TEXT.noPpcLeadsYet}
            noLeadsMessage={LEADS_TEXT.leadsSubmittedThroughTheWebsiteForm}
            onBulkDelete={handlePpcBulkDelete}
            onSetQuality={handleSetQuality}
            onAddLead={() => setAddLeadTab("ppc")}
            {...leadActions}
            onStartDialer={ppcOnly ? undefined : setDialerQueue}
            onChat={ppcOnly ? undefined : setChatTarget}
          />
        )}

        {activeTab === "ppl" && (
          <CampaignLeadList
            title={LEADS_TEXT.pplLeads}
            leads={pplLeads}
            listState={pplList}
            noLeadsSubtitle={LEADS_TEXT.noPplLeadsYet}
            noLeadsMessage={LEADS_TEXT.pplLeadsWillAppearHere}
            onBulkDelete={handlePplBulkDelete}
            onImport={handlePplImport}
            onRemoveDuplicates={() => handleRemoveDuplicates(pplLeads)}
            onAddLead={() => setAddLeadTab("ppl")}
            {...leadActions}
            onStartDialer={setDialerQueue}
            onChat={setChatTarget}
          />
        )}

        {activeTab === "coldcall" && !ppcOnly && (
          <CampaignLeadList
            title={LEADS_TEXT.coldCalling}
            leads={coldCallLeads}
            badLeads={badLeads}
            listState={coldCallList}
            noLeadsSubtitle={LEADS_TEXT.noColdCallingLeadsYet}
            noLeadsMessage={LEADS_TEXT.importACsvOfYourCall}
            onBulkDelete={handleBulkDelete}
            onImport={handleColdCallImport}
            onRemoveDuplicates={() => handleRemoveDuplicates(coldCallLeads)}
            onAddLead={() => setAddLeadTab("coldcall")}
            {...leadActions}
            onSetLeadQuality={handleSetSellerQuality}
            onStartDialer={setDialerQueue}
            onChat={setChatTarget}
          />
        )}

        {activeTab === "badleads" && !ppcOnly && (
          <CampaignLeadList
            title={LEADS_TEXT.badLeads}
            leads={badLeads}
            listState={badLeadsList}
            noLeadsSubtitle={LEADS_TEXT.noBadLeads}
            noLeadsMessage={LEADS_TEXT.coldCallingLeadsYouGiveA}
            onBulkDelete={handleBulkDelete}
            {...leadActions}
            onSetLeadQuality={handleSetSellerQuality}
            onChat={setChatTarget}
          />
        )}
      </LoadingScreen>

      {dialerQueue && !ppcOnly && (
        <PowerDialer
          queue={dialerQueue}
          currentUser={currentUser}
          getLead={(id) => leads.find((l) => l.id === id)}
          onLog={handleDialerLog}
          onClose={() => setDialerQueue(null)}
        />
      )}

      {callNotes && (
        <CallNotesModal
          lead={callNotes.lead}
          callNumber={callNotes.count}
          onSave={handleSaveCall}
          onClose={() => setCallNotes(null)}
        />
      )}

      {!ppcOnly && (
        <Modal
          isOpen={!!addLeadTab}
          onClose={closeAddLead}
          title={ADD_LEAD_TITLES[addLeadTab]}
          className="leads-add-modal"
          style={{
            width: "min(960px, 96vw)",
            maxWidth: "min(960px, 96vw)",
            height: "auto",
          }}
        >
          {addLeadTab === "commercial" && (
            <CommercialLeadForm leadForm={commercialForm} inModal />
          )}
          {addLeadTab === "residential" && (
            <ResidentialLeadForm leadForm={residentialForm} inModal />
          )}
          {["ppc", "ppl", "coldcall"].includes(addLeadTab) && (
            <ResidentialLeadForm
              key={addLeadTab}
              leadForm={
                { ppc: ppcForm, ppl: pplForm, coldcall: coldCallForm }[
                  addLeadTab
                ]
              }
              fixedSource
              inModal
            />
          )}
        </Modal>
      )}

      {activeTab === "county" && !ppcOnly && (
        <CountyRecords
          currentUser={currentUser}
          openRecord={countyRecordToOpen}
          deals={deals}
          saveDeal={saveDeal}
          setDeals={setDeals}
        />
      )}

      {!ppcOnly && (
        <LeadDetailModal
          // A fresh window for each property tab.
          key={detailLead?.id}
          isOpen={!!detailLead}
          onClose={closeDetail}
          lead={detailLead}
          onSave={handleLeadSave}
          isPpc={detailLead ? isPpcLead(detailLead) : false}
          isPpl={detailLead ? isPplLead(detailLead) : false}
          onHistoryLoaded={handleLeadHistoryLoaded}
          onAddPropertyForSeller={addPropertyTab}
          sellerProperties={sellerPropertiesOf(detailLead)}
          onSwitchProperty={setDetailLead}
          liveArv={leads.find((l) => l.id === detailLead?.id)?.arv}
          {...photoProps}
        />
      )}
      <CommercialLeadDetailModal
        isOpen={!!commercialDetailLead}
        onClose={() => setCommercialDetailLead(null)}
        lead={commercialDetailLead}
        onSave={handleLeadSave}
        onDelete={
          commercialDetailLead
            ? () => handleCommercialLeadDelete(commercialDetailLead.id)
            : undefined
        }
        onHistoryLoaded={handleLeadHistoryLoaded}
        {...photoProps}
      />

      <SmsChatDrawer
        isOpen={Boolean(chatTarget)}
        onClose={() => setChatTarget(null)}
        phones={chatTarget?.phones || []}
        userId={currentUser?.id || ""}
        recordType="lead"
        recordId={chatTarget?.lead?.id || ""}
        address={chatTarget?.lead?.address || ""}
        contactName={sellerNameOf(chatTarget?.lead || {})}
      />
    </DialContext.Provider>
  );
}
