import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import RentLog from "./RentLog";

const tenant = {
  id: "t1",
  name: "Amarie",
  monthlyRent: "$1,650",
  leaseStartDate: "2026-01-01",
  leaseEndDate: "",
  isCurrent: true,
  rentChanges: [{ from: "2026-03", rent: "$1,700" }],
};

describe("RentLog", () => {
  it("lists each month with its rent, marking the month the rent changed", () => {
    render(<RentLog tenant={tenant} />);
    fireEvent.click(screen.getByRole("button", { name: /rent log/i }));
    expect(screen.getByText("Jan 2026")).toBeInTheDocument();
    expect(screen.getByText("New rent")).toBeInTheDocument();
    expect(screen.getByText("Starting rent: $1,650")).toBeInTheDocument();
  });

  it("saves a rent change for the chosen month", () => {
    const onChange = vi.fn();
    render(<RentLog tenant={tenant} onChange={onChange} />);
    // The Change Rent form is visible without opening the log.
    fireEvent.change(screen.getByLabelText("Year the new rent starts"), {
      target: { value: "2026" },
    });
    fireEvent.change(screen.getByLabelText("Month the new rent starts"), {
      target: { value: "06" },
    });
    fireEvent.change(screen.getByLabelText("New monthly rent"), {
      target: { value: "1800" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Change Rent" }));

    const { target } = onChange.mock.calls[0][0];
    expect(target.name).toBe("rentChanges");
    expect(target.dataset.tenantId).toBe("t1");
    expect(target.value).toEqual([
      { from: "2026-03", rent: "$1,700" },
      { from: "2026-06", rent: "$1,800" },
    ]);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Rent set to $1,800 from Jun 2026",
    );
  });

  it("hides the Change Rent form when the window is read-only", () => {
    render(<RentLog tenant={tenant} />);
    expect(screen.queryByRole("button", { name: "Change Rent" })).toBeNull();
  });

  it("removes a rent change", () => {
    const onChange = vi.fn();
    render(<RentLog tenant={tenant} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: /rent log/i }));
    fireEvent.click(
      screen.getByRole("button", { name: "Remove rent change from Mar 2026" }),
    );
    expect(onChange.mock.calls[0][0].target.value).toEqual([]);
  });
});
