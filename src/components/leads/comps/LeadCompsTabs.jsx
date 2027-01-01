import RunCompsModal from "../../crm/components/data/comps/RunCompsModal";
import LeadCompsPanel from "./LeadCompsPanel";
import { LEADS_TEXT } from "../../../constants/strings";

// Building blocks for a lead window with comps; `compsState` is what
// useLeadComps returns.

// A lead window's tabs: `tabs` is [{ id, label, count? }].
export function LeadTabBar({ tabs, tab, setTab }) {
  return (
    <div className="ldm-tabs" role="tablist" aria-label={LEADS_TEXT.lead}>
      {tabs.map(({ id, label, count }) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={tab === id}
          className={`ldm-tab ${tab === id ? "active" : ""}`}
          onClick={() => setTab(id)}
        >
          {label}
          {count !== undefined && (
            <span className="ldm-tab-count">{count}</span>
          )}
        </button>
      ))}
    </div>
  );
}

export const HISTORY_TABS = [
  { id: "price-history", label: LEADS_TEXT.priceHistory },
  { id: "property-history", label: LEADS_TEXT.propertyHistory },
];

// "Comps (n) | Details" tabs (Comps only when the lead can run comps),
// then `extraTabs`.
export function LeadCompsTabBar({ compsState, extraTabs = [] }) {
  const { tab, setTab, comps, enabled } = compsState;
  const tabs = [
    ...(enabled
      ? [{ id: "comps", label: LEADS_TEXT.comps, count: comps?.comps.length }]
      : []),
    { id: "details", label: LEADS_TEXT.details },
    ...extraTabs,
  ];
  return <LeadTabBar tabs={tabs} tab={tab} setTab={setTab} />;
}

// "Run comps" — needs an address to run.
export function RunCompsButton({ compsState, address, disabled }) {
  return (
    <button
      type="button"
      className="secondary-btn"
      onClick={compsState.openRun}
      disabled={disabled || !String(address || "").trim()}
      title={LEADS_TEXT.askMuseForCompsAndAn}
    >
      {LEADS_TEXT.runComps}
    </button>
  );
}

// The Comps tab: the comps table and map, or a prompt to run comps.
export function LeadCompsTab({ compsState, lead, disabled }) {
  if (compsState.comps) {
    return <LeadCompsPanel comps={compsState.comps} lead={lead} />;
  }
  return (
    <div className="ldm-comps-empty">
      {LEADS_TEXT.noCompsForThisLeadYet}
      <RunCompsButton
        compsState={compsState}
        address={lead.address}
        disabled={disabled}
      />
    </div>
  );
}

// The Run comps window for a lead; `onApplyArv(arv)` (optional) offers to
// fill the lead's ARV from the result. `lotSize` is the lead's own, used
// over the sites'.
export function LeadRunCompsModal({
  compsState,
  address,
  lotSize,
  onApplyArv,
  noteSavedLabel = LEADS_TEXT.addedToTheLeadsNotesSave,
}) {
  if (!compsState.runOpen) return null;
  return (
    <RunCompsModal
      address={String(address || "").trim()}
      lotSize={lotSize}
      savedRequestId={compsState.museRequestId}
      onSaveNote={compsState.saveRun}
      onApply={onApplyArv ? ({ arv }) => onApplyArv(arv) : undefined}
      onClose={compsState.closeRun}
      noteSavedLabel={noteSavedLabel}
      applyLabel={LEADS_TEXT.useArv}
    />
  );
}
