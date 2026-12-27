import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import PotentialLeads from "../PotentialLeads";

// The power dialer opened from the Cold Calling tab, down to what's saved.
vi.mock("../../../services/dialerService", () => ({
  fetchDialerToken: vi.fn().mockResolvedValue("token"),
  checkDial: vi.fn().mockResolvedValue({ ok: true, reasons: [] }),
}));
// Each call's event handlers, to answer it in a test.
const placed = vi.hoisted(() => []);
vi.mock("@twilio/voice-sdk", () => ({
  Device: class {
    on() {}
    async connect() {
      const handlers = {};
      placed.push(handlers);
      return {
        on(event, fn) {
          handlers[event] = fn;
        },
        disconnect() {},
        mute() {},
      };
    }
    disconnectAll() {}
    destroy() {}
  },
}));

const leads = [
  {
    id: "a",
    firstName: "Ann",
    phone: "206-555-0123",
    address: "1 Oak St, Seattle, WA 98101",
    source: "Cold Call",
    notes: "Owner lives there",
    dateAdded: "2026-12-02",
  },
  {
    id: "b",
    firstName: "Bob",
    phone: "509-555-0199",
    address: "2 Elm St, Spokane, WA 99201",
    source: "Cold Call",
    dateAdded: "2026-12-01",
  },
];

function renderLeads(props) {
  const spies = {
    saveDeal: vi.fn().mockResolvedValue(undefined),
    updateLeadPatch: vi.fn().mockResolvedValue(undefined),
    deleteLeadById: vi.fn().mockResolvedValue(undefined),
    setActiveView: vi.fn(),
    ...props,
  };
  function Page() {
    const [current, setLeads] = useState(leads);
    const [deals, setDeals] = useState(props?.deals || []);
    return (
      <PotentialLeads
        currentUser={{ id: "u1" }}
        initialTab="coldcall"
        saveLead={vi.fn()}
        saveLeadFile={vi.fn()}
        fetchLeadFile={vi.fn()}
        deleteLeadFileById={vi.fn()}
        {...spies}
        leads={current}
        setLeads={setLeads}
        deals={deals}
        setDeals={setDeals}
      />
    );
  }
  render(<Page />);
  return spies;
}

async function dialAndType(text) {
  fireEvent.click(screen.getByRole("button", { name: "Power dial (2)" }));
  await screen.findByText(/Ringing \(206\) 555-0123/);
  fireEvent.change(screen.getByLabelText("Notes for this call"), {
    target: { value: text },
  });
}

describe("power dialer on the Cold Calling tab", () => {
  beforeEach(() => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    vi.spyOn(window, "alert").mockImplementation(() => {});
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue({ ok: true, json: async () => ({ leads: [] }) }),
    );
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it.each(["Bad lead", "Wrong number"])(
    "%s rates the lead thumbs down (bad), so it moves to Bad Leads",
    async (button) => {
      const { updateLeadPatch } = renderLeads();
      fireEvent.click(screen.getByRole("button", { name: "Power dial (2)" }));
      await screen.findByText(/Ringing \(206\) 555-0123/);
      fireEvent.click(screen.getByRole("button", { name: button }));
      await waitFor(() =>
        expect(updateLeadPatch).toHaveBeenCalledWith("a", { quality: "bad" }),
      );
    },
  );

  it("tags the number with how the call went, in the list and on the lead", async () => {
    const { updateLeadPatch } = renderLeads();
    await dialAndType("Hung up");
    fireEvent.click(screen.getByRole("button", { name: "Left voicemail" }));
    await waitFor(() => expect(updateLeadPatch).toHaveBeenCalled());
    expect(updateLeadPatch.mock.calls[0][1].phoneResults).toEqual({
      2065550123: "voicemail",
    });
    const tags = document.querySelectorAll("td .phone-result");
    expect([...tags].map((t) => t.textContent)).toContain("Left voicemail");
  });

  it("saves what was typed in the lead's notes", async () => {
    const { updateLeadPatch } = renderLeads();
    await dialAndType("Wants 3M");
    fireEvent.click(screen.getByRole("button", { name: "Talked" }));
    await waitFor(() => expect(updateLeadPatch).toHaveBeenCalled());
    const [id, patch] = updateLeadPatch.mock.calls[0];
    expect(id).toBe("a");
    expect(patch.notes).toMatch(
      /^Owner lives there\n\nCall 1 \([^)]+\): Wants 3M$/,
    );
  });

  it("counts the call only when an outcome is picked, not when it's answered", async () => {
    placed.length = 0;
    const { updateLeadPatch } = renderLeads();
    await dialAndType("No asking price yet");
    act(() => placed[0].accept());
    // Mid-call nothing is saved, so the lead stays where it is in the list
    // (e.g. a "Not called" filter) until the call is logged.
    await act(async () => {});
    expect(updateLeadPatch).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Talked" }));
    await waitFor(() => expect(updateLeadPatch).toHaveBeenCalledTimes(1));
    const [id, patch] = updateLeadPatch.mock.calls[0];
    expect(id).toBe("a");
    expect(patch.callCount).toBe(1);
    expect(patch.notes).toMatch(/Call 1 \([^)]+\): No asking price yet$/);
  });

  it("logs the call with its notes when the dialer is closed without an outcome", async () => {
    placed.length = 0;
    const { updateLeadPatch } = renderLeads();
    await dialAndType("No asking price yet");
    act(() => placed[0].accept());
    fireEvent.click(document.querySelector(".modal-close"));
    await waitFor(() => expect(updateLeadPatch).toHaveBeenCalledTimes(1));
    const [id, patch] = updateLeadPatch.mock.calls[0];
    expect(id).toBe("a");
    expect(patch).toMatchObject({ callCount: 1, lastCallOutcome: "talked" });
    expect(patch.notes).toMatch(
      /^Owner lives there\n\nCall 1 \([^)]+\): No asking price yet$/,
    );
    await waitFor(() =>
      expect(screen.queryByLabelText("Notes for this call")).toBeNull(),
    );
  });

  it("adds to the CRM when it's picked before the notes are typed, and says so", async () => {
    placed.length = 0;
    const { saveDeal, deleteLeadById } = renderLeads();
    fireEvent.click(screen.getByRole("button", { name: "Power dial (2)" }));
    await screen.findByText(/Ringing \(206\) 555-0123/);
    act(() => placed[0].accept());
    fireEvent.click(screen.getByRole("button", { name: "Add to CRM" }));
    fireEvent.change(screen.getByLabelText("Notes for this call"), {
      target: { value: "Ready to sell" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Save and add to CRM/ }),
    );
    await waitFor(() => expect(saveDeal).toHaveBeenCalledTimes(1));
    expect(deleteLeadById).toHaveBeenCalledWith("a");
    expect(
      await screen.findByText(
        "Ann was added to the CRM. It's on the Dashboard now.",
      ),
    ).toBeInTheDocument();
  });

  it("moves a good lead to the CRM with the call's notes, and keeps dialing", async () => {
    const { saveDeal, deleteLeadById, setActiveView } = renderLeads();
    await dialAndType("Ready to sell");
    fireEvent.click(screen.getByRole("button", { name: "Add to CRM" }));
    await screen.findByText(/Ringing \(509\) 555-0199/);
    expect(saveDeal).toHaveBeenCalledTimes(1);
    expect(saveDeal.mock.calls[0][0]).toMatchObject({
      address: "1 Oak St",
      notes: expect.stringMatching(
        /Owner lives there\n\nCall 1 \([^)]+\): Ready to sell/,
      ),
    });
    expect(deleteLeadById).toHaveBeenCalledWith("a");
    expect(setActiveView).not.toHaveBeenCalled();
  });

  it("logs the call on the lead when it's already in the CRM", async () => {
    const { saveDeal, updateLeadPatch, deleteLeadById } = renderLeads({
      deals: [
        {
          id: "d1",
          address: "1 Oak St",
          city: "Seattle",
          state: "WA",
          zipCode: "98101",
        },
      ],
    });
    await dialAndType("Ready to sell");
    fireEvent.click(screen.getByRole("button", { name: "Add to CRM" }));
    await waitFor(() => expect(updateLeadPatch).toHaveBeenCalled());
    expect(updateLeadPatch.mock.calls[0][1]).toMatchObject({
      lastCallOutcome: "talked",
      notes: expect.stringContaining("Ready to sell"),
    });
    expect(window.alert).toHaveBeenCalled();
    expect(saveDeal).not.toHaveBeenCalled();
    expect(deleteLeadById).not.toHaveBeenCalled();
    expect(
      await screen.findByText(
        "Ann wasn't added to the CRM, so the call was saved as Talked.",
      ),
    ).toBeInTheDocument();
  });

  it("is on every lead list, and rates a PPC lead bad with its own rating", async () => {
    const all = [
      {
        id: "r",
        firstName: "Res",
        phone: "2065550101",
        leadType: "residential",
        source: "Propwire",
      },
      { id: "c", name: "Com", phone: "2065550102", leadType: "commercial" },
      {
        id: "p",
        firstName: "Ppc",
        phone: "2065550103",
        ppcSource: true,
        source: "Website",
      },
      { id: "l", firstName: "Ppl", phone: "2065550104", source: "Leadzolo" },
    ];
    const updateLeadPatch = vi.fn().mockResolvedValue(undefined);
    function Page() {
      const [current, setLeads] = useState(all);
      return (
        <PotentialLeads
          currentUser={{ id: "u1" }}
          saveLead={vi.fn()}
          saveLeadFile={vi.fn()}
          fetchLeadFile={vi.fn()}
          deleteLeadFileById={vi.fn()}
          deleteLeadById={vi.fn()}
          saveDeal={vi.fn()}
          setActiveView={vi.fn()}
          updateLeadPatch={updateLeadPatch}
          leads={current}
          setLeads={setLeads}
          deals={[]}
          setDeals={vi.fn()}
        />
      );
    }
    render(<Page />);
    for (const tab of [
      /^Residential/,
      /^Commercial/,
      /^PPL Leads/,
      /^PPC Leads/,
    ]) {
      fireEvent.click(screen.getByRole("button", { name: tab }));
      expect(
        screen.getByRole("button", { name: "Power dial (1)" }),
      ).toBeInTheDocument();
    }
    fireEvent.click(screen.getByRole("button", { name: "Power dial (1)" }));
    await screen.findByText(/Ringing \(206\) 555-0103/);
    fireEvent.click(screen.getByRole("button", { name: "Bad lead" }));
    await waitFor(() =>
      expect(updateLeadPatch).toHaveBeenCalledWith("p", {
        ppcQuality: "bad",
        ppcBadReason: "Marked in the power dialer",
      }),
    );
  });
});
