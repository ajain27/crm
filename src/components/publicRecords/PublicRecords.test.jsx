import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

const mockRecords = [
  {
    id: "MI_111",
    state: "MI",
    county: "Wayne",
    city: "Detroit",
    street: "1234 Oak St",
    zip: "48201",
    address: "1234 Oak St, Detroit, MI 48201",
    parcelId: "01001234",
    ownerName: "Estate of John Smith",
    category: "probate",
    categories: ["probate", "tax_delinquent"],
    amountDue: 4850,
    violationOrReason: "Delinquent tax + estate probate",
    sourceName: "Wayne County Feed",
    firstSeenAt: new Date().toISOString(),
    callCount: 0,
    skipTrace: null,
  },
  {
    id: "WA_222",
    state: "WA",
    county: "King",
    city: "Seattle",
    street: "2100 E Madison St",
    zip: "98112",
    address: "2100 E Madison St, Seattle, WA 98112",
    parcelId: "998877",
    ownerName: "Jane Doe",
    category: "vacant",
    categories: ["vacant"],
    amountDue: null,
    violationOrReason: "Vacant Building Monitoring",
    sourceName: "Seattle SDCI",
    firstSeenAt: new Date().toISOString(),
    callCount: 0,
    skipTrace: {
      status: "found",
      ownerName: "Jane Doe",
      phones: [{ number: "(206) 555-0199", type: "Wireless" }],
      emails: ["jane@example.com"],
    },
  },
];

const storeMocks = vi.hoisted(() => ({
  fetchAllPublicRecords: vi.fn(),
  fetchPublicRecordsMeta: vi.fn(),
  fetchPublicRecordsByState: vi.fn(),
  fetchPublicRecordsSettings: vi.fn(),
  upsertPublicRecords: vi.fn(),
  addNewPublicRecords: vi.fn(),
  savePublicRecordsStateMeta: vi.fn(),
  savePublicRecordsGlobalMeta: vi.fn(),
  savePublicRecordsSettings: vi.fn(),
  subscribeToPublicRecords: vi.fn(() => () => {}),
  updatePublicRecord: vi.fn(),
  deletePublicRecords: vi.fn(),
}));

const serviceMocks = vi.hoisted(() => ({
  requestPublicRecordSources: vi.fn(),
  requestStatePublicRecordsPull: vi.fn(),
  requestAllStatesPublicRecordsPull: vi.fn(),
  requestSkipTraceRecord: vi.fn(),
  requestBatchSkipTrace: vi.fn(),
}));

vi.mock("../../firebase/publicRecordsStore", () => storeMocks);
vi.mock("../../services/publicRecordsService", () => serviceMocks);
vi.mock("../leads/dialer/PowerDialer", () => ({
  default: ({ queue, onLog, onClose }) => (
    <div data-testid="mock-power-dialer">
      <span>Dialing {queue.length}</span>
      <button
        type="button"
        onClick={() =>
          onLog(queue[0], {
            outcome: "talked",
            notes: "Owner wants $150k",
            phoneResults: {},
          })
        }
      >
        Log Talked With Notes
      </button>
      <button type="button" onClick={onClose}>
        Close Dialer
      </button>
    </div>
  ),
}));

const { default: PublicRecords } = await import("./PublicRecords");

// Every state pulled today, so nothing is due.
const allFresh = () =>
  Object.fromEntries(
    ["MI", "GA", "OH", "OK", "WA", "AL"].map((code) => [
      code,
      { lastRunAt: new Date().toISOString() },
    ]),
  );

describe("PublicRecords", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    storeMocks.fetchAllPublicRecords.mockResolvedValue(mockRecords);
    storeMocks.fetchPublicRecordsMeta.mockResolvedValue(allFresh());
    storeMocks.fetchPublicRecordsByState.mockResolvedValue([]);
    storeMocks.addNewPublicRecords.mockResolvedValue([]);
    storeMocks.fetchPublicRecordsSettings.mockResolvedValue({
      customFeeds: [],
      autoPullWeekly: true,
    });
    storeMocks.updatePublicRecord.mockResolvedValue();
    storeMocks.savePublicRecordsSettings.mockResolvedValue();
    storeMocks.deletePublicRecords.mockResolvedValue();
    serviceMocks.requestPublicRecordSources.mockResolvedValue({ sources: {} });
  });

  it("renders all 5 target state tabs using LeadsTabBar", async () => {
    render(<PublicRecords currentUser={{ id: "user-1" }} />);

    expect(
      screen.getByRole("button", { name: /^Michigan \(MI\)/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /^Georgia \(GA\)/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /^Ohio \(OH\)/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /^Oklahoma \(OK\)/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /^Washington \(WA\)/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Add state/i }),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(
        screen.getByText("1234 Oak St, Detroit, MI 48201"),
      ).toBeInTheDocument();
    });
  });

  it("switches to Washington tab, shows skip-traced phone, Power dial count, and opens PowerDialer", async () => {
    render(<PublicRecords currentUser={{ id: "user-1" }} />);

    await waitFor(() => {
      expect(
        screen.getByText("1234 Oak St, Detroit, MI 48201"),
      ).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole("button", { name: /^Washington \(WA\)/i }),
    );

    expect(
      screen.getByText("2100 E Madison St, Seattle, WA 98112"),
    ).toBeInTheDocument();
    expect(screen.getByText(/206.*555.*0199/)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Power dial \(1\)/i }),
    ).toBeInTheDocument();

    // Per-row Call button launches the same PowerDialer
    fireEvent.click(screen.getByRole("button", { name: /^Call$/i }));
    expect(screen.getByTestId("mock-power-dialer")).toBeInTheDocument();
    expect(screen.getByText("Dialing 1")).toBeInTheDocument();

    // Logging a call saves notes alongside callCount and shows notes first
    fireEvent.click(
      screen.getByRole("button", { name: /Log Talked With Notes/i }),
    );
    await waitFor(() => {
      expect(storeMocks.updatePublicRecord).toHaveBeenCalledWith(
        "WA_222",
        expect.objectContaining({
          callCount: 1,
          notes: expect.stringMatching(/Call 1 \([^)]+\): Owner wants \$150k/),
        }),
      );
    });
    const notesPreview = document.querySelector(".leads-notes-preview");
    expect(notesPreview?.textContent).toMatch(
      /^Call 1 \([^)]+\): Owner wants \$150k/,
    );
  });

  it("clicking row Skip Trace automatically fetches & saves phone numbers onto the lead", async () => {
    serviceMocks.requestSkipTraceRecord.mockResolvedValueOnce({
      id: "MI_111",
      skipTrace: {
        status: "found",
        message:
          "Found 1 phone and 1 email via TruePeopleSearch and saved to lead.",
        ownerName: "John Smith",
        phones: [
          {
            number: "(313) 555-0188",
            type: "Wireless",
            source: "TruePeopleSearch",
          },
        ],
        emails: ["john.smith@example.org"],
      },
    });

    render(<PublicRecords currentUser={{ id: "user-1" }} />);

    await waitFor(() => {
      expect(
        screen.getByText("1234 Oak St, Detroit, MI 48201"),
      ).toBeInTheDocument();
    });

    const skipTraceButtons = screen.getAllByRole("button", {
      name: /^Skip Trace$/i,
    });
    fireEvent.click(skipTraceButtons[skipTraceButtons.length - 1]);

    await waitFor(() => {
      expect(serviceMocks.requestSkipTraceRecord).toHaveBeenCalledWith(
        expect.objectContaining({ id: "MI_111" }),
        "user-1",
      );
      expect(storeMocks.updatePublicRecord).toHaveBeenCalledWith(
        "MI_111",
        expect.objectContaining({
          ownerName: "John Smith",
          skipTrace: expect.objectContaining({
            phones: [
              expect.objectContaining({
                number: "(313) 555-0188",
                type: "Wireless",
              }),
            ],
            emails: ["john.smith@example.org"],
          }),
        }),
      );
      expect(screen.getByText(/313.*555.*0188/)).toBeInTheDocument();
    });
  });

  it("opens Skip Trace modal when clicking a row and supports Smart Paste parser", async () => {
    render(<PublicRecords currentUser={{ id: "user-1" }} />);

    await waitFor(() => {
      expect(
        screen.getByText("1234 Oak St, Detroit, MI 48201"),
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText("1234 Oak St, Detroit, MI 48201"));

    expect(screen.getByText("Skip Trace Property Owner")).toBeInTheDocument();
    expect(screen.getByText("TruePeopleSearch (Address)")).toBeInTheDocument();
    expect(screen.getByText("FastPeopleSearch (Address)")).toBeInTheDocument();

    const textarea = screen.getByPlaceholderText(
      /Paste copied profile text here/i,
    );
    fireEvent.change(textarea, {
      target: {
        value:
          "John Smith, Age 68\n(313) 555-0188 - Wireless\njohn.smith@example.org",
      },
    });
    fireEvent.click(screen.getByRole("button", { name: /Parse & Fill/i }));

    expect(screen.getByText("(313) 555-0188")).toBeInTheDocument();
    expect(screen.getByText("john.smith@example.org")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Save Skip Trace/i }));

    await waitFor(() => {
      expect(storeMocks.updatePublicRecord).toHaveBeenCalledWith(
        "MI_111",
        expect.objectContaining({
          skipTrace: expect.objectContaining({
            phones: [
              expect.objectContaining({
                number: "(313) 555-0188",
                type: "Wireless",
              }),
            ],
            emails: ["john.smith@example.org"],
          }),
        }),
      );
    });
  });

  it("sends a selected public record to Leads → Cold Calling via bulk button", async () => {
    const saveLead = vi.fn().mockResolvedValue();
    const setLeads = vi.fn();

    const { container } = render(
      <PublicRecords
        currentUser={{ id: "user-1" }}
        saveLead={saveLead}
        setLeads={setLeads}
      />,
    );

    await waitFor(() => {
      expect(
        screen.getByText("1234 Oak St, Detroit, MI 48201"),
      ).toBeInTheDocument();
    });

    const checkbox = container.querySelector(
      "tbody td.buyer-checkbox-cell input[type=checkbox]",
    );
    fireEvent.click(checkbox);
    fireEvent.click(
      screen.getByRole("button", { name: /To Cold Calling \(1\)/i }),
    );

    await waitFor(() => {
      expect(saveLead).toHaveBeenCalledWith(
        expect.objectContaining({
          address: "1234 Oak St, Detroit, MI 48201",
          state: "MI",
          leadType: "residential",
          source: "Cold Call",
        }),
      );
    });
  });

  it("supports marking a record as called using the shared CallCell stepper", async () => {
    render(<PublicRecords currentUser={{ id: "user-1" }} />);

    await waitFor(() => {
      expect(
        screen.getByText("1234 Oak St, Detroit, MI 48201"),
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Not called/i }));

    await waitFor(() => {
      expect(storeMocks.updatePublicRecord).toHaveBeenCalledWith(
        "MI_111",
        expect.objectContaining({ callCount: 1 }),
      );
    });
  });

  it("allows adding and removing state tabs and persists enabledStates", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<PublicRecords currentUser={{ id: "user-1" }} />);

    await waitFor(() => {
      expect(
        screen.getByText("1234 Oak St, Detroit, MI 48201"),
      ).toBeInTheDocument();
    });

    // Add a new state tab (Alabama is first available alphabetically)
    fireEvent.click(screen.getByRole("button", { name: /Add state/i }));
    fireEvent.click(screen.getByRole("button", { name: /Add Tab/i }));

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /^Alabama \(AL\)/i }),
      ).toBeInTheDocument();
      expect(storeMocks.savePublicRecordsSettings).toHaveBeenCalledWith(
        "user-1",
        expect.objectContaining({
          enabledStates: expect.arrayContaining(["AL"]),
        }),
      );
    });

    // Remove the Ohio tab
    fireEvent.click(
      screen.getByRole("button", { name: /Remove Ohio \(OH\) tab/i }),
    );

    await waitFor(() => {
      expect(
        screen.queryByRole("button", { name: /^Ohio \(OH\)/i }),
      ).toBeNull();
    });
  });

  it("Refresh adds the new records and leaves the saved ones alone", async () => {
    const saved = [{ ...mockRecords[0], notes: "Call Monday" }];
    const fresh = {
      ...mockRecords[0],
      id: "MI_9",
      address: "9 New St, Detroit, MI 48201",
    };
    const pulled = [{ ...mockRecords[0], amountDue: 5000 }, fresh];
    storeMocks.fetchPublicRecordsByState.mockResolvedValue(saved);
    storeMocks.addNewPublicRecords.mockResolvedValue([fresh]);
    storeMocks.savePublicRecordsStateMeta.mockResolvedValue({});
    serviceMocks.requestStatePublicRecordsPull.mockResolvedValue({
      records: pulled,
      persisted: false,
    });
    render(<PublicRecords currentUser={{ id: "user-1" }} />);
    await screen.findByText("1234 Oak St, Detroit, MI 48201");
    // Pulled today: opening the page doesn't pull again.
    expect(serviceMocks.requestStatePublicRecordsPull).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
    expect(
      await screen.findByText(
        /1 new Michigan record added. 1 skipped \(already on your list, or deleted before\)/,
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("9 New St, Detroit, MI 48201")).toBeInTheDocument();
    expect(storeMocks.addNewPublicRecords).toHaveBeenCalledWith(
      "MI",
      pulled,
      saved,
    );
    expect(serviceMocks.requestStatePublicRecordsPull).toHaveBeenCalledWith(
      "MI",
      { customFeeds: [], userId: "user-1" },
    );
  });

  it("pulls the states nobody refreshed for a week when the page opens", async () => {
    storeMocks.fetchPublicRecordsMeta.mockResolvedValue({
      ...allFresh(),
      GA: { lastRunAt: new Date(Date.now() - 8 * 86400000).toISOString() },
      OH: undefined,
    });
    storeMocks.savePublicRecordsStateMeta.mockResolvedValue({});
    const pull = serviceMocks.requestStatePublicRecordsPull;
    pull.mockResolvedValue({ records: [], persisted: false });
    render(<PublicRecords currentUser={{ id: "user-1" }} />);
    expect(
      await screen.findByText(/Refreshed 2 of 2 states/),
    ).toBeInTheDocument();
    expect(pull.mock.calls.map(([code]) => code)).toEqual(["GA", "OH"]);
  });

  it("deletes only leads whose lookup finished with no number, and nobody worked", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    const lead = (id, extra) => ({
      ...mockRecords[0],
      id,
      address: `${id} Oak St, Detroit, MI 48201`,
      ...extra,
    });
    const done = { checkedAt: "2026-12-27", phones: [], lookupFinished: true };
    storeMocks.fetchAllPublicRecords.mockResolvedValue([
      lead("dead", { skipTrace: done }),
      lead("untraced", {}),
      lead("failed", { skipTrace: { ...done, lookupFinished: false } }),
      lead("older", { skipTrace: { checkedAt: "2026-12-26", phones: [] } }),
      lead("noted", { skipTrace: done, notes: "Cousin knows them" }),
      lead("sent", { skipTrace: done, sentToLeads: true }),
      lead("phone", { skipTrace: { ...done, phones: ["206-555-0100"] } }),
    ]);
    render(<PublicRecords currentUser={{ id: "user-1" }} />);
    fireEvent.click(
      await screen.findByRole("button", {
        name: "Delete leads with no numbers (1)",
      }),
    );
    await waitFor(() =>
      expect(storeMocks.deletePublicRecords).toHaveBeenCalledWith([
        expect.objectContaining({ id: "dead" }),
      ]),
    );
    expect(confirm.mock.calls[0][0]).toMatch(/5 more with no number/);
    confirm.mockRestore();
  });

  it("Refresh All pulls every tab, added ones too, and names any that fail", async () => {
    const states = ["MI", "GA", "OH", "OK", "WA", "AL"];
    storeMocks.fetchPublicRecordsSettings.mockResolvedValue({
      customFeeds: [],
      autoPullWeekly: true,
      enabledStates: states,
    });
    storeMocks.savePublicRecordsStateMeta.mockResolvedValue({});
    const pull = serviceMocks.requestStatePublicRecordsPull;
    pull.mockImplementation(async (code) => {
      if (code === "GA") throw new Error("Timed out");
      return { records: [], persisted: false };
    });
    render(<PublicRecords currentUser={{ id: "user-1" }} />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Refresh All 6" }),
    );
    expect(
      await screen.findByText(/Refreshed 5 of 6 states/),
    ).toHaveTextContent("Couldn't refresh GA: Timed out");
    expect(pull.mock.calls.map(([code]) => code)).toEqual(states);
    // GA is still due, so the weekly job must not skip its run.
    expect(storeMocks.savePublicRecordsGlobalMeta).not.toHaveBeenCalled();
    pull.mockReset();
  });

  it("Skip Trace deletes a lead with no number only after a finished lookup, if nobody worked it", async () => {
    const lead = (id, extra) => ({
      ...mockRecords[0],
      id,
      address: `${id} Oak St, Detroit, MI 48201`,
      ...extra,
    });
    storeMocks.fetchAllPublicRecords.mockResolvedValue([
      lead("dead"),
      lead("nocredits"),
      lead("noted", { notes: "Call Monday" }),
      lead("hasphone", { skipTrace: { phones: ["206-555-0100"] } }),
      lead("found"),
    ]);
    serviceMocks.requestSkipTraceRecord.mockImplementation(async ({ id }) => ({
      skipTrace: {
        status: id === "found" ? "found" : "not_found",
        lookupFinished: id !== "nocredits",
        phones: id === "found" ? [{ number: "(206) 555-0111" }] : [],
        emails: [],
        message: "",
      },
    }));
    const { container } = render(
      <PublicRecords currentUser={{ id: "user-1" }} />,
    );
    await screen.findByText("dead Oak St, Detroit, MI 48201");
    container
      .querySelectorAll("tbody td.buyer-checkbox-cell input[type=checkbox]")
      .forEach((box) => fireEvent.click(box));
    fireEvent.click(screen.getByRole("button", { name: "Skip Trace (4)" }));
    expect(
      await screen.findByText(/saved 1 with phone numbers, deleted 1/),
    ).toHaveTextContent("Kept 2");
    expect(
      screen.getByText(/Skipped 1 already skip traced/),
    ).toBeInTheDocument();
    expect(
      storeMocks.deletePublicRecords.mock.calls.map(([list]) =>
        list.map((r) => r.id),
      ),
    ).toEqual([["dead"]]);
    // Already skip-traced lead is not looked up again during batch Skip Trace.
    expect(
      serviceMocks.requestSkipTraceRecord.mock.calls.map(([r]) => r.id),
    ).not.toContain("hasphone");
    expect(
      storeMocks.updatePublicRecord.mock.calls.map(([id]) => id),
    ).not.toContain("hasphone");
    serviceMocks.requestSkipTraceRecord.mockReset();
  });

  it("deletes only the selected records the filters still show", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    storeMocks.fetchAllPublicRecords.mockResolvedValue([
      mockRecords[0],
      { ...mockRecords[0], id: "MI_2", address: "9 Elm St, Detroit, MI 48201" },
    ]);
    const { container } = render(
      <PublicRecords currentUser={{ id: "user-1" }} />,
    );
    await screen.findByText("9 Elm St, Detroit, MI 48201");
    container
      .querySelectorAll("tbody td.buyer-checkbox-cell input[type=checkbox]")
      .forEach((box) => fireEvent.click(box));
    expect(
      screen.getByRole("button", { name: "Delete (2)" }),
    ).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText(/search/i), {
      target: { value: "9 Elm" },
    });
    // A delete that fails says so and keeps the record.
    storeMocks.deletePublicRecords.mockRejectedValueOnce(new Error("offline"));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    fireEvent.click(await screen.findByRole("button", { name: "Delete (1)" }));
    expect(
      await screen.findByText(/Couldn't delete 9 Elm St/),
    ).toBeInTheDocument();
    log.mockRestore();
    fireEvent.click(screen.getByRole("button", { name: "Delete (1)" }));
    await waitFor(() =>
      expect(
        screen.queryByText("9 Elm St, Detroit, MI 48201"),
      ).not.toBeInTheDocument(),
    );
    expect(storeMocks.deletePublicRecords).toHaveBeenLastCalledWith([
      expect.objectContaining({ id: "MI_2" }),
    ]);
    confirm.mockRestore();
  });

  it("shows skip trace status on mobile card summary aside", async () => {
    const { container } = render(
      <PublicRecords currentUser={{ id: "user-1" }} />,
    );
    await screen.findByText("1234 Oak St, Detroit, MI 48201");
    expect(
      container.querySelector(".acc-card-summary-aside")?.textContent,
    ).toBe("Not skip traced");

    fireEvent.click(
      screen.getByRole("button", { name: /^Washington \(WA\)/i }),
    );
    expect(
      container.querySelector(".acc-card-summary-aside")?.textContent,
    ).toBe("Skip traced · 1 phone");
  });
});
