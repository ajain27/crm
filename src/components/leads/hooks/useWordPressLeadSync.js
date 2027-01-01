import { useEffect, useRef, useState } from "react";
import { leadIdentityKeys, stableWpLeadId } from "../leadUtils";
import { fetchWordPressLeads } from "../wordpressLeadsApi";
import { LEADS_TEXT } from "../../../constants/strings.js";

// Pulls website-form leads from WordPress (once automatically on load, and
// again on demand), shows them in the PPC list, and imports any the CRM
// doesn't have yet into Firestore.
export function useWordPressLeadSync({
  currentUser,
  leads,
  setLeads,
  saveLead,
}) {
  const [fetchedLeads, setFetchedLeads] = useState([]);
  const [status, setStatus] = useState("");
  const [syncing, setSyncing] = useState(false);
  const autoSyncStarted = useRef(false);

  async function sync({ silent = false } = {}) {
    if (!currentUser?.id || syncing) return;
    setSyncing(true);
    if (!silent) setStatus(LEADS_TEXT.syncingWordpressLeads);

    try {
      const wpLeads = await fetchWordPressLeads();
      const existingKeys = new Set(leads.flatMap(leadIdentityKeys));
      // Edited leads no longer match their WordPress copy by content, so also
      // match by id — re-importing would overwrite the user's edits.
      const existingIds = new Set(leads.map((l) => l.id));
      const imported = [];
      const fetched = wpLeads.map((wpLead) => ({
        ...wpLead,
        id: stableWpLeadId(wpLead),
        userId: currentUser.id,
        ppcSource: true,
        source: wpLead.source || "Website",
      }));

      setFetchedLeads(fetched);

      for (const lead of fetched) {
        const keys = leadIdentityKeys(lead);
        if (existingIds.has(lead.id)) continue;
        if (keys.some((key) => existingKeys.has(key))) continue;

        await saveLead(lead);
        imported.push(lead);
        keys.forEach((key) => existingKeys.add(key));
      }

      if (imported.length) {
        setLeads((prev) => {
          const prevKeys = new Set(prev.flatMap(leadIdentityKeys));
          const prevIds = new Set(prev.map((l) => l.id));
          const freshImported = imported.filter(
            (lead) =>
              !prevIds.has(lead.id) &&
              !leadIdentityKeys(lead).some((key) => prevKeys.has(key)),
          );
          return [...freshImported, ...prev];
        });
      }

      const shown = LEADS_TEXT.showingWordpressLead(
        fetched.length,
        fetched.length !== 1 ? "s" : "",
      );
      setStatus(
        imported.length
          ? LEADS_TEXT.imported2(shown, imported.length)
          : LEADS_TEXT.localCrmIsUpToDate(shown),
      );
    } catch (err) {
      console.error("[WP sync] fetch failed", err);
      setStatus(err.message || LEADS_TEXT.failedToSyncWordpressLeads);
      if (!silent) alert(err.message || LEADS_TEXT.failedToSyncWordpressLeads);
    } finally {
      setSyncing(false);
    }
  }

  useEffect(() => {
    if (!currentUser?.id || autoSyncStarted.current) return;
    autoSyncStarted.current = true;
    sync({ silent: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.id]);

  return { fetchedLeads, setFetchedLeads, status, syncing, sync };
}
