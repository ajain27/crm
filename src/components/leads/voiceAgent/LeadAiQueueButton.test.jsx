import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import LeadAiQueueButton, { queueableLeads } from "./LeadAiQueueButton";

const leads = [
  { id: "a", phone: "(425) 555-0123" },
  { id: "b", phone: "425-555-0123" }, // same seller, another property
  { id: "c", phone: "" },
  { id: "d", phone: "206 555 0199" },
];

describe("queueableLeads", () => {
  it("keeps one lead per phone and leaves out leads without one", () => {
    const { leads: q, noPhone } = queueableLeads(leads);
    expect(q.map((l) => l.id)).toEqual(["a", "d"]);
    expect(noPhone).toBe(1);
  });
});

describe("LeadAiQueueButton", () => {
  it("is hidden with nothing selected", () => {
    const { container } = render(
      <LeadAiQueueButton selectedLeads={[]} listState={{}} onStart={vi.fn()} />,
    );
    expect(container.innerHTML).toBe("");
  });
  it("starts one queue for the selection and clears it", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const onStart = vi.fn().mockResolvedValue(true);
    const clearSelection = vi.fn();
    render(
      <LeadAiQueueButton
        selectedLeads={leads}
        listState={{ clearSelection }}
        onStart={onStart}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Call with AI \(2\)/ }));
    await waitFor(() => expect(clearSelection).toHaveBeenCalled());
    expect(onStart.mock.calls[0][0].map((l) => l.id)).toEqual(["a", "d"]);
  });
});
