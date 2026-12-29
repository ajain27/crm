import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

const storeMocks = vi.hoisted(() => ({
  fetchAllHedgeFunds: vi.fn(),
  saveHedgeFund: vi.fn(),
  deleteHedgeFundById: vi.fn(),
  seedMissingHedgeFunds: vi.fn(),
}));

vi.mock("../../firebase/hedgeFundsStore", () => storeMocks);
vi.mock("../leads/dialer/PowerDialer", () => ({
  default: ({ queue, onClose }) => (
    <div data-testid="mock-power-dialer">
      <span>Dialing {queue.length}</span>
      <button type="button" onClick={onClose}>
        Close Dialer
      </button>
    </div>
  ),
}));

const { default: HedgeFunds } = await import("./HedgeFunds");
const { HEDGE_FUND_DIRECTORY } = await import("./hedgeFundDirectory");

describe("HedgeFunds", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    storeMocks.fetchAllHedgeFunds.mockResolvedValue([]);
    storeMocks.seedMissingHedgeFunds.mockResolvedValue(HEDGE_FUND_DIRECTORY);
    storeMocks.saveHedgeFund.mockImplementation(async (fund) => ({
      ...fund,
      id: fund.id || "hf_custom_1",
    }));
    storeMocks.deleteHedgeFundById.mockResolvedValue();
  });

  it("auto-seeds MI, GA, WA, OH hedge funds when collection is empty and renders state tabs", async () => {
    render(<HedgeFunds currentUser={{ id: "user-1" }} />);

    expect(
      screen.getByRole("button", { name: /^All States/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /^Michigan \(MI\)/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /^Georgia \(GA\)/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /^Washington \(WA\)/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /^Ohio \(OH\)/i }),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(storeMocks.seedMissingHedgeFunds).toHaveBeenCalled();
      expect(screen.getByText("GSH Group")).toBeInTheDocument();
    });
  });

  it("doesn't add the built-in list when the saved funds can't be loaded", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    storeMocks.fetchAllHedgeFunds.mockRejectedValue(new Error("offline"));
    render(<HedgeFunds currentUser={{ id: "user-1" }} />);
    expect(
      await screen.findByText(/Couldn't load the hedge funds/),
    ).toBeInTheDocument();
    expect(storeMocks.seedMissingHedgeFunds).not.toHaveBeenCalled();
    expect(screen.queryByText("GSH Group")).toBeNull();
    error.mockRestore();
  });

  it("filters by state tab and asset type", async () => {
    storeMocks.fetchAllHedgeFunds.mockResolvedValue(HEDGE_FUND_DIRECTORY);
    render(<HedgeFunds currentUser={{ id: "user-1" }} />);

    await screen.findByText("GSH Group");

    fireEvent.click(
      screen.getByRole("button", { name: /^Washington \(WA\)/i }),
    );
    expect(
      screen.getByText("Washington Capital Management (WaCap)"),
    ).toBeInTheDocument();
    expect(screen.queryByText("GSH Group")).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Filter by asset type"), {
      target: { value: "Land" },
    });
    expect(screen.getByText("Blueprint Capital")).toBeInTheDocument();
    expect(
      screen.queryByText("Horizon Realty Advisors"),
    ).not.toBeInTheDocument();
  });

  it("supports searching by phone digits, email, and name", async () => {
    storeMocks.fetchAllHedgeFunds.mockResolvedValue(HEDGE_FUND_DIRECTORY);
    render(<HedgeFunds currentUser={{ id: "user-1" }} />);

    await screen.findByText("GSH Group");

    const searchInput = screen.getByPlaceholderText(/Search name, contact/i);
    fireEvent.change(searchInput, { target: { value: "2688300" } });
    expect(screen.getByText("GSH Group")).toBeInTheDocument();
    expect(screen.queryByText("VineBrook Homes")).not.toBeInTheDocument();

    fireEvent.change(searchInput, { target: { value: "ir@nexpoint.com" } });
    expect(screen.getByText("VineBrook Homes")).toBeInTheDocument();
  });

  it("allows adding a new hedge fund via modal", async () => {
    storeMocks.fetchAllHedgeFunds.mockResolvedValue(HEDGE_FUND_DIRECTORY);
    render(<HedgeFunds currentUser={{ id: "user-1" }} />);

    await screen.findByText("GSH Group");

    fireEvent.click(screen.getByRole("button", { name: /Add Fund/i }));
    fireEvent.change(screen.getByPlaceholderText(/Invitation Homes/i), {
      target: { value: "Test Capital Fund" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Save Fund/i }));

    await waitFor(() => {
      expect(storeMocks.saveHedgeFund).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "Test Capital Fund",
        }),
      );
      expect(screen.getByText("Saved Test Capital Fund.")).toBeInTheDocument();
    });
  });

  it("opens PowerDialer from per-row Call button and header Power dial button", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    storeMocks.fetchAllHedgeFunds.mockResolvedValue(HEDGE_FUND_DIRECTORY);
    render(<HedgeFunds currentUser={{ id: "user-1" }} />);

    await screen.findByText("GSH Group");

    // Per-row Call button opens PowerDialer for that fund
    fireEvent.click(screen.getByRole("button", { name: "Call GSH Group" }));
    expect(screen.getByTestId("mock-power-dialer")).toBeInTheDocument();
    expect(screen.getByText("Dialing 1")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Close Dialer" }));

    // Header Power dial button dials all uncalled funds with phone numbers
    fireEvent.click(
      screen.getByRole("button", { name: /Power dial \(\d+\)/i }),
    );
    expect(screen.getByTestId("mock-power-dialer")).toBeInTheDocument();
    confirm.mockRestore();
  });
});
