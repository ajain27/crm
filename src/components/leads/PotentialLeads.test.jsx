import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  within,
} from "@testing-library/react";
import PotentialLeads from "./PotentialLeads";
import {
  fetchCountyRecordImports,
  fetchCountyRecordRows,
} from "../../firebase/firestoreService";

// The search across all leads reads County Records lists.
vi.mock("../../firebase/firestoreService", async (importOriginal) => ({
  ...(await importOriginal()),
  fetchCountyRecordImports: vi.fn().mockResolvedValue([]),
  fetchCountyRecordRows: vi.fn().mockResolvedValue([]),
  fetchCountyRecordComps: vi.fn().mockResolvedValue(null),
}));

const baseProps = (overrides = {}) => ({
  currentUser: { id: "u1" },
  leads: [],
  setLeads: vi.fn(),
  saveLead: vi.fn().mockResolvedValue(undefined),
  deleteLeadById: vi.fn().mockResolvedValue(undefined),
  saveLeadFile: vi.fn().mockResolvedValue(undefined),
  fetchLeadFile: vi.fn().mockResolvedValue(null),
  deleteLeadFileById: vi.fn().mockResolvedValue(undefined),
  saveDeal: vi.fn().mockResolvedValue(undefined),
  setDeals: vi.fn(),
  setActiveView: vi.fn(),
  ...overrides,
});

describe("PotentialLeads", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ leads: [] }),
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("searches every lead list at once and opens the lead picked", async () => {
    const leads = [
      {
        id: "r1",
        leadType: "residential",
        address: "1 Main St, Dallas, TX",
        firstName: "Leah",
        lastName: "Holben",
      },
      {
        id: "p1",
        source: "PPC",
        address: "9 Oak Ave, Tampa, FL",
        firstName: "Leah",
        lastName: "Smith",
        phone: "(813) 555-0100",
      },
      {
        id: "c1",
        source: "Cold Call",
        address: "5 Pine Rd, Detroit, MI",
        firstName: "Bob",
        lastName: "Jones",
      },
    ];
    fetchCountyRecordImports.mockResolvedValueOnce([
      {
        id: "i1",
        name: "MI_TAX",
        columns: ["Owner", "Address", "City", "Phone"],
      },
    ]);
    fetchCountyRecordRows.mockResolvedValueOnce([
      ["LEAH HOLBEN", "19026 PHILOMENE", "ALLEN PARK", "(313) 682-2695"],
      ["KEVIN HAYES", "0 POTTER", "BELLEVILLE", ""],
    ]);
    render(<PotentialLeads {...baseProps({ leads })} />);

    fireEvent.change(screen.getByLabelText("Search all leads"), {
      target: { value: "leah" },
    });
    const results = await screen.findByRole("listbox");
    await within(results).findByText("LEAH HOLBEN");
    expect(within(results).getByText("Residential")).toBeInTheDocument();
    expect(within(results).getByText("PPC")).toBeInTheDocument();
    expect(within(results).getByText("County Records")).toBeInTheDocument();
    expect(within(results).queryByText("Bob Jones")).toBeNull();

    // Phone numbers match however they're written.
    fireEvent.change(screen.getByLabelText("Search all leads"), {
      target: { value: "813-555-0100" },
    });
    fireEvent.click(await within(results).findByText("Leah Smith"));
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(
      await screen.findByDisplayValue("9 Oak Ave, Tampa, FL"),
    ).toBeInTheDocument();
  });

  it("finds a lead already added to the CRM by phone, and opens it", async () => {
    const onOpenDeal = vi.fn();
    const deal = {
      id: "d1",
      address: "10292 Fm 2578",
      city: "Terrell",
      state: "TX",
      sellerFirstName: "Cecil",
      sellerLastName: "Wallace",
      sellerPhone: "903-267-2456",
    };
    render(
      <PotentialLeads
        {...baseProps({ leads: [], deals: [deal], onOpenDeal })}
      />,
    );
    fireEvent.change(screen.getByLabelText("Search all leads"), {
      target: { value: "(903) 267-2456" },
    });
    const results = await screen.findByRole("listbox");
    expect(await within(results).findByText("In CRM")).toBeInTheDocument();
    fireEvent.click(within(results).getByText("Cecil Wallace"));
    expect(onOpenDeal).toHaveBeenCalledWith(deal);
  });

  it("opens a county record found in the search on its tab", async () => {
    const list = {
      id: "i1",
      name: "MI_TAX",
      columns: ["Owner", "Address", "City", "Phone"],
      rowCount: 2,
      importedAt: "2026-11-01T00:00:00Z",
    };
    const rows = [
      ["KEVIN HAYES", "0 POTTER", "BELLEVILLE", ""],
      ["LEAH HOLBEN", "19026 PHILOMENE", "ALLEN PARK", "(313) 682-2695"],
    ];
    // Read once by the search, once by the County Records tab.
    fetchCountyRecordImports
      .mockResolvedValueOnce([list])
      .mockResolvedValueOnce([list]);
    fetchCountyRecordRows
      .mockResolvedValueOnce(rows)
      .mockResolvedValueOnce(rows);
    render(<PotentialLeads {...baseProps()} />);

    fireEvent.change(screen.getByLabelText("Search all leads"), {
      target: { value: "philomene" },
    });
    fireEvent.click(
      await within(await screen.findByRole("listbox")).findByText(
        "LEAH HOLBEN",
      ),
    );
    const phone = await screen.findByLabelText("Phone", { selector: "input" });
    expect(phone).toHaveValue("(313) 682-2695");
    expect(phone.closest(".county-record-modal")).toHaveTextContent(
      "19026 PHILOMENE, ALLEN PARK",
    );
  });

  it("asks how a call went and adds it to the notes with the date", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-04T10:00:00"));
    const updateLeadPatch = vi.fn().mockResolvedValue(undefined);
    const setLeads = vi.fn();
    const lead = {
      id: "l1",
      leadType: "residential",
      address: "1 Main St, Dallas, TX",
      firstName: "Ann",
      callCount: 2,
      notes: "Wants a quick sale.",
    };
    render(
      <PotentialLeads
        {...baseProps({ leads: [lead], updateLeadPatch, setLeads })}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "One more call" }));
    // Nothing is saved until the call's notes are.
    expect(updateLeadPatch).not.toHaveBeenCalled();
    const dialog = screen.getByRole("dialog", { name: "Call notes" });
    expect(dialog).toHaveTextContent("Call 3");
    fireEvent.change(screen.getByLabelText(/How did the call go/), {
      target: { value: "Owner wants $120k, call back Friday." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save call" }));
    await waitFor(() =>
      expect(updateLeadPatch).toHaveBeenCalledWith("l1", {
        callCount: 3,
        lastCalledAt: new Date("2026-11-04T10:00:00").toISOString(),
        notes:
          "Wants a quick sale.\n\nCall 3 (11/4/2026): Owner wants $120k, call back Friday.",
      }),
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    vi.useRealTimers();
  });

  it("doesn't count a call when its notes are cancelled, and takes calls off straight away", async () => {
    const updateLeadPatch = vi.fn().mockResolvedValue(undefined);
    const lead = {
      id: "l1",
      leadType: "residential",
      address: "1 Main St, Dallas, TX",
      callCount: 2,
    };
    render(
      <PotentialLeads {...baseProps({ leads: [lead], updateLeadPatch })} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "One more call" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(updateLeadPatch).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "One call fewer" }));
    await waitFor(() =>
      expect(updateLeadPatch).toHaveBeenCalledWith("l1", { callCount: 1 }),
    );
  });

  it("filters leads by called and not called", () => {
    const leads = [
      {
        id: "l1",
        leadType: "residential",
        address: "1 Main St, Dallas, TX",
        callCount: 2,
      },
      { id: "l2", leadType: "residential", address: "2 Oak Ave, Dallas, TX" },
    ];
    render(<PotentialLeads {...baseProps({ leads })} />);
    const filter = screen.getByRole("combobox", { name: "Filter by called" });
    fireEvent.change(filter, { target: { value: "called" } });
    expect(screen.getByText("1 Main St, Dallas, TX")).toBeInTheDocument();
    expect(screen.queryByText("2 Oak Ave, Dallas, TX")).toBeNull();
    fireEvent.change(filter, { target: { value: "notCalled" } });
    expect(screen.queryByText("1 Main St, Dallas, TX")).toBeNull();
    expect(screen.getByText("2 Oak Ave, Dallas, TX")).toBeInTheDocument();
  });

  it("filters leads by rating: good (green), bad or not rated", () => {
    const leads = [
      {
        id: "l1",
        leadType: "residential",
        address: "1 Main St, Dallas, TX",
        quality: "good",
      },
      {
        id: "l2",
        leadType: "residential",
        address: "2 Oak Ave, Dallas, TX",
        quality: "bad",
      },
      { id: "l3", leadType: "residential", address: "3 Elm Rd, Dallas, TX" },
    ];
    render(<PotentialLeads {...baseProps({ leads })} />);
    const filter = screen.getByRole("combobox", { name: "Filter by rating" });
    const shown = () =>
      ["1 Main St", "2 Oak Ave", "3 Elm Rd"].filter((a) =>
        screen.queryByText(`${a}, Dallas, TX`),
      );
    fireEvent.change(filter, { target: { value: "good" } });
    expect(shown()).toEqual(["1 Main St"]);
    fireEvent.change(filter, { target: { value: "bad" } });
    expect(shown()).toEqual(["2 Oak Ave"]);
    fireEvent.change(filter, { target: { value: "none" } });
    expect(shown()).toEqual(["3 Elm Rd"]);
    fireEvent.change(filter, { target: { value: "" } });
    expect(shown()).toHaveLength(3);
  });

  it("filters cold calling leads to the good ones, and dials just those", () => {
    const leads = [
      {
        id: "c1",
        source: "Cold Call",
        firstName: "Dwight",
        phone: "206-555-0101",
        address: "661 Sandy Ln, Fredericksburg, TX 78624",
        quality: "good",
      },
      {
        id: "c2",
        source: "Cold Call",
        firstName: "Mary",
        phone: "206-555-0102",
        address: "5014 Little Creek Trl, Spicewood, TX 78669",
      },
      {
        id: "c3",
        source: "Cold Call",
        firstName: "Angela",
        phone: "206-555-0103",
        address: "9 Cedar St, Austin, TX 78701",
        quality: "bad",
      },
    ];
    render(
      <PotentialLeads {...baseProps({ leads, initialTab: "coldcall" })} />,
    );
    const filter = screen.getByRole("combobox", { name: "Filter by rating" });
    expect(
      [...filter.querySelectorAll("option")].map((o) => o.textContent),
    ).toEqual(["Any rating", "Good leads", "Bad leads", "Not rated"]);
    // Bad ones are kept on the Bad Leads tab, and shown here when asked for.
    expect(screen.queryByText("Angela")).toBeNull();
    fireEvent.change(filter, { target: { value: "bad" } });
    expect(screen.getByText("Angela")).toBeInTheDocument();
    expect(screen.queryByText("Dwight")).toBeNull();
    expect(screen.queryByRole("button", { name: /^Power dial/ })).toBeNull();
    fireEvent.change(filter, { target: { value: "good" } });
    expect(screen.getByText("Dwight")).toBeInTheDocument();
    expect(screen.queryByText("Mary")).toBeNull();
    expect(
      screen.getByRole("button", { name: "Power dial (1)" }),
    ).toBeInTheDocument();
  });

  it("rates a lead with thumbs up / down, saving just that", async () => {
    const updateLeadPatch = vi.fn().mockResolvedValue(undefined);
    const lead = {
      id: "l1",
      leadType: "residential",
      address: "1 Main St, Dallas, TX",
    };
    render(
      <PotentialLeads {...baseProps({ leads: [lead], updateLeadPatch })} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Mark as good lead" }));
    await waitFor(() =>
      expect(updateLeadPatch).toHaveBeenCalledWith("l1", { quality: "good" }),
    );
  });

  it("opens the Add Lead form from the Add a lead button", () => {
    render(<PotentialLeads {...baseProps()} />);
    expect(
      screen.queryByPlaceholderText(/123 Main St, Dallas, TX 75201/i),
    ).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Add a lead" }));
    expect(screen.getByText("Add Residential Lead")).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText(/123 Main St, Dallas, TX 75201/i),
    ).toBeInTheDocument();
  });

  it("shows empty state when no leads exist", () => {
    render(<PotentialLeads {...baseProps()} />);
    expect(screen.getByText(/No leads yet/i)).toBeInTheDocument();
  });

  it("renders a lead row when leads are provided", () => {
    const leads = [
      {
        id: "l1",
        address: "1 Main St, Dallas, TX 75201",
        source: "MLS / Zillow",
        sellerName: "Jane",
        phone: "555-1212",
      },
    ];
    render(<PotentialLeads {...baseProps({ leads })} />);
    expect(screen.getByText(/1 Main St/i)).toBeInTheDocument();
  });

  it("shows paid-source leads in the PPC tab", () => {
    const leads = [
      {
        id: "l1",
        address: "1 Main St, Dallas, TX 75201",
        source: "Google Ads",
        sellerName: "Jane PPC",
        email: "jane@example.com",
        phone: "555-1212",
      },
    ];
    render(<PotentialLeads {...baseProps({ leads })} />);
    fireEvent.click(screen.getByRole("button", { name: /PPC Leads/i }));
    expect(screen.getByText(/Jane PPC/i)).toBeInTheDocument();
  });

  it("locks PPC-only users to PPC leads without the CRM action", () => {
    const leads = [
      {
        id: "l1",
        address: "1 Main St, Dallas, TX 75201",
        source: "Google Ads",
        sellerName: "Jane PPC",
        email: "jane@example.com",
        phone: "555-1212",
      },
    ];

    render(<PotentialLeads {...baseProps({ leads, ppcOnly: true })} />);

    expect(screen.getByText(/Jane PPC/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Residential$/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Commercial$/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /^CRM$/i })).toBeNull();
    expect(screen.queryByTitle(/Delete lead/i)).toBeNull();
    expect(screen.queryByText(/Quality/i)).toBeNull();
    expect(screen.queryByTitle(/Mark as good lead/i)).toBeNull();

    const ppcRow = screen.getByText(/Jane PPC/i).closest("tr");
    expect(ppcRow).not.toHaveClass("clickable-row");

    fireEvent.click(screen.getByText(/Jane PPC/i));
    expect(screen.queryByRole("button", { name: /Save Changes/i })).toBeNull();
  });

  it("collapses duplicate PPC leads for PPC-only users", () => {
    const duplicateLead = {
      wpLeadId: 777,
      address: "777 Main St, Dallas, TX 75201",
      source: "Website",
      ppcSource: true,
      sellerName: "Duplicate PPC",
      email: "duplicate@example.com",
      phone: "555-7777",
    };
    const leads = [
      { ...duplicateLead, id: "old-random-id" },
      { ...duplicateLead, id: "wp-lead-777" },
    ];

    render(<PotentialLeads {...baseProps({ leads, ppcOnly: true })} />);

    expect(screen.getAllByText(/Duplicate PPC/i)).toHaveLength(1);
    expect(screen.getAllByText(/1.*of 1 lead/i).length).toBeGreaterThan(0);
  });

  it("imports same-contact WordPress leads when their WordPress IDs differ", async () => {
    const saveLead = vi.fn().mockResolvedValue(undefined);
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        leads: [
          {
            id: "local-1",
            wpLeadId: 101,
            ppcSource: true,
            source: "Website",
            sellerName: "kausar miah",
            email: "kausarstore7@gmail.com",
            phone: "3474503572",
            address: "Baridhara, Dhaka, Bangladesh, 1212, texas, TX 78805",
          },
          {
            id: "local-2",
            wpLeadId: 102,
            ppcSource: true,
            source: "Website",
            sellerName: "kausar miah",
            email: "kausarstore7@gmail.com",
            phone: "3474503572",
            address: "Baridhara, Dhaka, Bangladesh, 1212, texas, TX 78805",
          },
        ],
      }),
    });

    render(<PotentialLeads {...baseProps({ saveLead })} />);

    await waitFor(() => {
      expect(saveLead).toHaveBeenCalledTimes(2);
    });
  });

  it("uses stable Firestore IDs for WordPress imports", async () => {
    const saveLead = vi.fn().mockResolvedValue(undefined);
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        leads: [
          {
            id: "random-from-api",
            wpLeadId: 901,
            ppcSource: true,
            source: "Website",
            sellerName: "Stable Lead",
            email: "stable@example.com",
            phone: "5551212",
            address: "901 Main St",
          },
        ],
      }),
    });

    render(<PotentialLeads {...baseProps({ saveLead })} />);

    await waitFor(() => {
      expect(saveLead).toHaveBeenCalledWith(
        expect.objectContaining({ id: "wp-lead-901", wpLeadId: 901 }),
      );
    });
  });

  it("adds another property for a lead's seller as a new tab in the lead window", async () => {
    const lead = {
      id: "l1",
      leadType: "residential",
      address: "1 Main St, Dallas, TX",
      firstName: "Ann",
      lastName: "Lee",
      phone: "(555) 111-2222",
      source: "Referral",
    };
    const saveLead = vi.fn().mockResolvedValue(undefined);
    const setLeads = vi.fn();
    render(
      <PotentialLeads {...baseProps({ leads: [lead], saveLead, setLeads })} />,
    );
    fireEvent.click(screen.getByText("1 Main St, Dallas, TX"));
    fireEvent.click(screen.getByRole("button", { name: "Add Property" }));

    // Same window, a tab for each property, the new one open with the
    // seller's details filled in.
    const tabs = screen.getByRole("tablist", {
      name: "This seller's properties",
    });
    expect(
      within(tabs)
        .getAllByRole("tab")
        .map((t) => t.textContent),
    ).toEqual(["1 Main St", "New property"]);
    expect(
      within(tabs).getByRole("tab", { name: "New property" }),
    ).toHaveAttribute("aria-selected", "true");
    expect(screen.getByDisplayValue("Ann")).toBeInTheDocument();
    expect(screen.getByDisplayValue("(555) 111-2222")).toBeInTheDocument();
    const address = screen.getByPlaceholderText(
      "e.g. 123 Main St, Dallas, TX 75201",
    );
    expect(address).toHaveValue("");

    fireEvent.change(address, { target: { value: "9 Oak Ave, Dallas, TX" } });
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));
    await waitFor(() =>
      expect(saveLead).toHaveBeenCalledWith(
        expect.objectContaining({
          address: "9 Oak Ave, Dallas, TX",
          firstName: "Ann",
          lastName: "Lee",
          phone: "(555) 111-2222",
          source: "Referral",
          userId: "u1",
        }),
      ),
    );
    const saved = saveLead.mock.calls[0][0];
    expect(saved.id).not.toBe("l1");
    expect(saved).not.toHaveProperty("isNewProperty");
  });

  it("lists a seller's properties as one row, with a tab for each in the window", () => {
    const leads = [
      {
        id: "a",
        source: "Cold Call",
        address: "2510 7th St, Moline, IL",
        firstName: "John",
        lastName: "Winterbottom",
        phone: "309-555-0100",
      },
      {
        id: "b",
        source: "Cold Call",
        address: "160 Buffalo Springs Rd, Mabank, TX",
        firstName: "John",
        lastName: "Winterbottom",
      },
      {
        id: "c",
        source: "Cold Call",
        address: "605 Yew St, Centralia, WA",
        firstName: "Barbara",
        lastName: "Kincaid",
      },
    ];
    render(
      <PotentialLeads {...baseProps({ leads, initialTab: "coldcall" })} />,
    );
    expect(screen.getAllByText("2 properties").length).toBeGreaterThan(0);
    expect(screen.getAllByRole("row")).toHaveLength(3); // header + 2 sellers

    fireEvent.click(
      screen.getAllByText("160 Buffalo Springs Rd, Mabank, TX")[0],
    );
    const tabs = screen.getByRole("tablist", {
      name: "This seller's properties",
    });
    const tabNames = within(tabs)
      .getAllByRole("tab")
      .map((t) => t.textContent);
    expect(tabNames).toHaveLength(2);
    expect(tabNames).toEqual(
      expect.arrayContaining(["2510 7th St", "160 Buffalo Springs Rd"]),
    );
    const other = within(tabs)
      .getAllByRole("tab")
      .find((t) => t.getAttribute("aria-selected") === "false");
    fireEvent.click(other);
    expect(
      within(
        screen.getByRole("tablist", { name: "This seller's properties" }),
      ).getByRole("tab", { name: other.textContent }),
    ).toHaveAttribute("aria-selected", "true");
  });

  it("moves cold calling leads marked bad to the Bad Leads tab", async () => {
    const updateLeadPatch = vi.fn().mockResolvedValue(undefined);
    const leads = [
      { id: "a", source: "Cold Call", address: "1 Oak St", sellerName: "Ann" },
      {
        id: "b",
        source: "Cold Call",
        address: "2 Elm St",
        sellerName: "Bob",
        quality: "bad",
      },
    ];
    render(
      <PotentialLeads
        {...baseProps({ leads, updateLeadPatch, initialTab: "coldcall" })}
      />,
    );
    expect(screen.getAllByText("1 Oak St").length).toBeGreaterThan(0);
    expect(screen.queryAllByText("2 Elm St")).toHaveLength(0);

    fireEvent.click(screen.getByTitle(/Mark as bad lead/i));
    await waitFor(() =>
      expect(updateLeadPatch).toHaveBeenCalledWith("a", { quality: "bad" }),
    );

    fireEvent.click(screen.getByRole("button", { name: /Bad Leads/ }));
    expect(screen.getAllByText("2 Elm St").length).toBeGreaterThan(0);
    expect(screen.queryAllByText("1 Oak St")).toHaveLength(0);
  });

  it("offers to power dial the cold calling leads not called yet", () => {
    const leads = [
      {
        id: "a",
        source: "Cold Call",
        sellerName: "Ann",
        phone: "206-555-0123",
      },
      {
        id: "b",
        source: "Cold Call",
        sellerName: "Bob",
        phone: "509-555-0199",
        callCount: 2,
      },
      { id: "c", source: "Cold Call", sellerName: "Cy", phone: "" },
    ];
    render(
      <PotentialLeads {...baseProps({ leads, initialTab: "coldcall" })} />,
    );
    expect(
      screen.getByRole("button", { name: "Power dial (1)" }),
    ).toBeInTheDocument();
  });

  // The checkbox in the label with this text. Testing Library's role and label
  // queries match every label on the page to its control, which on a full page
  // of leads is slow enough to time out on a busy computer.
  const checkboxOf = (text) =>
    within(screen.getByText(text).closest("label")).getByRole("checkbox");

  it("selects every lead matching the filters, on all pages, and only those", () => {
    const leads = Array.from({ length: 120 }, (_, i) => ({
      id: `l${i}`,
      source: "Cold Call",
      sellerName: `Seller ${i}`,
      phone: `206-555-${String(1000 + i)}`,
      callCount: i < 20 ? 1 : 0,
    }));
    render(
      <PotentialLeads {...baseProps({ leads, initialTab: "coldcall" })} />,
    );
    const selectAll = () => checkboxOf(/Select all \d+/);

    fireEvent.click(selectAll());
    expect(screen.getByText("120 selected")).toBeInTheDocument();

    // Filtering leaves the called ones selected but hidden; selecting all
    // again drops them.
    fireEvent.change(
      within(document.querySelector(".leads-filters")).getByLabelText(
        "Filter by called",
      ),
      {
        target: { value: "notCalled" },
      },
    );
    expect(screen.getByText(/Select all 100 matching leads/)).toBeVisible();
    expect(selectAll()).not.toBeChecked();
    fireEvent.click(selectAll());
    expect(screen.getByText("100 selected")).toBeInTheDocument();
    expect(
      screen.getByText("Power dial selected (100)", { selector: "button" }),
    ).toBeInTheDocument();

    fireEvent.click(selectAll());
    expect(screen.queryByText(/\d+ selected$/)).toBeNull();
  });

  it("calls a clicked number through the power dialer, on the lead that has it", () => {
    const leads = ["2065550100", "2065550177"].map((phone2, i) => ({
      id: `p${i}`,
      firstName: "Ronald",
      lastName: "Price",
      phone: "2065550123",
      phone2,
      address: `${i + 1} Main St, Seattle, WA 98101`,
      source: "Cold Call",
    }));
    render(
      <PotentialLeads {...baseProps({ leads, initialTab: "coldcall" })} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "206-555-0177" }));
    const dialer = within(
      screen.getByText("Power Dialer: 1 of 1").closest(".modal"),
    );
    // The seller's second property has that number.
    expect(dialer.getByText("2 Main St, Seattle, WA 98101")).toBeVisible();
    expect(
      dialer.getByRole("list", { name: "This lead's numbers" }).firstChild,
    ).toHaveTextContent("(206) 555-0177");
  });

  it("selects the leads on this page, adding up across pages", () => {
    // The first seller has two properties, which share a row.
    const leads = Array.from({ length: 60 }, (_, i) => ({
      id: `p${i}`,
      firstName: i < 2 ? "Ronald" : `Seller${i}`,
      lastName: "Price",
      phone: i < 2 ? "2065550100" : `206556${String(1000 + i)}`,
      address: `${i + 1} Main St, Seattle, WA 98101`,
      source: "Cold Call",
    }));
    render(
      <PotentialLeads {...baseProps({ leads, initialTab: "coldcall" })} />,
    );
    const selectPage = () => checkboxOf(/Select this page/);
    const pageCount = () =>
      Number(screen.getByText(/Select this page/).textContent.match(/\d+/)[0]);

    const first = pageCount();
    expect(first).toBeLessThan(60);
    fireEvent.click(selectPage());
    expect(selectPage()).toBeChecked();
    expect(screen.getByText(`${first} selected`)).toBeInTheDocument();

    fireEvent.click(screen.getByText("Next"));
    expect(selectPage()).not.toBeChecked();
    const second = pageCount();
    fireEvent.click(selectPage());
    expect(screen.getByText(`${first + second} selected`)).toBeInTheDocument();

    // Unticking takes out this page only.
    fireEvent.click(selectPage());
    expect(screen.getByText(`${first} selected`)).toBeInTheDocument();

    fireEvent.click(checkboxOf(/Select all 60/));
    expect(screen.getByText("60 selected")).toBeInTheDocument();
    expect(selectPage()).toBeChecked();
  });

  it("shows a duplicate-address warning on address blur", () => {
    const leads = [
      {
        id: "l1",
        address: "1 Main St",
      },
    ];
    render(<PotentialLeads {...baseProps({ leads })} />);
    fireEvent.click(screen.getByRole("button", { name: "Add a lead" }));
    const addressInput = screen.getByPlaceholderText(
      /123 Main St, Dallas, TX 75201/i,
    );
    fireEvent.change(addressInput, { target: { value: "1 Main St" } });
    fireEvent.blur(addressInput);
    expect(
      screen.getByText('"1 Main St" is already in Residential Leads.'),
    ).toBeInTheDocument();
  });

  it("won't add a lead whose address is in another tab or the CRM", () => {
    render(
      <PotentialLeads
        {...baseProps({
          leads: [
            { id: "l1", address: "2 Oak Ave, Dallas, TX", source: "PPL" },
          ],
          deals: [{ id: "d1", address: "3 Elm St", city: "Dallas" }],
        })}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Add a lead" }));
    const addressInput = screen.getByPlaceholderText(
      /123 Main St, Dallas, TX 75201/i,
    );
    fireEvent.change(addressInput, {
      target: { value: "2 oak ave., Dallas, TX 75201" },
    });
    fireEvent.blur(addressInput);
    expect(screen.getByText(/is already in PPL Leads\./)).toBeInTheDocument();

    fireEvent.change(addressInput, {
      target: { value: "3 Elm St, Dallas, TX 75201" },
    });
    fireEvent.blur(addressInput);
    expect(screen.getByText(/is already in the CRM\./)).toBeInTheDocument();
  });
  it("adds a commercial lead from the Commercial tab", async () => {
    const saveLead = vi.fn().mockResolvedValue(undefined);
    const setLeads = vi.fn();
    render(<PotentialLeads {...baseProps({ saveLead, setLeads })} />);
    fireEvent.click(screen.getByRole("button", { name: /^Commercial$/i }));
    fireEvent.click(screen.getByRole("button", { name: "Add a lead" }));

    fireEvent.change(
      screen.getByPlaceholderText(/500 Commerce St, Dallas, TX 75201/i),
      { target: { value: "  500 Commerce St  " } },
    );
    fireEvent.click(screen.getByRole("button", { name: /Add Lead/i }));

    await waitFor(() => {
      expect(saveLead).toHaveBeenCalledWith(
        expect.objectContaining({
          leadType: "commercial",
          address: "500 Commerce St",
          userId: "u1",
        }),
      );
    });
    expect(setLeads).toHaveBeenCalled();
  });

  it.each([
    ["PPC Leads", "Add PPC Lead", "PPC"],
    ["PPL Leads", "Add PPL Lead", "PPL"],
    ["Cold Calling", "Add Cold Calling Lead", "Cold Call"],
  ])(
    "adds a lead from the %s tab with that source",
    async (tab, heading, source) => {
      const saveLead = vi.fn().mockResolvedValue(undefined);
      const setLeads = vi.fn();
      render(<PotentialLeads {...baseProps({ saveLead, setLeads })} />);
      fireEvent.click(screen.getByRole("button", { name: new RegExp(tab) }));

      // The form only shows once "Add a lead" is clicked.
      expect(screen.queryByText(heading)).toBeNull();
      expect(
        screen.queryByPlaceholderText(/123 Main St, Dallas, TX 75201/i),
      ).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "Add a lead" }));
      expect(screen.getByText(heading)).toBeInTheDocument();
      // The source is fixed by the tab, so there's no picker.
      expect(screen.queryByText("Select source…")).toBeNull();

      fireEvent.change(
        screen.getByPlaceholderText(/123 Main St, Dallas, TX 75201/i),
        { target: { value: "9 Elm St" } },
      );
      fireEvent.change(document.querySelector('input[name="followUpDate"]'), {
        target: { value: "2099-01-01" },
      });
      fireEvent.click(screen.getByRole("button", { name: /Add Lead/i }));

      await waitFor(() => {
        expect(saveLead).toHaveBeenCalledWith(
          expect.objectContaining({
            leadType: "residential",
            source,
            address: "9 Elm St",
            userId: "u1",
          }),
        );
      });
      expect(setLeads).toHaveBeenCalled();
      // Saving closes the window.
      await waitFor(() => expect(screen.queryByText(heading)).toBeNull());
    },
  );

  it("doesn't offer Add a lead to PPC-only users", () => {
    render(<PotentialLeads {...baseProps({ ppcOnly: true })} />);
    expect(screen.queryByRole("button", { name: "Add a lead" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /PPL Leads/ }));
    expect(screen.queryByRole("button", { name: "Add a lead" })).toBeNull();
  });

  it("saves the reason when a PPC lead is marked bad", async () => {
    const saveLead = vi.fn().mockResolvedValue(undefined);
    const lead = {
      id: "l1",
      source: "Google Ads",
      sellerName: "Jane PPC",
      email: "jane@example.com",
    };
    render(<PotentialLeads {...baseProps({ leads: [lead], saveLead })} />);
    fireEvent.click(screen.getByRole("button", { name: /PPC Leads/i }));

    fireEvent.click(screen.getByTitle(/Mark as bad lead/i));
    fireEvent.change(
      screen.getByPlaceholderText(/Not motivated, wrong price range/i),
      { target: { value: "Unreachable" } },
    );
    fireEvent.click(screen.getByRole("button", { name: /Confirm Bad Lead/i }));

    await waitFor(() => {
      expect(saveLead).toHaveBeenCalledWith(
        expect.objectContaining({
          id: "l1",
          ppcQuality: "bad",
          ppcBadReason: "Unreachable",
        }),
      );
    });
    expect(screen.queryByText(/Mark Lead as Bad/i)).toBeNull();
  });

  it("clicking the selected thumb again clears the rating", async () => {
    const saveLead = vi.fn().mockResolvedValue(undefined);
    const lead = {
      id: "l1",
      source: "Google Ads",
      sellerName: "Jane PPC",
      email: "jane@example.com",
      ppcQuality: "bad",
      ppcBadReason: "Unreachable",
    };
    render(<PotentialLeads {...baseProps({ leads: [lead], saveLead })} />);
    fireEvent.click(screen.getByRole("button", { name: /PPC Leads/i }));

    fireEvent.click(screen.getByTitle(/Clear bad rating/i));

    await waitFor(() => {
      expect(saveLead).toHaveBeenCalledWith(
        expect.objectContaining({ id: "l1", ppcQuality: "", ppcBadReason: "" }),
      );
    });
    expect(screen.queryByText(/Mark Lead as Bad/i)).toBeNull();
  });

  it("lists cold calling leads in their own tab, not Residential", () => {
    const leads = [
      { id: "c1", source: "Cold Call", sellerName: "Cal Caller" },
      { id: "r1", source: "Propwire", sellerName: "Rita Res" },
    ];
    render(<PotentialLeads {...baseProps({ leads })} />);
    expect(screen.getByText("Rita Res")).toBeInTheDocument();
    expect(screen.queryByText("Cal Caller")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Cold Calling/ }));
    expect(screen.getByText("Cal Caller")).toBeInTheDocument();
    expect(screen.queryByText("Rita Res")).toBeNull();
  });

  it("imports a cold calling list from a CSV", async () => {
    vi.spyOn(window, "alert").mockImplementation(() => {});
    const saveLead = vi.fn().mockResolvedValue(undefined);
    render(<PotentialLeads {...baseProps({ saveLead })} />);
    fireEvent.click(screen.getByRole("button", { name: /Cold Calling/ }));

    const csv = [
      "Owner 1 First Name,Owner 1 Last Name,Phone 1,Phone 2,Phone 3,Property Address,Property City,Property State,Property Zip Code",
      "Ann,Lee,(404) 826-3246,404-555-0101,404-555-0102,898 Kings Grant Dr NW,Atlanta,GA,30318",
    ].join("\n");
    fireEvent.change(screen.getByLabelText("Import CSV"), {
      target: { files: [new File([csv], "calls.csv", { type: "text/csv" })] },
    });

    await waitFor(() => expect(window.alert).toHaveBeenCalled());
    expect(saveLead).toHaveBeenCalledWith(
      expect.objectContaining({
        firstName: "Ann",
        lastName: "Lee",
        sellerName: "Ann Lee",
        phone: "404-826-3246",
        phone2: "404-555-0101",
        address: "898 Kings Grant Dr NW, Atlanta, GA 30318",
        source: "Cold Call",
        leadType: "residential",
        userId: "u1",
      }),
    );
    expect(window.alert.mock.calls[0][0]).toMatch(/^Imported 1 lead\./);
  });

  it("imports PPL leads from a CSV, filling in ones already there", async () => {
    vi.spyOn(window, "alert").mockImplementation(() => {});
    const saveLead = vi.fn().mockResolvedValue(undefined);
    const setLeads = vi.fn();
    const leads = [
      { id: "p1", source: "PPL", sellerName: "Pat", phone: "206-555-0100" },
    ];
    render(<PotentialLeads {...baseProps({ leads, saveLead, setLeads })} />);
    fireEvent.click(screen.getByRole("button", { name: /PPL Leads/i }));

    const csv = [
      "Name,Phone,Address",
      "Pat Again,(206) 555-0100,1 Main St",
      "New Seller,512-555-0199,9 Elm St",
    ].join("\n");
    fireEvent.change(screen.getByLabelText("Import CSV"), {
      target: { files: [new File([csv], "leads.csv", { type: "text/csv" })] },
    });

    await waitFor(() => expect(window.alert).toHaveBeenCalled());
    expect(saveLead).toHaveBeenCalledTimes(2);
    expect(saveLead).toHaveBeenCalledWith(
      expect.objectContaining({
        sellerName: "New Seller",
        source: "PPL",
        userId: "u1",
      }),
    );
    // Pat is already there: the file fills in the missing address but
    // leaves the saved name alone.
    expect(saveLead).toHaveBeenCalledWith({
      ...leads[0],
      address: "1 Main St",
    });
    expect(setLeads).toHaveBeenCalled();
    expect(window.alert.mock.calls[0][0]).toMatch(
      /Imported 1 lead\.\nFilled in missing details on 1 lead already in your list\./,
    );
  });

  it("says when an import finds no duplicates", async () => {
    vi.spyOn(window, "alert").mockImplementation(() => {});
    render(<PotentialLeads {...baseProps()} />);
    fireEvent.click(screen.getByRole("button", { name: /Commercial/i }));
    const csv = [
      "Business Name,Phone,Address",
      "Park A,206-555-0100,1 Main St, Dallas, TX",
      "Park B,206-555-0101,2 Oak St, Dallas, TX",
    ].join("\n");
    fireEvent.change(screen.getByLabelText("Import CSV"), {
      target: { files: [new File([csv], "leads.csv", { type: "text/csv" })] },
    });
    await waitFor(() => expect(window.alert).toHaveBeenCalled());
    expect(window.alert.mock.calls[0][0]).toMatch(
      /Imported 2 leads\.\nNo duplicates found\./,
    );
  });

  it("doesn't offer CSV import on the PPC tab", () => {
    render(<PotentialLeads {...baseProps()} />);
    fireEvent.click(screen.getByRole("button", { name: /PPC Leads/i }));
    expect(screen.queryByLabelText("Import CSV")).toBeNull();
  });

  it("removes commercial leads that share an address, keeping one", async () => {
    vi.spyOn(window, "alert").mockImplementation(() => {});
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const saveLead = vi.fn().mockResolvedValue(undefined);
    const deleteLeadById = vi.fn().mockResolvedValue(undefined);
    const setLeads = vi.fn();
    const leads = [
      {
        id: "c1",
        leadType: "commercial",
        name: "Princess RV",
        address: "3000 Clarcona Rd, Apopka, FL",
        phone: "407-375-6065",
        sellerEmail: "a@x.com",
      },
      {
        id: "c2",
        leadType: "commercial",
        name: "Princess RV",
        address: "3000 Clarcona Rd, Apopka, FL 32703",
        phone2: "407-654-5788",
      },
      {
        id: "c3",
        leadType: "commercial",
        name: "Other Park",
        address: "9770 County Rd 769, Arcadia, FL",
      },
    ];
    render(
      <PotentialLeads
        {...baseProps({ leads, saveLead, deleteLeadById, setLeads })}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Commercial/i }));
    fireEvent.click(
      screen.getByRole("button", { name: "Remove duplicates (1)" }),
    );

    await waitFor(() => expect(window.alert).toHaveBeenCalled());
    expect(deleteLeadById).toHaveBeenCalledTimes(1);
    expect(deleteLeadById).toHaveBeenCalledWith("c2");
    expect(saveLead).toHaveBeenCalledWith(
      expect.objectContaining({ id: "c1", phone2: "407-654-5788" }),
    );
    const next = setLeads.mock.calls.at(-1)[0](leads);
    expect(next.map((l) => l.id)).toEqual(["c1", "c3"]);
    expect(window.alert.mock.calls[0][0]).toMatch(
      /Removed 1 duplicate lead\.\nCopied missing details to 1 lead\./,
    );
  });

  it("bulk-deletes selected PPL leads", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const deleteLeadById = vi.fn().mockResolvedValue(undefined);
    const leads = [
      { id: "p1", source: "Leadzolo", sellerName: "Pat PPL" },
      { id: "p2", source: "Leadzolo", sellerName: "Sam PPL" },
    ];
    render(<PotentialLeads {...baseProps({ leads, deleteLeadById })} />);
    fireEvent.click(screen.getByRole("button", { name: /PPL Leads/i }));

    const [selectAll] = screen.getAllByRole("checkbox", { hidden: false });
    fireEvent.click(selectAll);
    fireEvent.click(screen.getByRole("button", { name: /Delete \(2\)/i }));

    await waitFor(() => {
      expect(deleteLeadById).toHaveBeenCalledTimes(2);
    });
    expect(screen.queryByRole("button", { name: /Delete \(/i })).toBeNull();
  });

  it("moves a residential lead into the CRM as a deal", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const saveDeal = vi.fn().mockResolvedValue(undefined);
    const deleteLeadById = vi.fn().mockResolvedValue(undefined);
    const setActiveView = vi.fn();
    const leads = [
      {
        id: "l1",
        address: "1 Main St, Dallas, TX 75201",
        source: "Propwire",
        sellerName: "Jane",
      },
    ];
    render(
      <PotentialLeads
        {...baseProps({ leads, saveDeal, deleteLeadById, setActiveView })}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /^CRM$/i }));

    await waitFor(() => {
      expect(setActiveView).toHaveBeenCalledWith("dashboard");
    });
    expect(saveDeal).toHaveBeenCalledWith(
      expect.objectContaining({
        address: "1 Main St",
        city: "Dallas",
        state: "TX",
        zipCode: "75201",
      }),
    );
    expect(deleteLeadById).toHaveBeenCalledWith("l1");
  });

  it("unselects the selected leads on Cancel", () => {
    const leads = [
      { id: "l1", address: "1 Main St, Dallas, TX 75201", sellerName: "Ann" },
      { id: "l2", address: "2 Oak Ave, Dallas, TX 75201", sellerName: "Ben" },
    ];
    render(<PotentialLeads {...baseProps({ leads })} />);
    const rowCheckbox = (name) =>
      screen
        .getByText(name)
        .closest("tr")
        .querySelector("td.buyer-checkbox-cell input");
    fireEvent.click(rowCheckbox("Ann"));
    fireEvent.click(rowCheckbox("Ben"));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(screen.queryByText("Delete (2)")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
    expect(rowCheckbox("Ann").checked).toBe(false);
    expect(rowCheckbox("Ben").checked).toBe(false);
  });

  it("deletes the selected residential leads together", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const deleteLeadById = vi.fn().mockResolvedValue(undefined);
    const setLeads = vi.fn();
    const leads = [
      { id: "l1", address: "1 Main St, Dallas, TX 75201", sellerName: "Ann" },
      { id: "l2", address: "2 Oak Ave, Dallas, TX 75201", sellerName: "Ben" },
      { id: "l3", address: "3 Elm St, Dallas, TX 75201", sellerName: "Cal" },
    ];
    render(
      <PotentialLeads {...baseProps({ leads, deleteLeadById, setLeads })} />,
    );

    const rowCheckbox = (name) =>
      screen
        .getByText(name)
        .closest("tr")
        .querySelector("td.buyer-checkbox-cell input");
    fireEvent.click(rowCheckbox("Ann"));
    fireEvent.click(rowCheckbox("Cal"));
    fireEvent.click(screen.getByText("Delete (2)"));

    expect(window.confirm).toHaveBeenCalledWith("Delete 2 selected leads?");
    await waitFor(() => expect(deleteLeadById).toHaveBeenCalledTimes(2));
    expect(deleteLeadById.mock.calls.map(([id]) => id).sort()).toEqual([
      "l1",
      "l3",
    ]);
    const update = setLeads.mock.calls.at(-1)[0];
    expect(update(leads).map((l) => l.id)).toEqual(["l2"]);
  });
});
