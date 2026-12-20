import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import MuseAnalysisModal from "./MuseAnalysisModal";

const store = vi.hoisted(() => ({
  listener: null,
  requestMuseAnalysis: vi.fn().mockResolvedValue({ id: "r1" }),
  cancelMuseAnalysis: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("../../firebase/museAnalysisStore", () => ({
  requestMuseAnalysis: store.requestMuseAnalysis,
  cancelMuseAnalysis: store.cancelMuseAnalysis,
  subscribeLatestMuseAnalysis: (id, onData) => {
    store.listener = onData;
    return () => {};
  },
}));

const lead = { id: "l1", address: "1 Oak St" };

function renderModal() {
  render(
    <MuseAnalysisModal
      isOpen
      onClose={vi.fn()}
      record={lead}
      kind="lead"
      userId="u1"
    />,
  );
  return (analysis, lastDone = null) =>
    act(() => store.listener(analysis, lastDone));
}

describe("Analyze with AI", () => {
  beforeEach(() => store.requestMuseAnalysis.mockClear());

  it("asks Muse to analyze the lead", async () => {
    const push = renderModal();
    push(null);
    expect(
      screen.getByText(/hasn't analyzed this lead yet/),
    ).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Ask Muse" }));
    });
    expect(store.requestMuseAnalysis).toHaveBeenCalledWith(lead, "lead", "u1");
  });

  it("waits while Muse works, and can cancel to start over", async () => {
    const push = renderModal();
    push({
      id: "r1",
      status: "pending",
      requestedAt: new Date().toISOString(),
    });
    expect(screen.getByRole("status")).toHaveTextContent(
      /Waiting for Muse.*Asked just now/,
    );
    expect(screen.queryByRole("button", { name: "Ask Muse" })).toBeNull();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Cancel request" }));
    });
    expect(store.cancelMuseAnalysis).toHaveBeenCalledWith("r1");

    push({ id: "r1", status: "cancelled" });
    expect(screen.getByRole("status")).toHaveTextContent(/Request cancelled/);
    expect(screen.getByRole("button", { name: "Ask Muse" })).toBeEnabled();
    push({ id: "r1", status: "in-progress" });
    expect(screen.getByRole("status")).toHaveTextContent(/Muse is analyzing/);
    expect(
      screen.getByRole("button", { name: "Cancel request" }),
    ).toBeInTheDocument();
  });

  it("shows Muse's analysis when it lands", () => {
    const push = renderModal();
    const done = {
      status: "done",
      summary: "Good spread",
      result: "ARV $250k\nOffer $150k",
      completedAt: "2026-12-20T10:00:00.000Z",
    };
    push(done, done);
    expect(screen.getByText("Good spread")).toBeInTheDocument();
    expect(screen.getByText(/Offer \$150k/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ask again" })).toBeEnabled();
  });

  it("says when Muse couldn't analyze it", () => {
    const push = renderModal();
    push({ status: "failed", error: "No comps found." });
    expect(screen.getByRole("alert")).toHaveTextContent("No comps found.");
  });
});
