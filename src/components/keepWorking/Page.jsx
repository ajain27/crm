import { useMemo } from "react";
import { PageContext } from "./keepWorking";

// One page of the app, hidden while another is open (see keepWorking.js).
export default function Page({ view, shown, report, children }) {
  const value = useMemo(() => ({ view, shown, report }), [view, shown, report]);
  return (
    <PageContext.Provider value={value}>
      <div style={{ display: shown ? "contents" : "none" }}>{children}</div>
    </PageContext.Provider>
  );
}
