import { useEffect, useState } from "react";
import { subscribeLatestMuseAnalysis } from "../../firebase/museAnalysisStore";

// A record's Muse analyses, live: `latest` (the newest request, or null
// when Muse was never asked) and `lastDone` (the newest finished one).
// `loading` until the first answer. `recordIds`: one id, or several (see
// museRecordIds).
export function useMuseAnalysis(recordIds, enabled = true) {
  // An array is new on every render; its text isn't.
  const key = JSON.stringify([recordIds].flat().filter(Boolean));
  const [state, setState] = useState({
    loading: true,
    latest: null,
    lastDone: null,
  });
  useEffect(() => {
    setState({ loading: true, latest: null, lastDone: null });
    const ids = JSON.parse(key);
    if (!enabled || !ids.length) return undefined;
    return subscribeLatestMuseAnalysis(ids, (latest, lastDone) =>
      setState({ loading: false, latest, lastDone }),
    );
  }, [key, enabled]);
  return state;
}
