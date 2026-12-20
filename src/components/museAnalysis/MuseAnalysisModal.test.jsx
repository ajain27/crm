import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import MuseAnalysisModal from "./MuseAnalysisModal";

const store = vi.hoisted(() => ({
  listener: null,
  requestMuseAnalysis: vi.fn().mockResolvedValue({ id: "r1" }),
}));
vi.mock("../../firebase/museAnalysisStore", () => ({
  requestMuseAnalysis: store.requestMuseAnalysis,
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
  return (analysis) => act(() => store.listener(analysis));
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

  it("waits while Muse works, without asking twice", () => {
    const push = renderModal();
    push({ status: "pending" });
    expect(screen.getByRole("status")).toHaveTextContent(/Waiting for Muse/);
    expect(screen.getByRole("button", { name: "Ask Muse" })).toBeDisabled();
    push({ status: "in-progress" });
    expect(screen.getByRole("status")).toHaveTextContent(/Muse is analyzing/);
  });

  it("shows Muse's analysis when it lands", () => {
    const push = renderModal();
    push({
      status: "done",
      summary: "Good spread",
      result: "ARV $250k\nOffer $150k",
      completedAt: "2026-12-20T10:00:00.000Z",
    });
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
