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
    expect(onLog).toHaveBeenCalledWith(leads[0], {
      outcome: "talked",
      notes: "Wants $150k",
      counted: true,
    });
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
        expect(onLog).toHaveBeenCalledWith(leads[0], {
          outcome: "no_answer",
          notes: "",
          counted: true,
        }),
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
    fireEvent.click(screen.getByRole("button", { name: "Call again" }));
    await waitFor(() => expect(calls).toHaveLength(2));
    act(() => calls[1].emit("accept"));
    act(() => calls[1].emit("disconnect"));
    expect(onCalled).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Left voicemail" }));
    await waitFor(() =>
      expect(onLog).toHaveBeenCalledWith(leads[0], {
        outcome: "voicemail",
        notes: "",
        counted: true,
      }),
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
      expect(onLog).toHaveBeenCalledWith(leads[0], {
        outcome: "talked",
        notes: "No asking price yet",
        counted: true,
      }),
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
      expect(onLog).toHaveBeenCalledWith(leads[0], {
        outcome: "no_answer",
        notes: "Try evenings",
        counted: true,
      });
      // Nothing to lose, so no "unsaved notes" question.
      expect(confirm).not.toHaveBeenCalled();
    } finally {
      confirm.mockRestore();
    }
  });

  it("picking an outcome during a call hangs up first", async () => {
    const { onLog } = renderDialer();
    await waitFor(() => expect(calls).toHaveLength(1));
    act(() => calls[0].emit("accept"));
    fireEvent.click(screen.getByRole("button", { name: "Bad lead" }));
    expect(calls[0].disconnect).toHaveBeenCalled();
    await waitFor(() =>
      expect(onLog).toHaveBeenCalledWith(leads[0], {
        outcome: "bad",
        notes: "",
        counted: true,
      }),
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
      expect(onLog).toHaveBeenCalledWith(leads[0], {
        outcome: "talked",
        notes: "Wants 3M",
        counted: true,
      }),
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
      expect(onLog).toHaveBeenCalledWith(leads[0], {
        outcome: "crm",
        notes: "Ready to sell",
        counted: true,
      }),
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

  it("hangs up and calls again during a call, without logging it", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const { onLog } = renderDialer();
      await waitFor(() => expect(calls).toHaveLength(1));
      act(() => calls[0].emit("accept"));
      fireEvent.change(screen.getByLabelText("Notes for this call"), {
        target: { value: "Line was breaking up" },
      });
      fireEvent.click(screen.getByRole("button", { name: "Call again" }));
      expect(calls[0].disconnect).toHaveBeenCalled();
      await waitFor(() => expect(calls).toHaveLength(2));
      expect(calls[1].params.leadId).toBe("a");
      expect(calls[1].params.To).toBe("+12065550123");
      expect(await screen.findByText(/Ringing/)).toBeInTheDocument();
      expect(screen.getByLabelText("Notes for this call")).toHaveValue(
        "Line was breaking up",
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
});
