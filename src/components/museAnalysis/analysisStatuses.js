// Each record's analysis, from all its requests: { [recordId]: "waiting" |
// "done" }. Only its newest request can be waiting.
export function analysisStatuses(requests) {
  const newest = {};
  const done = new Set();
  for (const r of requests) {
    if (!r.recordId) continue;
    if (r.status === "done") done.add(r.recordId);
    const other = newest[r.recordId];
    if (!other || String(r.requestedAt) > String(other.requestedAt)) {
      newest[r.recordId] = r;
    }
  }
  const out = {};
  for (const [id, { status }] of Object.entries(newest)) {
    if (status === "pending" || status === "in-progress") out[id] = "waiting";
    else if (done.has(id)) out[id] = "done";
  }
  return out;
}
