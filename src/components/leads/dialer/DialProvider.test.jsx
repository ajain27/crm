import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import DialProvider from "./DialProvider";
import DialLink from "./DialLink";
import {
  moveCallToDeal,
  openDialContact,
  saveDialContactCall,
} from "../../../firebase/dialContactStore";

vi.mock("../../../firebase/dialContactStore", () => ({
  openDialContact: vi.fn(),
  saveDialContactCall: vi.fn().mockResolvedValue(),
  subscribeDialContacts: (userId, onData) => {
    saved.onData = onData;
    return () => {};
  },
  moveCallToDeal: vi.fn().mockResolvedValue(),
}));
const saved = vi.hoisted(() => ({ onData: null }));
const dialer = vi.hoisted(() => ({ props: null }));
vi.mock("./PowerDialer", () => ({
  default: (props) => {
    dialer.props = props;
    return <div>Power Dialer: {props.getLead().sellerName}</div>;
  },
}));

const agent = { name: "Donna", address: "1 Oak St, Butler, GA 31006" };
const app = (enabled = true, phone = "706-563-6512 x4") =>
  render(
    <DialProvider currentUser={{ id: "u1" }} enabled={enabled}>
      <DialLink phone={phone} contact={agent} />
    </DialProvider>,
  );

beforeEach(() => {
  vi.clearAllMocks();
  dialer.props = null;
  openDialContact.mockImplementation(async (userId, contact) => ({
    ...contact,
    id: "u1_17065636512",
    callCount: 1,
    notes: "Call 1: No answer",
  }));
});

describe("DialProvider", () => {
  it("saves the contact, dials it, and keeps the call's notes", async () => {
    app();
    await act(async () => fireEvent.click(screen.getByRole("button")));
    expect(openDialContact).toHaveBeenCalledWith(
      "u1",
      expect.objectContaining({ ...agent, phone: "+17065636512" }),
    );
    expect(screen.getByText("Power Dialer: Donna")).toBeInTheDocument();
    expect(dialer.props.queue[0].id).toBe("contact:u1_17065636512");

    await act(async () =>
      dialer.props.onLog(dialer.props.queue[0], {
        outcome: "talked",
        notes: "Still available",
        phoneResults: { 7065636512: "talked" },
      }),
    );
    expect(saveDialContactCall).toHaveBeenCalledWith(
      "u1_17065636512",
      expect.objectContaining({
        callCount: 2,
        notes: expect.stringMatching(
          /^Call 1: No answer\nCall 2 .*Still available$/,
        ),
      }),
      undefined,
    );
    act(() => dialer.props.onClose());
    expect(screen.queryByText(/Power Dialer/)).toBeNull();
  });

  it("says so when a number can't be dialed", async () => {
    const alert = vi.spyOn(window, "alert").mockImplementation(() => {});
    app(true, "555-0123");
    await act(async () => fireEvent.click(screen.getByRole("button")));
    expect(alert).toHaveBeenCalledWith(expect.stringContaining("555-0123"));
    expect(openDialContact).not.toHaveBeenCalled();
    alert.mockRestore();
  });

  it("shows plain text to users who can't dial", () => {
    app(false);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
  });

  describe("calls about a listing", () => {
    const home = "1017 E Grand Blvd, Detroit, MI 48207";
    const deal = {
      id: "d1",
      address: "1017 E Grand Blvd",
      city: "Detroit",
      state: "MI",
      zipCode: "48207",
    };
    const provider = (deals) => (
      <DialProvider currentUser={{ id: "u1" }} enabled deals={deals}>
        <DialLink
          phone="313-404-7653"
          contact={{ name: "Alan", address: home, source: "On Market Deals" }}
        />
      </DialProvider>
    );
    const line = "Call to Alan (12/31/2026): Wants $120K";

    it("keeps the call for the home's deal", async () => {
      render(provider([]));
      await act(async () => fireEvent.click(screen.getByRole("button")));
      await act(async () =>
        dialer.props.onLog(dialer.props.queue[0], {
          outcome: "talked",
          notes: "Wants $120K",
        }),
      );
      expect(saveDialContactCall.mock.calls[0][2]).toEqual({
        address: home,
        line: expect.stringMatching(/^Call to Alan \(.+\): Wants \$120K$/),
        outcome: "talked",
        at: expect.any(String),
      });
    });

    it("puts it on the deal once the home is in the CRM, and only once", () => {
      const { rerender } = render(provider([]));
      const contact = { id: "c1", pendingCalls: [{ address: home, line }] };
      act(() => saved.onData([contact]));
      expect(moveCallToDeal).not.toHaveBeenCalled();
      rerender(provider([{ ...deal, id: "x", address: "5 Elm St" }, deal]));
      rerender(provider([{ ...deal }]));
      expect(moveCallToDeal).toHaveBeenCalledTimes(1);
      expect(moveCallToDeal).toHaveBeenCalledWith("c1", "d1", {
        address: home,
        line,
      });
    });

    it("recovers the last call saved before this was kept", () => {
      render(provider([deal]));
      act(() =>
        saved.onData([
          {
            id: "c1",
            name: "Alan",
            address: home,
            source: "On Market Deals",
            notes:
              "Call 1 (12/30/2026): About another home\nCall 2 (12/31/2026): Wants $120K",
          },
          {
            id: "c2",
            address: home,
            source: "Title",
            notes: "Call 1 (1/1): x",
          },
        ]),
      );
      expect(moveCallToDeal.mock.calls).toEqual([
        ["c1", "d1", { address: home, line }],
      ]);
    });
  });
});
