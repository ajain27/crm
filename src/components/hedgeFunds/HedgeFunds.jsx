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
import { HEDGE_FUNDS_TEXT } from "../../constants/strings";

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

const LOAD_ERROR = HEDGE_FUNDS_TEXT.couldntLoadTheHedgeFundsCheck;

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
      setFormError(HEDGE_FUNDS_TEXT.fundOrCompanyNameIsRequired);
      return;
    }
    if (!form.states.length) {
      setFormError(HEDGE_FUNDS_TEXT.selectAtLeastOneState);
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
      setBanner(HEDGE_FUNDS_TEXT.saved(saved.name));
    } catch (err) {
      setFormError(err.message || HEDGE_FUNDS_TEXT.couldNotSaveHedgeFund);
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteFund(fund) {
    if (!window.confirm(HEDGE_FUNDS_TEXT.removeFromHedgeFunds(fund.name)))
      return;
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
        setBanner(HEDGE_FUNDS_TEXT.allDefaultMiGaWaAnd);
      } else {
        setBanner(
          HEDGE_FUNDS_TEXT.addedHedgeFundFromTheDefault(
            added.length,
            added.length === 1 ? "" : "s",
          ),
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
      ? HEDGE_FUNDS_TEXT.allStatesMiGaWaOh
      : HEDGE_FUND_STATES.find((s) => s.code === activeState)?.name ||
        activeState;

  return (
    <div className="hf-root">
      <div className="leads-stats-row" data-reveal>
        <SimpleStat
          label={HEDGE_FUNDS_TEXT.totalFunds}
          value={stats.total}
          colorTheme="blue"
        />
        <SimpleStat
          label={HEDGE_FUNDS_TEXT.singleFamily}
          value={stats.singleFamily}
          colorTheme="green"
        />
        <SimpleStat
          label={HEDGE_FUNDS_TEXT.multifamily}
          value={stats.multifamily}
          colorTheme="blue"
        />
        <SimpleStat
          label={HEDGE_FUNDS_TEXT.landBuyers}
          value={stats.land}
          colorTheme="orange"
        />
        <SimpleStat
          label={HEDGE_FUNDS_TEXT.commercialDebtBtr}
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
          {HEDGE_FUNDS_TEXT.allStates}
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
        title={HEDGE_FUNDS_TEXT.hedgeFunds(activeStateLabel)}
        totalCount={funds.length}
        filteredLeads={filteredFunds}
        listState={listState}
        resizeKey={`hedge-funds-${activeState}`}
        statusMessage={banner || undefined}
        loading={loading}
        loadingLabel={HEDGE_FUNDS_TEXT.loadingHedgeFunds}
        noLeadsSubtitle={HEDGE_FUNDS_TEXT.noHedgeFundsYetAddOne}
        noLeadsMessage={HEDGE_FUNDS_TEXT.noHedgeFundsSavedYetClick}
        noMatchMessage={HEDGE_FUNDS_TEXT.noHedgeFundsMatchTheCurrent}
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
              {seeding
                ? HEDGE_FUNDS_TEXT.loading
                : HEDGE_FUNDS_TEXT.loadDefaults}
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
              {HEDGE_FUNDS_TEXT.exportCsv}
            </button>
            <button
              type="button"
              className="primary-btn hf-btn-sm"
              onClick={openAddModal}
            >
              <Plus size={14} />
              {HEDGE_FUNDS_TEXT.addFund}
            </button>
          </>
        }
        filters={
          <>
            <LeadSearchInput
              value={listState.search}
              onChange={listState.setSearch}
              placeholder={HEDGE_FUNDS_TEXT.searchNameContactPhoneEmailMarket}
            />
            <select
              className="leads-filter-select"
              value={listState.filters.assetType || ""}
              onChange={(e) => listState.setFilter("assetType", e.target.value)}
              aria-label={HEDGE_FUNDS_TEXT.filterByAssetType}
            >
              <option value="">{HEDGE_FUNDS_TEXT.allAssetTypes}</option>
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
                <th>{HEDGE_FUNDS_TEXT.fundBuyer}</th>
                <th>{HEDGE_FUNDS_TEXT.states}</th>
                <th>{HEDGE_FUNDS_TEXT.assetTypes}</th>
                <th>{HEDGE_FUNDS_TEXT.contact}</th>
                <th>{HEDGE_FUNDS_TEXT.phone}</th>
                <th>{HEDGE_FUNDS_TEXT.email}</th>
                <th>{HEDGE_FUNDS_TEXT.website}</th>
                <th>{HEDGE_FUNDS_TEXT.notesStrategy}</th>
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
                      label={HEDGE_FUNDS_TEXT.fundBuyer}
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
                    <td data-label={HEDGE_FUNDS_TEXT.states}>
                      <div className="hf-badge-row">
                        {states.map((st) => (
                          <span key={st} className="hf-badge hf-badge--blue">
                            {st}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td data-label={HEDGE_FUNDS_TEXT.assetTypes}>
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
                    <td data-label={HEDGE_FUNDS_TEXT.contact}>
                      {fund.contactName || "—"}
                    </td>
                    <td
                      data-label={HEDGE_FUNDS_TEXT.phone}
                      onClick={(e) => e.stopPropagation()}
                    >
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
                            aria-label={HEDGE_FUNDS_TEXT.call(fund.name)}
                            title={HEDGE_FUNDS_TEXT.callThroughThePowerDialerFrom(
                              fund.name,
                            )}
                          >
                            <Phone size={12} />
                            {HEDGE_FUNDS_TEXT.call2}
                          </button>
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td
                      data-label={HEDGE_FUNDS_TEXT.email}
                      onClick={(e) => e.stopPropagation()}
                    >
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
                      data-label={HEDGE_FUNDS_TEXT.website}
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
            modalFund === "new"
              ? HEDGE_FUNDS_TEXT.addHedgeFund
              : HEDGE_FUNDS_TEXT.edit(modalFund.name)
          }
          onClose={() => setModalFund(null)}
          actions={
            <ModalActions
              end={
                <>
                  <ActionButton
                    label={HEDGE_FUNDS_TEXT.cancel}
                    onClick={() => setModalFund(null)}
                  />
                  <ActionButton
                    type="submit"
                    form="hf-fund-form"
                    tone="primary"
                    label={
                      saving
                        ? HEDGE_FUNDS_TEXT.saving
                        : HEDGE_FUNDS_TEXT.saveFund
                    }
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
                <span>{HEDGE_FUNDS_TEXT.fundBuyerName}</span>
                <input
                  value={form.name}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, name: e.target.value }))
                  }
                  placeholder={HEDGE_FUNDS_TEXT.eGInvitationHomes}
                />
              </label>
              <label className="hf-field">
                <span>{HEDGE_FUNDS_TEXT.contactNameDesk}</span>
                <input
                  value={form.contactName}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, contactName: e.target.value }))
                  }
                  placeholder={HEDGE_FUNDS_TEXT.eGPortfolioAcquisitions}
                />
              </label>
              <label className="hf-field">
                <span>{HEDGE_FUNDS_TEXT.phone}</span>
                <input
                  value={form.phone}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, phone: e.target.value }))
                  }
                  placeholder="(555) 123-4567"
                />
              </label>
              <label className="hf-field">
                <span>{HEDGE_FUNDS_TEXT.email}</span>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, email: e.target.value }))
                  }
                  placeholder={HEDGE_FUNDS_TEXT.acquisitionsFundCom}
                />
              </label>
              <label className="hf-field">
                <span>{HEDGE_FUNDS_TEXT.website}</span>
                <input
                  value={form.website}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, website: e.target.value }))
                  }
                  placeholder={HEDGE_FUNDS_TEXT.httpsExampleCom}
                />
              </label>
              <label className="hf-field">
                <span>{HEDGE_FUNDS_TEXT.targetMarkets}</span>
                <input
                  value={form.markets}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, markets: e.target.value }))
                  }
                  placeholder={HEDGE_FUNDS_TEXT.detroitMiAtlantaGa}
                />
              </label>
            </div>

            <div className="hf-check-group">
              <span className="hf-field">{HEDGE_FUNDS_TEXT.states2}</span>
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
              <span className="hf-field">{HEDGE_FUNDS_TEXT.assetTypes}</span>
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
              <span>{HEDGE_FUNDS_TEXT.address}</span>
              <input
                value={form.address}
                onChange={(e) =>
                  setForm((p) => ({ ...p, address: e.target.value }))
                }
                placeholder={HEDGE_FUNDS_TEXT.officeOrMailingAddress}
              />
            </label>

            <label className="hf-field">
              <span>{HEDGE_FUNDS_TEXT.strategy}</span>
              <input
                value={form.strategy}
                onChange={(e) =>
                  setForm((p) => ({ ...p, strategy: e.target.value }))
                }
                placeholder={HEDGE_FUNDS_TEXT.eGBulkSfrValueAdd}
              />
            </label>

            <label className="hf-field">
              <span>{HEDGE_FUNDS_TEXT.notes}</span>
              <textarea
                rows={3}
                value={form.notes}
                onChange={(e) =>
                  setForm((p) => ({ ...p, notes: e.target.value }))
                }
                placeholder={HEDGE_FUNDS_TEXT.buyBoxMinUnitsDealSubmission}
              />
            </label>

            {formError && <p className="hf-error">{formError}</p>}
          </form>
        </Modal>
      )}
    </div>
  );
}
