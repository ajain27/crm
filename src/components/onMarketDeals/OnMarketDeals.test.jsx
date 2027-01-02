import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  render,
  screen,
  fireEvent,
  act,
  within,
  cleanup,
} from "@testing-library/react";
import OnMarketDeals from "./OnMarketDeals";
import {
  requestListingDetails,
  requestImportedListingDetails,
  requestMarketListings,
} from "../../services/marketListingsService";

// The city box's Google autocomplete: the test picks a city by calling the
// hook's onSelect.
const pickCity = vi.hoisted(() => ({ current: null }));
vi.mock("../../hooks/useAddressAutocomplete", () => ({
  useAddressAutocomplete: (ref, onSelect) => {
    pickCity.current = onSelect;
  },
}));
const muse = vi.hoisted(() => ({
  request: vi.fn().mockResolvedValue({ id: "r1" }),
  latest: null,
  requestComps: vi.fn().mockResolvedValue({ id: "c1" }),
  onComps: null,
}));
vi.mock("../../firebase/buyerReportStore", () => ({
  requestBuyerReport: vi.fn().mockResolvedValue({ id: "b1" }),
  subscribeBuyerReport: () => () => {},
}));
vi.mock("../../firebase/museAnalysisStore", () => ({
  requestMuseAnalysis: muse.request,
  requestMuseComps: muse.requestComps,
  subscribeMuseComps: (address, onData) => {
    muse.onComps = onData;
    onData(null);
    return () => {};
  },
  cancelWaitingMuseRequests: vi.fn(),
  subscribeMuseCheckIn: () => () => {},
  subscribeLatestMuseAnalysis: (id, onData) => {
    onData(muse.latest, muse.latest);
    return () => {};
  },
}));
const dial = vi.hoisted(() => vi.fn());
vi.mock("../leads/dialer/dialContext", async (importOriginal) => ({
  ...(await importOriginal()),
  useDial: () => dial,
}));
// The account's saved comps: saving one shows it, as Firestore's listener does.
const account = vi.hoisted(() => ({ comps: {}, listener: null, save: null }));
vi.mock("../../firebase/listingCompsStore", () => ({
  subscribeListingComps: (userId, onData) => {
    account.listener = onData;
    if (userId) onData(account.comps);
    return () => {};
  },
  saveListingComps: (...args) => account.save(...args),
}));
// The account's notes on homes, and the people called through the dialer.
const notebook = vi.hoisted(() => ({ notes: {}, listener: null, calls: [] }));
vi.mock("../../firebase/listingNotesStore", () => ({
  subscribeListingNotes: (userId, onData) => {
    notebook.listener = onData;
    onData(notebook.notes);
    return () => {};
  },
  saveListingNotes: vi.fn(async (userId, id, address, patch) => {
    notebook.notes = {
      ...notebook.notes,
      [id]: { ...notebook.notes[id], ...patch },
    };
    notebook.listener(notebook.notes);
  }),
}));
vi.mock("../../firebase/dialContactStore", () => ({
  subscribeDialContacts: (userId, onData) => {
    onData(notebook.calls);
    return () => {};
  },
}));
vi.mock("../leads/comps/CompsMap", () => ({ default: () => null }));
// Street View needs Google Maps; the pane just names its address here.
vi.mock("../elements/StreetView", () => ({
  StreetViewButton: () => null,
  StreetViewPane: ({ address }) => (
    <div data-testid="street-view-pane">{address}</div>
  ),
}));
vi.mock("../../services/marketListingsService", () => ({
  requestMarketListings: vi.fn(),
  requestListingDetails: vi.fn(),
  requestImportedListingDetails: vi.fn(),
}));
// The account's imported homes, as Firestore's listener gives them.
const importedHomes = vi.hoisted(() => ({ list: [], listener: null }));
vi.mock("../../firebase/importedListingsStore", () => ({
  subscribeImportedListings: (userId, onData) => {
    importedHomes.listener = onData;
    onData(importedHomes.list);
    return () => {};
  },
  saveImportedListings: async (userId, listings) => {
    const ids = new Set(listings.map((l) => l.id));
    importedHomes.list = [
      ...importedHomes.list.filter((l) => !ids.has(l.id)),
      ...listings,
    ];
    importedHomes.listener(importedHomes.list);
  },
  deleteImportedListings: async (userId, ids) => {
    importedHomes.list = importedHomes.list.filter((l) => !ids.includes(l.id));
    importedHomes.listener(importedHomes.list);
  },
}));

const home = (zpid, street, daysOnMarket, extra = {}) => ({
  zpid,
  address: `${street}, Pontiac, MI 48340`,
  street,
  city: "Pontiac",
  state: "MI",
  zip: "48340",
  price: 112000,
  beds: 3,
  baths: 1,
  sqft: 948,
  daysOnMarket,
  zestimate: 140000,
  lat: 42.67,
  lng: -83.31,
  photo: `https://photos.zillowstatic.com/fp/${zpid}-p_e.jpg`,
  zillowUrl: `https://www.zillow.com/homedetails/${zpid}_zpid/`,
  ...extra,
});

beforeEach(() => {
  dial.mockClear();
  localStorage.clear();
  requestMarketListings.mockReset();
  muse.requestComps.mockClear();
  muse.onComps = null;
  account.comps = {};
  notebook.notes = {};
  notebook.calls = [];
  importedHomes.list = [];
  account.save = vi.fn(async (userId, id, entry) => {
    account.comps = { ...account.comps, [id]: { arv: null, ...entry } };
    account.listener(account.comps);
  });
  requestMarketListings.mockImplementation(async ({ keyword, redfin }) => {
    if (redfin) {
      return [
        {
          street: "372 W Columbia Ave",
          zip: "48340",
          yearBuilt: 1964,
          mls: "61042055",
          url: "https://www.redfin.com/home/1",
        },
      ];
    }
    if (keyword === "investor") {
      return [
        home("1", "372 W Columbia Ave", 34),
        home("2", "9 Elm St", 5), // too new
      ];
    }
    if (keyword === "tlc") return [home("1", "372 W Columbia Ave", 34)];
    return [];
  });
});

// Muse's answer to the open comps request.
const museFinds = (comps) =>
  act(async () =>
    muse.onComps({
      id: "c1",
      status: "done",
      comps: { method: "muse", ...comps },
      completedAt: new Date().toISOString(),
    }),
  );

const clickIn = (selector, name) =>
  act(async () => {
    fireEvent.click(
      within(document.querySelector(selector)).getByRole("button", { name }),
    );
  });

async function searchPontiac(props = {}) {
  const page = (more) => (
    <OnMarketDeals currentUser={{ id: "u1" }} {...props} {...more} />
  );
  const { rerender } = render(page());
  act(() => pickCity.current({ city: "Pontiac", state: "MI" }));
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: /Find deals/ }));
  });
  // Shows the page with other props.
  return (more) => rerender(page(more));
}

describe("OnMarketDeals", () => {
  it("searches each keyword in the chosen city and shows homes on the market over 20 days", async () => {
    await searchPontiac();

    expect(requestMarketListings).toHaveBeenCalledWith({
      city: "Pontiac",
      state: "MI",
      redfin: true,
    });
    expect(requestMarketListings).toHaveBeenCalledWith({
      city: "Pontiac",
      state: "MI",
      keyword: '"as is"',
    });

    const cards = screen.getAllByRole("article");
    expect(cards).toHaveLength(1);
    const card = within(cards[0]);
    expect(card.getByText("$112,000")).toBeInTheDocument();
    expect(card.getByText("34 days on market")).toBeInTheDocument();
    expect(card.getByText(/20% under/)).toBeInTheDocument();
    expect(card.getByText("investor")).toBeInTheDocument();
    expect(card.getByText("tlc")).toBeInTheDocument();
    expect(card.getByText("built 1964", { exact: false })).toBeInTheDocument();
    expect(card.getByRole("img")).toHaveAttribute(
      "src",
      "https://photos.zillowstatic.com/fp/1-p_e.jpg",
    );
    expect(card.getByRole("link", { name: /Redfin/ })).toHaveAttribute(
      "href",
      "https://www.redfin.com/home/1",
    );
  });

  it("searches a whole state, without Redfin", async () => {
    render(<OnMarketDeals />);
    fireEvent.change(screen.getByLabelText("Add a whole state"), {
      target: { value: "MI" },
    });
    expect(screen.getAllByText("All of Michigan").length).toBeGreaterThan(0);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Find deals/ }));
    });
    expect(requestMarketListings).toHaveBeenCalledWith({
      city: "",
      state: "MI",
      keyword: "investor",
    });
    expect(requestMarketListings).not.toHaveBeenCalledWith(
      expect.objectContaining({ redfin: true }),
    );
    expect(screen.getAllByRole("article")).toHaveLength(1);
  });

  it("narrows the homes shown with the search box", async () => {
    await searchPontiac();
    fireEvent.click(screen.getByRole("radio", { name: "Any" }));
    expect(screen.getAllByRole("article")).toHaveLength(2);
    const box = screen.getByLabelText("Search these homes");
    fireEvent.change(box, { target: { value: "elm" } });
    expect(screen.getAllByRole("article")).toHaveLength(1);
    expect(screen.getByText("9 Elm St")).toBeInTheDocument();
    fireEvent.change(box, { target: { value: "nowhere" } });
    expect(screen.queryAllByRole("article")).toHaveLength(0);
    expect(screen.getByText('No homes match "nowhere".')).toBeInTheDocument();
  });

  it("choosing Any days shows newer listings too", async () => {
    await searchPontiac();
    fireEvent.click(screen.getByRole("radio", { name: "Any" }));
    expect(screen.getAllByRole("article")).toHaveLength(2);
  });

  it("keeps the cities and results, so reopening doesn't search again", async () => {
    await searchPontiac();
    const calls = requestMarketListings.mock.calls.length;
    render(<OnMarketDeals />);
    expect(screen.getAllByText("Pontiac, MI").length).toBeGreaterThan(0);
    expect(
      screen.getAllByRole("button", { name: /Find deals/ }).at(-1),
    ).toBeDisabled();
    expect(requestMarketListings.mock.calls.length).toBe(calls);
  });

  it("opens a home's window with its photos, description and contacts to call or text", async () => {
    requestListingDetails.mockResolvedValue({
      description: "Investor opportunity! Sold as is.",
      photos: ["https://p/1.jpg", "https://p/2.jpg"],
      contacts: [
        { role: "Listing agent", name: "Donna Eller", phone: "248-765-9901" },
        { role: "Brokerage", name: "KW Domain", phone: "248-590-0800" },
      ],
      saleType: "For sale by agent",
      facts: [],
    });
    await searchPontiac();
    await act(async () => {
      fireEvent.click(screen.getByText("372 W Columbia Ave"));
    });
    expect(requestListingDetails).toHaveBeenCalledWith(
      "https://www.zillow.com/homedetails/1_zpid/",
      "https://www.redfin.com/home/1",
    );
    const dialog = within(document.querySelector(".omd-modal"));
    expect(
      dialog.getByText("Investor opportunity! Sold as is."),
    ).toBeInTheDocument();
    expect(dialog.getByText("Donna Eller")).toBeInTheDocument();
    // Calls go through the power dialer, never the user's own phone.
    const calls = dialog.getAllByRole("button", { name: /Call/ });
    calls.forEach((button) => fireEvent.click(button));
    expect(dial.mock.calls.map(([c]) => c.phone.replace(/\D/g, ""))).toEqual([
      "2487659901",
      "2485900800",
    ]);
    expect(dial.mock.calls[0][0]).toMatchObject({
      name: expect.stringContaining("Donna Eller"),
      address: expect.stringContaining("372 W Columbia Ave"),
    });
    expect(dialog.getAllByRole("link", { name: /Text/ })[0]).toHaveAttribute(
      "href",
      "sms:+12487659901?body=" +
        encodeURIComponent(
          "Hi, I wanted to reach out in regards to your listing for 372 W Columbia Ave. Is it still available?",
        ),
    );
    expect(dialog.getByText("1 / 2")).toBeInTheDocument();
  });

  it("leaves auctions out, even from results saved before", async () => {
    localStorage.setItem(
      "onMarketDeals_v1",
      JSON.stringify({
        cities: [{ city: "Pontiac", state: "MI" }],
        results: {
          "pontiac, mi": {
            fetchedAt: new Date().toISOString(),
            keywordsSig: "",
            listings: [
              {
                ...home("7", "7 Oak St", 40),
                id: "7",
                keywords: ["investor"],
                statusText: "Auction",
              },
              { ...home("8", "8 Oak St", 40), id: "8", keywords: ["investor"] },
            ],
          },
        },
      }),
    );
    render(<OnMarketDeals />);
    expect(screen.getAllByRole("article")).toHaveLength(1);
    expect(screen.getByText("8 Oak St")).toBeInTheDocument();
  });

  it("runs comps when Run comps is clicked, and shows the ARV against the asking price", async () => {
    requestListingDetails.mockResolvedValue({
      contacts: [],
      photos: [],
      facts: [],
    });
    const found = {
      address: "372 W Columbia Ave, Pontiac, MI 48340",
      arvEstimate: 200000,
      rentEstimate: 1400,
      property: { beds: 3, baths: 1, sqft: 948 },
      summary: "ARV = upper-quartile $211/sq ft across 2 comps × 948 sq ft.",
      topComps: [
        {
          address: "1 Comp St, Pontiac, MI",
          price: 190000,
          sqft: 900,
          beds: 3,
          baths: 1,
        },
        {
          address: "2 Comp St, Pontiac, MI",
          price: 210000,
          sqft: 1000,
          beds: 3,
          baths: 1,
        },
      ],
    };
    await searchPontiac();
    await act(async () => {
      fireEvent.click(screen.getByText("372 W Columbia Ave"));
    });
    // Nothing runs until asked.
    expect(muse.requestComps).not.toHaveBeenCalled();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Run comps" }));
    });
    await museFinds(found);
    expect(muse.requestComps).toHaveBeenCalledWith(
      "372 W Columbia Ave, Pontiac, MI 48340",
      expect.objectContaining({ beds: 3, baths: 1, sqft: 948 }),
    );
    // Nothing is saved until the user says so.
    expect(account.save).not.toHaveBeenCalled();
    await clickIn(".run-comps-modal", "Save comps");
    expect(account.save).toHaveBeenCalledWith(
      "u1",
      "1",
      expect.objectContaining({ arv: undefined }),
    );
    await clickIn(".run-comps-modal", "Close");
    const dialog = within(document.querySelector(".omd-modal"));
    const snapshot = within(document.querySelector(".omd-snapshot"));
    expect(snapshot.getByText("$200,000")).toBeInTheDocument();
    expect(snapshot.getByText("56%")).toBeInTheDocument(); // 112,000 / 200,000
    expect(snapshot.getByText("$88,000")).toBeInTheDocument();
    expect(snapshot.getByText("$140,000")).toBeInTheDocument();
    expect(snapshot.getByText("At or under 70% of ARV")).toBeInTheDocument();
    expect(dialog.getByText(/upper-quartile \$211\/sq ft/)).toBeInTheDocument();
    expect(dialog.getByText("1 Comp St")).toBeInTheDocument();
    expect(dialog.getByText("2 Comp St")).toBeInTheDocument();
  });

  it("shows comps saved on another device, whose ARV can then be used", async () => {
    requestListingDetails.mockResolvedValue({ contacts: [], photos: [] });
    account.comps = {
      1: {
        result: { method: "muse", arvEstimate: 210000, topComps: [] },
        arv: 180000,
      },
    };
    await searchPontiac();
    await act(async () => {
      fireEvent.click(screen.getByText("372 W Columbia Ave"));
    });
    expect(
      screen.getByText("Analyze still uses $180,000."),
    ).toBeInTheDocument();
    await clickIn(".omd-modal", "Use ARV");
    expect(account.comps[1].arv).toBe(210000);
  });

  describe("Add to CRM", () => {
    const openHome = async (props) => {
      requestListingDetails.mockResolvedValue({
        description: "Sold as is.",
        photos: [],
        contacts: [
          { role: "Brokerage", name: "KW Domain", phone: "248-590-0800" },
          { role: "Listing agent", name: "Donna Eller", phone: "248-765-9901" },
        ],
      });
      const update = await searchPontiac(props);
      await act(async () => {
        fireEvent.click(screen.getByText("372 W Columbia Ave"));
      });
      return update;
    };

    it("makes a Dashboard deal with the agent, comps and ARV", async () => {
      account.comps = {
        1: {
          result: {
            method: "muse",
            arvEstimate: 200000,
            property: {},
            topComps: [{ address: "1 Comp St, Pontiac, MI", price: 190000 }],
          },
          arv: 200000,
        },
      };
      const saveDeal = vi.fn(async (deal) => deal);
      const setDeals = vi.fn();
      await openHome({ saveDeal, setDeals });
      await clickIn(".omd-modal", "Add to CRM");
      expect(saveDeal).toHaveBeenCalledTimes(1);
      const deal = saveDeal.mock.calls[0][0];
      expect(deal).toMatchObject({
        userId: "u1",
        address: "372 W Columbia Ave",
        city: "Pontiac",
        state: "MI",
        zipCode: "48340",
        onMarket: "Yes",
        listedPrice: 112000,
        listingId: "1",
        agentName: "Donna Eller",
        agentPhone: "248-765-9901",
        squareFootage: 948,
        arv: 200000,
        compsResult: account.comps[1].result,
      });
      expect(deal.notes).toContain("Sold as is.");
      expect(deal.notes).toContain("1 Comp St, Pontiac, MI");
      // Firestore refuses undefined values.
      expect(deal).toStrictEqual(JSON.parse(JSON.stringify(deal)));
      expect(setDeals.mock.calls[0][0]([{ id: "old" }])).toEqual([
        deal,
        { id: "old" },
      ]);
    });

    it("keeps notes and the call result, and puts them on the deal", async () => {
      const saveDeal = vi.fn(async (deal) => deal);
      const update = await openHome({ saveDeal });
      const result = screen.getByLabelText("Call result");
      expect([...result.options].map((o) => o.textContent)).toEqual([
        "Not called yet",
        "Called",
        "Talked",
        "Wrong number",
        "Not interested",
      ]);
      await act(async () => {
        fireEvent.change(result, { target: { value: "talked" } });
      });
      expect(result).toHaveValue("talked");
      const box = screen.getByLabelText("Notes");
      await act(async () => {
        fireEvent.change(box, { target: { value: "Roof is new " } });
        fireEvent.blur(box);
      });
      expect(box).toHaveValue("Roof is new");
      expect(notebook.notes[1]).toMatchObject({
        outcome: "talked",
        notes: "Roof is new",
      });
      expect(screen.getByText("Saved")).toBeInTheDocument();

      // Typed but not saved yet: still goes on the deal.
      fireEvent.change(box, { target: { value: "Roof is new, wants 90k" } });
      await clickIn(".omd-modal", "Add to CRM");
      expect(saveDeal.mock.calls[0][0].notes).toMatch(
        /^Call result: Talked \(.+\)\nRoof is new, wants 90k\n\n/,
      );
      update({
        deals: [{ id: "d1", address: "372 W Columbia Ave", city: "Pontiac" }],
      });
      expect(screen.queryByLabelText("Notes")).toBeNull();
      expect(
        screen.getByText(/Open its deal to read and add notes/),
      ).toBeInTheDocument();
    });

    it("saves notes when the window closes, and shows the dialer's calls", async () => {
      notebook.calls = [
        {
          id: "c1",
          pendingCalls: [
            {
              address: "372 W Columbia Ave, Pontiac, MI 48340",
              line: "Call to Donna (1/1/2027): Left voicemail",
              outcome: "voicemail",
              at: "2027-01-01T10:00:00Z",
            },
            { address: "9 Elm St, Pontiac, MI", line: "Another home" },
          ],
        },
      ];
      await openHome();
      expect(
        screen.getByText("Call to Donna (1/1/2027): Left voicemail"),
      ).toBeInTheDocument();
      expect(screen.queryByText("Another home")).toBeNull();
      expect(screen.getByLabelText("Call result")).toHaveValue("called");
      expect(screen.getByLabelText("How it went")).toHaveValue("voicemail");
      fireEvent.change(screen.getByLabelText("Notes"), {
        target: { value: "Call Monday" },
      });
      await act(async () => cleanup());
      expect(notebook.notes[1].notes).toBe("Call Monday");
    });

    it("opens the deal instead once the home is on the Dashboard, and leaves the list", async () => {
      const deal = { id: "d1", address: "372 W Columbia Ave", city: "Pontiac" };
      const onOpenDeal = vi.fn();
      const update = await openHome({ saveDeal: vi.fn(), onOpenDeal });
      update({ deals: [deal] });
      expect(
        document.querySelector(".omd-grid")?.textContent || "",
      ).not.toContain("372 W Columbia Ave");
      expect(screen.queryByRole("button", { name: "Add to CRM" })).toBeNull();
      await clickIn(".omd-modal", "In CRM: open");
      expect(onOpenDeal).toHaveBeenCalledWith(deal);
    });

    it("doesn't add a home that's already a lead", async () => {
      const lead = {
        id: "l1",
        leadType: "residential",
        address: "372 W Columbia Ave, Pontiac, MI 48340",
      };
      await openHome({ saveDeal: vi.fn(), leads: [lead] });
      expect(
        screen.getByRole("button", { name: /^In .*Leads/ }),
      ).toBeDisabled();
    });

    it("says when the deal couldn't be saved", async () => {
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      await openHome({ saveDeal: vi.fn().mockRejectedValue(new Error("no")) });
      await clickIn(".omd-modal", "Add to CRM");
      expect(screen.getByRole("alert")).toHaveTextContent("Couldn't add it");
      error.mockRestore();
    });
  });

  it("moves comps kept in this browser to the account", async () => {
    localStorage.setItem(
      "onMarketDeals_v1",
      JSON.stringify({
        comps: {
          7: { result: { method: "muse", arvEstimate: 90000, topComps: [] } },
        },
      }),
    );
    await act(async () => {
      render(<OnMarketDeals currentUser={{ id: "u1" }} />);
    });
    expect(account.comps[7].arv).toBe(90000);
    expect(JSON.parse(localStorage.getItem("onMarketDeals_v1")).comps).toEqual(
      {},
    );
  });

  it("doesn't show comps saved by the app's own search", async () => {
    requestListingDetails.mockResolvedValue({ contacts: [], photos: [] });
    localStorage.setItem(
      "onMarketDeals_v1",
      JSON.stringify({
        comps: {
          1: {
            result: { method: "claude", arvEstimate: 158327, topComps: [] },
          },
        },
      }),
    );
    await searchPontiac();
    await act(async () => {
      fireEvent.click(screen.getByText("372 W Columbia Ave"));
    });
    expect(screen.queryByText("$158,327")).toBeNull();
    expect(
      screen.getByRole("button", { name: "Run comps" }),
    ).toBeInTheDocument();
  });

  it("Use ARV saves the comps and fills their ARV in Analyze", async () => {
    requestListingDetails.mockResolvedValue({
      contacts: [],
      photos: [],
      facts: [],
    });
    const found = {
      address: "372 W Columbia Ave, Pontiac, MI 48340",
      arvEstimate: 200000,
      property: { beds: 3, baths: 1, sqft: 948 },
      topComps: [
        { address: "1 Comp St, Pontiac, MI", price: 190000, sqft: 900 },
      ],
    };
    await searchPontiac();
    await act(async () => {
      fireEvent.click(screen.getByText("372 W Columbia Ave"));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Run comps" }));
    });
    await museFinds(found);
    await clickIn(".run-comps-modal", "Use ARV");
    expect(account.comps[1].arv).toBe(200000);
    await clickIn(".run-comps-modal", "Close");
    expect(screen.getByText(/is the ARV in use/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Analyze" }));
    expect(screen.getByLabelText("ARV")).toHaveValue("$200,000");
    // Numbers show once the work is picked; the list price is the asking price.
    fireEvent.click(screen.getByText("None"));
    expect(screen.getAllByText(/Seller asks \$112,000/).length).toBeGreaterThan(
      0,
    );
  });

  it("Analyze with AI sends Muse the listing with its details", async () => {
    requestListingDetails.mockResolvedValue({
      description: "Investor opportunity!",
      photos: [],
      contacts: [],
      facts: [{ label: "Roof", value: undefined }],
    });
    await searchPontiac();
    await act(async () => {
      fireEvent.click(screen.getByText("372 W Columbia Ave"));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Analyze with AI" }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Start analysis" }));
    });
    expect(muse.request).toHaveBeenCalledTimes(1);
    const [record, kind, userId] = muse.request.mock.calls[0];
    expect([kind, userId]).toEqual(["listing", "u1"]);
    expect(record).toMatchObject({
      id: "listing:1",
      address: "372 W Columbia Ave, Pontiac, MI 48340",
      askingPrice: 112000,
      yearBuilt: 1964,
      description: "Investor opportunity!",
      matchedKeywords: ["investor", "tlc"],
    });
    // Firestore refuses undefined values.
    expect(record).toStrictEqual(JSON.parse(JSON.stringify(record)));
  });

  it("shows Muse's analysis in the listing's window", async () => {
    requestListingDetails.mockResolvedValue({ photos: [], contacts: [] });
    muse.latest = {
      id: "r1",
      status: "done",
      summary: "Worth an offer",
      result: "Numbers",
      completedAt: "2026-12-28T10:00:00.000Z",
    };
    try {
      await searchPontiac();
      await act(async () => {
        fireEvent.click(screen.getByText("372 W Columbia Ave"));
      });
      expect(screen.getByText("Worth an offer")).toBeInTheDocument();
    } finally {
      muse.latest = null;
    }
  });

  it("shows the analysis's ARV, and puts it on the deal when none was chosen", async () => {
    requestListingDetails.mockResolvedValue({ photos: [], contacts: [] });
    muse.latest = {
      id: "r1",
      status: "done",
      verdict: { arv: "$250K" },
      result: "Numbers",
    };
    const saveDeal = vi.fn();
    try {
      await searchPontiac({ saveDeal });
      await act(async () => {
        fireEvent.click(screen.getByText("372 W Columbia Ave"));
      });
      const highlight = document.querySelector(".omd-modal .arv-highlight");
      expect(highlight).toHaveTextContent("After repair value$250K");
      await act(async () =>
        fireEvent.click(screen.getByRole("button", { name: "Add to CRM" })),
      );
      expect(saveDeal.mock.calls[0][0].arv).toBe(250000);
    } finally {
      muse.latest = null;
    }
  });

  it("shows Street View in the window, opening on it when there are no photos", async () => {
    requestListingDetails.mockResolvedValue({
      contacts: [],
      photos: ["https://p/1.jpg"],
      facts: [],
    });
    await searchPontiac();
    await act(async () => {
      fireEvent.click(screen.getByText("372 W Columbia Ave"));
    });
    const dialog = within(document.querySelector(".omd-modal"));
    // Photos first when there are some.
    expect(dialog.queryByTestId("street-view-pane")).toBeNull();
    fireEvent.click(dialog.getByRole("tab", { name: "Street View" }));
    expect(dialog.getByTestId("street-view-pane")).toHaveTextContent(
      "372 W Columbia Ave, Pontiac, MI 48340",
    );
    fireEvent.click(dialog.getByRole("tab", { name: /Photos/ }));
    expect(dialog.queryByTestId("street-view-pane")).toBeNull();
  });

  it("shows 20 homes a page", () => {
    const listings = Array.from({ length: 25 }, (_, i) => ({
      ...home(String(i), `${i} Oak St`, 30 + i),
      id: String(i),
      keywords: ["investor"],
    }));
    localStorage.setItem(
      "onMarketDeals_v1",
      JSON.stringify({
        cities: [{ city: "Pontiac", state: "MI" }],
        results: {
          "pontiac, mi": { fetchedAt: new Date().toISOString(), listings },
        },
      }),
    );
    render(<OnMarketDeals />);
    expect(screen.getAllByRole("article")).toHaveLength(20);
    expect(screen.getByText("1–20 of 25 homes")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Next/ }));
    expect(screen.getAllByRole("article")).toHaveLength(5);
    expect(screen.getByText("Page 2 of 2")).toBeInTheDocument();
  });

  it("marks a home as a favorite and keeps it under Favorites", async () => {
    requestListingDetails.mockResolvedValue({
      contacts: [],
      photos: [],
      facts: [],
    });
    await searchPontiac();
    fireEvent.click(screen.getByRole("button", { name: "Add to favorites" }));
    expect(
      screen.getByRole("button", { name: "Remove from favorites" }),
    ).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(screen.getByRole("tab", { name: /Favorites/ }));
    expect(screen.getAllByRole("article")).toHaveLength(1);
    expect(screen.getByText("372 W Columbia Ave")).toBeInTheDocument();

    // Still there after the city is removed.
    fireEvent.click(screen.getByRole("button", { name: "Remove Pontiac, MI" }));
    expect(screen.getByText("372 W Columbia Ave")).toBeInTheDocument();
    expect(
      JSON.parse(localStorage.getItem("onMarketDeals_v1")).favorites,
    ).toHaveProperty("1");

    // Un-favorite from its window.
    await act(async () => {
      fireEvent.click(screen.getByText("372 W Columbia Ave"));
    });
    const dialog = within(document.querySelector(".omd-modal"));
    fireEvent.click(
      dialog.getByRole("button", { name: "Remove from favorites" }),
    );
    fireEvent.click(
      dialog
        .getAllByRole("button")
        .find((b) => b.className.includes("modal-close")),
    );
    // No city and no favorites left: nothing to show.
    expect(screen.queryAllByRole("article")).toHaveLength(0);
  });
});

describe("importing a Redfin CSV", () => {
  const FILE = `SALE TYPE,PROPERTY TYPE,ADDRESS,CITY,STATE OR PROVINCE,ZIP OR POSTAL CODE,PRICE,SQUARE FEET,DAYS ON MARKET,URL (SEE https://x)
"In accordance with local MLS rules, some MLS listings are not included in the download"
MLS Listing,Multi-Family (2-4 Unit),1441 Livernois Ave,Detroit,MI,48209,135900,4692,97,https://www.redfin.com/MI/Detroit/a/home/11
MLS Listing,Multi-Family (2-4 Unit),13445 Maiden St,Detroit,MI,48213,11500,2186,315,https://www.redfin.com/MI/Detroit/b/home/12
MLS Listing,Single Family Residential,9 Elm St,Detroit,MI,48213,1250000,1000,5,https://www.redfin.com/MI/Detroit/c/home/13`;

  const importFile = async (text) => {
    fireEvent.change(screen.getByLabelText("Import CSV"), {
      target: { files: [new File([text], "redfin.csv")] },
    });
    return screen.findByText(/^Imported|doesn't look like/);
  };
  const streets = () =>
    screen
      .getAllByRole("row")
      .slice(1)
      .map((r) => r.querySelector(".omd-address strong").textContent);

  it("puts homes in the Single Family and Multi Family tabs, with formatted prices", async () => {
    render(<OnMarketDeals currentUser={{ id: "u1" }} />);
    expect(await importFile(FILE)).toHaveTextContent(
      "Imported 3 homes: 1 single family, 2 multi family.",
    );
    fireEvent.click(screen.getByRole("tab", { name: "Multi Family (2)" }));
    // Longest on market first; a header click sorts by it.
    expect(streets()).toEqual(["13445 Maiden St", "1441 Livernois Ave"]);
    expect(screen.getByRole("cell", { name: "$135,900" })).toBeInTheDocument();
    expect(screen.queryByText(/sale type/i)).toBeNull();
    fireEvent.click(screen.getByTitle("Sort by Price"));
    fireEvent.click(screen.getByTitle("Sort by Price"));
    expect(streets()).toEqual(["1441 Livernois Ave", "13445 Maiden St"]);

    fireEvent.click(screen.getByRole("tab", { name: "Single Family (1)" }));
    expect(streets()).toEqual(["9 Elm St"]);
    expect(
      screen.getByRole("cell", { name: "$1,250,000" }),
    ).toBeInTheDocument();
  });

  it("shows the homes in the price range set, and remembers it", async () => {
    const { unmount } = render(<OnMarketDeals currentUser={{ id: "u1" }} />);
    await importFile(FILE);
    fireEvent.click(screen.getByRole("tab", { name: /Multi Family/ }));
    const price = (label, value) =>
      fireEvent.change(screen.getByLabelText(label), { target: { value } });
    price("Lowest price", "100000");
    expect(screen.getByLabelText("Lowest price")).toHaveValue("$100,000");
    expect(streets()).toEqual(["1441 Livernois Ave"]);
    price("Highest price", "120000");
    expect(
      screen.getByText("No homes match these filters."),
    ).toBeInTheDocument();
    price("Highest price", "5000");
    expect(
      screen.getByText("The lowest price is above the highest."),
    ).toBeInTheDocument();
    price("Highest price", "135900");
    expect(streets()).toEqual(["1441 Livernois Ave"]);
    // The other tab has its own range.
    fireEvent.click(screen.getByRole("tab", { name: /Single Family/ }));
    expect(streets()).toEqual(["9 Elm St"]);
    unmount();

    render(<OnMarketDeals currentUser={{ id: "u1" }} />);
    fireEvent.click(screen.getByRole("tab", { name: /Multi Family/ }));
    expect(streets()).toEqual(["1441 Livernois Ave"]);
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(streets()).toHaveLength(2);
  });

  it("filters by county, and remembers it", async () => {
    const row = (street, city, home, lat, lng) =>
      `MLS Listing,Multi-Family (2-4 Unit),${street},${city},MI,48209,90000,${lat},${lng},https://www.redfin.com/MI/${city}/a/home/${home}`;
    const file = [
      "SALE TYPE,PROPERTY TYPE,ADDRESS,CITY,STATE OR PROVINCE,ZIP OR POSTAL CODE,PRICE,LATITUDE,LONGITUDE,URL",
      row("1 Wayne St", "Detroit", 21, 42.3314, -83.0458),
      row("2 Wayne St", "Detroit", 22, 42.35, -83.06),
      row("3 Oak St", "Pontiac", 23, 42.6389, -83.291),
      row("4 Nowhere St", "Detroit", 24, "", ""),
    ].join("\n");
    const { unmount } = render(<OnMarketDeals currentUser={{ id: "u1" }} />);
    await importFile(file);
    fireEvent.click(screen.getByRole("tab", { name: /Multi Family/ }));
    const select = await screen.findByLabelText("Filter by county");
    expect([...select.options].map((o) => o.textContent)).toEqual([
      "All counties",
      "Oakland, MI (1)",
      "Wayne, MI (2)",
      "County not known (1)",
    ]);
    fireEvent.change(select, { target: { value: "Oakland, MI" } });
    expect(streets()).toEqual(["3 Oak St"]);
    expect(screen.getByRole("cell", { name: "Oakland" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Remove these 1" }),
    ).toBeInTheDocument();
    unmount();

    render(<OnMarketDeals currentUser={{ id: "u1" }} />);
    fireEvent.click(screen.getByRole("tab", { name: /Multi Family/ }));
    expect(await screen.findByLabelText("Filter by county")).toHaveValue(
      "Oakland, MI",
    );
    expect(streets()).toEqual(["3 Oak St"]);
  });

  it("plans a follow-up, and puts the home on top on its day", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(2027, 0, 1, 12) });
    try {
      requestImportedListingDetails.mockResolvedValue({
        photos: [],
        contacts: [],
      });
      const { unmount } = render(<OnMarketDeals currentUser={{ id: "u1" }} />);
      await importFile(FILE);
      fireEvent.click(screen.getByRole("tab", { name: /Multi Family/ }));
      expect(streets()).toEqual(["13445 Maiden St", "1441 Livernois Ave"]);
      await act(async () => fireEvent.click(screen.getAllByRole("row")[2]));
      const pick = (label, value) =>
        act(async () => {
          fireEvent.change(screen.getByLabelText(label), { target: { value } });
        });
      expect(screen.queryByLabelText("How it went")).toBeNull();
      await pick("Call result", "talked");
      expect(
        [...screen.getByLabelText("How it went").options].map(
          (o) => o.textContent,
        ),
      ).toEqual(["Choose one", "Good lead", "Bad lead", "Follow up"]);
      expect(screen.queryByLabelText("Follow up on")).toBeNull();
      await pick("How it went", "follow_up");
      await pick("Follow up on", "2026-12-30");
      expect(
        screen.getByText("Pick today or a later day."),
      ).toBeInTheDocument();
      const saved = () => notebook.notes["redfin-11"];
      expect(saved().followUpDate).toBe("");
      await pick("Follow up on", "2027-01-05");
      expect(saved()).toMatchObject({
        outcome: "talked",
        talkResult: "follow_up",
        followUpDate: "2027-01-05",
      });
      // Not its day yet: its row says what was picked.
      expect(screen.queryByText(/Follow up today/)).toBeNull();
      const badge = () =>
        document.querySelector("tbody .omd-call-badge").textContent;
      expect(badge()).toBe("Talked · Follow up 1/5/2027");
      await pick("How it went", "bad");
      expect(badge()).toBe("Talked · Bad lead");
      await pick("How it went", "follow_up");
      expect(badge()).toBe("Talked · Follow up");
      await pick("Follow up on", "2027-01-05");
      unmount();

      vi.setSystemTime(new Date(2027, 0, 5, 9));
      const again = render(<OnMarketDeals currentUser={{ id: "u1" }} />);
      fireEvent.click(screen.getByRole("tab", { name: /Multi Family/ }));
      expect(streets()).toEqual(["1441 Livernois Ave", "13445 Maiden St"]);
      expect(
        screen.getAllByText("Talked · Follow up today")[0],
      ).toBeInTheDocument();
      again.unmount();

      // Missed: it stays on top until it's dealt with.
      vi.setSystemTime(new Date(2027, 0, 6, 9));
      render(<OnMarketDeals currentUser={{ id: "u1" }} />);
      fireEvent.click(screen.getByRole("tab", { name: /Multi Family/ }));
      expect(
        screen.getAllByText("Talked · Follow-up was due 1/5/2027")[0],
      ).toBeInTheDocument();
      await act(async () => fireEvent.click(screen.getAllByRole("row")[1]));
      await pick("Call result", "called");
      const options = [...screen.getByLabelText("How it went").options];
      expect(options.map((o) => o.textContent)).toEqual([
        "Choose one",
        "Did not connect",
        "Left voicemail",
        "No answer",
      ]);
      await pick("How it went", "voicemail");
      expect(saved()).toMatchObject({
        outcome: "voicemail",
        followUpDate: "2027-01-05",
      });
      expect(badge()).toBe(
        "Called · Left voicemail · Follow-up was due 1/5/2027",
      );
      await pick("Call result", "not_interested");
      expect(saved().followUpDate).toBe("");
      expect(screen.queryByText(/Follow-up was due/)).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("takes a home out of its tab once it's in the CRM", async () => {
    const page = (deals) => (
      <OnMarketDeals currentUser={{ id: "u1" }} deals={deals} />
    );
    const { rerender } = render(page([]));
    await importFile(FILE);
    fireEvent.click(screen.getByRole("tab", { name: "Multi Family (2)" }));
    rerender(
      page([
        {
          id: "d1",
          address: "13445 Maiden St",
          city: "Detroit",
          state: "MI",
          zipCode: "48213",
        },
      ]),
    );
    expect(streets()).toEqual(["1441 Livernois Ave"]);
    expect(
      screen.getByRole("tab", { name: "Multi Family (1)" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("1 in the CRM, not shown here"),
    ).toBeInTheDocument();
    // Back when the deal is deleted.
    rerender(page([]));
    expect(streets()).toHaveLength(2);
  });

  it("opens a home's window with its agent, from Redfin", async () => {
    requestImportedListingDetails.mockResolvedValue({
      photos: [],
      contacts: [{ role: "Listing agent", name: "Donna Eller" }],
    });
    render(<OnMarketDeals currentUser={{ id: "u1" }} />);
    await importFile(FILE);
    fireEvent.click(screen.getByRole("tab", { name: /Single Family/ }));
    await act(async () => fireEvent.click(screen.getAllByRole("row")[1]));
    expect(requestImportedListingDetails).toHaveBeenCalledWith(
      expect.objectContaining({
        address: "9 Elm St, Detroit, MI 48213",
        redfinUrl: "https://www.redfin.com/MI/Detroit/c/home/13",
      }),
    );
    expect(requestListingDetails).not.toHaveBeenCalledWith(undefined);
    expect(await screen.findByText("Donna Eller")).toBeInTheDocument();
    expect(screen.queryByText("Matched keywords")).toBeNull();
  });

  it("finds a home by its agent's phone once it was opened, on any device", async () => {
    requestImportedListingDetails.mockResolvedValue({
      photos: [],
      contacts: [{ role: "Listing agent", name: "Donna", phone: "7345550100" }],
    });
    const { unmount } = render(<OnMarketDeals currentUser={{ id: "u1" }} />);
    await importFile(FILE);
    fireEvent.click(screen.getByRole("tab", { name: /Multi Family/ }));
    const type = (value) =>
      fireEvent.change(screen.getByPlaceholderText(/agent, phone/), {
        target: { value },
      });
    type("(734) 555");
    expect(screen.getByText(/once you've opened it/)).toBeInTheDocument();
    type("");
    await act(async () => fireEvent.click(screen.getAllByRole("row")[1]));
    unmount();
    localStorage.clear();
    render(<OnMarketDeals currentUser={{ id: "u1" }} />);
    fireEvent.click(screen.getByRole("tab", { name: /Multi Family/ }));
    type("(734) 555");
    expect(streets()).toEqual(["13445 Maiden St"]);
    // The price filter hides it: say so, and offer to show it.
    fireEvent.change(screen.getByLabelText("Lowest price"), {
      target: { value: "9000000" },
    });
    expect(screen.getByText(/1 home matches "\(734\) 555"/)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Show" }));
    expect(streets()).toEqual(["13445 Maiden St"]);
  });

  it("lets the user add the agent's phones and email when the page has none", async () => {
    requestImportedListingDetails.mockResolvedValue({
      photos: [],
      contacts: [{ role: "Listing agent", name: "Paul Endres" }],
    });
    render(<OnMarketDeals currentUser={{ id: "u1" }} />);
    await importFile(FILE);
    fireEvent.click(screen.getByRole("tab", { name: /Multi Family/ }));
    await act(async () => fireEvent.click(screen.getAllByRole("row")[1]));
    fireEvent.click(
      await screen.findByRole("button", { name: "Add phone or email" }),
    );
    // The page names the agent already.
    expect(screen.queryByLabelText("Agent's name")).toBeNull();
    const fill = (label, value) =>
      fireEvent.change(screen.getByLabelText(label), { target: { value } });
    const submit = () =>
      act(async () =>
        fireEvent.click(screen.getByRole("button", { name: "Save contact" })),
      );
    fill("Phone", "734 555");
    await submit();
    expect(screen.getByText("Enter a 10-digit phone number.")).toBeVisible();
    fill("Phone", "7345550100");
    fireEvent.click(screen.getByRole("button", { name: "Add another number" }));
    fill("Phone 2", "313-555-0199");
    fill("Email address", "paul@example.com");
    await submit();
    expect(screen.getByText(/734\D+555-0100/)).toBeVisible();
    expect(screen.getByText(/313\D+555-0199/)).toBeVisible();
    expect(screen.getAllByText("Paul Endres")).toHaveLength(2);
    expect(screen.getByRole("link", { name: "Email" })).toHaveAttribute(
      "href",
      "mailto:paul@example.com",
    );
    expect(
      screen.getByRole("button", { name: "Edit phone or email" }),
    ).toBeVisible();
  });

  it("links an imported home to Zillow by its address, and to its Redfin page", async () => {
    render(<OnMarketDeals currentUser={{ id: "u1" }} />);
    await importFile(FILE);
    fireEvent.click(screen.getByRole("tab", { name: /Multi Family/ }));
    const row = screen.getByText("13445 Maiden St", { selector: "strong" });
    const cell = within(row.closest("tr"));
    expect(cell.getByText("Zillow").closest("a").href).toMatch(
      /^https:\/\/www\.zillow\.com\/homes\/13445-Maiden-St-Detroit-MI-48213_rb\/$/,
    );
    expect(cell.getByText("Redfin").closest("a").href).toMatch(
      /redfin\.com\/.*home\//,
    );
  });

  it("keeps one agent's homes together under their name", async () => {
    requestImportedListingDetails.mockResolvedValue({
      photos: [],
      contacts: [{ role: "Listing agent", name: "Paul Endres" }],
    });
    render(<OnMarketDeals currentUser={{ id: "u1" }} />);
    await importFile(FILE);
    fireEvent.click(screen.getByRole("tab", { name: /Multi Family/ }));
    await act(async () => fireEvent.click(screen.getAllByRole("row")[1]));
    await act(async () => fireEvent.click(screen.getAllByRole("row")[2]));
    const club = document.querySelector("tbody.omd-agent-club");
    expect(club).toHaveTextContent("Paul Endres2 homes");
    expect(club).toHaveTextContent("13445 Maiden St");
    expect(club).toHaveTextContent("1441 Livernois Ave");
  });

  it("updates homes imported again, and removes them when asked", async () => {
    render(<OnMarketDeals currentUser={{ id: "u1" }} />);
    await importFile(FILE);
    await importFile(FILE.replace("135900", "120000"));
    expect(
      await screen.findByText(/3 homes already here updated/),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: "Multi Family (2)" }));
    expect(screen.getByRole("cell", { name: "$120,000" })).toBeInTheDocument();

    vi.spyOn(window, "confirm").mockReturnValue(true);
    await act(async () =>
      fireEvent.click(
        screen.getByRole("button", { name: "Remove 13445 Maiden St" }),
      ),
    );
    expect(streets()).toEqual(["1441 Livernois Ave"]);
  });

  it("says so when the file isn't from Redfin", async () => {
    render(<OnMarketDeals currentUser={{ id: "u1" }} />);
    expect(await importFile("Name,Phone\nAnn,555")).toHaveAttribute(
      "role",
      "alert",
    );
  });
});
