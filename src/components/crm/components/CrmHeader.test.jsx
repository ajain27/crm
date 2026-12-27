import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";

vi.mock("../../../assets/logo.png", () => ({ default: "logo.png" }));

const { default: CrmHeader } = await import("./CrmHeader");

const baseProps = (overrides = {}) => ({
  currentUser: {
    firstName: "Jane",
    lastName: "Doe",
    email: "j@e.com",
  },
  activeView: "dashboard",
  setActiveView: vi.fn(),
  isProfileMenuOpen: false,
  theme: "light",
  onToggleTheme: vi.fn(),
  onToggleProfileMenu: vi.fn(),
  onEditProfile: vi.fn(),
  onSignOut: vi.fn(),
  profileMenuRef: { current: null },
  ...overrides,
});

describe("CrmHeader", () => {
  it("renders nav items", () => {
    render(<CrmHeader {...baseProps()} />);
    expect(
      screen.getByRole("button", { name: /Dashboard/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /PML Deals/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Public Records/i }),
    ).toBeInTheDocument();
  });

  it("calls setActiveView when a nav item is clicked", () => {
    const setActiveView = vi.fn();
    render(<CrmHeader {...baseProps({ setActiveView })} />);
    fireEvent.click(screen.getByRole("button", { name: /Leads/i }));
    expect(setActiveView).toHaveBeenCalledWith("leads");
  });

  it("opens the About window from the sidebar", () => {
    const onOpenAbout = vi.fn();
    render(<CrmHeader {...baseProps({ onOpenAbout })} />);
    fireEvent.click(screen.getByRole("button", { name: /^About$/ }));
    expect(onOpenAbout).toHaveBeenCalledTimes(1);
  });

  it("doesn't show About to PPC users", () => {
    render(
      <CrmHeader {...baseProps({ onOpenAbout: vi.fn(), ppcOnly: true })} />,
    );
    expect(screen.queryByRole("button", { name: /^About$/ })).toBeNull();
  });

  it("renders initial 'J' avatar fallback when no image", () => {
    render(<CrmHeader {...baseProps()} />);
    expect(screen.getByText("J")).toBeInTheDocument();
  });

  it("uses image avatar when profileImage is set", () => {
    render(
      <CrmHeader
        {...baseProps({
          currentUser: {
            firstName: "Jane",
            lastName: "Doe",
            email: "j@e.com",
            profileImage: "data:image/png;base64,XYZ",
          },
        })}
      />,
    );
    expect(screen.getByAltText(/Jane/i)).toBeInTheDocument();
  });

  it("shows profile menu when open", () => {
    render(<CrmHeader {...baseProps({ isProfileMenuOpen: true })} />);
    expect(
      screen.getByRole("button", { name: /Edit Profile/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Sign Out/i }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Jane Doe").length).toBeGreaterThan(0);
  });

  it("calls onEditProfile / onSignOut from menu items", () => {
    const onEditProfile = vi.fn();
    const onSignOut = vi.fn();
    render(
      <CrmHeader
        {...baseProps({
          isProfileMenuOpen: true,
          onEditProfile,
          onSignOut,
        })}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Edit Profile/i }));
    fireEvent.click(screen.getByRole("button", { name: /Sign Out/i }));
    expect(onEditProfile).toHaveBeenCalled();
    expect(onSignOut).toHaveBeenCalled();
  });

  it("theme toggle calls onToggleTheme", () => {
    const onToggleTheme = vi.fn();
    render(<CrmHeader {...baseProps({ onToggleTheme })} />);
    fireEvent.click(
      screen.getByRole("button", { name: /Switch to dark theme/i }),
    );
    expect(onToggleTheme).toHaveBeenCalled();
  });

  it("falls back to email when no name fields are set", () => {
    render(
      <CrmHeader
        {...baseProps({
          currentUser: { email: "user@e.com" },
          isProfileMenuOpen: true,
        })}
      />,
    );
    expect(screen.getAllByText("user@e.com").length).toBeGreaterThan(0);
  });

  // Two copies: the desktop corner badge and the one in the mobile top
  // bar (CSS shows one or the other).
  it("displays the current prime rate badge", () => {
    render(<CrmHeader {...baseProps()} />);
    expect(screen.getAllByText("Prime")).toHaveLength(2);
    expect(screen.getAllByText(/\d+\.\d{2}%/)).toHaveLength(2);
  });

  it("prime rate badge has an accessible label", () => {
    render(<CrmHeader {...baseProps()} />);
    expect(screen.getAllByLabelText(/Prime rate \d+\.?\d*%/i)).toHaveLength(2);
  });
});
