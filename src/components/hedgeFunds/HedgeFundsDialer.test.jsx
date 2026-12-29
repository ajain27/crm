// Hedge Funds with the real power dialer (HedgeFunds.test.jsx has a stand-in,
// which can't tell when the page hands the dialer the wrong props).
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { expect, it, vi } from "vitest";
import HedgeFunds from "./HedgeFunds";
import { saveHedgeFund } from "../../firebase/hedgeFundsStore";
import { checkDial, fetchDialerToken } from "../../services/dialerService";

vi.mock("../../firebase/hedgeFundsStore", () => ({
  fetchAllHedgeFunds: vi.fn(async () => [
    {
      id: "hf1",
      name: "Oak Fund",
      states: ["GA"],
      assetTypes: ["Land"],
      phone: "404-555-0123",
    },
  ]),
  saveHedgeFund: vi.fn(async (fund) => fund),
  deleteHedgeFundById: vi.fn(),
  seedMissingHedgeFunds: vi.fn(),
}));
vi.mock("../../services/dialerService", () => ({
  fetchDialerToken: vi.fn(async () => "token"),
  checkDial: vi.fn(async () => ({ ok: true, reasons: [] })),
}));

const calls = vi.hoisted(() => []);
vi.mock("@twilio/voice-sdk", () => ({
  Device: class {
    on() {}
    async connect({ params }) {
      const handlers = {};
      const call = {
        params,
        on: (event, fn) => (handlers[event] = fn),
        emit: (event) => handlers[event]?.(),
        disconnect() {},
      };
      calls.push(call);
      return call;
    }
    disconnectAll() {}
    destroy() {}
  },
}));

it("calls a fund from its Call button and saves how it went", async () => {
  render(<HedgeFunds currentUser={{ id: "u1" }} />);
  fireEvent.click(await screen.findByRole("button", { name: "Call Oak Fund" }));

  await waitFor(() => expect(calls).toHaveLength(1));
  expect(fetchDialerToken).toHaveBeenCalledWith("u1");
  expect(checkDial).toHaveBeenCalledWith({
    userId: "u1",
    leadId: "hedgefund:hf1",
    phone: "+14045550123",
  });
  expect(calls[0].params.To).toBe("+14045550123");

  act(() => calls[0].emit("accept"));
  act(() => calls[0].emit("disconnect"));
  // A fund can't become a deal.
  expect(
    screen.queryByRole("button", { name: "Add to CRM" }),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Left voicemail" }));
  await waitFor(() =>
    expect(saveHedgeFund).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "hf1",
        callCount: 1,
        phoneResults: { 4045550123: "voicemail" },
      }),
    ),
  );
});
