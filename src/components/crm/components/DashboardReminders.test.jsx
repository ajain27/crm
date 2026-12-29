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
});
