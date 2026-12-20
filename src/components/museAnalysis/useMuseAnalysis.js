import { useEffect, useState } from "react";
import { subscribeLatestMuseAnalysis } from "../../firebase/museAnalysisStore";

// A record's Muse analyses, live: `latest` (the newest request, or null
// when Muse was never asked) and `lastDone` (the newest finished one).
// `loading` until the first answer.
export function useMuseAnalysis(recordId, enabled = true) {
  const [state, setState] = useState({
    loading: true,
    latest: null,
    lastDone: null,
  });
  useEffect(() => {
    setState({ loading: true, latest: null, lastDone: null });
    if (!enabled || !recordId) return undefined;
    return subscribeLatestMuseAnalysis(recordId, (latest, lastDone) =>
      setState({ loading: false, latest, lastDone }),
    );
  }, [recordId, enabled]);
  return state;
}
