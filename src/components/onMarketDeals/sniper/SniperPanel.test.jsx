import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const storeMocks = vi.hoisted(() => ({
  fetchSniperConfig: vi.fn(),
  saveSniperConfig: vi.fn(),
  subscribeToSniperQueue: vi.fn(),
  upsertSniperQueueItem: vi.fn(),
  updateSniperQueueItem: vi.fn(),
}));
const smsMocks = vi.hoisted(() => ({
  requestSendSms: vi.fn(),
}));
const listingMocks = vi.hoisted(() => ({
  requestMarketListings: vi.fn(),
  requestListingDetails: vi.fn(),
}));

vi.mock("../../../firebase/sniperStore", () => storeMocks);
vi.mock("../../../services/smsService", () => smsMocks);
vi.mock("../../../services/marketListingsService", () => listingMocks);
vi.mock("../../sms/SmsChatDrawer", () => ({
  default: () => null,
}));

const { default: SniperPanel } = await import("./SniperPanel");

describe("SniperPanel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    storeMocks.fetchSniperConfig.mockResolvedValue({
      states: ["MI", "GA", "OH"],
      minDom: 90,
      minScore: 70,
      dailyCap: 10,
      mode: "review",
      propertyType: "SINGLE_FAMILY",
    });
    storeMocks.subscribeToSniperQueue.mockImplementation((_uid, onData) => {
      onData([
        {
          id: "u1_z1",
          listingId: "z1",
          address: "123 Oak St, Detroit, MI 48201",
          street: "123 Oak St",
          price: 85000,
          daysOnMarket: 145,
          agentName: "Jane Doe",
          agentPhone: "313-555-0199",
          score: 88,
          reasons: ["145 DOM (+30)", "as-is (+12)"],
          rejects: [],
          message: "Hi Jane, is 123 Oak St still open to a cash offer?",
          status: "pending_review",
        },
      ]);
      return () => {};
    });
    smsMocks.requestSendSms.mockResolvedValue({ message: { id: "m1" } });
    storeMocks.updateSniperQueueItem.mockResolvedValue();
  });

  it("renders review queue without WA and sends approved SMS", async () => {
    render(<SniperPanel currentUser={{ id: "u1", firstName: "Alex" }} />);

    expect(
      screen.getByText("123 Oak St, Detroit, MI 48201"),
    ).toBeInTheDocument();
    expect(screen.getByText("88/100")).toBeInTheDocument();
    expect(screen.getByText(/WA excluded/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^WA$/i })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Approve & Send/i }));
    await waitFor(() => {
      expect(smsMocks.requestSendSms).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: "u1",
          to: "313-555-0199",
          recordType: "sniper",
        }),
      );
      expect(storeMocks.updateSniperQueueItem).toHaveBeenCalledWith(
        "u1_z1",
        expect.objectContaining({ status: "sent" }),
      );
    });
  });

  it("lets the user cancel a running sniper scan", async () => {
    let resolveSearch;
    listingMocks.requestMarketListings.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveSearch = resolve;
        }),
    );

    render(<SniperPanel currentUser={{ id: "u1", firstName: "Alex" }} />);
    fireEvent.click(screen.getByRole("button", { name: /Run Sniper/i }));

    const cancelBtn = await screen.findByRole("button", { name: /Cancel/i });
    fireEvent.click(cancelBtn);
    expect(screen.getByText(/Cancelling sniper scan/i)).toBeInTheDocument();

    resolveSearch({ listings: [] });
    await waitFor(() => {
      expect(screen.getByText(/Sniper cancelled/i)).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: /Run Sniper/i }),
      ).toBeInTheDocument();
    });
  });
});
