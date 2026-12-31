import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import MuseAnalysisModal from "./MuseAnalysisModal";
import { museFingerprint } from "./museFingerprint";

const store = vi.hoisted(() => ({
  listener: null,
  requestMuseAnalysis: vi.fn().mockResolvedValue({ id: "r1" }),
  cancelMuseAnalysis: vi.fn().mockResolvedValue(undefined),
}));
const buyer = vi.hoisted(() => ({
  listener: null,
  request: vi.fn().mockResolvedValue({ id: "b1" }),
}));
vi.mock("../../firebase/buyerReportStore", () => ({
  requestBuyerReport: buyer.request,
  subscribeBuyerReport: (address, onData) => {
    buyer.listener = onData;
    return () => {};
  },
}));
vi.mock("../../firebase/museAnalysisStore", () => ({
  requestMuseAnalysis: store.requestMuseAnalysis,
  cancelMuseAnalysis: store.cancelMuseAnalysis,
  subscribeMuseCheckIn: () => () => {},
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
  return (analysis, lastDone = null, err) =>
    act(async () => store.listener(analysis, lastDone, err));
}

describe("Analyze with AI", () => {
  beforeEach(() => {
    store.requestMuseAnalysis.mockClear();
    buyer.request.mockClear();
  });

  it("asks for the end-buyer report too, with the address only", async () => {
    const push = renderModal();
    await push(null);
    await act(async () => buyer.listener(null, null));
    expect(buyer.request.mock.calls).toEqual([["1 Oak St", "u1"]]);
    // Not again on its own, but with Analyze again.
    const done = { id: "r1", status: "done", result: "x" };
    const report = { id: "b1", status: "done", buyerReport: {} };
    await push(done, done);
    await act(async () => buyer.listener(report, report));
    expect(buyer.request).toHaveBeenCalledTimes(1);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Analyze again" }));
    });
    expect(buyer.request).toHaveBeenCalledTimes(2);
  });

  it("asks Muse by itself when opened, once", async () => {
    const push = renderModal();
    expect(screen.getByRole("status")).toHaveTextContent(/Sending this lead/);
    expect(store.requestMuseAnalysis).not.toHaveBeenCalled();
    await push(null);
    expect(store.requestMuseAnalysis).toHaveBeenCalledWith(lead, "lead", "u1");
    await push({ id: "r1", status: "pending" });
    await push({ id: "r1", status: "failed" });
    expect(store.requestMuseAnalysis).toHaveBeenCalledTimes(1);
  });

  it("decides afresh each time it's opened", async () => {
    const modal = (isOpen) => (
      <MuseAnalysisModal
        isOpen={isOpen}
        onClose={vi.fn()}
        record={lead}
        kind="lead"
        userId="u1"
      />
    );
    const push = (latest, done = null) =>
      act(async () => store.listener(latest, done));
    const view = render(modal(true));
    await push({ id: "r1", status: "pending" });
    view.rerender(modal(false));
    view.rerender(modal(true));
    expect(store.requestMuseAnalysis).not.toHaveBeenCalled();
    // Muse answered meanwhile, and the lead has changed since.
    const old = { id: "r1", status: "done", fingerprint: "old" };
    await push(old, old);
    expect(store.requestMuseAnalysis).toHaveBeenCalledTimes(1);
  });

  it("asks again even when nothing changed since the last analysis", async () => {
    const push = renderModal();
    const done = { status: "done", fingerprint: museFingerprint(lead) };
    await push(done, done);
    expect(store.requestMuseAnalysis).toHaveBeenCalledTimes(1);
  });

  it("doesn't ask when it can't tell if Muse was already asked", async () => {
    const push = renderModal();
    await push(null, null, new Error("offline"));
    expect(store.requestMuseAnalysis).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(/Couldn't load/);
  });

  it("waits while Muse works, and can cancel to start over", async () => {
    const push = renderModal();
    await push({
      id: "r1",
      status: "pending",
      requestedAt: new Date().toISOString(),
    });
    expect(
      document.querySelector(".muse-analysis .ywe-spinner"),
    ).not.toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent(/Waiting for Muse/);
    expect(screen.getByRole("timer")).toHaveTextContent(/^00:0\d$/);
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Cancel request" }));
    });
    expect(store.cancelMuseAnalysis).toHaveBeenCalledWith("r1");

    await push({ id: "r1", status: "cancelled" });
    expect(screen.getByRole("status")).toHaveTextContent(/Request cancelled/);
    // A cancel sticks until the user starts over.
    expect(store.requestMuseAnalysis).not.toHaveBeenCalled();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    });
    expect(store.requestMuseAnalysis).toHaveBeenCalledTimes(1);
    await push({ id: "r1", status: "in-progress" });
    expect(screen.getByRole("status")).toHaveTextContent(/Muse is analyzing/);
    expect(
      screen.getByRole("button", { name: "Cancel request" }),
    ).toBeInTheDocument();
  });

  it("shows Muse's analysis when it lands", async () => {
    const push = renderModal();
    const done = {
      status: "done",
      summary: "Good spread",
      result: "ARV $250k\nOffer $150k",
      completedAt: "2026-12-20T10:00:00.000Z",
    };
    await push(done, done);
    expect(screen.getByText("Good spread")).toBeInTheDocument();
    expect(screen.getByText(/Offer \$150k/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Analyze again" })).toBeEnabled();
  });

  it("says when Muse couldn't analyze it", async () => {
    const push = renderModal();
    await push({ status: "failed", error: "No comps found." });
    expect(screen.getByRole("alert")).toHaveTextContent("No comps found.");
  });
});
