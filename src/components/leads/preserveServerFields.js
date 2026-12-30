// Do Not Call and Power Dialer fields are set from outside the lead window
// (its own button, the power dialer, or another tab). The window saves the
// whole lead from what it loaded, so these are merged from the live lead
// instead: a Do Not Call flag, call count, phone results, or call note added
// while the lead was open can't be undone by Save.
const SERVER_FIELDS = ["doNotCall", "doNotCallAt", "doNotCallReason"];

// `live` is the lead as it is in Firestore now, `updated` what the window
// saves, and `loaded` (optional) the lead snapshot when the window opened.
export function preserveServerFields(updated, live, loaded) {
  if (!live) return updated;
  const merged = { ...updated };

  for (const field of SERVER_FIELDS) {
    if (live[field] === undefined) delete merged[field];
    else merged[field] = live[field];
  }

  // Keep the higher call count so a stale modal never resets a called lead.
  const liveCalls = Number(live.callCount) || 0;
  const updatedCalls = Number(updated.callCount) || 0;
  if (liveCalls > updatedCalls) {
    merged.callCount = live.callCount;
  }

  // Keep the newer call timestamp / outcome from the live lead.
  if (
    live.lastCalledAt &&
    (!updated.lastCalledAt || live.lastCalledAt > updated.lastCalledAt)
  ) {
    merged.lastCalledAt = live.lastCalledAt;
    if (live.lastCallOutcome !== undefined) {
      merged.lastCallOutcome = live.lastCallOutcome;
    }
  }

  // Merge phone-level dialer results without dropping tags from either side.
  if (live.phoneResults && typeof live.phoneResults === "object") {
    merged.phoneResults = {
      ...(updated.phoneResults && typeof updated.phoneResults === "object"
        ? updated.phoneResults
        : {}),
      ...live.phoneResults,
    };
  }

  // If the modal didn't edit notes, keep the live notes (e.g. a call note
  // added by the Power Dialer in another tab while this modal was open).
  if (
    loaded &&
    (updated.notes ?? "") === (loaded.notes ?? "") &&
    (live.notes ?? "") !== (loaded.notes ?? "")
  ) {
    merged.notes = live.notes;
  }

  // The same for the ARV, which an AI analysis finished meanwhile sets.
  if (
    loaded &&
    (updated.arv ?? "") === (loaded.arv ?? "") &&
    (live.arv ?? "") !== (loaded.arv ?? "")
  ) {
    merged.arv = live.arv;
  }

  return merged;
}
