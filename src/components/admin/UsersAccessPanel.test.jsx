import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const fsMocks = vi.hoisted(() => ({
  updateUserAccess: vi.fn(),
  deleteUserById: vi.fn(),
}));

vi.mock("../../firebase/firestoreService", () => fsMocks);

const { default: UsersAccessPanel } = await import("./UsersAccessPanel");

describe("UsersAccessPanel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fsMocks.updateUserAccess.mockResolvedValue({});
    fsMocks.deleteUserById.mockResolvedValue(undefined);
  });

  it("shows only allowed grantable features and approves selected access", async () => {
    render(
      <UsersAccessPanel
        currentUserId="admin-1"
        users={[
          {
            id: "u-pending",
            firstName: "Jordan",
            lastName: "Lee",
            username: "jlee",
            email: "jordan@example.com",
            role: "member",
            approvalStatus: "pending",
            permissions: {
              dashboard: false,
              "on-market-deals": false,
              "hedge-funds": false,
              "title-companies": false,
            },
          },
        ]}
      />,
    );

    expect(screen.getByText("Jordan Lee")).toBeInTheDocument();
    expect(screen.getByLabelText(/Dashboard/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/On Market Deals/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Hedge Funds/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Title Companies/i)).toBeInTheDocument();

    // Never offer checkboxes for Public Records, Rentals, or PML Deals
    expect(
      screen.queryByRole("checkbox", { name: /Public Records/i }),
    ).toBeNull();
    expect(screen.queryByRole("checkbox", { name: /Rentals/i })).toBeNull();
    expect(screen.queryByRole("checkbox", { name: /PML/i })).toBeNull();

    fireEvent.click(screen.getByLabelText(/Dashboard/i));
    fireEvent.click(screen.getByLabelText(/Hedge Funds/i));
    fireEvent.click(screen.getByRole("button", { name: /Approve/i }));

    await waitFor(() => {
      expect(fsMocks.updateUserAccess).toHaveBeenCalledWith({
        userId: "u-pending",
        approvalStatus: "approved",
        permissions: {
          dashboard: true,
          "on-market-deals": false,
          "hedge-funds": true,
          "title-companies": false,
        },
      });
    });
  });

  it("deletes a user after confirmation to revoke access", async () => {
    vi.spyOn(window, "confirm").mockReturnValueOnce(true);
    render(
      <UsersAccessPanel
        currentUserId="admin-1"
        users={[
          {
            id: "u-1",
            firstName: "Sam",
            lastName: "Rivera",
            username: "srivera",
            email: "sam@example.com",
            role: "member",
            approvalStatus: "pending",
            permissions: {},
          },
        ]}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /^Delete$/i }));
    await waitFor(() => {
      expect(fsMocks.deleteUserById).toHaveBeenCalledWith("u-1");
    });
  });
});
