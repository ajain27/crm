import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import MuseAnalysisSection from "./MuseAnalysisSection";

const store = vi.hoisted(() => ({ listener: null }));
vi.mock("../../firebase/buyerReportStore", () => ({
  requestBuyerReport: vi.fn().mockResolvedValue({ id: "b1" }),
  subscribeBuyerReport: () => () => {},
}));
vi.mock("../../firebase/museAnalysisStore", () => ({
  subscribeLatestMuseAnalysis: (id, onData) => {
    store.listener = onData;
    return () => {};
  },
}));

const done = {
  status: "done",
  summary: "Workable at $140K",
  result: "NUMBERS\n- Asking: $150,000",
  completedAt: "2026-12-20T15:32:51.000Z",
};

function renderSection() {
  const view = render(<MuseAnalysisSection recordId="l1" />);
  return {
    view,
    push: (latest, lastDone) => act(() => store.listener(latest, lastDone)),
  };
}

describe("AI Analysis on the Details tab", () => {
  it("shows nothing when Muse was never asked", () => {
    const { view, push } = renderSection();
    push(null, null);
    expect(view.container).toBeEmptyDOMElement();
  });

  it("shows the summary, and the full analysis on request", () => {
    const { push } = renderSection();
    push(done, done);
    expect(screen.getByText("Workable at $140K")).toBeInTheDocument();
    expect(screen.queryByText("$150,000")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Show full analysis" }));
    expect(
      screen.getByRole("heading", { name: "NUMBERS" }),
    ).toBeInTheDocument();
    expect(screen.getByText("$150,000")).toBeInTheDocument();
  });

  it("keeps the last analysis while Muse works on a new one", () => {
    const { push } = renderSection();
    push({ status: "in-progress" }, done);
    expect(screen.getByRole("status")).toHaveTextContent(/new analysis/);
    expect(screen.getByText("Workable at $140K")).toBeInTheDocument();
  });
});
