import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

const storeMocks = vi.hoisted(() => ({
  fetchReminders: vi.fn(),
  saveReminder: vi.fn(),
  deleteReminderById: vi.fn(),
}));

vi.mock("../../../firebase/remindersStore", () => storeMocks);

const { default: DashboardReminders } = await import("./DashboardReminders");

function todayKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate(),
  ).padStart(2, "0")}`;
}

describe("DashboardReminders", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    storeMocks.fetchReminders.mockResolvedValue([]);
    storeMocks.saveReminder.mockImplementation(async (r) => ({
      ...r,
      id: r.id || "rem_1",
    }));
    storeMocks.deleteReminderById.mockResolvedValue();
  });

  it("highlights a reminder due today at the top and lets you mark it done", async () => {
    storeMocks.fetchReminders.mockResolvedValue([
      {
        id: "rem_today",
        userId: "u1",
        text: "Call seller about Maple St",
        date: todayKey(),
        notes: "Offer deadline",
        done: false,
      },
      {
        id: "rem_future",
        userId: "u1",
        text: "Follow up on closing",
        date: "2099-01-15",
        done: false,
      },
    ]);

    render(<DashboardReminders currentUser={{ id: "u1" }} />);

    expect(
      await screen.findByText("Call seller about Maple St"),
    ).toBeInTheDocument();
    expect(screen.getByText("Reminder Today")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Upcoming Reminders \(1\)/i }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^Done$/i }));

    await waitFor(() => {
      expect(storeMocks.saveReminder).toHaveBeenCalledWith(
        expect.objectContaining({ id: "rem_today", done: true }),
      );
      expect(
        screen.queryByText("Call seller about Maple St"),
      ).not.toBeInTheDocument();
    });
  });

  it("adds a new reminder via the modal", async () => {
    render(<DashboardReminders currentUser={{ id: "u1" }} />);

    fireEvent.click(screen.getByRole("button", { name: /Add Reminder/i }));
    fireEvent.change(screen.getByPlaceholderText(/Call John Smith/i), {
      target: { value: "Review county probate list" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Save Reminder/i }));

    await waitFor(() => {
      expect(storeMocks.saveReminder).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: "u1",
          text: "Review county probate list",
          date: todayKey(),
          done: false,
        }),
      );
      expect(
        screen.getByText("Review county probate list"),
      ).toBeInTheDocument();
    });
  });

  it("lets the user pick a date from the inline calendar control", async () => {
    render(<DashboardReminders currentUser={{ id: "u1" }} />);

    fireEvent.click(screen.getByRole("button", { name: /Add Reminder/i }));
    fireEvent.change(screen.getByPlaceholderText(/Call John Smith/i), {
      target: { value: "Send follow-up email" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Pick reminder date/i }),
    );
    fireEvent.click(screen.getByRole("button", { name: /^Tomorrow$/i }));
    fireEvent.click(screen.getByRole("button", { name: /Save Reminder/i }));

    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowKey = `${tomorrow.getFullYear()}-${String(
      tomorrow.getMonth() + 1,
    ).padStart(2, "0")}-${String(tomorrow.getDate()).padStart(2, "0")}`;

    await waitFor(() => {
      expect(storeMocks.saveReminder).toHaveBeenCalledWith(
        expect.objectContaining({
          text: "Send follow-up email",
          date: tomorrowKey,
        }),
      );
    });
  });

  it("edits a reminder's text, date and notes, and Add starts empty after", async () => {
    const saved = {
      id: "r1",
      userId: "u1",
      text: "Call Ann",
      date: "2099-01-15",
      notes: "Offer",
      done: false,
      createdAt: "2026-12-01T00:00:00Z",
    };
    storeMocks.fetchReminders.mockResolvedValue([saved]);
    render(<DashboardReminders currentUser={{ id: "u1" }} />);
    fireEvent.click(
      await screen.findByRole("button", { name: /Upcoming Reminders/ }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Edit reminder Call Ann" }),
    );
    const text = screen.getByPlaceholderText(/Call John Smith/i);
    expect(text).toHaveValue("Call Ann");
    expect(screen.getByPlaceholderText(/Extra details/)).toHaveValue("Offer");
    fireEvent.change(text, { target: { value: "Call Ann back" } });
    fireEvent.click(
      screen.getByRole("button", { name: /Pick reminder date/i }),
    );
    fireEvent.click(screen.getByRole("button", { name: /^Today$/i }));

    // Not saved: the window stays open with the edits.
    storeMocks.saveReminder.mockRejectedValueOnce(new Error("offline"));
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));
    expect(await screen.findByText("offline")).toBeInTheDocument();
    expect(text).toHaveValue("Call Ann back");

    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));
    // Moved to today, once.
    expect(await screen.findByText("Reminder Today")).toBeInTheDocument();
    expect(screen.getAllByText("Call Ann back")).toHaveLength(1);
    expect(storeMocks.saveReminder).toHaveBeenLastCalledWith({
      ...saved,
      text: "Call Ann back",
      date: todayKey(),
    });

    fireEvent.click(screen.getByRole("button", { name: /Add Reminder/i }));
    expect(screen.getByPlaceholderText(/Call John Smith/i)).toHaveValue("");
  });

  it("says so when the reminders can't load", async () => {
    storeMocks.fetchReminders.mockRejectedValue(new Error("offline"));
    render(<DashboardReminders currentUser={{ id: "u1" }} />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Couldn't load your reminders/,
    );
  });

  it("keeps a reminder on screen when Done or delete doesn't save", async () => {
    storeMocks.fetchReminders.mockResolvedValue([
      {
        id: "r1",
        userId: "u1",
        text: "Call Ann",
        date: todayKey(),
        done: false,
      },
    ]);
    storeMocks.saveReminder.mockRejectedValue(new Error("offline"));
    storeMocks.deleteReminderById.mockRejectedValueOnce(new Error("offline"));
    render(<DashboardReminders currentUser={{ id: "u1" }} />);

    fireEvent.click(await screen.findByRole("button", { name: /^Done$/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Couldn't mark "Call Ann" as done/,
    );
    expect(screen.getByText("Call Ann")).toBeInTheDocument();

    const remove = screen.getByRole("button", { name: /Delete reminder/ });
    fireEvent.click(remove);
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        /Couldn't delete "Call Ann"/,
      ),
    );
    expect(screen.getByText("Call Ann")).toBeInTheDocument();

    // Trying again works, and clears the message.
    fireEvent.click(remove);
    await waitFor(() =>
      expect(screen.queryByText("Call Ann")).not.toBeInTheDocument(),
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
