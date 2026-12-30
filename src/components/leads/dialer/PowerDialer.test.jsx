import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import PowerDialer from "./PowerDialer";
import { checkDial, fetchDialerToken } from "../../../services/dialerService";

vi.mock("../../../services/dialerService", () => ({
  fetchDialerToken: vi.fn(),
  checkDial: vi.fn(),
}));

// A stand-in for Twilio's Device: each connect() records a call whose
// events the test fires.
const calls = [];
// Set to a Twilio error to have the next connect() refused the way Twilio's
// SDK does it: an error event, then a rejection with no reason.
const refusal = vi.hoisted(() => ({ error: null }));
vi.mock("@twilio/voice-sdk", () => {
  class FakeCall {
    constructor(params) {
      this.params = params;
      this.handlers = {};
      this.disconnect = vi.fn(() => this.emit("disconnect"));
      this.mute = vi.fn();
      this.sendDigits = vi.fn();
    }
    on(event, fn) {
      this.handlers[event] = fn;
    }
    emit(event, arg) {
      this.handlers[event]?.(arg);
    }
  }
  class Device {
    on(event, fn) {
      if (event === "error") this.onError = fn;
    }
    async connect({ params }) {
      if (refusal.error) {
        this.onError(refusal.error);
        return Promise.reject();
      }
      const call = new FakeCall(params);
      calls.push(call);
      return call;
    }
    disconnectAll() {}
    destroy() {}
  }
  return { Device };
});

const leads = [
  { id: "a", firstName: "Ann", phone: "206-555-0123", address: "1 Oak St" },
  { id: "b", firstName: "Bob", phone: "509-555-0199", address: "2 Elm St" },
];

function renderDialer(props = {}) {
  const onLog = vi.fn().mockResolvedValue(undefined);
  const onClose = vi.fn();
  render(
    <PowerDialer
      queue={leads}
      currentUser={{ id: "u1" }}
      getLead={(id) => leads.find((l) => l.id === id)}
      onLog={onLog}
      onClose={onClose}
      {...props}
    />,
  );
  return { onLog, onClose };
}

describe("PowerDialer", () => {
  beforeEach(() => {
    calls.length = 0;
    refusal.error = null;
    fetchDialerToken.mockResolvedValue("token");
    checkDial.mockResolvedValue({ ok: true, reasons: [] });
  });
  afterEach(() => vi.clearAllMocks());

  it("asks for a refresh when a new version removed the calling files", async () => {
    fetchDialerToken.mockRejectedValueOnce(
      new TypeError(
        "Failed to fetch dynamically imported module: https://crm.test/assets/twilio-old.js",
      ),
    );
    renderDialer();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /new version of the CRM is out\. Refresh the page/,
    );
    expect(
      screen.getByRole("button", { name: "Refresh page" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  });

  it("dials each lead in turn and logs how the call went", async () => {
    const { onLog } = renderDialer();
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0].params).toEqual({
      To: "+12065550123",
      leadId: "a",
      phone: "+12065550123",
    });
    expect(checkDial).toHaveBeenCalledWith({
      userId: "u1",
      leadId: "a",
      phone: "+12065550123",
    });
    expect(screen.getByText("Ann")).toBeInTheDocument();

    act(() => calls[0].emit("accept"));
    expect(screen.getByText(/On the call with/)).toBeInTheDocument();
    act(() => calls[0].emit("disconnect"));

    fireEvent.change(screen.getByLabelText("Notes for this call"), {
      target: { value: "Wants $150k" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Talked" }));

    await waitFor(() => expect(calls).toHaveLength(2));
    expect(onLog).toHaveBeenCalledWith(
      leads[0],
      expect.objectContaining({
        outcome: "talked",
        notes: "Wants $150k",
        counted: true,
      }),
    );
    expect(screen.getByText("Bob")).toBeInTheDocument();
    expect(screen.getByLabelText("Notes for this call")).toHaveValue("");
  });

  it("logs an unanswered call as No answer on its own", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const { onLog } = renderDialer();
      await waitFor(() => expect(calls).toHaveLength(1));
      act(() => calls[0].emit("disconnect"));
      expect(screen.getByText(/Logging "No answer"/)).toBeInTheDocument();
      for (let i = 0; i < 5; i += 1) {
        await act(async () => {
          await vi.advanceTimersByTimeAsync(1000);
        });
      }
      await waitFor(() =>
        expect(onLog).toHaveBeenCalledWith(
          leads[0],
          expect.objectContaining({
            outcome: "no_answer",
            notes: "",
            counted: true,
          }),
        ),
      );
      await waitFor(() => expect(calls).toHaveLength(2));
    } finally {
      vi.useRealTimers();
    }
  });

  it("counts the call once, as soon as it's answered", async () => {
    const onCalled = vi.fn();
    const { onLog } = renderDialer({ onCalled });
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(onCalled).not.toHaveBeenCalled();
    act(() => calls[0].emit("accept"));
    expect(onCalled).toHaveBeenCalledTimes(1);
    expect(onCalled).toHaveBeenCalledWith(leads[0]);
    // Calling the same lead again isn't another call on it.
    fireEvent.click(screen.getByRole("button", { name: "Hang up" }));
    act(() => calls[0].emit("disconnect"));
    fireEvent.click(screen.getByRole("button", { name: "Call again" }));
    await waitFor(() => expect(calls).toHaveLength(2));
    act(() => calls[1].emit("accept"));
    act(() => calls[1].emit("disconnect"));
    expect(onCalled).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Left voicemail" }));
    await waitFor(() =>
      expect(onLog).toHaveBeenCalledWith(
        leads[0],
        expect.objectContaining({
          outcome: "voicemail",
          notes: "",
          counted: true,
        }),
      ),
    );
  });

  it("counts an unanswered call when it rings out, not a failed one", async () => {
    const onCalled = vi.fn();
    renderDialer({ onCalled });
    await waitFor(() => expect(calls).toHaveLength(1));
    act(() => calls[0].emit("error", new Error("Connection error")));
    expect(onCalled).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Call again" }));
    await waitFor(() => expect(calls).toHaveLength(2));
    act(() => calls[1].emit("disconnect"));
    expect(onCalled).toHaveBeenCalledWith(leads[0]);
  });

  it("skipping a lead that was called still logs it, with the notes", async () => {
    const { onLog } = renderDialer();
    await waitFor(() => expect(calls).toHaveLength(1));
    act(() => calls[0].emit("accept"));
    fireEvent.change(screen.getByLabelText("Notes for this call"), {
      target: { value: "No asking price yet" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Skip/ }));
    await waitFor(() =>
      expect(onLog).toHaveBeenCalledWith(
        leads[0],
        expect.objectContaining({
          outcome: "talked",
          notes: "No asking price yet",
          counted: true,
        }),
      ),
    );
    await waitFor(() => expect(calls).toHaveLength(2));
    expect(screen.getByText("Bob")).toBeInTheDocument();
  });

  it("closing after a call logs it before closing", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    try {
      const { onLog, onClose } = renderDialer();
      await waitFor(() => expect(calls).toHaveLength(1));
      act(() => calls[0].emit("disconnect"));
      fireEvent.change(screen.getByLabelText("Notes for this call"), {
        target: { value: "Try evenings" },
      });
      fireEvent.click(document.querySelector(".modal-close"));
      await waitFor(() => expect(onClose).toHaveBeenCalled());
      expect(onLog).toHaveBeenCalledWith(
        leads[0],
        expect.objectContaining({
          outcome: "no_answer",
          notes: "Try evenings",
          counted: true,
        }),
      );
      // Nothing to lose, so no "unsaved notes" question.
      expect(confirm).not.toHaveBeenCalled();
    } finally {
      confirm.mockRestore();
    }
  });

  it("sends keypad presses to an answered call, clicked or typed", async () => {
    renderDialer();
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(screen.getByRole("button", { name: "Keypad" })).toBeDisabled();
    act(() => calls[0].emit("accept"));
    fireEvent.click(screen.getByRole("button", { name: "Keypad" }));
    const pad = screen.getByRole("group", { name: "Keypad" });
    expect(pad).toHaveFocus();
    fireEvent.click(screen.getByRole("button", { name: "1" }));
    fireEvent.keyDown(pad, { key: "2" });
    fireEvent.keyDown(pad, { key: "x" });
    fireEvent.click(screen.getByRole("button", { name: "Pound" }));
    expect(screen.getByLabelText("Keys pressed")).toHaveTextContent("12#");
    // Fast presses are spaced out, in order.
    expect(calls[0].sendDigits.mock.calls).toEqual([["1"]]);
    await waitFor(() =>
      expect(calls[0].sendDigits.mock.calls).toEqual([["1"], ["2"], ["#"]]),
    );
    // Typing notes isn't pressing keys.
    fireEvent.keyDown(screen.getByLabelText("Notes for this call"), {
      key: "5",
    });
    expect(calls[0].sendDigits).toHaveBeenCalledTimes(3);
    act(() => calls[0].emit("disconnect"));
    expect(screen.queryByRole("group", { name: "Keypad" })).toBeNull();
  });

  it("picking an outcome during a call hangs up first", async () => {
    const { onLog } = renderDialer();
    await waitFor(() => expect(calls).toHaveLength(1));
    act(() => calls[0].emit("accept"));
    fireEvent.click(screen.getByRole("button", { name: "Wrong number" }));
    expect(calls[0].disconnect).toHaveBeenCalled();
    await waitFor(() =>
      expect(onLog).toHaveBeenCalledWith(
        leads[0],
        expect.objectContaining({
          outcome: "wrong_number",
          notes: "",
          counted: true,
        }),
      ),
    );
  });

  it("shows why the server won't dial a lead, and doesn't call it", async () => {
    checkDial.mockResolvedValueOnce({
      ok: false,
      reasons: ["Outside calling hours."],
    });
    renderDialer();
    expect(
      await screen.findByText(/Not dialed: Outside calling hours\./),
    ).toBeInTheDocument();
    expect(calls).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: "Skip" }));
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0].params.leadId).toBe("b");
  });

  it("shows the setup error when the dialer can't start", async () => {
    fetchDialerToken.mockRejectedValueOnce(
      new Error("The power dialer isn't set up yet."),
    );
    renderDialer();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The power dialer isn't set up yet.",
    );
  });

  it("waits for notes after a conversation, then saves what was typed", async () => {
    const { onLog } = renderDialer();
    await waitFor(() => expect(calls).toHaveLength(1));
    act(() => calls[0].emit("accept"));
    fireEvent.click(screen.getByRole("button", { name: "Talked" }));
    expect(onLog).not.toHaveBeenCalled();
    expect(calls[0].disconnect).not.toHaveBeenCalled();
    const box = screen.getByLabelText("Notes for this call");
    expect(box).toHaveFocus();

    fireEvent.change(box, { target: { value: "Wants 3M" } });
    fireEvent.click(screen.getByRole("button", { name: "Save as Talked" }));
    await waitFor(() =>
      expect(onLog).toHaveBeenCalledWith(
        leads[0],
        expect.objectContaining({
          outcome: "talked",
          notes: "Wants 3M",
          counted: true,
        }),
      ),
    );
    await waitFor(() => expect(calls).toHaveLength(2));
  });

  it("adds a good lead to the CRM and dials the next one", async () => {
    const { onLog } = renderDialer();
    await waitFor(() => expect(calls).toHaveLength(1));
    act(() => calls[0].emit("accept"));
    fireEvent.change(screen.getByLabelText("Notes for this call"), {
      target: { value: "Ready to sell" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add to CRM" }));
    await waitFor(() =>
      expect(onLog).toHaveBeenCalledWith(
        leads[0],
        expect.objectContaining({
          outcome: "crm",
          notes: "Ready to sell",
          counted: true,
        }),
      ),
    );
    await waitFor(() => expect(calls).toHaveLength(2));
  });

  it("keeps the notes when the call can't be saved", async () => {
    const onLog = vi.fn().mockRejectedValue(new Error("offline"));
    renderDialer({ onLog });
    await waitFor(() => expect(calls).toHaveLength(1));
    act(() => calls[0].emit("accept"));
    const box = screen.getByLabelText("Notes for this call");
    fireEvent.change(box, { target: { value: "Wants 3M" } });
    fireEvent.click(screen.getByRole("button", { name: "Talked" }));
    expect(
      await screen.findByText(/Couldn't save this call/),
    ).toBeInTheDocument();
    expect(box).toHaveValue("Wants 3M");
    expect(calls).toHaveLength(1);
  });

  it("calls the same lead again, keeping the notes", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const { onLog } = renderDialer();
      await waitFor(() => expect(calls).toHaveLength(1));
      fireEvent.change(screen.getByLabelText("Notes for this call"), {
        target: { value: "Try evening" },
      });
      act(() => calls[0].emit("disconnect"));
      fireEvent.click(screen.getByRole("button", { name: "Call again" }));
      await waitFor(() => expect(calls).toHaveLength(2));
      expect(calls[1].params.leadId).toBe("a");
      expect(calls[1].params.To).toBe("+12065550123");
      expect(screen.getByLabelText("Notes for this call")).toHaveValue(
        "Try evening",
      );
      for (let i = 0; i < 6; i += 1) {
        await act(async () => {
          await vi.advanceTimersByTimeAsync(1000);
        });
      }
      expect(onLog).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("won't call again while the call is live: hang up first", async () => {
    renderDialer();
    await waitFor(() => expect(calls).toHaveLength(1));
    act(() => calls[0].emit("accept"));
    const again = screen.getByRole("button", { name: "Call again" });
    expect(again).toBeDisabled();
    fireEvent.click(again);
    expect(calls[0].disconnect).not.toHaveBeenCalled();
    expect(calls).toHaveLength(1);
    expect(screen.getByText(/On the call with/)).toBeInTheDocument();
  });

  it("reconnects to Twilio to call again after a failed call", async () => {
    refusal.error = Object.assign(new Error("ConnectionError (31005)"), {
      code: 31005,
    });
    renderDialer();
    await screen.findByText(/didn't go through/);
    const setups = fetchDialerToken.mock.calls.length;
    refusal.error = null;
    fireEvent.click(screen.getByRole("button", { name: "Call again" }));
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(fetchDialerToken.mock.calls.length).toBe(setups + 1);
    expect(calls[0].params.leadId).toBe("a");
    expect(await screen.findByText(/Ringing/)).toBeInTheDocument();
  });

  it("tries again when the dialer couldn't start", async () => {
    fetchDialerToken.mockRejectedValueOnce(new Error("Network down"));
    renderDialer();
    expect(await screen.findByRole("alert")).toHaveTextContent("Network down");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0].params.leadId).toBe("a");
  });

  it("says why Twilio refused the connection", async () => {
    refusal.error = Object.assign(new Error("AccessTokenInvalid (20101)"), {
      code: 20101,
    });
    renderDialer();
    expect(
      await screen.findByText(/Twilio rejected the CRM's login.*20101/),
    ).toBeInTheDocument();
    expect(screen.getByText(/didn't go through/)).toBeInTheDocument();
    expect(screen.queryByText(/no answer\./)).not.toBeInTheDocument();
  });

  it("doesn't log a failed call as No answer", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const { onLog } = renderDialer();
      await waitFor(() => expect(calls).toHaveLength(1));
      act(() => calls[0].emit("error", new Error("Connection error")));
      act(() => calls[0].emit("disconnect"));
      for (let i = 0; i < 6; i += 1) {
        await act(async () => {
          await vi.advanceTimersByTimeAsync(1000);
        });
      }
      expect(screen.getByText("Connection error")).toBeInTheDocument();
      expect(onLog).not.toHaveBeenCalled();
      expect(calls).toHaveLength(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("ends with a summary", async () => {
    renderDialer({ queue: [leads[0]] });
    await waitFor(() => expect(calls).toHaveLength(1));
    act(() => calls[0].emit("accept"));
    act(() => calls[0].emit("disconnect"));
    fireEvent.click(screen.getByRole("button", { name: "Left voicemail" }));
    expect(
      await screen.findByText("Power Dialer: finished"),
    ).toBeInTheDocument();
    expect(screen.getByText("Left voicemail: 1")).toBeInTheDocument();
  });

  describe("a lead with several numbers", () => {
    const cal = {
      id: "c",
      firstName: "Cal",
      phone: "206-555-0101",
      phones: ["206-555-0102", "206-555-0103"],
    };
    const queue = [cal, leads[1]];
    const getLead = (id) => queue.find((l) => l.id === id);
    const pick = (name) =>
      fireEvent.click(screen.getByRole("button", { name }));
    const start = async (props) => {
      const mocks = renderDialer({ queue, getLead, ...props });
      await waitFor(() => expect(calls).toHaveLength(1));
      return mocks;
    };
    const dialed = () => calls.map((c) => c.params.phone.slice(-4));

    it("tries each until you talk, then saves the lead once", async () => {
      const { onLog } = await start();
      act(() => calls[0].emit("accept"));
      pick("Wrong number");
      await waitFor(() => expect(calls).toHaveLength(2));
      const numbers = screen.getAllByRole("listitem");
      expect(numbers[0]).toHaveTextContent("(206) 555-0101Wrong number");
      expect(numbers[1]).toHaveClass("is-current");
      expect(numbers[2]).toHaveTextContent(/^\(206\) 555-0103$/);
      act(() => calls[1].emit("disconnect"));
      pick("Wrong number");
      await waitFor(() => expect(calls).toHaveLength(3));
      expect(onLog).not.toHaveBeenCalled();
      act(() => calls[2].emit("accept"));
      fireEvent.change(screen.getByLabelText("Notes for this call"), {
        target: { value: "Wants $150k" },
      });
      pick("Talked");
      await waitFor(() => expect(calls).toHaveLength(4));
      expect(dialed()).toEqual(["0101", "0102", "0103", "0199"]);
      expect(onLog).toHaveBeenCalledTimes(1);
      expect(onLog).toHaveBeenCalledWith(
        cal,
        expect.objectContaining({
          outcome: "talked",
          notes:
            "(206) 555-0101 wrong number; (206) 555-0102 wrong number; (206) 555-0103 talked: Wants $150k",
          counted: true,
        }),
      );
    });

    it("leaves the other numbers after Talked", async () => {
      const { onLog } = await start();
      act(() => calls[0].emit("accept"));
      fireEvent.change(screen.getByLabelText("Notes for this call"), {
        target: { value: "x" },
      });
      pick("Talked");
      await waitFor(() => expect(calls).toHaveLength(2));
      expect(dialed()).toEqual(["0101", "0199"]);
      expect(onLog).toHaveBeenCalledTimes(1);
    });

    it("Did not connect tries the next number, and isn't a bad lead", async () => {
      const { onLog } = await start();
      expect(screen.queryByRole("button", { name: "Do not call" })).toBeNull();
      expect(screen.queryByRole("button", { name: "Call back" })).toBeNull();
      expect(screen.queryByRole("button", { name: "Bad lead" })).toBeNull();
      act(() => calls[0].emit("accept"));
      pick("Did not connect");
      await waitFor(() => expect(calls).toHaveLength(2));
      expect(screen.getAllByRole("listitem")[0]).toHaveTextContent(
        "(206) 555-0101Did not connect",
      );
      act(() => calls[1].emit("disconnect"));
      pick("Wrong number");
      await waitFor(() => expect(calls).toHaveLength(3));
      act(() => calls[2].emit("disconnect"));
      pick("Did not connect");
      await waitFor(() => expect(onLog).toHaveBeenCalledTimes(1));
      expect(onLog.mock.calls[0][1]).toMatchObject({
        outcome: "no_connect",
        phoneResults: {
          2065550101: "no_connect",
          2065550102: "wrong_number",
          2065550103: "no_connect",
        },
      });
    });

    it("goes on by itself after no answer and failed calls", async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      try {
        const { onLog } = await start();
        const wait = async () => {
          for (let i = 0; i < 5; i += 1)
            await act(async () => {
              await vi.advanceTimersByTimeAsync(1000);
            });
        };
        act(() => calls[0].emit("disconnect"));
        expect(screen.getByText(/Calling the next number/)).toBeInTheDocument();
        await wait();
        await waitFor(() => expect(calls).toHaveLength(2));
        act(() => calls[1].emit("error", new Error("Unreachable")));
        await wait();
        await waitFor(() => expect(calls).toHaveLength(3));
        act(() => calls[2].emit("disconnect"));
        await wait();
        await waitFor(() => expect(calls).toHaveLength(4));
        expect(dialed()).toEqual(["0101", "0102", "0103", "0199"]);
        expect(onLog).toHaveBeenCalledTimes(1);
        expect(onLog.mock.calls[0][1]).toMatchObject({
          outcome: "no_answer",
          notes:
            "(206) 555-0101 no answer; (206) 555-0102 didn't go through; (206) 555-0103 no answer",
          counted: true,
          phoneResults: {
            2065550101: "no_answer",
            2065550102: "failed",
            2065550103: "no_answer",
          },
        });
      } finally {
        vi.useRealTimers();
      }
    });

    it("stops on a setup problem, which every number would have", async () => {
      await start();
      const mic = Object.assign(new Error("Denied"), { code: 31401 });
      act(() => calls[0].emit("error", mic));
      expect(screen.queryByText(/Calling the next number/)).toBeNull();
    });

    it("pauses before the next number, and resumes on it", async () => {
      await start();
      act(() => calls[0].emit("disconnect"));
      pick(/Pause/);
      pick("Left voicemail");
      expect(calls).toHaveLength(1);
      pick("Resume");
      await waitFor(() => expect(calls).toHaveLength(2));
      expect(dialed()).toEqual(["0101", "0102"]);
    });

    it("Skip saves the calls made and leaves the other numbers", async () => {
      const { onLog } = await start();
      act(() => calls[0].emit("accept"));
      pick("Wrong number");
      await waitFor(() => expect(calls).toHaveLength(2));
      pick("Skip");
      await waitFor(() => expect(calls).toHaveLength(3));
      expect(dialed()).toEqual(["0101", "0102", "0199"]);
      expect(onLog).toHaveBeenCalledWith(
        cal,
        expect.objectContaining({
          // Not "wrong_number", which would rate the lead bad.
          outcome: "no_answer",
          notes: "(206) 555-0101 wrong number",
          counted: true,
        }),
      );
    });

    it("saves the calls made when the next number is blocked", async () => {
      const { onLog } = await start();
      act(() => calls[0].emit("disconnect"));
      checkDial.mockResolvedValueOnce({ ok: false, reasons: ["On the list."] });
      pick("Left voicemail");
      await screen.findByText(/Not dialed/);
      pick("Skip");
      await waitFor(() => expect(calls).toHaveLength(2));
      expect(dialed()).toEqual(["0101", "0199"]);
      expect(onLog.mock.calls[0][1].outcome).toBe("voicemail");
    });
  });
});
