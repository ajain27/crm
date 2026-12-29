import { useEffect, useMemo, useState } from "react";
import { Download, ExternalLink, Phone, Plus, RefreshCw } from "lucide-react";
import Modal from "../modal/Modal";
import ModalActions, { ActionButton } from "../elements/ModalActions";
import TableRow from "../elements/TableRow";
import { AccordionHeaderCell, SimpleStat } from "../elements/elements";
import LeadListPanel, {
  LeadClearFilters,
  LeadSearchInput,
} from "../leads/components/LeadListPanel";
import {
  CopyButton,
  DeleteCell,
  NotesCell,
} from "../leads/components/LeadTableCells";
import { useLeadListState } from "../leads/hooks/useLeadListState";
import PowerDialButton from "../leads/dialer/PowerDialButton";
import PowerDialer from "../leads/dialer/PowerDialer";
import {
  callNoteLine,
  dialableNumbers,
  DIAL_OUTCOMES,
} from "../leads/dialer/dialerQueue";
import DialLink from "../leads/dialer/DialLink";
import { addNumbersToDoNotCall } from "../../firebase/doNotCallStore";
import { parseHedgeFundDialId } from "../../utils/hedgeFundDialShared";
import {
  deleteHedgeFundById,
  fetchAllHedgeFunds,
  saveHedgeFund,
  seedMissingHedgeFunds,
} from "../../firebase/hedgeFundsStore";
import {
  ASSET_TYPE_OPTIONS,
  HEDGE_FUND_DIRECTORY,
  HEDGE_FUND_STATES,
} from "./hedgeFundDirectory";
import {
  computeHedgeFundStats,
  dialLeadOfHedgeFund,
  exportHedgeFundsCsv,
  filterHedgeFunds,
} from "./hedgeFundsHelpers";
import "./HedgeFunds.css";

const ASSET_COLOR = {
  "Single Family": "green",
  Multifamily: "blue",
  Land: "orange",
  "Build-to-Rent": "purple",
  Commercial: "muted",
  "Distressed / Debt": "red",
};

// A fund is a buyer: it isn't added to the CRM as a deal, or rated.
const FUND_DIAL_OUTCOMES = DIAL_OUTCOMES.filter(
  (o) => !["crm", "bad"].includes(o.id),
);

const LOAD_ERROR =
  "Couldn't load the hedge funds. Check your connection and refresh the page.";

const DEFAULT_FILTERS = {
  assetType: "",
};

function createEmptyForm(defaultState = "MI") {
  return {
    id: "",
    name: "",
    states: defaultState && defaultState !== "ALL" ? [defaultState] : ["MI"],
    assetTypes: ["Single Family"],
    strategy: "",
    markets: "",
    contactName: "",
    phone: "",
    email: "",
    website: "",
    address: "",
    notes: "",
  };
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

function normalizeUrl(raw) {
  const val = String(raw || "").trim();
  if (!val) return "";
  return /^https?:\/\//i.test(val) ? val : `https://${val}`;
}

export default function HedgeFunds({ currentUser }) {
  const [funds, setFunds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [activeState, setActiveState] = useState("ALL");
  const [banner, setBanner] = useState("");
  const [modalFund, setModalFund] = useState(null);
  const [form, setForm] = useState(() => createEmptyForm("MI"));
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [dialerQueue, setDialerQueue] = useState(null);

  const listState = useLeadListState(DEFAULT_FILTERS);

  useEffect(() => {
    let alive = true;
    async function load() {
      setLoading(true);
      try {
        let saved = await fetchAllHedgeFunds();
        if (saved.length === 0) {
          // Automatically seed the built-in MI/GA/WA/OH directory on first visit.
          saved = await seedMissingHedgeFunds(HEDGE_FUND_DIRECTORY);
        }
        if (alive) setFunds(saved);
      } catch (err) {
        console.error("Couldn't load the hedge funds", err);
        if (alive) setBanner(LOAD_ERROR);
      } finally {
        if (alive) setLoading(false);
      }
    }
    load();
    return () => {
      alive = false;
    };
  }, [currentUser?.id]);

  const stateCounts = useMemo(() => {
    const counts = { ALL: funds.length };
    for (const st of HEDGE_FUND_STATES) {
      counts[st.code] = funds.filter((f) =>
        (f.states || []).map((s) => s.toUpperCase()).includes(st.code),
      ).length;
    }
    return counts;
  }, [funds]);

  const stats = useMemo(() => computeHedgeFundStats(funds), [funds]);

  const filteredFunds = useMemo(
    () =>
      filterHedgeFunds(funds, {
        state: activeState,
        assetType: listState.filters.assetType || "",
        search: listState.search,
      }),
    [funds, activeState, listState.filters.assetType, listState.search],
  );

  const uncalledDialLeads = useMemo(
    () =>
      filteredFunds
        .filter((f) => f.phone && (Number(f.callCount) || 0) === 0)
        .map(dialLeadOfHedgeFund),
    [filteredFunds],
  );

  const dialerLead = (dialId) => {
    const fundId = parseHedgeFundDialId(dialId);
    const fund = fundId ? funds.find((f) => f.id === fundId) : null;
    return fund ? dialLeadOfHedgeFund(fund) : null;
  };

  async function handleDialerLog(dialLead, { outcome, notes, phoneResults }) {
    const fundId = parseHedgeFundDialId(dialLead.id);
    const fund = fundId ? funds.find((f) => f.id === fundId) : null;
    if (!fund) return outcome;

    const nextCount = (Number(fund.callCount) || 0) + 1;
    const line = callNoteLine({ count: nextCount, outcome, notes });
    const nextNotes = [fund.notes, line].filter(Boolean).join("\n");
    const updated = {
      ...fund,
      callCount: nextCount,
      notes: nextNotes,
      lastCalledAt: new Date().toISOString(),
      phoneResults: { ...fund.phoneResults, ...phoneResults },
      ...(outcome === "dnc" ? { doNotCall: true } : {}),
    };

    if (outcome === "dnc") {
      await addNumbersToDoNotCall(
        dialableNumbers(dialLead),
        currentUser?.id,
      ).catch(() => {});
    }

    const saved = await saveHedgeFund(updated);
    setFunds((prev) => prev.map((f) => (f.id === saved.id ? saved : f)));
    return outcome;
  }

  function openAddModal() {
    setFormError("");
    setForm(createEmptyForm(activeState));
    setModalFund("new");
  }

  function openEditModal(fund) {
    setFormError("");
    setForm({
      ...createEmptyForm(),
      ...fund,
      states: Array.isArray(fund.states) ? [...fund.states] : [],
      assetTypes: Array.isArray(fund.assetTypes) ? [...fund.assetTypes] : [],
    });
    setModalFund(fund);
  }

  function toggleArrayField(field, value) {
    setForm((prev) => {
      const current = prev[field] || [];
      const next = current.includes(value)
        ? current.filter((v) => v !== value)
        : [...current, value];
      return { ...prev, [field]: next };
    });
  }

  async function handleSaveFund(e) {
    e.preventDefault();
    if (!form.name.trim()) {
      setFormError("Fund or company name is required.");
      return;
    }
    if (!form.states.length) {
      setFormError("Select at least one state.");
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      const saved = await saveHedgeFund({
        ...form,
        id: form.id || undefined,
        name: form.name.trim(),
        website: normalizeUrl(form.website),
        email: String(form.email || "").trim(),
        phone: String(form.phone || "").trim(),
      });
      setFunds((prev) => {
        const exists = prev.some((f) => f.id === saved.id);
        return exists
          ? prev.map((f) => (f.id === saved.id ? saved : f))
          : [saved, ...prev];
      });
      setModalFund(null);
      setBanner(`Saved ${saved.name}.`);
    } catch (err) {
      setFormError(err.message || "Could not save hedge fund.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteFund(fund) {
    if (!window.confirm(`Remove ${fund.name} from Hedge Funds?`)) return;
    await deleteHedgeFundById(fund.id);
    setFunds((prev) => prev.filter((f) => f.id !== fund.id));
  }

  async function handleLoadDefaults() {
    setSeeding(true);
    setBanner("");
    try {
      const added = await seedMissingHedgeFunds(HEDGE_FUND_DIRECTORY);
      // Read again: the page may have opened without the saved ones.
      setFunds(await fetchAllHedgeFunds());
      if (added.length === 0) {
        setBanner(
          "All default MI, GA, WA, and OH hedge funds are already loaded.",
        );
      } else {
        setBanner(
          `Added ${added.length} hedge fund${added.length === 1 ? "" : "s"} from the default directory.`,
        );
      }
    } catch (err) {
      console.error("Couldn't load the default hedge funds", err);
      setBanner(LOAD_ERROR);
    } finally {
      setSeeding(false);
    }
  }

  const activeStateLabel =
    activeState === "ALL"
      ? "All States (MI, GA, WA, OH)"
      : HEDGE_FUND_STATES.find((s) => s.code === activeState)?.name ||
        activeState;

  return (
    <div className="hf-root">
      <div className="leads-stats-row" data-reveal>
        <SimpleStat label="Total Funds" value={stats.total} colorTheme="blue" />
        <SimpleStat
          label="Single Family"
          value={stats.singleFamily}
          colorTheme="green"
        />
        <SimpleStat
          label="Multifamily"
          value={stats.multifamily}
          colorTheme="blue"
        />
        <SimpleStat
          label="Land Buyers"
          value={stats.land}
          colorTheme="orange"
        />
        <SimpleStat
          label="Commercial / Debt / BTR"
          value={stats.other}
          colorTheme="purple"
        />
      </div>

      <div
        className="deal-tab-bar"
        style={{ padding: "0 0 1rem 0", flexWrap: "wrap", gap: "0.45rem" }}
        data-reveal
      >
        <button
          type="button"
          className={`deal-tab-btn${activeState === "ALL" ? " deal-tab-btn--active" : ""}`}
          onClick={() => {
            setActiveState("ALL");
            listState.clearSelection();
          }}
        >
          All States
          <span className="deal-tab-count">{stateCounts.ALL}</span>
        </button>
        {HEDGE_FUND_STATES.map((st) => (
          <button
            key={st.code}
            type="button"
            className={`deal-tab-btn${activeState === st.code ? " deal-tab-btn--active" : ""}`}
            onClick={() => {
              setActiveState(st.code);
              listState.clearSelection();
            }}
          >
            {st.name} ({st.code})
            <span className="deal-tab-count">{stateCounts[st.code] || 0}</span>
          </button>
        ))}
      </div>

      <LeadListPanel
        title={`Hedge Funds · ${activeStateLabel}`}
        totalCount={funds.length}
        filteredLeads={filteredFunds}
        listState={listState}
        resizeKey={`hedge-funds-${activeState}`}
        statusMessage={banner || undefined}
        loading={loading}
        loadingLabel={"Loading hedge funds…"}
        noLeadsSubtitle={
          "No hedge funds yet — add one or load the default directory"
        }
        noLeadsMessage={
          "No hedge funds saved yet. Click Load Defaults to import MI, GA, WA, and OH real estate hedge funds."
        }
        noMatchMessage="No hedge funds match the current search or filters."
        actions={
          <>
            <PowerDialButton
              selectedLeads={[]}
              uncalledLeads={uncalledDialLeads}
              onStart={(queue) => setDialerQueue(queue)}
            />
            <button
              type="button"
              className="leads-export-btn"
              onClick={handleLoadDefaults}
              disabled={seeding}
            >
              <RefreshCw size={13} />
              {seeding ? "Loading…" : "Load Defaults"}
            </button>
            <button
              type="button"
              className="leads-export-btn"
              onClick={() =>
                downloadTextFile(
                  `hedge-funds-${activeState.toLowerCase()}.csv`,
                  exportHedgeFundsCsv(filteredFunds),
                )
              }
              disabled={filteredFunds.length === 0}
            >
              <Download size={13} />
              Export CSV
            </button>
            <button
              type="button"
              className="primary-btn hf-btn-sm"
              onClick={openAddModal}
            >
              <Plus size={14} />
              Add Fund
            </button>
          </>
        }
        filters={
          <>
            <LeadSearchInput
              value={listState.search}
              onChange={listState.setSearch}
              placeholder="Search name, contact, phone, email, market…"
            />
            <select
              className="leads-filter-select"
              value={listState.filters.assetType || ""}
              onChange={(e) => listState.setFilter("assetType", e.target.value)}
              aria-label="Filter by asset type"
            >
              <option value="">All asset types</option>
              {ASSET_TYPE_OPTIONS.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
            <LeadClearFilters listState={listState} />
          </>
        }
      >
        {(pageItems) => (
          <>
            <thead>
              <TableRow>
                <th>Fund / Buyer</th>
                <th>States</th>
                <th>Asset Types</th>
                <th>Contact</th>
                <th>Phone</th>
                <th>Email</th>
                <th>Website</th>
                <th>Notes / Strategy</th>
                <th></th>
              </TableRow>
            </thead>
            <tbody>
              {pageItems.map((fund) => {
                const states = fund.states || [];
                const types = fund.assetTypes || [];
                const detailsText = [fund.strategy, fund.notes, fund.address]
                  .filter(Boolean)
                  .join("\n");
                return (
                  <TableRow
                    key={fund.id}
                    className="leads-clickable-row"
                    onClick={() => openEditModal(fund)}
                  >
                    <AccordionHeaderCell
                      id={fund.id}
                      label="Fund / Buyer"
                      value={
                        <div className="hf-name-cell">
                          <strong>{fund.name}</strong>
                          {fund.markets && (
                            <span className="hf-name-sub">{fund.markets}</span>
                          )}
                        </div>
                      }
                      card={{
                        title: fund.name,
                        subtitle: fund.markets || fund.contactName || "",
                        aside: (
                          <span className="hf-badge hf-badge--blue">
                            {states.join(", ")}
                          </span>
                        ),
                      }}
                    />
                    <td data-label="States">
                      <div className="hf-badge-row">
                        {states.map((st) => (
                          <span key={st} className="hf-badge hf-badge--blue">
                            {st}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td data-label="Asset Types">
                      <div className="hf-badge-row">
                        {types.map((t) => (
                          <span
                            key={t}
                            className={`hf-badge hf-badge--${ASSET_COLOR[t] || "muted"}`}
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td data-label="Contact">{fund.contactName || "—"}</td>
                    <td data-label="Phone" onClick={(e) => e.stopPropagation()}>
                      {fund.phone ? (
                        <span className="leads-phone-dial">
                          <span className="hf-contact-cell">
                            <DialLink
                              className="hf-link"
                              phone={fund.phone}
                              onDial={() =>
                                setDialerQueue([dialLeadOfHedgeFund(fund)])
                              }
                            >
                              {fund.phone}
                            </DialLink>
                            <CopyButton text={fund.phone} label="phone" />
                          </span>
                          <button
                            type="button"
                            className="lead-call-btn lead-dial-btn"
                            onClick={() =>
                              setDialerQueue([dialLeadOfHedgeFund(fund)])
                            }
                            aria-label={`Call ${fund.name}`}
                            title={`Call ${fund.name} through the power dialer, from the business number`}
                          >
                            <Phone size={12} />
                            Call
                          </button>
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td data-label="Email" onClick={(e) => e.stopPropagation()}>
                      {fund.email ? (
                        <div className="hf-contact-cell">
                          <a className="hf-link" href={`mailto:${fund.email}`}>
                            {fund.email}
                          </a>
                          <CopyButton text={fund.email} label="email" />
                        </div>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td
                      data-label="Website"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {fund.website ? (
                        <a
                          href={normalizeUrl(fund.website)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hf-link"
                        >
                          <ExternalLink size={12} />
                          <span>
                            {fund.website
                              .replace(/^https?:\/\/(www\.)?/i, "")
                              .replace(/\/$/, "")}
                          </span>
                        </a>
                      ) : (
                        "—"
                      )}
                    </td>
                    <NotesCell notes={detailsText} />
                    <DeleteCell onDelete={() => handleDeleteFund(fund)} />
                  </TableRow>
                );
              })}
            </tbody>
          </>
        )}
      </LeadListPanel>

      {dialerQueue && (
        <PowerDialer
          queue={dialerQueue}
          outcomes={FUND_DIAL_OUTCOMES}
          currentUser={currentUser}
          getLead={dialerLead}
          onLog={handleDialerLog}
          onClose={() => setDialerQueue(null)}
        />
      )}

      {modalFund && (
        <Modal
          isOpen
          title={
            modalFund === "new" ? "Add Hedge Fund" : `Edit ${modalFund.name}`
          }
          onClose={() => setModalFund(null)}
          actions={
            <ModalActions
              end={
                <>
                  <ActionButton
                    label="Cancel"
                    onClick={() => setModalFund(null)}
                  />
                  <ActionButton
                    type="submit"
                    form="hf-fund-form"
                    tone="primary"
                    label={saving ? "Saving…" : "Save Fund"}
                    busy={saving}
                    disabled={saving}
                  />
                </>
              }
            />
          }
        >
          <form id="hf-fund-form" className="hf-form" onSubmit={handleSaveFund}>
            <div className="hf-form-grid">
              <label className="hf-field">
                <span>Fund / Buyer Name *</span>
                <input
                  value={form.name}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, name: e.target.value }))
                  }
                  placeholder="e.g. Invitation Homes"
                />
              </label>
              <label className="hf-field">
                <span>Contact Name / Desk</span>
                <input
                  value={form.contactName}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, contactName: e.target.value }))
                  }
                  placeholder="e.g. Portfolio Acquisitions"
                />
              </label>
              <label className="hf-field">
                <span>Phone</span>
                <input
                  value={form.phone}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, phone: e.target.value }))
                  }
                  placeholder="(555) 123-4567"
                />
              </label>
              <label className="hf-field">
                <span>Email</span>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, email: e.target.value }))
                  }
                  placeholder="acquisitions@fund.com"
                />
              </label>
              <label className="hf-field">
                <span>Website</span>
                <input
                  value={form.website}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, website: e.target.value }))
                  }
                  placeholder="https://example.com"
                />
              </label>
              <label className="hf-field">
                <span>Target Markets</span>
                <input
                  value={form.markets}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, markets: e.target.value }))
                  }
                  placeholder="Detroit, MI; Atlanta, GA"
                />
              </label>
            </div>

            <div className="hf-check-group">
              <span className="hf-field">States *</span>
              <div className="hf-check-row">
                {HEDGE_FUND_STATES.map((st) => {
                  const checked = form.states.includes(st.code);
                  return (
                    <label
                      key={st.code}
                      className={`hf-check-pill${checked ? " is-active" : ""}`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleArrayField("states", st.code)}
                      />
                      {st.name} ({st.code})
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="hf-check-group">
              <span className="hf-field">Asset Types</span>
              <div className="hf-check-row">
                {ASSET_TYPE_OPTIONS.map((type) => {
                  const checked = form.assetTypes.includes(type);
                  return (
                    <label
                      key={type}
                      className={`hf-check-pill${checked ? " is-active" : ""}`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleArrayField("assetTypes", type)}
                      />
                      {type}
                    </label>
                  );
                })}
              </div>
            </div>

            <label className="hf-field">
              <span>Address</span>
              <input
                value={form.address}
                onChange={(e) =>
                  setForm((p) => ({ ...p, address: e.target.value }))
                }
                placeholder="Office or mailing address"
              />
            </label>

            <label className="hf-field">
              <span>Strategy</span>
              <input
                value={form.strategy}
                onChange={(e) =>
                  setForm((p) => ({ ...p, strategy: e.target.value }))
                }
                placeholder="e.g. Bulk SFR, value-add multifamily, raw land"
              />
            </label>

            <label className="hf-field">
              <span>Notes</span>
              <textarea
                rows={3}
                value={form.notes}
                onChange={(e) =>
                  setForm((p) => ({ ...p, notes: e.target.value }))
                }
                placeholder="Buy box, min units, deal submission notes…"
              />
            </label>

            {formError && <p className="hf-error">{formError}</p>}
          </form>
        </Modal>
      )}
    </div>
  );
}
