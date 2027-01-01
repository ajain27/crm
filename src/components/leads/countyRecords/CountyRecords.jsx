import TableRow from "../../elements/TableRow";
import { useEffect, useMemo, useRef, useState } from "react";
import { FileSpreadsheet, Pencil, Trash2, Upload, X } from "lucide-react";
import Pagination from "../../pagination/Pagination";
import YweSpinner from "../../loader/YweSpinner";
import useMinLoading from "../../loader/useMinLoading";
import { LeadSearchInput } from "../components/LeadListPanel";
import {
  deleteCountyRecordImportById,
  deleteCountyRecordRows,
  fetchCountyRecordImports,
  fetchCountyRecordRows,
  updateCountyRecordRow,
  fetchCountyRecordComps,
  saveCountyRecordComps,
  saveCountyRecordImport,
  updateCountyRecordImport,
} from "../../../firebase/firestoreService";
import {
  chunkRows,
  compareCells,
  parseCsv,
  toCountyRecords,
} from "./countyRecordsCsv";
import {
  buildDealFromCountyRecord,
  countyRecordFields,
  countyRecordPropertyKey,
  displayColumnOrder,
  findFieldColumn,
  isAmountDueColumn,
  propertyKey,
} from "./countyRecordDeal";
import CountyRecordModal from "./CountyRecordModal";
import PhoneLinks from "./PhoneLinks";
import { cashOfferText, matchesQuery } from "../leadUtils";
import ListNameModal from "./ListNameModal";
import DataTable from "../../elements/DataTable";
import { PAGE_SIZE } from "../../pagination/usePagination";
import Spinner from "../../elements/Spinner";
import PowerDialButton from "../dialer/PowerDialButton";
import PowerDialer from "../dialer/PowerDialer";
import { callNoteLine, dialOne, dialableNumbers } from "../dialer/dialerQueue";
import { addNumbersToDoNotCall } from "../../../firebase/doNotCallStore";
import {
  CALL_LOG_COLUMN,
  countyDialId,
  parseCountyDialId,
} from "../../../utils/countyRecordShared";
import { LEADS_TEXT } from "../../../constants/strings";

const MAX_FILE_MB = 30;

const PHONE_COLUMN = /phone|cell|mobile|\btel\b|telephone|fax/i;
// FileReader rather than file.text(), which older Safari lacks.
function readFileText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  });
}

// Distinct non-empty values of one column, sorted, for a filter dropdown.
function columnValues(rows, columnIndex) {
  if (columnIndex === -1) return [];
  const values = new Set();
  for (const row of rows) {
    if (row[columnIndex]) values.add(row[columnIndex]);
  }
  return [...values].sort((a, b) => a.localeCompare(b));
}

// Column filters, in dropdown order. Each uses the property column for
// that field (mailing columns are never matched).
const COLUMN_FILTERS = [
  {
    field: "state",
    allLabel: LEADS_TEXT.allStates,
    label: LEADS_TEXT.filterByState,
  },
  {
    field: "county",
    allLabel: LEADS_TEXT.allCounties,
    label: LEADS_TEXT.filterByCounty,
  },
  {
    field: "city",
    allLabel: LEADS_TEXT.allCities,
    label: LEADS_TEXT.filterByCity,
  },
];
const NO_FILTERS = { state: "", county: "", city: "" };

// The list to open by default: the most recently added one still shown.
function newestVisible(lists) {
  return lists.filter((l) => !l.hidden).at(-1);
}

function oldestFirst(a, b) {
  return String(a.importedAt).localeCompare(String(b.importedAt));
}

// Lists imported before naming existed show their file name.
export function listName(list) {
  return list.name || String(list.fileName || "List").replace(/\.[^.]+$/, "");
}

// What the tab has loaded, per user, kept while the app is open so leaving
// the tab and coming back renders straight away (then refreshes).
const sessionCache = new Map();

// A county record as the power dialer sees a lead: its owner, address and
// every number in its phone columns, with its call log as the notes.
function dialLeadOf(importId, columns, index, row) {
  const fields = countyRecordFields(columns, row);
  const logIndex = columns.indexOf(CALL_LOG_COLUMN);
  return {
    id: countyDialId(importId, index),
    firstName: fields.firstName,
    lastName: fields.lastName,
    sellerName: fields.ownerName,
    address: fields.address,
    phone: fields.phones[0] || "",
    phone2: fields.phones[1] || "",
    phones: fields.phones.slice(2),
    notes: logIndex === -1 ? "" : row[logIndex] || "",
  };
}

export function clearCountyRecordsCache() {
  sessionCache.clear();
}

// County Records tab: import a county's CSV export and browse it with the
// file's own columns. Each import is saved to the user's account; pick one
// from the list to view it, search across every column, or delete it.
// `openRecord` ({ importId, rowIndex }) opens that record, e.g. one found
// in the search across all leads.
export default function CountyRecords({
  currentUser,
  openRecord,
  deals = [],
  saveDeal,
  setDeals,
}) {
  const cached = sessionCache.get(currentUser?.id);
  const [imports, setImports] = useState(cached?.imports || []);
  const [selectedId, setSelectedId] = useState(cached?.selectedId || "");
  const [rowsById, setRowsById] = useState(cached?.rowsById || {});
  // Until the first list of imports arrives, "no imports" isn't known yet.
  const [importsLoaded, setImportsLoaded] = useState(Boolean(cached));
  const [importing, setImporting] = useState(false);
  // A parsed file waiting for its list name, and the rename window.
  const [pendingImport, setPendingImport] = useState(null);
  const [renaming, setRenaming] = useState(false);
  const [savingName, setSavingName] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [columnFilters, setColumnFilters] = useState(NO_FILTERS);
  // { column: index, direction: "asc" | "desc" }, or null for file order.
  const [sort, setSort] = useState(null);
  // Ticked records (row indexes in the selected import), for bulk delete.
  const [tickedRows, setSelectedRows] = useState(() => new Set());
  // The open record, as its index in the selected import's rows.
  const [openRowIndex, setOpenRowIndex] = useState(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!currentUser?.id) return;
    fetchCountyRecordImports(currentUser.id)
      .then((list) => {
        const sorted = [...list].sort(oldestFirst);
        setImports(sorted);
        setSelectedId((current) =>
          sorted.some((i) => i.id === current && !i.hidden)
            ? current
            : newestVisible(sorted)?.id || "",
        );
      })
      .catch(() => setError(LEADS_TEXT.couldntLoadYourCountyRecordImports))
      .finally(() => setImportsLoaded(true));
  }, [currentUser?.id]);

  useEffect(() => {
    if (!currentUser?.id || !importsLoaded) return;
    sessionCache.set(currentUser.id, { imports, selectedId, rowsById });
  }, [currentUser?.id, importsLoaded, imports, selectedId, rowsById]);

  // Rows are loaded on demand per import and kept, so switching back is
  // instant.
  useEffect(() => {
    if (!selectedId || rowsById[selectedId]) return;
    fetchCountyRecordRows(selectedId)
      .then((rows) => setRowsById((prev) => ({ ...prev, [selectedId]: rows })))
      .catch(() => setError(LEADS_TEXT.couldntLoadTheseRecords));
  }, [selectedId, rowsById]);

  useEffect(() => {
    if (!openRecord) return;
    selectImport(openRecord.importId);
    setOpenRowIndex(openRecord.rowIndex);
    // Only when a record is asked for.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openRecord]);

  function selectImport(id) {
    setSelectedId(id);
    setOpenRowIndex(null);
    setSelectedRows(new Set());
    setSearch("");
    setColumnFilters(NO_FILTERS);
    setSort(null);
    setPage(1);
  }

  // Click a header: ascending, then descending, then back to file order.
  function toggleSort(column) {
    setSort((prev) =>
      prev?.column !== column
        ? { column, direction: "asc" }
        : prev.direction === "asc"
          ? { column, direction: "desc" }
          : null,
    );
    setPage(1);
  }

  async function handleFile(e) {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-importing the same file
    if (!file) return;
    setError("");

    if (file.size > MAX_FILE_MB * 1024 * 1024) {
      setError(LEADS_TEXT.thatFileIsOverMbSplit(MAX_FILE_MB));
      return;
    }

    setImporting(true);
    try {
      const { columns, rows } = toCountyRecords(
        parseCsv(await readFileText(file)),
      );
      if (columns.length === 0 || rows.length === 0) {
        setError(LEADS_TEXT.noRecordsFoundTheFirstRow);
        return;
      }
      // Saved once the list is named.
      setPendingImport({ fileName: file.name, columns, rows });
    } catch (err) {
      console.error("County records import failed", err);
      setError(LEADS_TEXT.couldntReadThatFile);
    } finally {
      setImporting(false);
    }
  }

  async function handleCreateList(name) {
    const { fileName, columns: fileColumns, rows } = pendingImport;
    setSavingName(true);
    try {
      const summary = {
        id: crypto.randomUUID(),
        userId: currentUser.id,
        name,
        fileName,
        columns: fileColumns,
        rowCount: rows.length,
        importedAt: new Date().toISOString(),
      };
      await saveCountyRecordImport(summary, chunkRows(rows));
      setImports((prev) => [...prev, summary]);
      setRowsById((prev) => ({ ...prev, [summary.id]: rows }));
      selectImport(summary.id);
      setPendingImport(null);
    } catch (err) {
      console.error("County records import failed", err);
      setPendingImport(null);
      setError(LEADS_TEXT.importFailedCheckYourConnectionAnd);
    } finally {
      setSavingName(false);
    }
  }

  // Hiding only takes the tab out of view; the list and its records stay
  // saved and can be shown again from "Hidden lists".
  async function setListHidden(id, hidden) {
    try {
      await updateCountyRecordImport(id, { hidden });
      const next = imports.map((i) => (i.id === id ? { ...i, hidden } : i));
      setImports(next);
      if (!hidden) selectImport(id);
      else if (id === selectedId) selectImport(newestVisible(next)?.id || "");
    } catch {
      setError(
        LEADS_TEXT.couldntThisListCheckYourConnection(hidden ? "hide" : "show"),
      );
    }
  }

  async function handleRenameList(name) {
    setSavingName(true);
    try {
      await updateCountyRecordImport(selectedId, { name });
      setImports((prev) =>
        prev.map((i) => (i.id === selectedId ? { ...i, name } : i)),
      );
      setRenaming(false);
    } catch {
      setError(LEADS_TEXT.couldntRenameThisListCheckYour);
    } finally {
      setSavingName(false);
    }
  }

  async function handleDelete() {
    const current = imports.find((i) => i.id === selectedId);
    if (!current) return;
    if (
      !window.confirm(
        LEADS_TEXT.deleteTheListAndItsRecords(
          listName(current),
          current.rowCount.toLocaleString(),
        ),
      )
    )
      return;
    try {
      await deleteCountyRecordImportById(current.id);
      const remaining = imports.filter((i) => i.id !== current.id);
      setImports(remaining);
      setRowsById(({ [current.id]: _removed, ...rest }) => rest);
      selectImport(newestVisible(remaining)?.id || "");
    } catch {
      setError(LEADS_TEXT.couldntDeleteThisListCheckYour);
    }
  }

  async function handleDeleteRecord(index) {
    const row = rowsById[selectedId]?.[index];
    if (!row) return;
    const { ownerName, address } = countyRecordFields(columns, row);
    const label = [ownerName, address].filter(Boolean).join(", ");
    if (
      !window.confirm(LEADS_TEXT.deleteThisRecord(label ? ` (${label})` : ""))
    )
      return;
    await deleteRows([index]);
  }

  async function handleDeleteSelected() {
    const indexes = [...selectedRows];
    if (indexes.length === 0) return;
    const noun = indexes.length === 1 ? "record" : "records";
    if (!window.confirm(LEADS_TEXT.deleteSelected(indexes.length, noun)))
      return;
    await deleteRows(indexes);
  }

  async function deleteRows(indexes) {
    try {
      await deleteCountyRecordRows(selectedId, indexes);
      setImports((prev) =>
        prev.map((i) =>
          i.id === selectedId
            ? {
                ...i,
                deletedRows: [...(i.deletedRows || []), ...indexes],
                rowCount: i.rowCount - indexes.length,
              }
            : i,
        ),
      );
      setSelectedRows((prev) => {
        const next = new Set(prev);
        indexes.forEach((index) => next.delete(index));
        return next;
      });
      if (indexes.includes(openRowIndex)) setOpenRowIndex(null);
    } catch {
      setError(
        LEADS_TEXT.couldntDeleteCheckYourConnection(
          indexes.length === 1
            ? LEADS_TEXT.thisRecord
            : LEADS_TEXT.theseRecords,
        ),
      );
    }
  }

  function toggleRow(index) {
    setSelectedRows((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  function setPageSelected(indexes, checked) {
    setSelectedRows((prev) => {
      const next = new Set(prev);
      indexes.forEach((index) =>
        checked ? next.add(index) : next.delete(index),
      );
      return next;
    });
  }

  const visibleImports = imports.filter((i) => !i.hidden);
  const hiddenImports = imports.filter((i) => i.hidden);
  const selected = visibleImports.find((i) => i.id === selectedId);
  // Imports not fetched yet, or the selected file's rows still on the way
  // (unless that failed — the error shows instead).
  const isLoading = useMinLoading(
    !importsLoaded || (Boolean(selected) && !rowsById[selectedId] && !error),
  );
  const columns = selected?.columns || [];
  const phoneColumns = columns.map((c) => PHONE_COLUMN.test(c));
  const amountDueColumns = columns.map(isAmountDueColumn);
  const columnOrder = displayColumnOrder(columns);
  const crmKeys = new Set(deals.map(propertyKey).filter(Boolean));
  const isInCrm = (row) => {
    const key = countyRecordPropertyKey(columns, row);
    return Boolean(key) && crmKeys.has(key);
  };

  // Records added to the CRM leave the list while their deal is there. By
  // position; worked out once, as a list can be very long.
  const inCrmRows = useMemo(
    () =>
      new Set(
        (rowsById[selectedId] || []).flatMap((row, i) =>
          isInCrm(row) ? [i] : [],
        ),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rowsById, selectedId, columns, deals],
  );
  const selectedRows = new Set(
    [...tickedRows].filter((index) => !inCrmRows.has(index)),
  );

  // The record's cash-offer text, prefilled when a number is texted.
  const textBody = (row) =>
    cashOfferText({ address: countyRecordFields(columns, row).address });

  function renderCell(cell, columnIndex, row, index) {
    if (phoneColumns[columnIndex])
      return (
        <PhoneLinks
          value={cell}
          textBody={textBody(row)}
          results={selected?.phoneResults}
          onDial={(phone) => dialRecord(index, phone)}
        />
      );
    if (amountDueColumns[columnIndex])
      return <span className="county-amount-due">{cell}</span>;
    return cell;
  }

  // Saves an edited record; `newColumns` (e.g. "Phone 2") are added to
  // the list's columns first — other records just have them blank.
  async function saveRecord(importId, index, row, newColumns = []) {
    if (newColumns.length) {
      const list = imports.find((i) => i.id === importId);
      const nextColumns = [...list.columns, ...newColumns];
      await updateCountyRecordImport(importId, { columns: nextColumns });
      setImports((prev) =>
        prev.map((i) =>
          i.id === importId ? { ...i, columns: nextColumns } : i,
        ),
      );
    }
    await updateCountyRecordRow(importId, index, row);
    setRowsById((prev) => ({
      ...prev,
      [importId]: prev[importId].map((r, i) => (i === index ? row : r)),
    }));
  }

  const handleSaveRecord = (index, row, newColumns) =>
    saveRecord(selectedId, index, row, newColumns);

  const handleAddToCrm = (row, comps) =>
    addRecordToCrm(selectedId, columns, row, comps);

  async function addRecordToCrm(
    importId,
    recordColumns,
    row,
    comps,
    phoneResults,
  ) {
    const list = imports.find((i) => i.id === importId);
    const deal = buildDealFromCountyRecord({
      columns: recordColumns,
      row,
      fileName: list.fileName,
      userId: currentUser.id,
      comps,
    });
    if (!deal) throw new Error(LEADS_TEXT.thisRecordHasNoPropertyAddress);
    if (phoneResults) deal.phoneResults = phoneResults;
    if (crmKeys.has(propertyKey(deal))) {
      throw new Error(LEADS_TEXT.thisPropertyIsAlreadyInThe);
    }
    await saveDeal(deal);
    setDeals((prev) => [deal, ...prev]);
  }
  // The power dialer, on this list's records. Each call is added to the
  // record's "Call Log" column (made when first needed); "Add to CRM" makes a
  // deal of it, call log included.
  const [dialerQueue, setDialerQueue] = useState(null);

  // Calls a record, starting with the number clicked.
  function dialRecord(index, phone) {
    const lead = dialLeadOf(selectedId, columns, index, allRows[index]);
    const { queue, problem } = dialOne(lead, phone);
    if (problem) alert(problem);
    else setDialerQueue(queue);
  }

  function dialerLead(id) {
    const at = parseCountyDialId(id);
    const list = at && imports.find((i) => i.id === at.importId);
    const row = list && rowsById[at.importId]?.[at.rowIndex];
    return row
      ? {
          ...dialLeadOf(at.importId, list.columns, at.rowIndex, row),
          phoneResults: list.phoneResults,
        }
      : null;
  }

  // How the last call to each number went is kept on the list, by number.
  // The call itself is saved by now, so failing here isn't worth a retry.
  async function savePhoneResults(importId, results = {}) {
    const entries = Object.entries(results);
    if (!entries.length) return;
    setImports((prev) =>
      prev.map((i) =>
        i.id === importId
          ? { ...i, phoneResults: { ...i.phoneResults, ...results } }
          : i,
      ),
    );
    await updateCountyRecordImport(
      importId,
      Object.fromEntries(entries.map(([k, v]) => [`phoneResults.${k}`, v])),
    ).catch((err) => console.error("Couldn't save the number's result", err));
  }

  async function handleDialerLog(lead, { outcome, notes, phoneResults }) {
    const { importId, rowIndex } = parseCountyDialId(lead.id);
    const list = imports.find((i) => i.id === importId);
    const row = rowsById[importId]?.[rowIndex];
    if (!list || !row) throw new Error(LEADS_TEXT.thisRecordIsNoLongerIn);
    const newColumns = list.columns.includes(CALL_LOG_COLUMN)
      ? []
      : [CALL_LOG_COLUMN];
    const recordColumns = [...list.columns, ...newColumns];
    const logIndex = recordColumns.indexOf(CALL_LOG_COLUMN);
    const log = String(row[logIndex] || "").trim();
    const count = (log.match(/^Call \d+ \(/gm) || []).length + 1;
    const logged = (loggedAs) => {
      const next = recordColumns.map((_, i) => row[i] ?? "");
      next[logIndex] = [log, callNoteLine({ count, outcome: loggedAs, notes })]
        .filter(Boolean)
        .join("\n");
      return next;
    };

    let savedAs = outcome;
    if (outcome === "crm") {
      try {
        await addRecordToCrm(
          importId,
          recordColumns,
          logged("crm"),
          undefined,
          phoneResults,
        );
      } catch (err) {
        // Already in the CRM, or no address: the call is still logged.
        alert(LEADS_TEXT.theCallIsLoggedOnThe(err.message));
        savedAs = "talked";
      }
    }
    await saveRecord(importId, rowIndex, logged(savedAs), newColumns);
    if (outcome === "dnc") {
      await addNumbersToDoNotCall(dialableNumbers(lead), currentUser.id);
    }
    await savePhoneResults(importId, phoneResults);
    return savedAs;
  }

  const allRows = rowsById[selectedId] || [];
  const query = search.trim().toLowerCase();
  // Each entry keeps its row's index in the import, so the open record
  // survives searching and paging.
  // Only fields the file actually has a column for get a dropdown.
  const activeFilters = COLUMN_FILTERS.map((filter) => {
    const column = findFieldColumn(columns, filter.field);
    return { ...filter, column, options: columnValues(allRows, column) };
  }).filter((filter) => filter.options.length > 0);

  // Rows keep their position in the file as their index; deleted ones are
  // listed on the import and skipped.
  const deletedRows = new Set(selected?.deletedRows || []);
  const indexed = allRows
    .map((row, index) => ({ row, index }))
    .filter(({ index }) => !deletedRows.has(index) && !inCrmRows.has(index));
  const filtered = indexed.filter(
    ({ row }) =>
      activeFilters.every(
        ({ field, column }) =>
          !columnFilters[field] || row[column] === columnFilters[field],
      ) &&
      (!query || matchesQuery(row, query)),
  );
  if (sort) {
    filtered.sort(
      (a, b) =>
        compareCells(a.row[sort.column], b.row[sort.column], sort.direction) ||
        a.index - b.index,
    );
  }
  const hasFilters =
    Boolean(query) || Object.values(columnFilters).some(Boolean);
  // Records to dial when none are ticked: the ones shown with no call
  // logged.
  const callLogIndex = columns.indexOf(CALL_LOG_COLUMN);
  const uncalledDialLeads = useMemo(
    () =>
      filtered
        .filter(
          ({ row }) =>
            !(callLogIndex !== -1 && String(row[callLogIndex] || "").trim()),
        )
        .map(({ row, index }) => dialLeadOf(selectedId, columns, index, row)),
    // `filtered` is rebuilt every render; these are what it's made from.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      selectedId,
      allRows,
      columns,
      query,
      columnFilters,
      deals,
      selected?.deletedRows,
    ],
  );
  const selectedDialLeads = [...selectedRows]
    .filter((index) => allRows[index] && !deletedRows.has(index))
    .map((index) => dialLeadOf(selectedId, columns, index, allRows[index]));

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageStart = (currentPage - 1) * PAGE_SIZE;
  const pageRows = filtered.slice(pageStart, pageStart + PAGE_SIZE);

  return (
    <section
      className="panel"
      data-reveal="left"
      style={{ "--reveal-delay": "80ms" }}
    >
      <div className="panel-header leads-list-header">
        <div>
          <h2>{LEADS_TEXT.countyRecords}</h2>
          <p>
            {selected
              ? LEADS_TEXT.recordColumn(
                  selected.fileName,
                  selected.rowCount.toLocaleString(),
                  selected.rowCount === 1 ? "" : "s",
                  selected.columns.length,
                  selected.columns.length === 1 ? "" : "s",
                )
              : importsLoaded
                ? LEADS_TEXT.importACountysCsvExportAs
                : LEADS_TEXT.loading}
          </p>
        </div>
        <div className="leads-filters">
          {selected && (
            <LeadSearchInput
              value={search}
              onChange={(value) => {
                setSearch(value);
                setPage(1);
              }}
              placeholder={LEADS_TEXT.searchAllColumns}
            />
          )}
          {activeFilters.map(({ field, allLabel, label, options }) => (
            <select
              key={field}
              className="leads-filter-select"
              value={columnFilters[field]}
              onChange={(e) => {
                setColumnFilters((prev) => ({
                  ...prev,
                  [field]: e.target.value,
                }));
                setPage(1);
              }}
              aria-label={label}
            >
              <option value="">{allLabel}</option>
              {options.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          ))}
          {hasFilters && (
            <button
              type="button"
              className="leads-clear-filters"
              onClick={() => {
                setSearch("");
                setColumnFilters(NO_FILTERS);
                setPage(1);
              }}
            >
              {LEADS_TEXT.clear}
            </button>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.tsv,.txt,text/csv"
            onChange={handleFile}
            hidden
            aria-label={LEADS_TEXT.csvFile}
          />
          <button
            type="button"
            className="leads-export-btn"
            onClick={() => fileInputRef.current?.click()}
            disabled={importing}
          >
            {importing ? (
              <Spinner size={13} decorative className="spinner--current" />
            ) : (
              <Upload size={13} />
            )}
            {importing ? LEADS_TEXT.readingFile : LEADS_TEXT.addList}
          </button>
          {selected && !isLoading && (
            <PowerDialButton
              selectedLeads={selectedDialLeads}
              uncalledLeads={uncalledDialLeads}
              onStart={(queue) => {
                setSelectedRows(new Set());
                setDialerQueue(queue);
              }}
            />
          )}
          {selectedRows.size > 0 && (
            <button
              type="button"
              className="leads-bulk-delete-btn"
              onClick={handleDeleteSelected}
              disabled={importing}
            >
              <Trash2 size={13} />
              {LEADS_TEXT.delete2}
              {selectedRows.size})
            </button>
          )}
          {selectedRows.size > 0 && (
            <button
              type="button"
              className="leads-export-btn"
              onClick={() => setSelectedRows(new Set())}
              disabled={importing}
            >
              <X size={13} />
              {LEADS_TEXT.cancel}
            </button>
          )}
          {selected && (
            <button
              type="button"
              className="leads-bulk-delete-btn"
              onClick={handleDelete}
              disabled={importing}
            >
              <Trash2 size={13} />
              {LEADS_TEXT.deleteList}
            </button>
          )}
        </div>
      </div>

      {imports.length > 0 && (
        <div
          className="county-list-tabs"
          role="tablist"
          aria-label={LEADS_TEXT.lists}
        >
          {visibleImports.map((list) => {
            const active = list.id === selectedId;
            return (
              <div
                key={list.id}
                className={`county-list-tab${active ? " county-list-tab--active" : ""}`}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className="county-list-tab-btn"
                  onClick={() => !active && selectImport(list.id)}
                >
                  {listName(list)}
                  <span className="county-list-tab-count">
                    {list.rowCount.toLocaleString()}
                  </span>
                </button>
                {active && (
                  <button
                    type="button"
                    className="county-list-tab-rename"
                    onClick={() => setRenaming(true)}
                    aria-label={LEADS_TEXT.rename(listName(list))}
                    title={LEADS_TEXT.renameList}
                  >
                    <Pencil size={12} />
                  </button>
                )}
                <button
                  type="button"
                  className="county-list-tab-hide"
                  onClick={() => setListHidden(list.id, true)}
                  aria-label={LEADS_TEXT.hide(listName(list))}
                  title={LEADS_TEXT.hideThisTabTheListStays}
                >
                  <X size={12} />
                </button>
              </div>
            );
          })}
          {hiddenImports.length > 0 && (
            <select
              className="leads-filter-select county-hidden-lists"
              value=""
              onChange={(e) =>
                e.target.value && setListHidden(e.target.value, false)
              }
              aria-label={LEADS_TEXT.showAHiddenList}
            >
              <option value="">
                {LEADS_TEXT.hiddenLists}
                {hiddenImports.length})
              </option>
              {hiddenImports.map((list) => (
                <option key={list.id} value={list.id}>
                  {listName(list)}
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      {error && <p className="county-records-error">{error}</p>}

      {isLoading ? (
        <div className="county-records-loading">
          <YweSpinner label={LEADS_TEXT.loadingCountyRecords} block />
        </div>
      ) : !selected && hiddenImports.length > 0 ? (
        <div className="leads-empty county-records-empty">
          <FileSpreadsheet size={28} />
          <p>{LEADS_TEXT.allYourListsAreHidden}</p>
          <span>{LEADS_TEXT.chooseOneFromHiddenListsTo}</span>
        </div>
      ) : !selected ? (
        <div className="leads-empty county-records-empty">
          <FileSpreadsheet size={28} />
          <p>{LEADS_TEXT.noCountyRecordsYet}</p>
          <span>{LEADS_TEXT.clickAddListAndChooseA}</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="leads-empty">
          <p>{LEADS_TEXT.noRecordsMatchYourFilters}</p>
        </div>
      ) : (
        <>
          {/* Wide screens get the full table; narrow ones get one card per
              record (owner, address, phone). Either opens the record. */}
          <div className="county-records-results">
            <div className="table-wrap county-records-table-wrap">
              <DataTable
                cards={false}
                resizeKey="county-records"
                columnsKey={`county-records:${selectedId}`}
                className="county-records-table"
              >
                <thead>
                  <TableRow>
                    <th className="county-row-select">
                      <input
                        type="checkbox"
                        className="buyer-checkbox"
                        aria-label={LEADS_TEXT.selectAllOnThisPage}
                        checked={
                          pageRows.length > 0 &&
                          pageRows.every(({ index }) => selectedRows.has(index))
                        }
                        onChange={(e) =>
                          setPageSelected(
                            pageRows.map(({ index }) => index),
                            e.target.checked,
                          )
                        }
                      />
                    </th>
                    <th
                      className="county-row-action"
                      aria-label={LEADS_TEXT.actions}
                    />
                    {columnOrder.map((i) => {
                      const column = selected.columns[i];
                      const direction =
                        sort?.column === i ? sort.direction : null;
                      return (
                        <th
                          key={column}
                          className={
                            isAmountDueColumn(column)
                              ? "county-amount-due"
                              : undefined
                          }
                          aria-sort={
                            direction === "asc"
                              ? "ascending"
                              : direction === "desc"
                                ? "descending"
                                : "none"
                          }
                        >
                          <button
                            type="button"
                            className={`sort-header${direction ? " active" : ""}`}
                            onClick={() => toggleSort(i)}
                            title={LEADS_TEXT.sortBy(column)}
                          >
                            {column}
                            <span className="sort-indicator" aria-hidden="true">
                              {direction === "asc"
                                ? "▲"
                                : direction === "desc"
                                  ? "▼"
                                  : ""}
                            </span>
                          </button>
                        </th>
                      );
                    })}
                  </TableRow>
                </thead>
                <tbody>
                  {pageRows.map(({ row, index }) => (
                    <TableRow
                      key={index}
                      className="clickable-row"
                      onClick={() => setOpenRowIndex(index)}
                    >
                      <td
                        className="county-row-select"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          className="buyer-checkbox"
                          aria-label={LEADS_TEXT.selectRecord}
                          checked={selectedRows.has(index)}
                          onChange={() => toggleRow(index)}
                        />
                      </td>
                      <td className="county-row-action">
                        <button
                          type="button"
                          className="county-row-delete"
                          title={LEADS_TEXT.deleteRecord}
                          aria-label={LEADS_TEXT.deleteRecord}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteRecord(index);
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                      {columnOrder.map((i) => (
                        <td key={selected.columns[i]} title={row[i]}>
                          {row[i] ? renderCell(row[i], i, row, index) : "—"}
                        </td>
                      ))}
                    </TableRow>
                  ))}
                </tbody>
              </DataTable>
            </div>
            <ul className="county-records-cards">
              {pageRows.map(({ row, index }) => {
                const fields = countyRecordFields(columns, row);
                return (
                  <li key={index}>
                    <button
                      type="button"
                      className="county-record-card"
                      onClick={() => setOpenRowIndex(index)}
                    >
                      <span className="county-record-card-title">
                        {fields.ownerName || row[0] || LEADS_TEXT.record}
                      </span>
                      {fields.address && (
                        <span className="county-record-card-line">
                          {fields.address}
                        </span>
                      )}
                      {fields.phone && (
                        <span className="county-record-card-line">
                          <PhoneLinks
                            results={selected?.phoneResults}
                            onDial={(phone) => dialRecord(index, phone)}
                            textBody={cashOfferText({
                              address: fields.address,
                            })}
                            value={
                              fields.phones.length
                                ? fields.phones.join(", ")
                                : fields.phone
                            }
                          />
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            setCurrentPage={setPage}
          >
            <span className="pagination-summary">
              {LEADS_TEXT.showing} {(pageStart + 1).toLocaleString()}–
              {(pageStart + pageRows.length).toLocaleString()} {LEADS_TEXT.of2}{" "}
              {filtered.length.toLocaleString()}
            </span>
          </Pagination>
        </>
      )}
      {openRowIndex !== null && allRows[openRowIndex] && (
        <CountyRecordModal
          key={`${selectedId}-${openRowIndex}`}
          columns={columns}
          row={allRows[openRowIndex]}
          inCrm={isInCrm(allRows[openRowIndex])}
          phoneResults={selected?.phoneResults}
          onAddToCrm={handleAddToCrm}
          onDial={(phone) => {
            setOpenRowIndex(null);
            dialRecord(openRowIndex, phone);
          }}
          onSave={(row, newColumns) =>
            handleSaveRecord(openRowIndex, row, newColumns)
          }
          loadComps={() => fetchCountyRecordComps(selectedId, openRowIndex)}
          saveComps={(comps) =>
            saveCountyRecordComps(selectedId, openRowIndex, comps)
          }
          onClose={() => setOpenRowIndex(null)}
          onDelete={() => handleDeleteRecord(openRowIndex)}
        />
      )}
      {dialerQueue && (
        <PowerDialer
          queue={dialerQueue}
          currentUser={currentUser}
          getLead={dialerLead}
          onLog={handleDialerLog}
          onClose={() => setDialerQueue(null)}
        />
      )}
      {pendingImport && (
        <ListNameModal
          title={LEADS_TEXT.nameThisList}
          initialName={
            pendingImport ? listName({ fileName: pendingImport.fileName }) : ""
          }
          takenNames={imports.map(listName)}
          submitLabel={LEADS_TEXT.saveList}
          saving={savingName}
          detail={
            pendingImport &&
            `${pendingImport.fileName} · ${pendingImport.rows.length.toLocaleString()} records · ${pendingImport.columns.length} columns`
          }
          onSubmit={handleCreateList}
          onClose={() => setPendingImport(null)}
        />
      )}
      {renaming && selected && (
        <ListNameModal
          title={LEADS_TEXT.renameList}
          initialName={selected ? listName(selected) : ""}
          takenNames={imports.filter((i) => i.id !== selectedId).map(listName)}
          submitLabel={LEADS_TEXT.rename2}
          saving={savingName}
          onSubmit={handleRenameList}
          onClose={() => setRenaming(false)}
        />
      )}
    </section>
  );
}
