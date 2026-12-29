import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useState,
} from "react";

// Lets a page's work (a search, a refresh, a batch) go on when the user opens
// another page: a page left while it's busy stays mounted but hidden, and is
// there as it was when they come back. Other pages close when left, as usual.
export const PageContext = createContext({
  view: "",
  shown: true,
  report: () => {},
});

// Called by a page (or a part of one) with whether it has work running.
export function useKeepWorking(busy) {
  const { view, report } = useContext(PageContext);
  const id = useId();
  useEffect(() => {
    if (!busy) return undefined;
    report(id, view);
    return () => report(id, null);
  }, [busy, id, view, report]);
}

// False while the page is hidden. Windows open over the whole app, so they
// need it to hide along with their page.
export function usePageShown() {
  return useContext(PageContext).shown;
}

// For the app's shell: the hidden pages to keep mounted besides the active
// one. `enabled` is false when signed out, which drops them all.
export function useKeptPages(activeView, enabled) {
  // Work running now: { id: view }.
  const [work, setWork] = useState({});
  const [kept, setKept] = useState([]);
  const [lastView, setLastView] = useState(activeView);

  // While rendering, not in an effect: by then the page would be gone.
  if (lastView !== activeView) {
    setLastView(activeView);
    const leftBusy = Object.values(work).includes(lastView);
    setKept((prev) => [
      ...prev.filter((v) => v !== activeView && v !== lastView),
      ...(leftBusy ? [lastView] : []),
    ]);
  }
  if (!enabled && kept.length) setKept([]);

  const report = useCallback((id, view) => {
    setWork(({ [id]: _was, ...rest }) =>
      view ? { ...rest, [id]: view } : rest,
    );
  }, []);
  return useMemo(() => ({ kept, report }), [kept, report]);
}
