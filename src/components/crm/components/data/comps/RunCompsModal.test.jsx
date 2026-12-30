import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import RunCompsModal from "./RunCompsModal";
import {
  compsResultToSave,
  leadComps,
} from "../../../../leads/comps/leadComps";
import { compsToText } from "../../../../leads/comps/compsCopy";

const store = vi.hoisted(() => ({
  listener: null,
  checkIn: null,
  requestMuseComps: vi.fn(async () => {}),
  cancelMuseAnalysis: vi.fn(async () => {}),
}));
vi.mock("../../../../../firebase/museAnalysisStore", () => ({
  requestMuseComps: store.requestMuseComps,
  cancelMuseAnalysis: store.cancelMuseAnalysis,
  subscribeMuseCheckIn: (onData) => {
    onData(store.checkIn);
    return () => {};
  },
  subscribeMuseComps: (_address, onData) => {
    store.listener = onData;
    return () => {};
  },
}));

const ADDRESS = "2212 TX-361 Unit 112, Port Aransas, TX 78373";
const comps = {
  method: "muse",
  address: ADDRESS,
  arvEstimate: 385000,
  rentEstimate: null,
  summary: "Actives are the ceiling.",
  property: { beds: 3, baths: 2, sqft: 1272 },
  topComps: [
    {
      address: "2212 TX-361 Unit 303",
      status: "active",
      statusDate: "2026-12-02",
      soldDate: null,
      price: 368000,
      beds: 3,
      baths: 3,
      sqft: 1263,
      distance: 0,
      reason: "Same complex",
      url: "https://www.zillow.com/303",
      source: "Zillow",
    },
  ],
};
const done = (id = "r1") => ({
  id,
  status: "done",
  comps,
  completedAt: new Date().toISOString(),
});
const send = (latest, err) =>
  act(async () => store.listener(latest, null, err));

function open(props = {}) {
  const onSaveNote = vi.fn(async () => {});
  const onClose = vi.fn();
  render(
    <RunCompsModal
      address={ADDRESS}
      onSaveNote={onSaveNote}
      onClose={onClose}
      {...props}
    />,
  );
  return { onSaveNote, onClose };
}

describe("RunCompsModal", () => {
  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("asks Muse on opening, then shows and saves its comps once", async () => {
    const { onSaveNote } = open({ lotSize: "0.1 ac" });
    await send(null);
    expect(store.requestMuseComps).toHaveBeenCalledExactlyOnceWith(ADDRESS, {
      lotSize: "0.1 ac",
    });
    await send({ id: "r1", status: "pending" });
    expect(screen.getByText(/Waiting for Muse/)).toBeInTheDocument();
    await send(done());
    await send(done());
    expect(screen.getByText("$385,000")).toBeInTheDocument();
    expect(
      screen.getByText(/active listing since 2026-12-02/),
    ).toBeInTheDocument();
    expect(onSaveNote).toHaveBeenCalledTimes(1);
    const [note, result] = onSaveNote.mock.calls[0];
    expect(note).toContain("Comps found by Muse.");

    // Saved, it reads as a listing everywhere, not as a sale.
    const saved = compsResultToSave(result);
    expect(saved.museRequestId).toBe("r1");
    const text = compsToText(leadComps({ compsResult: saved }), {});
    expect(text).toContain("- Status: Active listing\n- List Price: $368,000");
    expect(text).toContain("- Comp Notes: Same complex");
    expect(text).not.toContain("Sold Price");
    // So does the note on its own, as older records have it.
    expect(leadComps({ notes: note }).comps[0]).toMatchObject({
      status: "active",
      statusDate: "2026-12-02",
    });
  });

  it("picks up an answer that landed while closed, but not a saved one", async () => {
    const first = open();
    await send(done());
    expect(first.onSaveNote).toHaveBeenCalled();
    expect(store.requestMuseComps).not.toHaveBeenCalled();
    cleanup();

    const second = open({ savedRequestId: "r1" });
    await send(done());
    expect(store.requestMuseComps).toHaveBeenCalledTimes(1);
    // The old answer coming round again isn't the new one.
    await send(done());
    expect(second.onSaveNote).not.toHaveBeenCalled();
    await send(done("r2"));
    expect(second.onSaveNote).toHaveBeenCalledTimes(1);
  });

  it("says when Muse last checked in, and when it has gone quiet", async () => {
    const minutesAgo = (n) => new Date(Date.now() - n * 60000).toISOString();
    const waiting = { id: "r1", status: "pending", requestedAt: minutesAgo(3) };
    store.checkIn = minutesAgo(4);
    open();
    await send(waiting);
    expect(screen.getByRole("timer")).toHaveTextContent(/^03:0\d$/);
    expect(
      screen.getByText("Muse last checked in 4 minutes ago."),
    ).toBeInTheDocument();
    cleanup();

    store.checkIn = minutesAgo(125);
    open();
    await send(waiting);
    expect(
      screen.getByText(
        /checked in 2 hours ago\. Its schedule may have stopped/,
      ),
    ).toBeInTheDocument();
  });

  it("runs a stopwatch while Muse looks, then says how long it took", async () => {
    vi.useFakeTimers();
    try {
      const requestedAt = new Date().toISOString();
      open();
      await send({ id: "r1", status: "in-progress", requestedAt });
      expect(screen.getByRole("timer")).toHaveTextContent("00:00");
      await act(async () => vi.advanceTimersByTime(65 * 1000));
      expect(screen.getByRole("timer")).toHaveTextContent("01:05");
      await act(async () => vi.advanceTimersByTime(3600 * 1000));
      expect(screen.getByRole("timer")).toHaveTextContent("1:01:05");
      await send({ ...done(), requestedAt });
      expect(screen.queryByRole("timer")).not.toBeInTheDocument();
      expect(
        screen.getByText(/found by Muse in 1h 01m 05s/),
      ).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("shows why Muse's answer was sent back", async () => {
    open();
    await send({
      id: "r1",
      status: "in-progress",
      refused: { error: "Send sold comps", at: new Date().toISOString() },
    });
    expect(screen.getByText(/to fix: Send sold comps/)).toBeInTheDocument();
  });

  it("shows a failure and can ask again", async () => {
    open();
    await send(null);
    await send({ id: "r1", status: "failed", error: "No listings found" });
    expect(screen.getByText("No listings found")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Ask Muse again"));
    await waitFor(() =>
      expect(store.requestMuseComps).toHaveBeenCalledTimes(2),
    );
    expect(screen.queryByText("No listings found")).toBeNull();
  });

  it("cancels a waiting request", async () => {
    const { onClose } = open();
    await send({ id: "r1", status: "in-progress" });
    fireEvent.click(screen.getByText("Cancel request"));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(store.cancelMuseAnalysis).toHaveBeenCalledWith("r1");
  });

  it("shows a vacant lot's value and what it comes from", async () => {
    const onApply = vi.fn();
    const { onSaveNote } = open({ onApply, facts: { propertyType: "Land" } });
    // An answer from before the type was Land isn't reused.
    await send(done("old"));
    expect(store.requestMuseComps).toHaveBeenCalledTimes(1);
    const lot = { newBuildAverage: 400000, newBuildCount: 3, share: 0.1 };
    await send({ ...done(), comps: { ...comps, arvEstimate: 40000, lot } });
    expect(
      screen.getByText("Lot value (10% of new builds)"),
    ).toBeInTheDocument();
    expect(screen.getByText("$400,000")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Use lot value"));
    expect(onApply).toHaveBeenCalledWith(
      expect.objectContaining({ arv: 40000, isLot: true }),
    );
    const saved = compsResultToSave(onSaveNote.mock.calls[0][1]);
    expect(
      compsToText(leadComps({ compsResult: saved }), { arv: "$400,000" }),
    ).toContain(
      "- Average New-Build Sold Price: $400,000\n- Lot Value (10%): $40,000",
    );
  });
});
