import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import FindCompsTab, { toFindCompsResult } from "./FindCompsTab";

// Muse, answering a comps request at once with the next of `answers`: comps,
// or { error }. With none left it's still waiting.
const muse = vi.hoisted(() => ({ answers: [], onData: null, request: null }));
vi.mock("../../../../firebase/museAnalysisStore", () => ({
  requestMuseComps: (...args) => muse.request(...args),
  cancelMuseAnalysis: vi.fn(),
  subscribeMuseCheckIn: () => () => {},
  subscribeMuseComps: (_address, onData) => {
    muse.onData = onData;
    onData(null);
    return () => {};
  },
}));

// A form field, not the table header of the same name.
const FIELD = "input, textarea, select";

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const tab = {
  eyebrow: "Comparable Sales",
  title: "Find property comps",
  description: "Search for comparable sold properties.",
  prompts: ["Use sold comps within 0.5 miles", "Match bed/bath count"],
};

const MOCK_ADDRESS = "5500 Grand Lake Dr, San Antonio, TX 78244";
const CACHE_KEY = "findComps_cache_v5";

// Muse's comps, as the server saves them (api/_lib/museComps.js).
const mockApiResponse = {
  method: "muse",
  address: MOCK_ADDRESS,
  location: null,
  valueEstimates: { zestimate: 247500, redfinEstimate: null, average: 247500 },
  property: {
    propertyType: "Single Family",
    beds: 3,
    baths: 2,
    sqft: 1878,
    yearBuilt: 1973,
  },
  arvEstimate: 250000,
  rentEstimate: 1850,
  topComps: [
    {
      address: "5207 Pine Lake Dr, San Antonio, TX 78244",
      price: 289444,
      beds: 3,
      baths: 2,
      sqft: 1895,
      soldDate: "2026-07-14",
      distance: 0.21,
      yearBuilt: 1975,
      url: "https://www.zillow.com/homedetails/5207-Pine-Lake-Dr/2_zpid/",
      source: "Zillow",
      reason: "Nearly identical size, sold this summer",
    },
    {
      address: "6707 Lake Cliff St, San Antonio, TX 78244",
      price: 245000,
      beds: 3,
      baths: 2,
      sqft: 1820,
      soldDate: "2026-08-02",
      distance: 0.44,
      yearBuilt: 1970,
      url: null,
      source: "Realtor.com",
      reason: "Same bed/bath, slightly smaller",
    },
  ],
  summary: "ARV based on two recent 3/2 sales within half a mile.",
};

// The result as the tab saves it in localStorage.
const mockResult = toFindCompsResult(mockApiResponse, MOCK_ADDRESS);

// ─── Setup ────────────────────────────────────────────────────────────────────

beforeEach(() => {
  localStorage.clear();
  let id = 0;
  muse.answers = [];
  muse.request = vi.fn(async () => {
    const answer = muse.answers.shift();
    if (answer instanceof Error) throw answer;
    id += 1;
    const status = !answer ? "pending" : answer.error ? "failed" : "done";
    muse.onData({
      id: `r${id}`,
      status,
      error: answer?.error,
      comps: status === "done" ? answer : undefined,
      requestedAt: new Date().toISOString(),
      completedAt: new Date().toISOString(),
    });
  });
});

const museFinds = (data = mockApiResponse) => muse.answers.push(data);
const museFails = (error = "Address not found") => muse.answers.push({ error });

function setCache(entries) {
  localStorage.setItem(CACHE_KEY, JSON.stringify(entries));
}

// ─── Rendering ───────────────────────────────────────────────────────────────

describe("rendering", () => {
  it("renders hero eyebrow, title, and description from tab prop", () => {
    render(<FindCompsTab tab={tab} />);
    expect(screen.getByText("Comparable Sales")).toBeInTheDocument();
    expect(screen.getByText("Find property comps")).toBeInTheDocument();
    expect(
      screen.getByText("Search for comparable sold properties."),
    ).toBeInTheDocument();
  });

  it("renders all review prompt cards", () => {
    render(<FindCompsTab tab={tab} />);
    expect(
      screen.getByText("Use sold comps within 0.5 miles"),
    ).toBeInTheDocument();
    expect(screen.getByText("Match bed/bath count")).toBeInTheDocument();
  });

  it("renders address input and Find Comps button", () => {
    render(<FindCompsTab tab={tab} />);
    expect(screen.getByPlaceholderText(/e\.g\./i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Find Comps/i }),
    ).toBeInTheDocument();
  });

  it("does not show results section on initial render", () => {
    render(<FindCompsTab tab={tab} />);
    expect(screen.queryByText("Estimated ARV")).not.toBeInTheDocument();
    expect(screen.queryByText("Subject Property")).not.toBeInTheDocument();
  });

  it("does not show loader on initial render", () => {
    render(<FindCompsTab tab={tab} />);
    expect(
      screen.queryByText(/Fetching value estimate/i),
    ).not.toBeInTheDocument();
  });
});

// ─── Button state ─────────────────────────────────────────────────────────────

describe("Find Comps button", () => {
  it("is disabled when address input is empty", () => {
    render(<FindCompsTab tab={tab} />);
    expect(screen.getByRole("button", { name: /Find Comps/i })).toBeDisabled();
  });

  it("is enabled after typing an address", () => {
    render(<FindCompsTab tab={tab} />);
    fireEvent.change(screen.getByPlaceholderText(/e\.g\./i), {
      target: { value: MOCK_ADDRESS },
    });
    expect(
      screen.getByRole("button", { name: /Find Comps/i }),
    ).not.toBeDisabled();
  });

  it("is disabled again if address is cleared", () => {
    render(<FindCompsTab tab={tab} />);
    const input = screen.getByPlaceholderText(/e\.g\./i);
    fireEvent.change(input, { target: { value: MOCK_ADDRESS } });
    fireEvent.change(input, { target: { value: "" } });
    expect(screen.getByRole("button", { name: /Find Comps/i })).toBeDisabled();
  });
});

// ─── Loading state ────────────────────────────────────────────────────────────

describe("while Muse works", () => {
  it("shows the Run comps window, which can be closed", async () => {
    render(<FindCompsTab tab={tab} />);
    fireEvent.change(screen.getByPlaceholderText(/e\.g\./i), {
      target: { value: MOCK_ADDRESS },
    });
    fireEvent.click(screen.getByRole("button", { name: /Find Comps/i }));
    expect(await screen.findByText(/Waiting for Muse/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByText(/Waiting for Muse/)).toBeNull();
    expect(screen.getByRole("button", { name: /Find Comps/i })).toBeEnabled();
  });
});

// ─── Successful fetch ─────────────────────────────────────────────────────────

describe("successful fetch", () => {
  it("asks Muse for the entered address's comps", async () => {
    museFinds();
    render(<FindCompsTab tab={tab} />);
    fireEvent.change(screen.getByPlaceholderText(/e\.g\./i), {
      target: { value: MOCK_ADDRESS },
    });
    fireEvent.click(screen.getByRole("button", { name: /Find Comps/i }));

    await waitFor(() =>
      expect(screen.getByText("Estimated ARV")).toBeInTheDocument(),
    );

    expect(muse.request.mock.calls[0][0]).toBe(MOCK_ADDRESS);
    // The window closes once the comps are in.
    expect(document.querySelector(".run-comps-modal")).toBeNull();
  });

  it("displays the estimated ARV, rent estimate and online value estimate", async () => {
    museFinds();
    render(<FindCompsTab tab={tab} />);
    fireEvent.change(screen.getByPlaceholderText(/e\.g\./i), {
      target: { value: MOCK_ADDRESS },
    });
    fireEvent.click(screen.getByRole("button", { name: /Find Comps/i }));

    await waitFor(() =>
      expect(screen.getByText("Estimated ARV")).toBeInTheDocument(),
    );
    expect(screen.getByText("$250,000")).toBeInTheDocument();
    expect(screen.getByText("$1,850/mo")).toBeInTheDocument();
    expect(screen.getByText("$247,500")).toBeInTheDocument();
    expect(screen.queryByText("Low Estimate")).not.toBeInTheDocument();
    expect(
      screen.getByText(/ARV based on two recent 3\/2 sales/),
    ).toBeInTheDocument();
  });

  it("displays subject property details", async () => {
    museFinds();
    render(<FindCompsTab tab={tab} />);
    fireEvent.change(screen.getByPlaceholderText(/e\.g\./i), {
      target: { value: MOCK_ADDRESS },
    });
    fireEvent.click(screen.getByRole("button", { name: /Find Comps/i }));

    await waitFor(() =>
      expect(screen.getByText("Subject Property")).toBeInTheDocument(),
    );
    expect(screen.getByLabelText("Year Built")).toHaveValue(1973);
    expect(screen.getByLabelText("Sq Ft", { selector: FIELD })).toHaveValue(
      1878,
    );
    expect(screen.getByLabelText("Property type")).toHaveValue("Single Family");
    // One Street View button for the property.
    expect(
      screen.getAllByRole("button", { name: /^Street View$/ }),
    ).toHaveLength(1);
  });

  it("renders a row in the comparables table for each comparable", async () => {
    museFinds();
    render(<FindCompsTab tab={tab} />);
    fireEvent.change(screen.getByPlaceholderText(/e\.g\./i), {
      target: { value: MOCK_ADDRESS },
    });
    fireEvent.click(screen.getByRole("button", { name: /Find Comps/i }));

    await waitFor(() =>
      expect(screen.getByText(/Comparable Sales \(2\)/i)).toBeInTheDocument(),
    );
    expect(
      screen.getByText("5207 Pine Lake Dr, San Antonio, TX 78244"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("6707 Lake Cliff St, San Antonio, TX 78244"),
    ).toBeInTheDocument();
  });

  it("shows each comp's price, sale date and listing link", async () => {
    museFinds();
    render(<FindCompsTab tab={tab} />);
    fireEvent.change(screen.getByPlaceholderText(/e\.g\./i), {
      target: { value: MOCK_ADDRESS },
    });
    fireEvent.click(screen.getByRole("button", { name: /Find Comps/i }));

    await waitFor(() =>
      expect(screen.getByText("$289,444")).toBeInTheDocument(),
    );
    expect(screen.getByText("Sold 2026-07-14")).toBeInTheDocument();
    expect(screen.getByText("0.21 mi")).toBeInTheDocument();
    expect(screen.getByText("1975")).toBeInTheDocument();
    expect(
      screen.getByRole("link", {
        name: "5207 Pine Lake Dr, San Antonio, TX 78244",
      }),
    ).toHaveAttribute("href", mockApiResponse.topComps[0].url);
    // No listing link → plain text.
    expect(
      screen.getByText("6707 Lake Cliff St, San Antonio, TX 78244").tagName,
    ).toBe("TD");
  });

  it("shows View property links only once an address is entered", () => {
    render(<FindCompsTab tab={tab} />);
    expect(screen.queryByText(/Propwire/)).not.toBeInTheDocument();
    expect(screen.queryByText("View property:")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Open this property in Zillow" }),
    ).toBeNull();
    fireEvent.change(screen.getByPlaceholderText(/e\.g\./i), {
      target: { value: MOCK_ADDRESS },
    });
    expect(
      screen.getByRole("link", { name: "Open this property in Zillow" }),
    ).toHaveAttribute(
      "href",
      "https://www.zillow.com/homes/5500-Grand-Lake-Dr-San-Antonio-TX-78244_rb/",
    );
    expect(
      screen.getByRole("button", { name: /Street View/ }),
    ).toBeInTheDocument();
  });

  it("triggers search on Enter key press", async () => {
    museFinds();
    render(<FindCompsTab tab={tab} />);
    fireEvent.change(screen.getByPlaceholderText(/e\.g\./i), {
      target: { value: MOCK_ADDRESS },
    });
    fireEvent.keyDown(screen.getByPlaceholderText(/e\.g\./i), { key: "Enter" });

    await waitFor(() =>
      expect(screen.getByText("Estimated ARV")).toBeInTheDocument(),
    );
    expect(muse.request).toHaveBeenCalledTimes(1);
  });
});

// ─── Error handling ───────────────────────────────────────────────────────────

describe("error handling", () => {
  it("shows why Muse couldn't find comps", async () => {
    museFails("Invalid address format");
    render(<FindCompsTab tab={tab} />);
    fireEvent.change(screen.getByPlaceholderText(/e\.g\./i), {
      target: { value: MOCK_ADDRESS },
    });
    fireEvent.click(screen.getByRole("button", { name: /Find Comps/i }));

    await waitFor(() =>
      expect(screen.getByText("Invalid address format")).toBeInTheDocument(),
    );
  });

  it("says when the request couldn't be sent", async () => {
    muse.answers.push(new Error("Network error"));
    render(<FindCompsTab tab={tab} />);
    fireEvent.change(screen.getByPlaceholderText(/e\.g\./i), {
      target: { value: MOCK_ADDRESS },
    });
    fireEvent.click(screen.getByRole("button", { name: /Find Comps/i }));

    await waitFor(() =>
      expect(
        screen.getByText("Couldn't send the request to Muse."),
      ).toBeInTheDocument(),
    );
  });

  it("does not show results when an error occurs", async () => {
    museFails();
    render(<FindCompsTab tab={tab} />);
    fireEvent.change(screen.getByPlaceholderText(/e\.g\./i), {
      target: { value: MOCK_ADDRESS },
    });
    fireEvent.click(screen.getByRole("button", { name: /Find Comps/i }));

    await waitFor(() =>
      expect(screen.getByText("Address not found")).toBeInTheDocument(),
    );
    expect(screen.queryByText("Estimated ARV")).not.toBeInTheDocument();
  });
});

// ─── New search / reset ───────────────────────────────────────────────────────

describe("new search reset", () => {
  it("clicking ← New search hides results and clears the input", async () => {
    museFinds();
    render(<FindCompsTab tab={tab} />);
    fireEvent.change(screen.getByPlaceholderText(/e\.g\./i), {
      target: { value: MOCK_ADDRESS },
    });
    fireEvent.click(screen.getByRole("button", { name: /Find Comps/i }));

    await waitFor(() =>
      expect(screen.getByText("Estimated ARV")).toBeInTheDocument(),
    );

    fireEvent.click(screen.getByText(/← New search/i));

    expect(screen.queryByText("Estimated ARV")).not.toBeInTheDocument();
    expect(screen.getByPlaceholderText(/e\.g\./i)).toHaveValue("");
  });

  it("Find Comps button is disabled after reset", async () => {
    museFinds();
    render(<FindCompsTab tab={tab} />);
    fireEvent.change(screen.getByPlaceholderText(/e\.g\./i), {
      target: { value: MOCK_ADDRESS },
    });
    fireEvent.click(screen.getByRole("button", { name: /Find Comps/i }));

    await waitFor(() =>
      expect(screen.getByText("Estimated ARV")).toBeInTheDocument(),
    );

    fireEvent.click(screen.getByText(/← New search/i));
    expect(screen.getByRole("button", { name: /Find Comps/i })).toBeDisabled();
  });
});

// ─── Cache — localStorage ─────────────────────────────────────────────────────

describe("localStorage cache", () => {
  it("saves result to localStorage after a successful fetch", async () => {
    museFinds();
    render(<FindCompsTab tab={tab} />);
    fireEvent.change(screen.getByPlaceholderText(/e\.g\./i), {
      target: { value: MOCK_ADDRESS },
    });
    fireEvent.click(screen.getByRole("button", { name: /Find Comps/i }));

    await waitFor(() =>
      expect(screen.getByText("Estimated ARV")).toBeInTheDocument(),
    );

    const stored = JSON.parse(localStorage.getItem(CACHE_KEY));
    expect(stored).toHaveLength(1);
    expect(stored[0].address).toBe(MOCK_ADDRESS);
    expect(stored[0].result.price).toBe(250000);
  });

  it("serves cached result without calling fetch on repeat search", async () => {
    setCache([
      {
        address: MOCK_ADDRESS,
        result: mockResult,
        searchedAt: new Date().toISOString(),
      },
    ]);
    render(<FindCompsTab tab={tab} />);
    fireEvent.change(screen.getByPlaceholderText(/e\.g\./i), {
      target: { value: MOCK_ADDRESS },
    });
    fireEvent.click(screen.getByRole("button", { name: /Find Comps/i }));

    await waitFor(() =>
      expect(screen.getByText("Estimated ARV")).toBeInTheDocument(),
    );
    expect(muse.request).not.toHaveBeenCalled();
  });

  it("cache lookup is case-insensitive", async () => {
    setCache([
      {
        address: MOCK_ADDRESS,
        result: mockResult,
        searchedAt: new Date().toISOString(),
      },
    ]);
    render(<FindCompsTab tab={tab} />);
    fireEvent.change(screen.getByPlaceholderText(/e\.g\./i), {
      target: { value: MOCK_ADDRESS.toLowerCase() },
    });
    fireEvent.click(screen.getByRole("button", { name: /Find Comps/i }));

    await waitFor(() =>
      expect(screen.getByText("Estimated ARV")).toBeInTheDocument(),
    );
    expect(muse.request).not.toHaveBeenCalled();
  });

  it("caps cache at 100 entries, dropping the oldest", async () => {
    const existing = Array.from({ length: 100 }, (_, i) => ({
      address: `${i} Old St`,
      result: { price: 100000 + i * 1000 },
      searchedAt: new Date().toISOString(),
    }));
    setCache(existing);

    museFinds();
    render(<FindCompsTab tab={tab} />);
    fireEvent.change(screen.getByPlaceholderText(/e\.g\./i), {
      target: { value: MOCK_ADDRESS },
    });
    fireEvent.click(screen.getByRole("button", { name: /Find Comps/i }));

    await waitFor(() =>
      expect(screen.getByText("Estimated ARV")).toBeInTheDocument(),
    );

    const stored = JSON.parse(localStorage.getItem(CACHE_KEY));
    expect(stored).toHaveLength(100);
    expect(stored[0].address).toBe(MOCK_ADDRESS);
    expect(stored.find((e) => e.address === "99 Old St")).toBeUndefined();
  });

  it("bumps an existing cache entry to the top when searched again", async () => {
    setCache([
      {
        address: "111 Other St",
        result: { price: 180000 },
        searchedAt: new Date().toISOString(),
      },
      {
        address: MOCK_ADDRESS,
        result: mockResult,
        searchedAt: new Date().toISOString(),
      },
    ]);
    render(<FindCompsTab tab={tab} />);
    fireEvent.change(screen.getByPlaceholderText(/e\.g\./i), {
      target: { value: MOCK_ADDRESS },
    });
    fireEvent.click(screen.getByRole("button", { name: /Find Comps/i }));

    await waitFor(() =>
      expect(screen.getByText("Estimated ARV")).toBeInTheDocument(),
    );

    const stored = JSON.parse(localStorage.getItem(CACHE_KEY));
    expect(stored[0].address).toBe(MOCK_ADDRESS);
    expect(stored).toHaveLength(2); // no duplicate
  });
});

// ─── Auto-search from cache on typing ─────────────────────────────────────────

describe("auto-search from cache on typing", () => {
  it("shows suggestions from cache as user types a partial address", () => {
    setCache([
      {
        address: MOCK_ADDRESS,
        result: mockResult,
        searchedAt: new Date().toISOString(),
      },
    ]);
    render(<FindCompsTab tab={tab} />);
    // Type only the first word of the address
    fireEvent.change(screen.getByPlaceholderText(/e\.g\./i), {
      target: { value: MOCK_ADDRESS.split(" ")[0] },
    });

    expect(screen.getByText(MOCK_ADDRESS)).toBeInTheDocument();
    expect(muse.request).not.toHaveBeenCalled();
  });

  it("selecting a suggestion loads cached result without an API call", async () => {
    setCache([
      {
        address: MOCK_ADDRESS,
        result: mockResult,
        searchedAt: new Date().toISOString(),
      },
    ]);
    render(<FindCompsTab tab={tab} />);
    fireEvent.change(screen.getByPlaceholderText(/e\.g\./i), {
      target: { value: MOCK_ADDRESS.split(" ")[0] },
    });

    fireEvent.mouseDown(screen.getByText(MOCK_ADDRESS));

    await waitFor(() =>
      expect(screen.getByText("Estimated ARV")).toBeInTheDocument(),
    );
    expect(muse.request).not.toHaveBeenCalled();
  });

  it("disables Find Comps button after a suggestion is selected", async () => {
    setCache([
      {
        address: MOCK_ADDRESS,
        result: mockResult,
        searchedAt: new Date().toISOString(),
      },
    ]);
    render(<FindCompsTab tab={tab} />);
    fireEvent.change(screen.getByPlaceholderText(/e\.g\./i), {
      target: { value: MOCK_ADDRESS.split(" ")[0] },
    });
    fireEvent.mouseDown(screen.getByText(MOCK_ADDRESS));

    await waitFor(() =>
      expect(screen.getByText("Estimated ARV")).toBeInTheDocument(),
    );
    expect(screen.getByRole("button", { name: /Find Comps/i })).toBeDisabled();
  });

  it("enables Find Comps button when address is not in cache", () => {
    render(<FindCompsTab tab={tab} />);
    fireEvent.change(screen.getByPlaceholderText(/e\.g\./i), {
      target: { value: "999 Unknown St, Nowhere, TX 00000" },
    });

    expect(
      screen.getByRole("button", { name: /Find Comps/i }),
    ).not.toBeDisabled();
  });

  it("clears results when address is cleared", async () => {
    setCache([
      {
        address: MOCK_ADDRESS,
        result: mockResult,
        searchedAt: new Date().toISOString(),
      },
    ]);
    render(<FindCompsTab tab={tab} />);
    // Select via suggestion
    fireEvent.change(screen.getByPlaceholderText(/e\.g\./i), {
      target: { value: MOCK_ADDRESS.split(" ")[0] },
    });
    fireEvent.mouseDown(screen.getByText(MOCK_ADDRESS));
    await waitFor(() =>
      expect(screen.getByText("Estimated ARV")).toBeInTheDocument(),
    );

    fireEvent.change(screen.getByPlaceholderText(/e\.g\./i), {
      target: { value: "" },
    });
    expect(screen.queryByText("Estimated ARV")).not.toBeInTheDocument();
  });
});

describe("adjusting the subject property", () => {
  async function search() {
    museFinds();
    render(<FindCompsTab tab={tab} />);
    fireEvent.change(screen.getByPlaceholderText(/e\.g\./i), {
      target: { value: MOCK_ADDRESS },
    });
    fireEvent.click(screen.getByRole("button", { name: /Find Comps/i }));
    await waitFor(() =>
      expect(screen.getByText("Estimated ARV")).toBeInTheDocument(),
    );
  }

  it("asks Muse again with the corrected values, and keeps them", async () => {
    await search();
    museFinds({
      ...mockApiResponse,
      topComps: [mockApiResponse.topComps[1]],
      arvEstimate: 245000,
    });
    fireEvent.change(screen.getByLabelText("Baths", { selector: FIELD }), {
      target: { value: "2.5" },
    });
    const rerun = screen.getByRole("button", { name: /Re-run comps/ });
    await waitFor(() => expect(rerun).toBeEnabled());
    fireEvent.click(rerun);
    await waitFor(() =>
      expect(screen.getByText(/Comparable Sales \(1\)/)).toBeInTheDocument(),
    );
    expect(muse.request).toHaveBeenCalledTimes(2);
    expect(muse.request.mock.calls[1]).toEqual([
      MOCK_ADDRESS,
      expect.objectContaining({
        beds: 3,
        baths: 2.5,
        sqft: 1878,
        yearBuilt: 1973,
        propertyType: "Single Family",
      }),
    ]);
    expect(screen.getByLabelText("Baths", { selector: FIELD })).toHaveValue(
      2.5,
    );
  });

  it("keeps the results when the re-run fails", async () => {
    await search();
    museFails("No sales found");
    fireEvent.change(screen.getByLabelText("Beds", { selector: FIELD }), {
      target: { value: "4" },
    });
    const rerun = screen.getByRole("button", { name: /Re-run comps/ });
    await waitFor(() => expect(rerun).toBeEnabled());
    fireEvent.click(rerun);
    expect(await screen.findByText("No sales found")).toBeInTheDocument();
    expect(screen.getByText("Estimated ARV")).toBeInTheDocument();
  });

  it("shows the property's sales, taxes and price history from the comps run", async () => {
    museFinds({
      ...mockApiResponse,
      history: {
        timeline: [
          {
            date: "2022-09-16",
            kind: "sold",
            event: "Sold",
            price: 116000,
            sources: ["Redfin", "Realtor.com"],
          },
          {
            date: "2022-04-29",
            kind: "listed",
            event: "Listed for sale",
            price: 145000,
            sources: ["Redfin"],
          },
        ],
        sales: [
          { date: "2022-09-16", price: 116000, heldYears: null, change: null },
        ],
        taxes: [{ year: 2025, tax: 5273, assessedValue: 57610 }],
      },
    });
    render(<FindCompsTab tab={tab} />);
    fireEvent.change(screen.getByPlaceholderText(/e\.g\./i), {
      target: { value: MOCK_ADDRESS },
    });
    fireEvent.click(screen.getByRole("button", { name: /Find Comps/i }));
    expect(await screen.findByText("Sales (1)")).toBeInTheDocument();
    expect(screen.getByText("Price History (2)")).toBeInTheDocument();
    expect(screen.getByText("Listed for sale")).toBeInTheDocument();
    expect(screen.getByText("$5,273")).toBeInTheDocument();
  });
});
