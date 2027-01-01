import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  act,
} from "@testing-library/react";
import Wholesale from "./Crm";

vi.mock("react-dom/client", () => ({
  createRoot: vi.fn(() => ({ render: vi.fn() })),
}));

vi.mock("../../../firebase/firestoreService", () => ({
  subscribeToDeals: vi.fn().mockImplementation((_userId, onData) => {
    onData([]);
    return () => {};
  }),
  fetchBuyers: vi.fn().mockResolvedValue([]),
  fetchLeads: vi.fn().mockResolvedValue([]),
  subscribeToLeads: vi.fn().mockImplementation((_userId, onData) => {
    onData([]);
    return () => {};
  }),
  subscribeToUsers: vi.fn().mockImplementation((onData) => {
    onData([]);
    return () => {};
  }),
  subscribeToUser: vi.fn().mockImplementation((_userId, _onData) => () => {}),
  subscribeToAllDeals: vi.fn().mockImplementation((onData) => {
    onData([]);
    return () => {};
  }),
  saveDeal: vi.fn().mockResolvedValue(undefined),
  saveBuyer: vi.fn().mockResolvedValue(undefined),
  deleteDealById: vi.fn().mockResolvedValue(undefined),
  updateUserProfile: vi.fn().mockResolvedValue({
    id: "u1",
    firstName: "Ankit",
    lastName: "Jain",
    profileImage: "",
  }),
  saveContractVersion: vi.fn().mockResolvedValue(undefined),
  fetchContractVersion: vi.fn().mockResolvedValue(null),
  deleteContractById: vi.fn().mockResolvedValue(undefined),
  saveDealPhoto: vi.fn().mockResolvedValue(undefined),
  fetchDealPhoto: vi.fn().mockResolvedValue(null),
  deleteDealPhotoById: vi.fn().mockResolvedValue(undefined),
  saveLeadPhoto: vi.fn().mockResolvedValue(undefined),
  fetchLeadPhoto: vi.fn().mockResolvedValue(null),
  deleteLeadPhotoById: vi.fn().mockResolvedValue(undefined),
  updateLeadPatch: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./filters/crm_filters", () => ({
  default: ({ onAddLead }) => (
    <div>
      Filters
      <button type="button" onClick={onAddLead}>
        Add a lead
      </button>
    </div>
  ),
}));

vi.mock("./forms/crm_form", () => ({
  default: () => <div>Add Property Form</div>,
}));

vi.mock("./data/crm_table", () => ({
  default: () => <div>Deals Table</div>,
}));

vi.mock("../../buyers/components/Buyers", () => ({
  default: () => <div>Buyers View</div>,
}));

vi.mock("../../stats/StatsGrid", () => ({
  default: () => <div>Stats Grid</div>,
}));

vi.mock("../../loader/LoadingScreen", () => ({
  default: ({ children }) => <>{children}</>,
}));

vi.mock("../../auth/AuthGate", () => ({
  default: ({ onAuthenticated }) => (
    <div>
      <p>Sign in to your CRM</p>
      <button
        onClick={() =>
          onAuthenticated({
            id: "u1",
            firstName: "Ankit",
            lastName: "Jain",
            username: "ankitjain",
            email: "ankit@example.com",
            profileImage: "",
          })
        }
      >
        Mock Sign In
      </button>
    </div>
  ),
}));

vi.mock("../../../firebase/listingCompsStore", () => ({
  subscribeListingComps: () => () => {},
  saveListingComps: vi.fn(),
}));
vi.mock("../../../firebase/listingNotesStore", () => ({
  subscribeListingNotes: () => () => {},
  saveListingNotes: vi.fn(),
}));
vi.mock("../../../firebase/dialContactStore", () => ({
  subscribeDialContacts: () => () => {},
}));
const listings = vi.hoisted(() => ({ finish: [] }));
vi.mock("../../../firebase/importedListingsStore", () => ({
  subscribeImportedListings: () => () => {},
  saveImportedListings: vi.fn(),
  deleteImportedListings: vi.fn(),
}));

vi.mock("../../../services/marketListingsService", () => ({
  requestMarketListings: () =>
    new Promise((resolve) => listings.finish.push(resolve)),
  requestListingDetails: vi.fn(),
}));

const { subscribeToDeals } = await import("../../../firebase/firestoreService");

function signIn() {
  const logInBtn = screen.queryByRole("button", { name: /^Log In$/i });
  if (logInBtn) fireEvent.click(logInBtn);
  // Skips the spinner shown after signing in.
  const alreadyFake = vi.isFakeTimers();
  if (!alreadyFake) vi.useFakeTimers();
  fireEvent.click(screen.getByRole("button", { name: "Mock Sign In" }));
  act(() => vi.advanceTimersByTime(2000));
  if (!alreadyFake) vi.useRealTimers();
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  window.history.replaceState(null, "", "/");
});

afterEach(() => {
  vi.useRealTimers();
});

describe("Crm", () => {
  it("opens the home page at / even when signed in, a click from the dashboard", async () => {
    sessionStorage.setItem(
      "crmCurrentUser",
      JSON.stringify({ id: "u1", firstName: "Ankit" }),
    );
    render(<Wholesale />);
    expect(
      screen.getByRole("heading", { name: /Off-Market Deals/i }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Log In$/i })).toBeNull();
    fireEvent.click(
      screen.getAllByRole("button", { name: "Go to Dashboard" })[0],
    );
    expect(
      await screen.findByRole("button", { name: "Add a lead" }),
    ).toBeInTheDocument();
    expect(window.location.pathname).toBe("/dashboard");
  });

  it("keeps a search running while other pages are open, and shows it on return", async () => {
    const goTo = (path) =>
      act(async () => {
        window.history.pushState(null, "", path);
        window.dispatchEvent(new PopStateEvent("popstate"));
      });
    sessionStorage.setItem(
      "crmCurrentUser",
      JSON.stringify({ id: "u1", firstName: "Ankit" }),
    );
    localStorage.setItem(
      "onMarketDeals_v1",
      JSON.stringify({
        cities: [{ city: "", state: "GA" }],
        keywords: ["tlc", "fixer"],
        minDays: 0,
      }),
    );
    window.history.replaceState(null, "", "/on-market-deals");
    render(<Wholesale />);
    vi.useFakeTimers();
    fireEvent.click(screen.getByRole("button", { name: /Find deals/i }));
    expect(screen.getByText(/0 of 2 searches/)).toBeVisible();

    await goTo("/buyers");
    expect(screen.getByText("Buyers View")).toBeVisible();
    expect(screen.getByText(/0 of 2 searches/)).not.toBeVisible();
    await act(async () => listings.finish[0]([]));

    // The public home page, too.
    act(() => vi.advanceTimersByTime(65000));
    await goTo("/");
    expect(screen.getByText(/1 of 2 searches/)).not.toBeVisible();
    expect(screen.getByText("1m 05s")).toBeInTheDocument();
    await act(async () =>
      listings.finish[1]([
        {
          zpid: "7",
          address: "9 Elm St, Macon, GA 31201",
          street: "9 Elm St",
          city: "Macon",
          state: "GA",
          price: 90000,
          daysOnMarket: 120,
        },
      ]),
    );

    await goTo("/on-market-deals");
    expect(screen.getByText("9 Elm St")).toBeVisible();
    expect(screen.queryByText(/of 2 searches/)).toBeNull();
    expect(screen.queryByText("1m 05s")).toBeNull();
    expect(screen.getByText(/total time 1m 05s/)).toBeVisible();
    // With nothing running, the page closes when left.
    await goTo("/buyers");
    expect(screen.queryByText("9 Elm St")).toBeNull();
  });

  it("shows a spinner for 2 seconds after signing in", () => {
    vi.useFakeTimers();
    render(<Wholesale />);
    fireEvent.click(screen.getByRole("button", { name: /^Log In$/i }));
    fireEvent.click(screen.getByRole("button", { name: "Mock Sign In" }));
    act(() => vi.advanceTimersByTime(1900));
    expect(screen.getByText("Signing you in…")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add a lead" })).toBeNull();
    act(() => vi.advanceTimersByTime(100));
    expect(screen.queryByText("Signing you in…")).toBeNull();
    expect(
      screen.getByRole("button", { name: "Add a lead" }),
    ).toBeInTheDocument();
  });

  it("goes back to the home page on signing out, without the login window", async () => {
    render(<Wholesale />);
    signIn();
    expect(window.location.pathname).toBe("/dashboard");
    fireEvent.click(screen.getByRole("button", { name: /Open profile menu/i }));
    fireEvent.click(screen.getByText("Sign Out"));
    expect(window.location.pathname).toBe("/");
    expect(screen.getByRole("button", { name: /^Log In$/i })).toBeVisible();
    expect(screen.queryByText("Sign in to your CRM")).toBeNull();
  });

  it("restores the session from sessionStorage, so a page refresh doesn't log the user out", async () => {
    window.history.replaceState(null, "", "/dashboard");
    sessionStorage.setItem(
      "crmCurrentUser",
      JSON.stringify({ id: "u1", firstName: "Ankit" }),
    );

    render(<Wholesale />);

    await waitFor(() => {
      expect(subscribeToDeals).toHaveBeenCalledWith(
        "u1",
        expect.any(Function),
        expect.any(Function),
      );
    });
    expect(screen.queryByText("Sign in to your CRM")).not.toBeInTheDocument();
  });

  it("ignores a stale session in localStorage, so it doesn't survive the app being fully closed and reopened", () => {
    localStorage.setItem(
      "crmCurrentUser",
      JSON.stringify({ id: "u1", firstName: "Ankit" }),
    );

    render(<Wholesale />);

    expect(
      screen.getByRole("heading", { name: /Off-Market Deals/i }),
    ).toBeInTheDocument();
    expect(subscribeToDeals).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /^Log In$/i }));
    expect(screen.getByText("Sign in to your CRM")).toBeInTheDocument();
    expect(subscribeToDeals).not.toHaveBeenCalled();
  });

  it("opens the add-deal form from the dashboard's Add a lead button", async () => {
    render(<Wholesale />);
    signIn();
    await waitFor(() => {
      expect(subscribeToDeals).toHaveBeenCalledWith(
        "u1",
        expect.any(Function),
        expect.any(Function),
      );
    });

    // The form is no longer on the page; it opens in a window.
    expect(screen.queryByText("Add Property Form")).toBeNull();
    fireEvent.click(await screen.findByRole("button", { name: "Add a lead" }));
    expect(screen.getByText("Add Property Lead")).toBeInTheDocument();
    expect(screen.getByText("Add Property Form")).toBeInTheDocument();
  });

  it("shows account actions in the top-right avatar dropdown", async () => {
    render(<Wholesale />);
    signIn();

    await waitFor(() => {
      expect(subscribeToDeals).toHaveBeenCalledWith(
        "u1",
        expect.any(Function),
        expect.any(Function),
      );
    });

    fireEvent.click(screen.getByRole("button", { name: /Open profile menu/i }));

    expect(screen.getByText("Edit Profile")).toBeInTheDocument();
    expect(screen.getByText("Sign Out")).toBeInTheDocument();
    expect(screen.getAllByText("ankit@example.com").length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: "Edit Profile" }));

    expect(screen.getByText("Profile Photo")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Ankit")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Jain")).toBeInTheDocument();
  });

  it("logs the user out after 30 minutes of inactivity", async () => {
    vi.useFakeTimers();
    const alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {});

    render(<Wholesale />);
    signIn();

    await act(async () => {
      await Promise.resolve();
    });
    expect(subscribeToDeals).toHaveBeenCalledWith(
      "u1",
      expect.any(Function),
      expect.any(Function),
    );

    act(() => {
      vi.advanceTimersByTime(30 * 60 * 1000);
    });

    expect(alertSpy).toHaveBeenCalledWith(
      "You have been logged out after 30 minutes of inactivity.",
    );
    expect(screen.getByText("Sign in to your CRM")).toBeInTheDocument();

    alertSpy.mockRestore();
  });
});
