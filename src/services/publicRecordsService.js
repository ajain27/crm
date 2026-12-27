// Frontend API client for /api/public-records (government data pulls + skip tracing).

async function postPublicRecords(body) {
  const res = await fetch("/api/public-records", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    // The server routes on publicRecordsAction, whatever path the rewrite gives.
    body: JSON.stringify({ ...body, publicRecordsAction: body.action }),
  });
  const data = await res.json().catch(() => null);
  if (res.ok && data) return data;
  if (data?.error) {
    throw new Error(data.error);
  }
  if (res.status === 404) {
    throw new Error(
      "The Public Records API wasn't found. Running locally? Restart `npm run dev` so the API server picks up the route.",
    );
  }
  throw new Error(
    [502, 503, 504].includes(res.status)
      ? "The Public Records service isn't reachable. Running locally? Start the app with `npm run dev`."
      : `Public Records request failed (${res.status})`,
  );
}

export async function requestPublicRecordSources() {
  const res = await fetch("/api/public-records", { method: "GET" });
  const data = await res.json().catch(() => null);
  if (res.ok && data) return data;
  return postPublicRecords({ action: "sources" });
}

export async function requestStatePublicRecordsPull(
  state,
  { customFeeds = [], userId } = {},
) {
  return postPublicRecords({
    action: "pull-state",
    state,
    customFeeds,
    userId,
  });
}

export async function requestAllStatesPublicRecordsPull({
  customFeeds = [],
  userId,
} = {}) {
  return postPublicRecords({
    action: "pull-all",
    customFeeds,
    userId,
  });
}

export async function requestSkipTraceRecord(record, userId) {
  return postPublicRecords({
    action: "skip-trace",
    record,
    userId,
  });
}

export async function requestBatchSkipTrace(records, userId) {
  return postPublicRecords({
    action: "skip-trace",
    records,
    userId,
  });
}
