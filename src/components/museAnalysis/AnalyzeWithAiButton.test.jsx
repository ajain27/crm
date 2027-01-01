import { act, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import AnalyzeWithAiButton from "./AnalyzeWithAiButton";
import { AnalysisContext } from "./analysisContext";
import { museFingerprint } from "./museFingerprint";

const store = vi.hoisted(() => ({ listener: null }));
vi.mock("../../firebase/museAnalysisStore", () => ({
  subscribeLatestMuseAnalysis: (id, onData) => {
    store.listener = onData;
    return () => {};
  },
}));

const lead = { id: "l1", address: "1 Oak St", notes: "Wants $150K" };
const doneFor = (record) => ({
  status: "done",
  fingerprint: museFingerprint(record),
});

function renderButton(record) {
  const view = render(
    <AnalyzeWithAiButton record={record} kind="lead" onClick={vi.fn()} />,
  );
  return {
    view,
    button: () => screen.getByRole("button", { name: "Analyze with AI" }),
  };
}

describe("Analyze with AI button", () => {
  it("is on until Muse has analyzed the lead", () => {
    const { button } = renderButton(lead);
    act(() => store.listener(null, null));
    expect(button()).toBeEnabled();
  });

  it("stays on once the lead as it is now was analyzed, to ask again", () => {
    const { button } = renderButton(lead);
    act(() => store.listener(doneFor(lead), doneFor(lead)));
    expect(button()).toBeEnabled();
    expect(button().title).toMatch(/analyze it again/);
  });

  it("spins while Muse has a request, and still opens", () => {
    renderButton(lead);
    act(() => store.listener({ status: "pending" }, null));
    const button = screen.getByRole("button", { name: "Analyzing…" });
    expect(button).toBeEnabled();
    expect(button).toHaveAttribute("aria-busy", "true");
  });

  it("spins while only the buyer report is being redone", () => {
    render(
      <AnalysisContext.Provider value={{ "buyer:1 oak st": "waiting" }}>
        <AnalyzeWithAiButton record={lead} kind="lead" onClick={vi.fn()} />
      </AnalysisContext.Provider>,
    );
    act(() => store.listener(doneFor(lead), doneFor(lead)));
    expect(screen.getByRole("button", { name: "Analyzing…" })).toBeEnabled();
  });

  it("comes back on when anything in the lead changes", () => {
    const { view, button } = renderButton(lead);
    act(() => store.listener(doneFor(lead), doneFor(lead)));
    const edited = { ...lead, notes: "Wants $140K now" };
    view.rerender(
      <AnalyzeWithAiButton record={edited} kind="lead" onClick={vi.fn()} />,
    );
    expect(button()).toBeEnabled();
  });
});

describe("museFingerprint", () => {
  it("ignores field order, empty fields and the email automation", () => {
    expect(museFingerprint({ a: 1, b: "x" })).toBe(
      museFingerprint({ b: "x", a: 1, c: "", emailSequence: { step: 2 } }),
    );
    expect(museFingerprint({ a: 1 })).not.toBe(museFingerprint({ a: 2 }));
  });
});
