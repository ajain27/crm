import { createContext, useContext } from "react";

// { [recordId]: "waiting" | "done" }, from AnalysisStatusProvider.
export const AnalysisContext = createContext({});
export const useAnalysisStatuses = () => useContext(AnalysisContext);
