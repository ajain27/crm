import { useEffect, useRef, useState } from "react";
import YweSpinner from "../loader/YweSpinner";
import { requestPropertyHistory } from "../../services/propertyHistoryService";
import { historyToSave, leadHistory } from "./propertyHistory";
import { PriceHistory, PropertyHistory } from "./PropertyHistoryViews";
import { PROPERTY_HISTORY_TEXT } from "../../constants/strings";

// The lead windows' Price History and Property History tabs. A lead's
// history comes with its comps run, or is looked up with Load history: never
// by itself, as each lookup costs up to 15 scraper credits.
// `onLoaded(leadId, history)` saves it to the lead right then (without it,
// Save Changes keeps it).
export function useLeadHistory({ lead, draft, setDraft, onLoaded }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  // The lead the window shows, so a lookup that finishes after it moved
  // on to another lead is dropped.
  const leadIdRef = useRef(null);

  async function load() {
    const where = String(draft.address || "").trim();
    if (!where) return;
    const leadId = lead?.id ?? null;
    const current = () => leadIdRef.current === leadId;
    setLoading(true);
    setError("");
    try {
      const history = historyToSave(await requestPropertyHistory(where));
      if (!current()) return;
      setDraft((prev) => ({ ...prev, propertyHistory: history }));
      try {
        await onLoaded?.(leadId, history);
      } catch (err) {
        // Still on the draft, so Save Changes keeps it.
        console.warn("Couldn't save the property history:", err);
      }
    } catch (err) {
      if (current()) {
        setError(
          err.message || PROPERTY_HISTORY_TEXT.couldntLoadThePropertyHistory,
        );
      }
    } finally {
      if (current()) setLoading(false);
    }
  }

  useEffect(() => {
    leadIdRef.current = lead?.id ?? null;
    setError("");
    setLoading(false);
  }, [lead]);

  return { history: leadHistory(draft), loading, error, load };
}

const fetchedDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString("en-US") : null;

// `view` is "price" (every listing, price change and sale) or "property"
// (sales and tax years).
export function LeadHistoryTab({ view, historyState, address, disabled }) {
  const { history, loading, error, load } = historyState;
  const canLoad = Boolean(String(address || "").trim()) && !disabled;

  if (loading) {
    return (
      <YweSpinner
        block
        label={PROPERTY_HISTORY_TEXT.readingThePropertysHistoryFromZillow}
      />
    );
  }
  if (!history) {
    return (
      <div className="ldm-comps-empty">
        {String(address || "").trim()
          ? PROPERTY_HISTORY_TEXT.noHistoryForThisLeadYet
          : PROPERTY_HISTORY_TEXT.addAnAddressToLookUp}
        <button
          type="button"
          className="secondary-btn"
          onClick={load}
          disabled={!canLoad}
        >
          {PROPERTY_HISTORY_TEXT.loadHistory}
        </button>
        {error && <span className="ldm-history-error">{error}</span>}
      </div>
    );
  }
  return (
    <div className="ldm-history">
      <div className="ldm-history-head">
        <span className="ph-muted">
          {history.timeline?.some((e) => e.sources?.includes("Muse"))
            ? PROPERTY_HISTORY_TEXT.foundByMuse
            : PROPERTY_HISTORY_TEXT.fromZillowRedfinAndRealtorCom}
          {fetchedDate(history.fetchedAt)
            ? ` · ${fetchedDate(history.fetchedAt)}`
            : ""}
        </span>
        <button
          type="button"
          className="ldm-notes-toggle"
          onClick={load}
          disabled={!canLoad}
        >
          {PROPERTY_HISTORY_TEXT.refresh}
        </button>
      </div>
      {error && <p className="ldm-history-error">{error}</p>}
      {view === "price" ? (
        <PriceHistory history={history} />
      ) : (
        <PropertyHistory history={history} />
      )}
    </div>
  );
}
