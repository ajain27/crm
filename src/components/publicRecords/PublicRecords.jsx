import { useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarClock,
  CheckCircle2,
  Database,
  Download,
  ExternalLink,
  Plus,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import Spinner from "../elements/Spinner";
import Modal from "../modal/Modal";
import { useKeepWorking } from "../keepWorking/keepWorking";
import TableRow from "../elements/TableRow";
import { AccordionHeaderCell, SimpleStat } from "../elements/elements";
import { StreetViewButton } from "../elements/StreetView";
import { STATE_OPTIONS } from "../../constants/stateOptions";
import LeadListPanel, {
  LeadCallFilter,
  LeadClearFilters,
  LeadQualityFilter,
  LeadSearchInput,
} from "../leads/components/LeadListPanel";
import {
  ActionCell,
  CallCell,
  CardSelectCheckbox,
  CrmCell,
  DeleteCell,
  EmailCell,
  NotesCell,
  PhoneCell,
  QualityCell,
  RedfinLink,
  SelectCell,
  ZillowLink,
  qualityRowClass,
} from "../leads/components/LeadTableCells";
import { useLeadListState } from "../leads/hooks/useLeadListState";
import PowerDialButton from "../leads/dialer/PowerDialButton";
import PowerDialer from "../leads/dialer/PowerDialer";
import { callNoteLine, dialableNumbers } from "../leads/dialer/dialerQueue";
import { dealAddress, dealAddressMatcher } from "../leads/leadDuplicates";
import { addNumbersToDoNotCall } from "../../firebase/doNotCallStore";
import {
  CATEGORY_BY_ID,
  DISTRESS_CATEGORIES,
  PUBLIC_RECORD_STATES,
  TARGET_STATE_CODES,
  buildSkipTraceUrls,
  cleanViolationReason,
  isRecordNewThisWeek,
  isStateStale,
  parsePublicRecordDialId,
} from "../../utils/publicRecordsShared";
import {
  deletePublicRecords,
  fetchAllPublicRecords,
  fetchPublicRecordsByState,
  fetchPublicRecordsMeta,
  fetchPublicRecordsSettings,
  savePublicRecordsGlobalMeta,
  savePublicRecordsSettings,
  savePublicRecordsStateMeta,
  subscribeToPublicRecords,
  updatePublicRecord,
  addNewPublicRecords,
  upsertPublicRecords,
} from "../../firebase/publicRecordsStore";
import {
  requestBatchSkipTrace,
  requestPublicRecordSources,
  requestSkipTraceRecord,
  requestStatePublicRecordsPull,
} from "../../services/publicRecordsService";
import {
  buildCrmDealFromPublicRecord,
  buildLeadFromPublicRecord,
  computeStateStats,
  dialLeadOfPublicRecord,
  exportPublicRecordsCsv,
  filterAndSortPublicRecords,
  formatMoney,
  formatPullDateLabel,
  formatShortDate,
  getPullDateKey,
  getRecordEmails,
  getRecordPhones,
  hasSkipTraceContacts,
  isDeadNoNumberLead,
  isRecordSkipTraced,
  parseCountyCsvToPublicRecords,
} from "./publicRecordsHelpers";
import SkipTraceModal from "./SkipTraceModal";
import SourcesModal from "./SourcesModal";
import UnreadSmsBadge from "../sms/UnreadSmsBadge";
import SmsChatDrawer from "../sms/SmsChatDrawer";
import "./PublicRecords.css";
import { PUBLIC_RECORDS_TEXT } from "../../constants/strings";

function readFileText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  });
}

function downloadTextFile(filename, content) {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

const refreshSummary = (name, fetched, added) =>
  `${added || "No"} new ${name} record${added === 1 ? "" : "s"} added. ${fetched - added} skipped (already on your list, or deleted before).`;

const DEFAULT_FILTERS = {
  category: "",
  county: "",
  pulledDate: "",
  called: "",
  quality: "",
  sortBy: "skip_traced",
};

const ALL_US_STATES = STATE_OPTIONS.filter(
  (s) => s.value && /^[A-Z]{2}$/.test(s.value),
).map((s) => ({
  code: s.value,
  name: s.label.replace(/\s*\([A-Z]{2}\)$/, ""),
}));

const stateMetaInfo = (code) => {
  const upper = String(code || "").toUpperCase();
  return (
    PUBLIC_RECORD_STATES.find((s) => s.code === upper) ||
    ALL_US_STATES.find((s) => s.code === upper) || {
      code: upper,
      name: upper,
    }
  );
};

export default function PublicRecords({
  currentUser,
  leads = [],
  saveLead,
  setLeads,
  deals = [],
  saveDeal,
  setDeals,
  setActiveView,
  initialState = null,
  onStateChange,
}) {
  const [enabledStates, setEnabledStates] = useState(() => [
    ...TARGET_STATE_CODES,
  ]);
  const [activeState, setActiveState] = useState(() => {
    const init = String(initialState || "").toUpperCase();
    return /^[A-Z]{2}$/.test(init) ? init : "MI";
  });
  const [recordsByState, setRecordsByState] = useState(() =>
    Object.fromEntries(TARGET_STATE_CODES.map((code) => [code, []])),
  );
  const [addStateModalOpen, setAddStateModalOpen] = useState(false);
  const [newStateCode, setNewStateCode] = useState("");
  const [metaByState, setMetaByState] = useState({});
  const [sourcesCatalog, setSourcesCatalog] = useState({});
  const [customFeeds, setCustomFeeds] = useState([]);
  const [autoPullWeekly, setAutoPullWeekly] = useState(true);

  const [loadingInitial, setLoadingInitial] = useState(true);
  const [pullingState, setPullingState] = useState("");
  const [pullingAll, setPullingAll] = useState(false);
  const [pullAllProgress, setPullAllProgress] = useState("");
  const [batchSkipping, setBatchSkipping] = useState(false);
  const [batchProgress, setBatchProgress] = useState({ done: 0, total: 0 });
  const [skippingRowId, setSkippingRowId] = useState("");
  const [banner, setBanner] = useState(null);
  // State tabs nobody has refreshed for a week, found when the page loads.
  const [dueStates, setDueStates] = useState([]);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Power dialer queue (array of dialLead objects) while open.
  const [dialerQueue, setDialerQueue] = useState(null);
  // Right-side SMS chat drawer target.
  const [chatTarget, setChatTarget] = useState(null);

  // Modals
  const [skipModalRecord, setSkipModalRecord] = useState(null);
  const [sourcesModalOpen, setSourcesModalOpen] = useState(false);
  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [csvCategory, setCsvCategory] = useState("probate");
  const [importingCsv, setImportingCsv] = useState(false);
  // Work goes on when another page is opened, except during a call: the
  // dialer closes with its page, so a call can't carry on unseen.
  useKeepWorking(
    Boolean(pullingState || pullingAll || batchSkipping || importingCsv) &&
      !dialerQueue,
  );
  const csvFileInputRef = useRef(null);

  // Reuse the exact same list state hook as every other Leads tab.
  const listState = useLeadListState(DEFAULT_FILTERS);

  const activeStateInfo = stateMetaInfo(activeState);

  // Initial load from Firestore + source directory
  useEffect(() => {
    let alive = true;
    async function load() {
      setLoadingInitial(true);
      try {
        const [allRecords, meta, settings, srcResp] = await Promise.all([
          fetchAllPublicRecords().catch(() => []),
          fetchPublicRecordsMeta().catch(() => null),
          fetchPublicRecordsSettings(currentUser?.id).catch(() => ({
            customFeeds: [],
            autoPullWeekly: true,
          })),
          requestPublicRecordSources().catch(() => ({ sources: {} })),
        ]);
        if (!alive) return;

        const loadedStates =
          Array.isArray(settings.enabledStates) && settings.enabledStates.length
            ? settings.enabledStates
            : [...TARGET_STATE_CODES];
        const grouped = Object.fromEntries(
          loadedStates.map((code) => [code, []]),
        );
        for (const rec of allRecords) {
          const st = String(rec.state || "").toUpperCase();
          if (!grouped[st]) grouped[st] = [];
          grouped[st].push(rec);
        }
        setEnabledStates(loadedStates);
        if (!loadedStates.includes(activeState)) {
          setActiveState(loadedStates[0]);
        }
        setRecordsByState(grouped);
        setMetaByState(meta || {});
        setCustomFeeds(settings.customFeeds || []);
        setAutoPullWeekly(settings.autoPullWeekly !== false);
        setSourcesCatalog(srcResp?.sources || {});
        // Without the dates (`meta` didn't load) nothing is known to be due.
        if (meta && settings.autoPullWeekly !== false) {
          setDueStates(loadedStates.filter((c) => isStateStale(meta[c])));
        }
      } finally {
        if (alive) setLoadingInitial(false);
      }
    }
    load();
    return () => {
      alive = false;
    };
  }, [currentUser?.id]);

  // Keep all open tabs/windows in sync when a lead is called or noted.
  useEffect(() => {
    if (loadingInitial || typeof subscribeToPublicRecords !== "function") {
      return undefined;
    }
    const unsub = subscribeToPublicRecords(
      (allRecords) => {
        setRecordsByState((prev) => {
          const grouped = Object.fromEntries(
            Object.keys(prev).map((code) => [code, []]),
          );
          for (const rec of allRecords) {
            const st = String(rec.state || "").toUpperCase();
            if (!grouped[st]) grouped[st] = [];
            grouped[st].push(rec);
          }
          return grouped;
        });
      },
      (err) => console.warn("[PublicRecords] live sync error", err),
    );
    return () => unsub?.();
  }, [loadingInitial]);

  function handleSelectState(code) {
    setActiveState(code);
    listState.clearFilters();
    listState.clearSelection();
    onStateChange?.(code);
  }

  const activeRecords = recordsByState[activeState] || [];
  const activeMeta = metaByState[activeState] || null;
  const globalMeta = metaByState.global || null;

  const allRecordsFlat = useMemo(
    () => enabledStates.flatMap((code) => recordsByState[code] || []),
    [enabledStates, recordsByState],
  );

  const stateTabs = useMemo(
    () =>
      enabledStates.map((code) => {
        const info = stateMetaInfo(code);
        const list = recordsByState[code] || [];
        return {
          id: code,
          label: `${info.name} (${code})`,
          count: list.length,
        };
      }),
    [enabledStates, recordsByState],
  );

  const availableStatesToAdd = useMemo(
    () => ALL_US_STATES.filter((s) => !enabledStates.includes(s.code)),
    [enabledStates],
  );

  async function handleAddStateTab(e) {
    e?.preventDefault();
    const code = String(newStateCode || "").toUpperCase();
    if (!/^[A-Z]{2}$/.test(code) || enabledStates.includes(code)) return;
    const next = [...enabledStates, code];
    setEnabledStates(next);
    setRecordsByState((prev) => ({
      ...prev,
      [code]: prev[code] || [],
    }));
    setAddStateModalOpen(false);
    setNewStateCode("");
    handleSelectState(code);
    await savePublicRecordsSettings(currentUser?.id, {
      customFeeds,
      autoPullWeekly,
      enabledStates: next,
    }).catch(() => {});
  }

  async function handleRemoveStateTab(code) {
    if (enabledStates.length <= 1) return;
    const info = stateMetaInfo(code);
    if (
      !window.confirm(
        PUBLIC_RECORDS_TEXT.removeTheTabYourSavedRecords(
          info.name,
          code,
          info.name,
        ),
      )
    ) {
      return;
    }
    const next = enabledStates.filter((c) => c !== code);
    setEnabledStates(next);
    if (activeState === code) {
      handleSelectState(next[0]);
    }
    await savePublicRecordsSettings(currentUser?.id, {
      customFeeds,
      autoPullWeekly,
      enabledStates: next,
    }).catch(() => {});
  }

  const stats = useMemo(
    () => computeStateStats(activeRecords),
    [activeRecords],
  );

  const countyOptions = useMemo(() => {
    const set = new Set();
    for (const rec of activeRecords) {
      const label = rec.county || rec.city;
      if (label) set.add(label);
    }
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [activeRecords]);

  // Distinct pull dates (newest first) with counts so users can jump to any day's list.
  const pullDateOptions = useMemo(() => {
    const counts = new Map();
    for (const rec of activeRecords) {
      const key = getPullDateKey(rec);
      if (!key) continue;
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    return [...counts.entries()]
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([key, count]) => ({
        key,
        label: formatPullDateLabel(key),
        count,
      }));
  }, [activeRecords]);

  // Records added to the CRM leave the list while their deal is there.
  const listedRecords = useMemo(() => {
    const inCrm = dealAddressMatcher(deals);
    return activeRecords.filter(
      (r) =>
        !inCrm(
          String(r.address || "").includes(",")
            ? r.address
            : dealAddress({ ...r, zipCode: r.zip }),
        ),
    );
  }, [activeRecords, deals]);

  const filteredRecords = useMemo(
    () =>
      filterAndSortPublicRecords(listedRecords, {
        category: listState.filters.category || "all",
        county: listState.filters.county || "",
        pulledDate: listState.filters.pulledDate || "",
        called: listState.filters.called || "",
        quality: listState.filters.quality || "",
        search: listState.search,
        sortBy: listState.filters.sortBy || "skip_traced",
      }),
    [listedRecords, listState.filters, listState.search],
  );

  const filteredIds = useMemo(
    () => filteredRecords.map((r) => r.id),
    [filteredRecords],
  );

  const selectedRecords = useMemo(
    () => filteredRecords.filter((r) => listState.selectedIds.has(r.id)),
    [filteredRecords, listState.selectedIds],
  );

  const untracedSelectedRecords = useMemo(
    () => selectedRecords.filter((r) => !isRecordSkipTraced(r)),
    [selectedRecords],
  );
  const alreadyTracedSelectedCount =
    selectedRecords.length - untracedSelectedRecords.length;

  // Power dialer leads: selected ones, or every uncalled matching record.
  const selectedDialLeads = useMemo(
    () => selectedRecords.map(dialLeadOfPublicRecord),
    [selectedRecords],
  );
  const uncalledDialLeads = useMemo(
    () =>
      filteredRecords
        .filter((r) => (Number(r.callCount) || 0) === 0)
        .map(dialLeadOfPublicRecord),
    [filteredRecords],
  );

  const latestRecord = (recordId) =>
    allRecordsFlat.find((r) => r.id === recordId) || null;

  const dialerLead = (dialId) => {
    const recordId = parsePublicRecordDialId(dialId);
    const rec = recordId ? latestRecord(recordId) : null;
    return rec ? dialLeadOfPublicRecord(rec) : null;
  };

  // Adds the pulled records that aren't on the list yet, and skips the rest.
  async function applyPulledStateResult(stateCode, result) {
    const incoming = Array.isArray(result.records) ? result.records : [];
    // Compare with what's saved now, not the page's copy, which may be old.
    const existing = await fetchPublicRecordsByState(stateCode);
    const added = await addNewPublicRecords(stateCode, incoming, existing);
    const newCount = added.length;
    const finalList = [...existing, ...added];

    const nextMeta = await savePublicRecordsStateMeta(stateCode, {
      ...(result.meta || {}),
      state: stateCode,
      lastRunAt: result.pulledAt || new Date().toISOString(),
      pullWeek: result.pullWeek,
      fetchedCount: incoming.length,
      newThisPull: newCount,
      sources: result.sources || [],
    }).catch(() => result.meta || null);

    setRecordsByState((prev) => ({ ...prev, [stateCode]: finalList }));
    if (nextMeta) {
      setMetaByState((prev) => ({ ...prev, [stateCode]: nextMeta }));
    }
    return { fetched: incoming.length, newCount };
  }

  async function handlePullState(stateCode = activeState) {
    setPullingState(stateCode);
    setBanner(null);
    try {
      const result = await requestStatePublicRecordsPull(stateCode, {
        customFeeds,
        userId: currentUser?.id,
      });
      const { fetched, newCount } = await applyPulledStateResult(
        stateCode,
        result,
      );
      const stName =
        PUBLIC_RECORD_STATES.find((s) => s.code === stateCode)?.name ||
        stateCode;
      setBanner({
        kind: fetched > 0 ? "success" : "warn",
        text:
          fetched > 0
            ? refreshSummary(stName, fetched, newCount)
            : PUBLIC_RECORDS_TEXT.checkedLiveGovernmentEndpointsForBut(stName),
      });
    } catch (err) {
      setBanner({
        kind: "error",
        text:
          err.message ||
          PUBLIC_RECORDS_TEXT.failedToRefreshPublicRecordsFor(stateCode),
      });
    } finally {
      setPullingState("");
    }
  }

  // Every state tab (or just `states`), one request each: the server has 60 seconds per request,
  // and one state failing doesn't lose the others.
  async function handlePullAllStates(states = enabledStates) {
    setPullingAll(true);
    setBanner(null);
    let totalFetched = 0;
    let totalNew = 0;
    let pullWeek = "";
    const failed = [];
    try {
      for (const [i, code] of states.entries()) {
        if (!mountedRef.current) return;
        setPullAllProgress(`${i + 1} of ${states.length}`);
        try {
          const result = await requestStatePublicRecordsPull(code, {
            customFeeds,
            userId: currentUser?.id,
          });
          const applied = await applyPulledStateResult(code, result);
          totalFetched += applied.fetched;
          totalNew += applied.newCount;
          pullWeek = result.pullWeek || pullWeek;
        } catch (err) {
          console.error(`Couldn't pull ${code}`, err);
          failed.push({ code, message: err.message });
        }
      }

      // The weekly job skips its run when this is recent, so it's only set
      // when every state the job covers was pulled.
      const pulled = states.filter((c) => !failed.some((f) => f.code === c));
      if (TARGET_STATE_CODES.every((c) => pulled.includes(c))) {
        const nextGlobal = await savePublicRecordsGlobalMeta({
          lastRunAt: new Date().toISOString(),
          pullWeek,
          totalFetched,
          totalNew,
        }).catch(() => null);
        if (nextGlobal) {
          setMetaByState((prev) => ({ ...prev, global: nextGlobal }));
        }
      }

      const count = `${pulled.length} of ${states.length} state${states.length === 1 ? "" : "s"}`;
      setBanner({
        kind: !pulled.length
          ? "error"
          : failed.length || !totalFetched
            ? "warn"
            : "success",
        text: [
          PUBLIC_RECORDS_TEXT.refreshedNewAddedSkippedAlreadyOn(
            count,
            totalNew,
            totalFetched - totalNew,
          ),
          failed.length &&
            PUBLIC_RECORDS_TEXT.couldntRefresh(
              failed.map((f) => f.code).join(", "),
              failed[0].message || PUBLIC_RECORDS_TEXT.theRequestFailed,
            ),
        ]
          .filter(Boolean)
          .join(" "),
      });
    } finally {
      setPullingAll(false);
      setPullAllProgress("");
    }
  }

  // The weekly pull, when the scheduled job hasn't done it.
  useEffect(() => {
    if (!dueStates.length) return;
    setDueStates([]);
    handlePullAllStates(dueStates);
  }, [dueStates]);

  async function handlePatchRecord(recordId, changes) {
    // A skip trace is saved with the city it used (see withRealCity).
    const rec = changes.skipTrace && latestRecord(recordId);
    const patch = rec
      ? { ...changes, city: rec.city || "", address: rec.address || "" }
      : changes;
    await updatePublicRecord(recordId, patch);
    let updatedRecord = null;
    setRecordsByState((prev) => {
      const next = { ...prev };
      for (const code of Object.keys(prev)) {
        next[code] = (prev[code] || []).map((r) => {
          if (r.id !== recordId) return r;
          updatedRecord = { ...r, ...patch };
          return updatedRecord;
        });
      }
      return next;
    });
    return updatedRecord;
  }

  // Deletes records for good: later pulls skip them.
  async function removeRecords(records) {
    await deletePublicRecords(records);
    const ids = new Set(records.map((r) => r.id));
    setRecordsByState((prev) =>
      Object.fromEntries(
        Object.entries(prev).map(([code, list]) => [
          code,
          list.filter((r) => !ids.has(r.id)),
        ]),
      ),
    );
  }

  // The same for the delete buttons, which say so when it fails.
  async function tryRemoveRecords(records) {
    setBanner(null);
    try {
      await removeRecords(records);
      return true;
    } catch (err) {
      console.error("Couldn't delete public records", err);
      setBanner({
        kind: "error",
        text: PUBLIC_RECORDS_TEXT.couldntDeleteCheckYourConnectionAnd(
          records.length === 1
            ? records[0].address
            : PUBLIC_RECORDS_TEXT.allOfTheRecords,
        ),
      });
      return false;
    }
  }

  // Saves a skip trace. A lead it finds no number for is deleted, but only
  // when the lookup really finished and nobody has worked the lead (see
  // isDeadNoNumberLead): a failed lookup, e.g. without credits, finds none
  // for every lead. Returns "found", "deleted" or "kept".
  async function applySkipTrace(record, st) {
    const found = Array.isArray(st.phones) && st.phones.length > 0;
    // Finding nothing now doesn't undo the numbers it already has.
    if (!found && getRecordPhones(record).length > 0) return "kept";
    if (!found && isDeadNoNumberLead({ ...record, skipTrace: st })) {
      await removeRecords([record]);
      return "deleted";
    }
    await handlePatchRecord(record.id, {
      ...(st.ownerName ? { ownerName: st.ownerName } : {}),
      ...(st.mailingAddress ? { mailingAddress: st.mailingAddress } : {}),
      skipTrace: st,
    });
    return found ? "found" : "kept";
  }

  // One-click row Skip Trace (or Re-trace): queries CyberBackgroundChecks first
  // and saves the first number first (up to 5 maximum) straight to Firestore.
  async function handleQuickSkipTrace(record) {
    if (!record || skippingRowId) return;
    setSkippingRowId(record.id);
    setBanner(null);
    try {
      const resp = await requestSkipTraceRecord(record, currentUser?.id);
      const st = resp?.skipTrace;
      if (!st) {
        setBanner({
          kind: "warn",
          text: PUBLIC_RECORDS_TEXT.noSkipTraceResponseFor(record.address),
        });
        return;
      }
      const became = await applySkipTrace(record, st);
      if (became === "deleted") {
        setBanner({
          kind: "info",
          text: PUBLIC_RECORDS_TEXT.noPhoneNumbersFoundLeadRemoved(
            record.address,
          ),
        });
        return;
      }
      if (became === "found") listState.setFilter("sortBy", "skip_traced");
      setBanner({
        kind: became === "found" ? "success" : "warn",
        text: `${record.address}: ${st.message}`,
      });
    } catch (err) {
      setBanner({
        kind: "error",
        text:
          err.message || PUBLIC_RECORDS_TEXT.skipTraceFailedFor(record.address),
      });
    } finally {
      setSkippingRowId("");
    }
  }

  async function handleBatchSkipTrace() {
    if (selectedRecords.length === 0) {
      setBanner({
        kind: "info",
        text: PUBLIC_RECORDS_TEXT.selectTheLeadsYouWantTo,
      });
      return;
    }

    const targets = selectedRecords.filter((r) => !isRecordSkipTraced(r));
    const skippedAlreadyTraced = selectedRecords.length - targets.length;

    if (targets.length === 0) {
      setBanner({
        kind: "info",
        text: PUBLIC_RECORDS_TEXT.allSelectedLeadAreAlreadySkip(
          selectedRecords.length,
          selectedRecords.length === 1 ? "" : "s",
        ),
      });
      return;
    }

    setBatchSkipping(true);
    setBatchProgress({ done: 0, total: targets.length });
    setBanner(null);
    const counts = { found: 0, deleted: 0, kept: 0, failed: 0 };
    let doneCount = 0;
    const CONCURRENCY = 3;

    try {
      for (let i = 0; i < targets.length; i += CONCURRENCY) {
        const chunk = targets.slice(i, i + CONCURRENCY);
        const settled = await Promise.allSettled(
          chunk.map(async (rec) => {
            const resp = await requestSkipTraceRecord(rec, currentUser?.id);
            return { rec, st: resp?.skipTrace };
          }),
        );

        for (const outcome of settled) {
          doneCount += 1;
          const { rec, st } = outcome.value || {};
          if (!st) {
            counts.failed += 1;
            continue;
          }
          counts[await applySkipTrace(rec, st)] += 1;
        }
        setBatchProgress({ done: doneCount, total: targets.length });
      }

      listState.clearSelection();
      if (counts.found > 0) {
        listState.setFilter("sortBy", "skip_traced");
      }

      setBanner({
        kind:
          counts.kept || counts.failed
            ? "warn"
            : counts.found
              ? "success"
              : "info",
        text: [
          PUBLIC_RECORDS_TEXT.skipTracedLeadSavedWithPhone(
            targets.length,
            targets.length === 1 ? "" : "s",
            counts.found,
            counts.deleted,
          ),
          skippedAlreadyTraced &&
            PUBLIC_RECORDS_TEXT.skippedAlreadySkipTracedUseRe(
              skippedAlreadyTraced,
            ),
          counts.kept &&
            PUBLIC_RECORDS_TEXT.keptWithNoNewNumberBecause(counts.kept),
          counts.failed &&
            PUBLIC_RECORDS_TEXT.couldntBeLookedUpTryAgain(counts.failed),
        ]
          .filter(Boolean)
          .join(" "),
      });
    } catch (err) {
      setBanner({
        kind: "error",
        text: err.message || PUBLIC_RECORDS_TEXT.batchSkipTraceFailed,
      });
    } finally {
      setBatchSkipping(false);
      setBatchProgress({ done: 0, total: 0 });
    }
  }

  async function handleSendToLeads(record) {
    if (!saveLead) return;
    const lead = buildLeadFromPublicRecord(record, currentUser?.id);
    await saveLead(lead);
    setLeads?.((prev) => [lead, ...prev]);
    await handlePatchRecord(record.id, { sentToLeads: true });
    setBanner({
      kind: "success",
      text: PUBLIC_RECORDS_TEXT.addedToLeadsColdCalling(record.address),
    });
  }

  async function handleSendToCrm(record) {
    if (!saveDeal) return;
    if (record.quality === "bad") return;
    const deal = buildCrmDealFromPublicRecord(record, currentUser?.id);
    await saveDeal(deal);
    setDeals?.((prev) => [deal, ...prev]);
    await handlePatchRecord(record.id, { sentToCrm: true });
    setBanner({
      kind: "success",
      text: PUBLIC_RECORDS_TEXT.addedToDashboardCrmDeals(record.address),
    });
  }

  async function handleBulkSendToLeads() {
    const toSend = selectedRecords.filter((r) => !r.sentToLeads);
    if (!toSend.length) return;
    for (const rec of toSend) {
      await handleSendToLeads(rec);
    }
    listState.clearSelection();
  }

  async function handleDeleteRecord(record) {
    if (
      !window.confirm(
        PUBLIC_RECORDS_TEXT.removeFromPublicRecords(
          record.address,
          activeStateInfo.name,
        ),
      )
    ) {
      return;
    }
    await tryRemoveRecords([record]);
  }

  // Leads in the active state the "no numbers" button deletes. The rest with
  // no number (not looked up, the lookup failed, or worked on) are kept.
  const deadLeads = useMemo(
    () => activeRecords.filter(isDeadNoNumberLead),
    [activeRecords],
  );
  const keptNoNumberCount = useMemo(
    () =>
      activeRecords.filter((r) => getRecordPhones(r).length === 0).length -
      deadLeads.length,
    [activeRecords, deadLeads],
  );

  async function handleDeleteNoNumberLeads() {
    const count = deadLeads.length;
    if (!count) return;
    const kept = keptNoNumberCount
      ? `\n\n${keptNoNumberCount} more with no number will be kept: they haven't been skip traced, their lookup didn't finish, or you've worked on them.`
      : "";
    if (
      !window.confirm(
        PUBLIC_RECORDS_TEXT.deleteLeadWhoseSkipTraceFound(
          count,
          activeStateInfo.name,
          count === 1 ? "" : "s",
          kept,
        ),
      )
    ) {
      return;
    }
    if (!(await tryRemoveRecords(deadLeads))) return;
    listState.clearSelection();
    setBanner({
      kind: "success",
      text: PUBLIC_RECORDS_TEXT.deletedLeadWithNoPhoneNumbers(
        count,
        count === 1 ? "" : "s",
      ),
    });
  }

  async function handleBulkDelete() {
    // Only the ones the filters show, as counted on the button.
    const count = selectedRecords.length;
    if (!count) return;
    if (
      !window.confirm(
        PUBLIC_RECORDS_TEXT.deleteSelectedPublicRecord(
          count,
          count === 1 ? "" : "s",
        ),
      )
    ) {
      return;
    }
    if (await tryRemoveRecords(selectedRecords)) listState.clearSelection();
  }

  // Logs a completed Power Dialer call back onto the public record (notes,
  // callCount, rating, DNC, or promoting directly to CRM).
  async function handleDialerLog(dialLead, { outcome, notes, phoneResults }) {
    const recordId = parsePublicRecordDialId(dialLead.id);
    const record = recordId ? latestRecord(recordId) : null;
    if (!record) return outcome;

    const nextCount = (Number(record.callCount) || 0) + 1;
    const line = callNoteLine({ count: nextCount, outcome, notes });
    const nextNotes = [record.notes, line].filter(Boolean).join("\n");

    const patch = {
      callCount: nextCount,
      notes: nextNotes,
      lastCalledAt: new Date().toISOString(),
      phoneResults: { ...record.phoneResults, ...phoneResults },
    };

    if (outcome === "bad" || outcome === "wrong_number") {
      patch.quality = "bad";
    } else if (outcome === "crm") {
      patch.quality = "good";
    } else if (outcome === "dnc") {
      patch.doNotCall = true;
      await addNumbersToDoNotCall(
        dialableNumbers(dialLead),
        currentUser?.id,
      ).catch(() => {});
    }

    await handlePatchRecord(record.id, patch);

    if (outcome === "crm" && saveDeal && !record.sentToCrm) {
      await handleSendToCrm({ ...record, ...patch });
    }
    return outcome;
  }

  async function handleCsvUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportingCsv(true);
    setBanner(null);
    try {
      const text = await readFileText(file);
      const parsed = parseCountyCsvToPublicRecords(text, {
        state: activeState,
        category: csvCategory,
        fileName: file.name,
      });
      if (parsed.length === 0) {
        setBanner({
          kind: "warn",
          text: PUBLIC_RECORDS_TEXT.noValidPropertyAddressesOrParcel(file.name),
        });
        return;
      }
      const saved = await upsertPublicRecords(
        activeState,
        parsed,
        activeRecords,
      );
      const byId = new Map(activeRecords.map((r) => [r.id, r]));
      saved.merged.forEach((r) => byId.set(r.id, r));
      setRecordsByState((prev) => ({
        ...prev,
        [activeState]: [...byId.values()],
      }));
      setCsvModalOpen(false);
      setBanner({
        kind: "success",
        text: PUBLIC_RECORDS_TEXT.importedRecordsIntoNew(
          parsed.length,
          CATEGORY_BY_ID[csvCategory]?.label || "",
          activeStateInfo.name,
          saved.newCount,
        ),
      });
    } catch (err) {
      setBanner({
        kind: "error",
        text: err.message || PUBLIC_RECORDS_TEXT.failedToImportCsvFile,
      });
    } finally {
      setImportingCsv(false);
      if (csvFileInputRef.current) csvFileInputRef.current.value = "";
    }
  }

  async function handleAddCustomFeed(feed) {
    const next = [...customFeeds, feed];
    setCustomFeeds(next);
    await savePublicRecordsSettings(currentUser?.id, {
      customFeeds: next,
      autoPullWeekly,
      enabledStates,
    }).catch(() => {});
  }

  async function handleRemoveCustomFeed(feedId) {
    const next = customFeeds.filter((f) => f.id !== feedId);
    setCustomFeeds(next);
    await savePublicRecordsSettings(currentUser?.id, {
      customFeeds: next,
      autoPullWeekly,
      enabledStates,
    }).catch(() => {});
  }

  const stale = isStateStale(activeMeta);
  const lastSyncDate = activeMeta?.lastRunAt || globalMeta?.lastRunAt;
  const nextSyncDate =
    activeMeta?.nextScheduledRunAt || globalMeta?.nextScheduledRunAt;

  const statusText = (
    <span className="pr-sync-status-line">
      <CalendarClock size={14} />
      <span>
        {PUBLIC_RECORDS_TEXT.weeklyAutoPull}{" "}
        <strong>{activeStateInfo.name}</strong> {PUBLIC_RECORDS_TEXT.lastPulled}{" "}
        <strong>{formatShortDate(lastSyncDate)}</strong>
        {nextSyncDate
          ? PUBLIC_RECORDS_TEXT.next(formatShortDate(nextSyncDate))
          : ""}
        {stale ? PUBLIC_RECORDS_TEXT.dueNow : ""}
      </span>
      {banner && (
        <span className={`pr-inline-banner pr-inline-banner--${banner.kind}`}>
          {" · "}
          {banner.text}
        </span>
      )}
    </span>
  );

  return (
    <div className="pr-root">
      {/* ── Same KPI stat row as Leads (SimpleStat) ── */}
      <div className="leads-stats-row" data-reveal>
        <SimpleStat
          label={PUBLIC_RECORDS_TEXT.totalOffMarket}
          value={stats.total}
          colorTheme="blue"
        />
        <SimpleStat
          label={PUBLIC_RECORDS_TEXT.newThisWeek}
          value={stats.newThisWeek}
          colorTheme="green"
        />
        <SimpleStat
          label={PUBLIC_RECORDS_TEXT.taxDelinquent}
          value={stats.tax_delinquent}
          colorTheme="red"
        />
        <SimpleStat
          label={PUBLIC_RECORDS_TEXT.probates}
          value={stats.probate}
          colorTheme="purple"
        />
        <SimpleStat
          label={PUBLIC_RECORDS_TEXT.vacantHouses}
          value={stats.vacant}
          colorTheme="orange"
        />
        <SimpleStat
          label={PUBLIC_RECORDS_TEXT.distressedCode}
          value={stats.distressed}
          colorTheme="blue"
        />
        <SimpleStat
          label={PUBLIC_RECORDS_TEXT.skipTraced}
          value={stats.skipTraced}
          colorTheme="green"
        />
      </div>

      {/* ── Customizable state tabs matching LeadsTabBar look & feel ── */}
      <div
        className="deal-tab-bar pr-state-tabs-bar"
        style={{ padding: "0 0 1rem 0" }}
        data-reveal
      >
        {stateTabs.map(({ id, label, count }) => {
          const isActive = activeState === id;
          return (
            <div
              key={id}
              className={`deal-tab-btn pr-state-tab-wrap${isActive ? " deal-tab-btn--active" : ""}`}
            >
              <button
                type="button"
                className="pr-state-tab-select"
                onClick={() => handleSelectState(id)}
              >
                {label}
                {count > 0 && <span className="deal-tab-count">{count}</span>}
              </button>
              {enabledStates.length > 1 && (
                <button
                  type="button"
                  className="pr-state-tab-remove"
                  onClick={() => handleRemoveStateTab(id)}
                  aria-label={PUBLIC_RECORDS_TEXT.removeTab(label)}
                  title={PUBLIC_RECORDS_TEXT.removeTab(label)}
                >
                  <X size={12} />
                </button>
              )}
            </div>
          );
        })}
        {availableStatesToAdd.length > 0 && (
          <button
            type="button"
            className="deal-tab-btn pr-add-state-btn"
            onClick={() => {
              setNewStateCode(availableStatesToAdd[0]?.code || "");
              setAddStateModalOpen(true);
            }}
          >
            <Plus size={14} />
            {PUBLIC_RECORDS_TEXT.addState}
          </button>
        )}
      </div>

      {/* ── Same LeadListPanel shell as Residential / Commercial / Cold Calling ── */}
      <LeadListPanel
        title={PUBLIC_RECORDS_TEXT.publicRecords(activeStateInfo.name)}
        totalCount={activeRecords.length}
        filteredLeads={filteredRecords}
        listState={listState}
        resizeKey={`public-records-v2-${activeState}`}
        statusMessage={statusText}
        loading={loadingInitial}
        loadingLabel={PUBLIC_RECORDS_TEXT.loadingPublicRecords(
          activeStateInfo.name,
        )}
        noLeadsSubtitle={PUBLIC_RECORDS_TEXT.noRecordsPulledYetClickRefresh}
        noLeadsMessage={PUBLIC_RECORDS_TEXT.noPublicRecordsYetClickRefresh(
          activeStateInfo.name,
        )}
        noMatchMessage={PUBLIC_RECORDS_TEXT.noPublicRecordsMatchTheCurrent}
        selectAll={{
          ids: filteredIds,
          selectedLeads: selectedRecords,
        }}
        actions={
          <>
            <button
              type="button"
              className="leads-export-btn"
              onClick={() => setSourcesModalOpen(true)}
            >
              <Database size={13} />
              {PUBLIC_RECORDS_TEXT.sources}
            </button>
            <button
              type="button"
              className="leads-export-btn"
              onClick={() => setCsvModalOpen(true)}
            >
              <Upload size={13} />
              {PUBLIC_RECORDS_TEXT.importCsv}
            </button>
            <button
              type="button"
              className="leads-export-btn"
              onClick={() =>
                downloadTextFile(
                  `public-records-${activeState.toLowerCase()}.csv`,
                  exportPublicRecordsCsv(filteredRecords),
                )
              }
              disabled={filteredRecords.length === 0}
            >
              <Download size={13} />
              {PUBLIC_RECORDS_TEXT.exportCsv}
            </button>
            {selectedRecords.length === 0 && (
              <PowerDialButton
                selectedLeads={selectedDialLeads}
                uncalledLeads={uncalledDialLeads}
                onStart={(queue) => {
                  listState.clearSelection();
                  setDialerQueue(queue);
                }}
              />
            )}
            <button
              type="button"
              className="leads-export-btn"
              onClick={() => handlePullState(activeState)}
              title={PUBLIC_RECORDS_TEXT.getTheLatestRecordsAndAdd(
                activeStateInfo.name,
              )}
              disabled={Boolean(pullingState) || pullingAll}
            >
              {pullingState === activeState ? (
                <Spinner size={13} decorative className="spinner--current" />
              ) : (
                <RefreshCw size={13} />
              )}
              {pullingState === activeState
                ? PUBLIC_RECORDS_TEXT.refreshing
                : PUBLIC_RECORDS_TEXT.refresh}
            </button>
            <button
              type="button"
              className="primary-btn pr-btn-sm"
              onClick={() => handlePullAllStates()}
              disabled={Boolean(pullingState) || pullingAll}
            >
              {pullingAll ? (
                <Spinner size={13} decorative className="spinner--current" />
              ) : (
                <RefreshCw size={13} />
              )}
              {pullingAll
                ? PUBLIC_RECORDS_TEXT.refreshing2(pullAllProgress)
                : PUBLIC_RECORDS_TEXT.refreshAll(enabledStates.length)}
            </button>
          </>
        }
        selectionActions={
          <>
            {selectedRecords.length > 0 && (
              <PowerDialButton
                selectedLeads={selectedDialLeads}
                uncalledLeads={uncalledDialLeads}
                onStart={(queue) => {
                  listState.clearSelection();
                  setDialerQueue(queue);
                }}
              />
            )}
            <button
              type="button"
              className="leads-export-btn"
              onClick={handleBatchSkipTrace}
              disabled={batchSkipping || untracedSelectedRecords.length === 0}
              title={
                selectedRecords.length === 0
                  ? PUBLIC_RECORDS_TEXT.selectLeadsToSkipTrace
                  : untracedSelectedRecords.length === 0
                    ? PUBLIC_RECORDS_TEXT.allSelectedLeadsAreAlreadySkip
                    : alreadyTracedSelectedCount > 0
                      ? PUBLIC_RECORDS_TEXT.skipTraceUntracedLeadAlreadySkip(
                          untracedSelectedRecords.length,
                          untracedSelectedRecords.length === 1 ? "" : "s",
                          alreadyTracedSelectedCount,
                        )
                      : PUBLIC_RECORDS_TEXT.skipTraceSelectedLead(
                          untracedSelectedRecords.length,
                          untracedSelectedRecords.length === 1 ? "" : "s",
                        )
              }
            >
              {batchSkipping ? (
                <Spinner size={13} decorative className="spinner--current" />
              ) : (
                <Sparkles size={13} />
              )}
              {batchSkipping
                ? PUBLIC_RECORDS_TEXT.tracing(
                    batchProgress.done,
                    batchProgress.total,
                  )
                : PUBLIC_RECORDS_TEXT.skipTrace(untracedSelectedRecords.length)}
            </button>
            {saveLead && (
              <button
                type="button"
                className="leads-export-btn"
                onClick={handleBulkSendToLeads}
              >
                <Send size={13} />
                {PUBLIC_RECORDS_TEXT.toColdCalling}
                {selectedRecords.filter((r) => !r.sentToLeads).length})
              </button>
            )}
            {deadLeads.length > 0 && (
              <button
                type="button"
                className="leads-bulk-delete-btn"
                onClick={handleDeleteNoNumberLeads}
                title={PUBLIC_RECORDS_TEXT.leadsWhoseSkipTraceFinishedAnd}
              >
                <Trash2 size={13} />
                {PUBLIC_RECORDS_TEXT.deleteLeadsWithNoNumbers}
                {deadLeads.length})
              </button>
            )}
            <button
              type="button"
              className="leads-bulk-delete-btn"
              onClick={handleBulkDelete}
            >
              <Trash2 size={13} />
              {PUBLIC_RECORDS_TEXT.delete}
              {selectedRecords.length})
            </button>
          </>
        }
        filters={
          <>
            <LeadSearchInput
              value={listState.search}
              onChange={listState.setSearch}
              placeholder={PUBLIC_RECORDS_TEXT.searchAddressOwnerPhone}
            />
            <select
              className="leads-filter-select"
              value={listState.filters.category || ""}
              onChange={(e) => listState.setFilter("category", e.target.value)}
              aria-label={PUBLIC_RECORDS_TEXT.filterByDistressCategory}
            >
              <option value="">{PUBLIC_RECORDS_TEXT.allDistressTypes}</option>
              <option value="tax_delinquent">
                {PUBLIC_RECORDS_TEXT.taxDelinquent}
              </option>
              <option value="probate">{PUBLIC_RECORDS_TEXT.probate}</option>
              <option value="vacant">{PUBLIC_RECORDS_TEXT.vacantHouses}</option>
              <option value="distressed">
                {PUBLIC_RECORDS_TEXT.distressedCode}
              </option>
              <option value="new">{PUBLIC_RECORDS_TEXT.newThisWeek}</option>
              <option value="skip_traced">
                {PUBLIC_RECORDS_TEXT.skipTraced}
              </option>
              <option value="needs_skip_trace">
                {PUBLIC_RECORDS_TEXT.needsSkipTrace}
              </option>
            </select>
            <select
              className="leads-filter-select"
              value={listState.filters.county || ""}
              onChange={(e) => listState.setFilter("county", e.target.value)}
              aria-label={PUBLIC_RECORDS_TEXT.filterByCountyOrCity}
            >
              <option value="">{PUBLIC_RECORDS_TEXT.allCountiesCities}</option>
              {countyOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            {pullDateOptions.length > 0 && (
              <select
                className="leads-filter-select"
                value={listState.filters.pulledDate || ""}
                onChange={(e) =>
                  listState.setFilter("pulledDate", e.target.value)
                }
                aria-label={PUBLIC_RECORDS_TEXT.filterByPulledDate}
              >
                <option value="">{PUBLIC_RECORDS_TEXT.allPulledDates}</option>
                {pullDateOptions.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.label} ({opt.count})
                  </option>
                ))}
              </select>
            )}
            <LeadQualityFilter listState={listState} />
            <LeadCallFilter listState={listState} />
            <select
              className="leads-filter-select"
              value={listState.filters.sortBy || "newest"}
              onChange={(e) => listState.setFilter("sortBy", e.target.value)}
              aria-label={PUBLIC_RECORDS_TEXT.sortRecords}
            >
              <option value="newest">
                {PUBLIC_RECORDS_TEXT.newestDiscovered}
              </option>
              <option value="amount_desc">
                {PUBLIC_RECORDS_TEXT.amountDueHighLow}
              </option>
              <option value="value_desc">
                {PUBLIC_RECORDS_TEXT.assessedValueHighLow}
              </option>
              <option value="skip_traced">
                {PUBLIC_RECORDS_TEXT.skipTracedFirst}
              </option>
              <option value="city_asc">{PUBLIC_RECORDS_TEXT.cityAZ}</option>
            </select>
            <LeadClearFilters listState={listState} />
          </>
        }
      >
        {(pageItems) => (
          <>
            <thead>
              <TableRow>
                <th
                  className="buyer-checkbox-cell"
                  aria-label={PUBLIC_RECORDS_TEXT.selectRow}
                />
                <th>{PUBLIC_RECORDS_TEXT.property}</th>
                <th>{PUBLIC_RECORDS_TEXT.distress}</th>
                <th>{PUBLIC_RECORDS_TEXT.owner}</th>
                <th>{PUBLIC_RECORDS_TEXT.phone}</th>
                <th>{PUBLIC_RECORDS_TEXT.email}</th>
                <th>{PUBLIC_RECORDS_TEXT.called}</th>
                <th>{PUBLIC_RECORDS_TEXT.rating}</th>
                <th>{PUBLIC_RECORDS_TEXT.dueValue}</th>
                <th>{PUBLIC_RECORDS_TEXT.notesDetails}</th>
                <th>{PUBLIC_RECORDS_TEXT.source}</th>
                <th>{PUBLIC_RECORDS_TEXT.pulled}</th>
                <th>{PUBLIC_RECORDS_TEXT.skipTrace2}</th>
                <th>{PUBLIC_RECORDS_TEXT.crm}</th>
                <th></th>
              </TableRow>
            </thead>
            <tbody>
              {pageItems.map((rec, idx) => {
                const phones = getRecordPhones(rec).map((p) => p.number);
                const emails = getRecordEmails(rec);
                const ownerDisplay =
                  rec.skipTrace?.ownerName || rec.ownerName || "Unknown Owner";
                const cats = rec.categories?.length
                  ? rec.categories
                  : [rec.category];
                const isNew = isRecordNewThisWeek(rec);
                const pullKey = getPullDateKey(rec);
                const prevPullKey =
                  idx > 0 ? getPullDateKey(pageItems[idx - 1]) : null;
                const showDateDivider =
                  (listState.filters.sortBy || "newest") === "newest" &&
                  pullKey &&
                  pullKey !== prevPullKey;
                const quickUrls = buildSkipTraceUrls({
                  ownerName: rec.skipTrace?.ownerName || rec.ownerName,
                  street: rec.street,
                  address: rec.address,
                  city: rec.city,
                  state: rec.state,
                  zip: rec.zip,
                  sourceName: rec.sourceName,
                });
                const leadForText = {
                  address: rec.address,
                  city: rec.city,
                  state: rec.state,
                };
                const detailsText = [
                  rec.notes,
                  cleanViolationReason(rec.violationOrReason),
                ]
                  .filter(Boolean)
                  .join("\n");

                const row = (
                  <TableRow
                    key={rec.id}
                    className={`leads-clickable-row${qualityRowClass(rec.quality)}`}
                    data-selected={
                      listState.selectedIds.has(rec.id) ? "true" : undefined
                    }
                    onClick={() => setSkipModalRecord(rec)}
                  >
                    <SelectCell
                      checked={listState.selectedIds.has(rec.id)}
                      onToggle={() => listState.toggleSelected(rec.id)}
                    />
                    <AccordionHeaderCell
                      leading={
                        <CardSelectCheckbox
                          checked={listState.selectedIds.has(rec.id)}
                          onToggle={() => listState.toggleSelected(rec.id)}
                        />
                      }
                      id={rec.id}
                      label={PUBLIC_RECORDS_TEXT.property}
                      value={
                        <div className="pr-prop-cell">
                          <div className="pr-prop-addr">
                            <strong>{rec.address}</strong>
                            {isNew && (
                              <span className="pr-badge pr-badge--green">
                                {PUBLIC_RECORDS_TEXT.new}
                              </span>
                            )}
                          </div>
                          <div className="pr-prop-sub">
                            {rec.county && (
                              <span>
                                {rec.county} {PUBLIC_RECORDS_TEXT.county}
                              </span>
                            )}
                            {rec.parcelId && (
                              <span>
                                {PUBLIC_RECORDS_TEXT.parcel} {rec.parcelId}
                              </span>
                            )}
                          </div>
                          <div className="pr-prop-links">
                            <ZillowLink address={rec.address} />
                            <RedfinLink address={rec.address} />
                            <StreetViewButton address={rec.address} compact />
                            <UnreadSmsBadge phones={phones} />
                          </div>
                        </div>
                      }
                      card={{
                        title: (
                          <>
                            {rec.address}
                            <UnreadSmsBadge phones={phones} />
                          </>
                        ),
                        subtitle: ownerDisplay,
                        aside:
                          phones.length > 0 ? (
                            <span className="pr-badge pr-badge--green">
                              {PUBLIC_RECORDS_TEXT.skipTraced2} {phones.length}{" "}
                              {PUBLIC_RECORDS_TEXT.phone2}
                              {phones.length === 1 ? "" : "s"}
                            </span>
                          ) : emails.length > 0 ? (
                            <span className="pr-badge pr-badge--green">
                              {PUBLIC_RECORDS_TEXT.skipTraced2} {emails.length}{" "}
                              {PUBLIC_RECORDS_TEXT.email2}
                              {emails.length === 1 ? "" : "s"}
                            </span>
                          ) : rec.skipTrace?.lookupFinished === true ? (
                            <span className="pr-badge pr-badge--orange">
                              {PUBLIC_RECORDS_TEXT.skipTracedNoNumbers}
                            </span>
                          ) : (
                            <span className="pr-badge pr-badge--muted">
                              {PUBLIC_RECORDS_TEXT.notSkipTraced}
                            </span>
                          ),
                      }}
                    />
                    <td data-label={PUBLIC_RECORDS_TEXT.distress}>
                      <div className="pr-badges-col">
                        {cats.map((catId) => {
                          const c = CATEGORY_BY_ID[catId];
                          return (
                            <span
                              key={catId}
                              className={`pr-badge pr-badge--${c?.color || "blue"}`}
                            >
                              {c?.shortLabel || catId}
                            </span>
                          );
                        })}
                      </div>
                    </td>
                    <td data-label={PUBLIC_RECORDS_TEXT.owner}>
                      <strong>{ownerDisplay}</strong>
                    </td>
                    <PhoneCell
                      phones={phones}
                      results={rec.phoneResults}
                      lead={leadForText}
                      onDial={
                        phones.length
                          ? (phone) =>
                              setDialerQueue([
                                {
                                  ...dialLeadOfPublicRecord(rec),
                                  dialFirst: phone,
                                },
                              ])
                          : undefined
                      }
                      onChat={
                        phones.length
                          ? () =>
                              setChatTarget({
                                record: rec,
                                phones,
                                ownerDisplay,
                              })
                          : undefined
                      }
                    />
                    <EmailCell email={emails[0] || ""} />
                    <CallCell
                      count={rec.callCount}
                      onChange={(count) =>
                        handlePatchRecord(rec.id, {
                          callCount: count,
                          ...(count > 0
                            ? { lastCalledAt: new Date().toISOString() }
                            : {}),
                        })
                      }
                    />
                    <QualityCell
                      quality={rec.quality}
                      onMarkGood={() =>
                        handlePatchRecord(rec.id, { quality: "good" })
                      }
                      onMarkBad={() =>
                        handlePatchRecord(rec.id, { quality: "bad" })
                      }
                      onClear={() => handlePatchRecord(rec.id, { quality: "" })}
                    />
                    <td data-label={PUBLIC_RECORDS_TEXT.dueValue}>
                      <div className="pr-details-cell">
                        {rec.amountDue > 0 && (
                          <div className="pr-amount-due">
                            {formatMoney(rec.amountDue)}{" "}
                            {PUBLIC_RECORDS_TEXT.due}
                          </div>
                        )}
                        {rec.assessedValue > 0 && (
                          <div className="pr-assessed">
                            {PUBLIC_RECORDS_TEXT.val}{" "}
                            {formatMoney(rec.assessedValue)}
                          </div>
                        )}
                        {!rec.amountDue && !rec.assessedValue && "—"}
                      </div>
                    </td>
                    <NotesCell notes={detailsText} />
                    <td
                      data-label={PUBLIC_RECORDS_TEXT.source}
                      className="pr-source-td"
                    >
                      <div className="pr-source-cell">
                        {rec.sourceUrl ? (
                          <a
                            href={rec.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="pr-source-link"
                            title={rec.sourceName}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <ExternalLink size={12} />
                            <span>{rec.sourceName}</span>
                          </a>
                        ) : (
                          <span className="leads-source-badge">
                            {rec.sourceName}
                          </span>
                        )}
                      </div>
                    </td>
                    <td
                      data-label={PUBLIC_RECORDS_TEXT.pulled}
                      className="pr-pulled-cell"
                    >
                      {formatPullDateLabel(pullKey)}
                    </td>
                    <ActionCell className="acc-col-action-mobile">
                      <div className="pr-skip-actions-cell">
                        <button
                          type="button"
                          className={`leads-export-btn pr-compact-btn${
                            hasSkipTraceContacts(rec) ? " is-done" : ""
                          }`}
                          disabled={skippingRowId === rec.id}
                          onClick={() =>
                            hasSkipTraceContacts(rec)
                              ? setSkipModalRecord(rec)
                              : handleQuickSkipTrace(rec)
                          }
                          title={
                            hasSkipTraceContacts(rec)
                              ? PUBLIC_RECORDS_TEXT.viewOrEditSavedContacts
                              : PUBLIC_RECORDS_TEXT.automaticallySearchSaveOwnerPhoneNumbers
                          }
                        >
                          {skippingRowId === rec.id ? (
                            <Spinner
                              size={12}
                              decorative
                              className="spinner--current"
                            />
                          ) : (
                            <Search size={12} />
                          )}
                          {skippingRowId === rec.id
                            ? PUBLIC_RECORDS_TEXT.tracing2
                            : hasSkipTraceContacts(rec)
                              ? PUBLIC_RECORDS_TEXT.contacts
                              : PUBLIC_RECORDS_TEXT.skipTrace2}
                        </button>
                        {hasSkipTraceContacts(rec) && (
                          <button
                            type="button"
                            className="leads-export-btn pr-compact-btn"
                            disabled={skippingRowId === rec.id}
                            onClick={() => handleQuickSkipTrace(rec)}
                            title={
                              PUBLIC_RECORDS_TEXT.runSkipTraceAgainAndReplace
                            }
                          >
                            <RefreshCw size={12} />
                            {PUBLIC_RECORDS_TEXT.reTrace}
                          </button>
                        )}
                        {!hasSkipTraceContacts(rec) && (
                          <div className="pr-quick-skip-links">
                            {quickUrls.truePeopleAddress && (
                              <a
                                href={
                                  quickUrls.truePeopleName ||
                                  quickUrls.truePeopleAddress
                                }
                                target="_blank"
                                rel="noopener noreferrer"
                                className="leads-mls-link"
                                title={PUBLIC_RECORDS_TEXT.truepeoplesearch}
                              >
                                {PUBLIC_RECORDS_TEXT.tps}
                              </a>
                            )}
                            {quickUrls.fastPeopleAddress && (
                              <a
                                href={
                                  quickUrls.fastPeopleName ||
                                  quickUrls.fastPeopleAddress
                                }
                                target="_blank"
                                rel="noopener noreferrer"
                                className="leads-mls-link"
                                title={PUBLIC_RECORDS_TEXT.fastpeoplesearch}
                              >
                                {PUBLIC_RECORDS_TEXT.fps}
                              </a>
                            )}
                          </div>
                        )}
                      </div>
                    </ActionCell>
                    {saveDeal ? (
                      <CrmCell
                        isBad={rec.quality === "bad" || rec.sentToCrm}
                        onAdd={() => handleSendToCrm(rec)}
                      />
                    ) : (
                      <td />
                    )}
                    <DeleteCell onDelete={() => handleDeleteRecord(rec)} />
                  </TableRow>
                );

                if (!showDateDivider) return row;
                return [
                  <tr
                    key={`date-${pullKey}`}
                    className="pr-date-divider-row"
                    aria-label={PUBLIC_RECORDS_TEXT.pulled2(
                      formatPullDateLabel(pullKey),
                    )}
                  >
                    <td colSpan={15}>
                      <span className="pr-date-divider-label">
                        <CalendarClock size={12} />
                        {PUBLIC_RECORDS_TEXT.pulled}{" "}
                        {formatPullDateLabel(pullKey)}
                      </span>
                    </td>
                  </tr>,
                  row,
                ];
              })}
            </tbody>
          </>
        )}
      </LeadListPanel>

      {/* ── Same Power Dialer used across all other Leads ── */}
      {dialerQueue && (
        <PowerDialer
          queue={dialerQueue}
          currentUser={currentUser}
          getLead={dialerLead}
          onLog={handleDialerLog}
          onClose={() => setDialerQueue(null)}
        />
      )}

      <SmsChatDrawer
        isOpen={Boolean(chatTarget)}
        onClose={() => setChatTarget(null)}
        phones={chatTarget?.phones || []}
        userId={currentUser?.id || ""}
        recordType="publicRecord"
        recordId={chatTarget?.record?.id || ""}
        address={chatTarget?.record?.address || ""}
        contactName={
          chatTarget?.ownerDisplay || chatTarget?.record?.ownerName || ""
        }
      />

      {/* ── Skip Trace Modal ── */}
      <SkipTraceModal
        record={skipModalRecord}
        userId={currentUser?.id}
        isOpen={Boolean(skipModalRecord)}
        onClose={() => setSkipModalRecord(null)}
        onSaveSkipTrace={handlePatchRecord}
        onSendToLeads={saveLead ? handleSendToLeads : null}
      />

      {/* ── Sources & County Portals Modal ── */}
      <SourcesModal
        isOpen={sourcesModalOpen}
        onClose={() => setSourcesModalOpen(false)}
        stateInfo={activeStateInfo}
        stateMeta={activeMeta}
        sourceConfig={sourcesCatalog[activeState]}
        customFeeds={customFeeds}
        onAddCustomFeed={handleAddCustomFeed}
        onRemoveCustomFeed={handleRemoveCustomFeed}
      />

      {/* ── Import County CSV Modal ── */}
      <Modal
        isOpen={csvModalOpen}
        onClose={() => setCsvModalOpen(false)}
        title={PUBLIC_RECORDS_TEXT.importCountyCsv(activeStateInfo.name)}
        style={{
          width: "min(520px, 94vw)",
          maxWidth: "min(520px, 94vw)",
          height: "auto",
        }}
      >
        <div className="pr-modal-body">
          <p className="pr-muted-note">
            {PUBLIC_RECORDS_TEXT.uploadACountyProbateCourtDocket}{" "}
            <strong>
              {activeStateInfo.name} ({activeState})
            </strong>
            {PUBLIC_RECORDS_TEXT.recordsAreAutomaticallyDeduplicatedAndReady}
          </p>

          <label className="pr-field">
            <span>{PUBLIC_RECORDS_TEXT.distressCategory}</span>
            <select
              className="leads-filter-select"
              value={csvCategory}
              onChange={(e) => setCsvCategory(e.target.value)}
            >
              {DISTRESS_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label} — {c.description}
                </option>
              ))}
            </select>
          </label>

          <div className="pr-csv-drop">
            <input
              ref={csvFileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleCsvUpload}
              disabled={importingCsv}
            />
            {importingCsv && (
              <div className="pr-csv-loading">
                <Spinner size={16} /> {PUBLIC_RECORDS_TEXT.importingRecords}
              </div>
            )}
          </div>
        </div>
      </Modal>

      {/* ── Add State Tab Modal ── */}
      <Modal
        isOpen={addStateModalOpen}
        onClose={() => setAddStateModalOpen(false)}
        title={PUBLIC_RECORDS_TEXT.addStateTab}
        style={{
          width: "min(420px, 94vw)",
          maxWidth: "min(420px, 94vw)",
          height: "auto",
        }}
      >
        <form className="pr-modal-body" onSubmit={handleAddStateTab}>
          <p className="pr-muted-note">
            {PUBLIC_RECORDS_TEXT.chooseAUsStateToAdd}
          </p>
          <label className="pr-field">
            <span>{PUBLIC_RECORDS_TEXT.state}</span>
            <select
              className="leads-filter-select"
              value={newStateCode}
              onChange={(e) => setNewStateCode(e.target.value)}
              required
            >
              {availableStatesToAdd.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.name} ({s.code})
                </option>
              ))}
            </select>
          </label>
          <div className="pr-modal-footer">
            <button
              type="button"
              className="secondary-btn"
              onClick={() => setAddStateModalOpen(false)}
            >
              {PUBLIC_RECORDS_TEXT.cancel}
            </button>
            <button type="submit" className="primary-btn">
              <Plus size={14} /> {PUBLIC_RECORDS_TEXT.addTab}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
