// Fields only the server writes (the AI voice agent and Do Not Call). The
// lead window saves the whole lead from what it loaded, so these are taken
// from the live lead instead — a call that ends while the window is open
// isn't wiped out by Save, and a Do Not Call flag can't be undone by it.
const SERVER_FIELDS = [
  "aiVoice",
  "aiFieldSources",
  "doNotCall",
  "doNotCallAt",
  "doNotCallReason",
  "phoneE164",
];

// `live` is the lead as it is in Firestore now, `updated` what the window
// saves. A field the person changed becomes theirs: its AI source mark is
// dropped, so the agent will never overwrite it.
export function preserveAiFields(updated, live) {
  if (!live) return updated;
  const merged = { ...updated };
  for (const field of SERVER_FIELDS) {
    if (live[field] === undefined) delete merged[field];
    else merged[field] = live[field];
  }
  const sources = live.aiFieldSources;
  if (sources) {
    const kept = { ...sources };
    for (const key of Object.keys(sources)) {
      if (key.includes("__")) continue; // nested aiVoice fields aren't editable in the window
      if (
        JSON.stringify(updated[key] ?? "") !== JSON.stringify(live[key] ?? "")
      )
        delete kept[key];
    }
    merged.aiFieldSources = kept;
  }
  return merged;
}
