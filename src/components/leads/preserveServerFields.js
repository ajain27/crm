// Do Not Call fields are set from outside the lead window (its own button,
// the power dialer). The window saves the whole lead from what it loaded, so
// these are taken from the live lead instead: a Do Not Call flag can't be
// undone by Save.
const SERVER_FIELDS = ["doNotCall", "doNotCallAt", "doNotCallReason"];

// `live` is the lead as it is in Firestore now, `updated` what the window
// saves.
export function preserveServerFields(updated, live) {
  if (!live) return updated;
  const merged = { ...updated };
  for (const field of SERVER_FIELDS) {
    if (live[field] === undefined) delete merged[field];
    else merged[field] = live[field];
  }
  return merged;
}
