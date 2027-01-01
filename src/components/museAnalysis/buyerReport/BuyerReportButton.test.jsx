import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import BuyerReportButton, { buyerReportAddress } from "./BuyerReportButton";

const store = vi.hoisted(() => ({
  listener: null,
  request: vi.fn().mockResolvedValue({ id: "b1" }),
}));
vi.mock("../../../firebase/buyerReportStore", () => ({
  requestBuyerReport: store.request,
  subscribeBuyerReport: (address, onData) => {
    store.listener = onData;
    return () => {};
  },
}));
vi.mock("../../../services/listingPhotoService", () => ({
  requestListingPhoto: vi.fn().mockResolvedValue(null),
}));

const deal = {
  id: "d1",
  address: "9534 Littlefield St",
  city: "Detroit",
  state: "MI",
  zipCode: "48227",
  contractPrice: "41,234",
  sellerFirstName: "Marjorie",
  notes: "Caller says roof leaks",
};
const report = {
  arv: 200000,
  lot: null,
  rent: 1600,
  summary: "Renovated sales nearby.",
  property: { beds: 3 },
  comps: [
    {
      address: "9500 Littlefield St, Detroit, MI",
      status: "sold",
      price: 199000,
      soldDate: "2026-10-01",
      sqft: 1500,
      url: "https://www.redfin.com/home/1",
    },
  ],
  headline: "Room to add value",
  overview: "A solid two-family.",
  repairs: { total: 50000, items: [] },
  buyRange: { low: 60000, high: 80000 },
  holdMonths: 6,
  monthlyCosts: 300,
  hardMoney: { ratePercent: 12, points: 2, ltcPercent: 90 },
  highlights: ["Steady demand"],
  risks: ["Verify the roof"],
};
const done = { id: "b1", status: "done", buyerReport: report };
const push = (...args) => act(async () => store.listener(...args));
const pages = () => document.querySelector(".br-preview").textContent;

describe("the end-buyer report", () => {
  beforeEach(() => {
    store.request.mockClear();
    localStorage.clear();
  });

  it("is asked for with the address alone", async () => {
    expect(buyerReportAddress(deal)).toBe(
      "9534 Littlefield St, Detroit, MI 48227",
    );
    render(<BuyerReportButton record={deal} userId="u1" />);
    await push(null, null);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Make buyer PDF" }));
    });
    expect(store.request.mock.calls).toEqual([
      ["9534 Littlefield St, Detroit, MI 48227", "u1"],
    ]);
    await push({ status: "pending" }, null);
    expect(
      screen.getByRole("button", { name: /Making buyer PDF/ }),
    ).toBeDisabled();
    await push({ status: "failed", error: "No sales found." }, null);
    expect(screen.getByRole("alert")).toHaveTextContent("No sales found.");
  });

  it("shows the range, the profit and the comps, and nothing from the CRM", async () => {
    render(<BuyerReportButton record={deal} userId="u1" />);
    await push(done, done);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Buyer PDF" }));
    });
    expect(pages()).toContain("$60,000 – $80,000");
    expect(pages()).toContain("$40,800 – $62,700");
    expect(pages()).toContain("9500 Littlefield St");
    expect(pages()).toContain("Oct 1, 2026");
    expect(pages()).not.toMatch(/41,234|Marjorie|leaks|assign|wholesal/i);
  });

  it("works the profit out again for another range, and refuses one that loses", async () => {
    render(<BuyerReportButton record={deal} userId="u1" />);
    await push(done, done);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Buyer PDF" }));
    });
    const high = screen.getByLabelText("up to");
    fireEvent.change(high, { target: { value: "70000" } });
    expect(pages()).toContain("$60,000 – $70,000");
    fireEvent.change(high, { target: { value: "190000" } });
    expect(screen.getByRole("alert")).toHaveTextContent(/wouldn't make/);
    expect(screen.getByRole("button", { name: "Download PDF" })).toBeDisabled();
  });

  const openReport = async (buyerReport, bestNumber) => {
    const analysis = { verdict: { bestNumber } };
    render(<BuyerReportButton record={deal} userId="u1" analysis={analysis} />);
    const doc = { ...done, buyerReport };
    await push(doc, doc);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Buyer PDF" }));
    });
  };

  it("warns, outside the report, when the range leaves no room for a fee", async () => {
    await openReport(report, "$75K-$85K");
    expect(screen.getByText(/enough room for your fee/)).toHaveTextContent(
      /\$75K-\$85K.*at most \$80,000/,
    );
    expect(document.querySelector(".br-print").textContent).not.toMatch(
      /75K|your fee/,
    );
    fireEvent.change(screen.getByLabelText("up to"), {
      target: { value: "95000" },
    });
    expect(screen.queryByText(/enough room for your fee/)).toBeNull();
  });

  it("takes the user's own fee, off the buyer's top price, and keeps it out of the report", async () => {
    await openReport(report, "$70K-$75K");
    expect(screen.queryByText(/enough room for your fee/)).toBeNull();
    const fee = screen.getByLabelText(/Your fee/);
    fireEvent.change(fee, { target: { value: "3500" } });
    expect(screen.getByText(/contract at \$76,500 or less/)).toBeVisible();
    expect(screen.queryByText(/enough room for your fee/)).toBeNull();
    fireEvent.change(fee, { target: { value: "8000" } });
    expect(screen.getByText(/enough room for your fee/)).toBeVisible();
    expect(document.querySelector(".br-print").textContent).not.toMatch(
      /8,000 |72,000|your fee/i,
    );
  });

  it("shows a rental's income and return instead of a resale profit", async () => {
    await openReport(
      {
        ...report,
        strategy: "rental",
        operatingCosts: 600,
        buyRange: { low: 60000, high: 70000 },
      },
      "$50K",
    );
    expect(pages()).toContain("Projected yearly income$12,000");
    expect(pages()).toContain("Yearly return on total put in");
    expect(pages()).not.toMatch(/Reselling|net profit/i);
    expect(screen.queryByText(/enough room for your fee/)).toBeNull();
  });
});
