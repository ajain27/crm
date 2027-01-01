import { useEffect, useState } from "react";
import { subscribeAnalysisStatuses } from "../../firebase/museAnalysisStore";
import { AnalysisContext } from "./analysisContext";

// Keeps, live, which leads, deals and homes Muse is analyzing or has
// analyzed, for the pills in the lists.
export default function AnalysisStatusProvider({ userId, children }) {
  const [statuses, setStatuses] = useState({});
  useEffect(() => {
    setStatuses({});
    return userId ? subscribeAnalysisStatuses(setStatuses) : undefined;
  }, [userId]);
  return (
    <AnalysisContext.Provider value={statuses}>
      {children}
    </AnalysisContext.Provider>
  );
}
