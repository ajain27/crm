import { useState, useEffect, useCallback, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { Flame, RefreshCw, Snowflake, Sun } from "lucide-react";
import { SimpleStat } from "../../elements/elements";
import "../../../styles/styles.css";
import logo from "../../../assets/logo.png";
import {
  fetchBuyers,
  saveDeal,
  deleteDealById,
  saveBuyer,
  saveContractVersion,
  fetchContractVersion,
  deleteContractById,
  saveDealPhoto,
  fetchDealPhoto,
  deleteDealPhotoById,
  saveLeadPhoto,
  fetchLeadPhoto,
  deleteLeadPhotoById,
  updateLeadPatch,
  subscribeToLeads,
  subscribeToUsers,
  subscribeToUser,
  subscribeToAllDeals,
  saveLead,
  deleteLeadById,
  saveLeadFile,
  fetchLeadFile,
  deleteLeadFileById,
  fetchPmDeals,
  savePmDeal,
  deletePmDealById,
  savePmDealFile,
  fetchPmDealFile,
  deletePmDealFileById,
  fetchTitleCompanies,
  saveTitleCompany,
  deleteTitleCompanyById,
  fetchRentals,
  saveRental,
  deleteRentalById,
} from "../../../firebase/firestoreService";
import Crm_filters from "./filters/crm_filters";
import Wholesale_form from "./forms/crm_form";
import Wholesale_data from "./data/crm_table";
import DealAnalyzer from "../../dealAnalyzer/components/DealAnalyzer";
import PMDealsTab from "../../pmDeals/PMDealsTab";
import TitleCompanies from "../../titleCompanies/TitleCompanies";
import OnMarketDeals from "../../onMarketDeals/OnMarketDeals.jsx";
import PublicRecords from "../../publicRecords/PublicRecords.jsx";
import HedgeFunds from "../../hedgeFunds/HedgeFunds.jsx";
import PageHero from "../../elements/PageHero";
import { PAGE_HEROES } from "./pageHeroes";

import RentalManagement from "../../rentalManagement/RentalManagement";
import MortgageCalculator from "../../mortgageCalculator/MortgageCalculator";
import Buyers from "../../buyers/components/Buyers";
import PotentialLeads from "../../leads/PotentialLeads";
import UsersAccessPanel from "../../admin/UsersAccessPanel";
import {
  firstAllowedView,
  hasFeatureAccess,
  isAdminUser,
  userDisplayName,
} from "../../../utils/permissionsShared";
import { pathForRoute, routeFromPath } from "./viewRoute";
import {
  addressConflictMessage,
  dealAddress,
  findAddressConflict,
  findAddressDuplicates,
} from "../../leads/leadDuplicates";

// A deal's own file fields (contracts and photos are stored with it), never
// copied from a duplicate being removed.
const DEAL_FILE_FIELDS = [
  "photos",
  "contractVersions",
  "contractFileName",
  "contractFileData",
  "contractFileType",
];
import Modal from "../../modal/Modal";
import {
  buildLeadFromDeal,
  dealLeadTab,
  leadForTab,
  leadTabLabel,
  uniqueById,
} from "../../leads/leadUtils";
import InvoiceGenerator from "../../invoiceGenerator/InvoiceGenerator";
import StatsGrid from "../../stats/StatsGrid";
import DashboardReminders from "./DashboardReminders";
import YweSpinner from "../../loader/YweSpinner";
import LoadingScreen from "../../loader/LoadingScreen";
import AuthGate from "../../auth/AuthGate";
import HomePage from "../../home/HomePage";
import ProfileModal from "./ProfileModal";
import AnalysisStatusProvider from "../../museAnalysis/AnalysisStatusProvider";
import UnreadSmsProvider from "../../sms/UnreadSmsProvider";
import { SmsAccessContext } from "../../sms/smsAccessContext";
import SmsToastNotifier from "../../sms/SmsToastNotifier";
import NewVersionNotice from "../../newVersion/NewVersionNotice";
// The About window (technical documentation): loaded only when opened.
// When its file is gone (a new version is live), nothing opens rather than
// the whole app failing; NewVersionNotice says to refresh.
const AboutModal = lazy(() =>
  import("../../about/AboutModal").catch(() => ({ default: () => null })),
);
import CrmHeader from "./CrmHeader";
import useAutocorrect from "../../../hooks/useAutocorrect";
import useIdleLogout from "../../../hooks/useIdleLogout";
import useScrollReveal from "../../../hooks/useScrollReveal";
import DialProvider from "../../leads/dialer/DialProvider";
import Page from "../../keepWorking/Page";
import { useKeptPages } from "../../keepWorking/keepWorking";
import useTheme from "../../../hooks/useTheme";
import {
  SESSION_STORAGE_KEY,
  IDLE_LOGOUT_MS,
  SIGN_IN_SPINNER_MS,
  months,
  createDefaultFilters,
  createProfileForm,
} from "./crmConfig";
import { useDealsData } from "./hooks/useDealsData";
import { useDealsFilter } from "./hooks/useDealsFilter";
import { useDealForm } from "./hooks/useDealForm";
import { useProfileManager } from "./hooks/useProfileManager";
import { CRM_TEXT } from "../../../constants/strings";

// Pages that show their headline themselves, beside their own buttons.
const OWN_HERO_VIEWS = new Set(["title-companies", "invoice-generator"]);

// Module-level so the object is stable across renders.
// Photo stores for PhotoGallery / MainPhoto: an owner's (deal's or
// lead's) photos, one document each.
const DEAL_PHOTO_STORE = {
  save: ({ ownerId, ...photo }) => saveDealPhoto({ ...photo, dealId: ownerId }),
  fetch: fetchDealPhoto,
  remove: deleteDealPhotoById,
};

const LEAD_PHOTO_STORE = {
  save: ({ ownerId, ...photo }) => saveLeadPhoto({ ...photo, leadId: ownerId }),
  fetch: fetchLeadPhoto,
  remove: deleteLeadPhotoById,
};

function Wholesale() {
  const { theme, toggleTheme } = useTheme();
  const [showLogin, setShowLogin] = useState(() =>
    typeof window !== "undefined"
      ? Boolean(new URLSearchParams(window.location.search).get("activate"))
      : false,
  );
  // Just signed in: a spinner shows before the page does.
  const [signingIn, setSigningIn] = useState(false);
  useEffect(() => {
    if (!signingIn) return undefined;
    const timer = setTimeout(() => setSigningIn(false), SIGN_IN_SPINNER_MS);
    return () => clearTimeout(timer);
  }, [signingIn]);
  useAutocorrect();
  // Use sessionStorage (not localStorage) so a page refresh keeps the user
  // logged in, but the session doesn't survive the tab/app actually closing
  // — e.g. a mobile browser/PWA killed by the OS and reopened later.
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const savedUser = sessionStorage.getItem(SESSION_STORAGE_KEY);
      return savedUser ? JSON.parse(savedUser) : null;
    } catch {
      return null;
    }
  });
  // The page (and Leads tab) start as the address bar says, so a refresh
  // stays on the same page.
  const [activeView, setActiveView] = useState(
    () => routeFromPath(window.location.pathname).view,
  );
  // The Leads tab: the one in the address bar, the one a deal moved back to
  // Leads came from, or the one picked on the page.
  const [leadsTab, setLeadsTab] = useState(
    () => routeFromPath(window.location.pathname).leadsTab,
  );
  const isAdmin = isAdminUser(currentUser);
  // "ppc" is the legacy role self-signup used before per-feature permissions.
  const ppcOnly =
    !isAdmin && currentUser?.role === "ppc" && !currentUser?.permissions;

  const [allUsers, setAllUsers] = useState([]);
  const [allDeals, setAllDeals] = useState([]);
  const [dashboardMode, setDashboardMode] = useState("mine"); // mine | master
  const [callerFilter, setCallerFilter] = useState("");
  const [tempFilter, setTempFilter] = useState(""); // "" | "hot" | "warm" | "cold"

  const [sidebarOpen, setSidebarOpen] = useState(
    typeof window !== "undefined" && window.innerWidth >= 901,
  );
  const [leads, setLeadsState] = useState([]);
  const [leadsLoading, setLeadsLoading] = useState(true);
  // Leads arrive from the live subscription and are also added to the list
  // right after saving (so they show at once). Both can land, so keep one
  // entry per id — the first, i.e. the freshly saved one.
  const setLeads = useCallback(
    (next) =>
      setLeadsState((prev) =>
        uniqueById(typeof next === "function" ? next(prev) : next),
      ),
    [],
  );

  useEffect(() => {
    if (!currentUser) return;
    setLeadsLoading(true);
    return subscribeToLeads(
      currentUser.id,
      (loaded) => {
        setLeads(loaded);
        setLeadsLoading(false);
      },
      () => setLeadsLoading(false),
    );
  }, [currentUser?.id]);

  useEffect(() => {
    if (!currentUser) return undefined;
    if (isAdmin && typeof subscribeToUsers === "function") {
      return subscribeToUsers(setAllUsers, () => {});
    }
    if (!isAdmin && typeof subscribeToUser === "function") {
      return subscribeToUser(
        currentUser.id,
        (live) => {
          if (!live || live.approvalStatus === "rejected") {
            alert("Your account no longer has access to the CRM.");
            handleSignOut();
            return;
          }
          setCurrentUser((prev) => {
            if (!prev) return prev;
            const changed =
              JSON.stringify(prev.permissions) !==
                JSON.stringify(live.permissions) ||
              prev.approvalStatus !== live.approvalStatus ||
              prev.role !== live.role;
            if (!changed) return prev;
            const next = { ...prev, ...live };
            try {
              localStorage.setItem("currentUser", JSON.stringify(next));
            } catch {}
            return next;
          });
        },
        () => {},
      );
    }
    return undefined;
  }, [currentUser?.id, isAdmin]);

  useEffect(() => {
    if (!currentUser || !isAdmin || typeof subscribeToAllDeals !== "function") {
      setAllDeals([]);
      return undefined;
    }
    return subscribeToAllDeals(setAllDeals, () => {});
  }, [currentUser?.id, isAdmin]);

  useEffect(() => {
    if (!currentUser || activeView === "home") return;
    if (ppcOnly) {
      if (activeView !== "dashboard" && activeView !== "deal-analyzer") {
        setActiveView("dashboard");
      }
      return;
    }
    if (!isAdmin && !hasFeatureAccess(currentUser, activeView)) {
      setActiveView(firstAllowedView(currentUser));
    }
  }, [currentUser, isAdmin, ppcOnly, activeView]);

  useEffect(() => {
    if ("scrollRestoration" in history) {
      history.scrollRestoration = "manual";
    }
    window.scrollTo(0, 0);
  }, []);

  const { deals, setDeals, isLoading, errorMessage, deleteDeal, persist } =
    useDealsData({ currentUser });

  const { filters, setFilters, states, propertyTypes, years, filteredDeals } =
    useDealsFilter({ deals });

  // A deal found by the Leads page's search: the Dashboard, searched to it.
  function openDealFromSearch(deal) {
    setFilters({ ...createDefaultFilters(), search: deal.address || "" });
    setActiveView("dashboard");
  }

  const {
    form,
    formError,
    tableLoading,
    resetForm,
    handleChange,
    handleBlur,
    handleContractFileChange,
    clearContractFile,
    handleAddressBlur,
    addDeal,
  } = useDealForm({
    deals,
    leads,
    currentUser,
    saveDeal,
    saveBuyer,
    fetchBuyers,
    saveContractVersion,
    setDeals,
    setFilters,
  });

  // The About window (technical documentation).
  const [aboutOpen, setAboutOpen] = useState(false);
  // The dashboard's Add a lead window; it closes once the deal is saved.
  const [addDealOpen, setAddDealOpen] = useState(false);
  async function handleAddDeal(event) {
    if (await addDeal(event)) closeAddDeal();
  }
  function closeAddDeal() {
    setAddDealOpen(false);
  }

  async function convertDealToRental(deal) {
    const rental = {
      id: crypto.randomUUID(),
      userId: currentUser?.id || "",
      createdAt: new Date().toISOString(),
      address: deal.address || "",
      city: deal.city || "",
      state: deal.state || "",
      purchaseDate: deal.closedDate || "",
      monthlyMortgage: "",
      monthlyRent: deal.rent || "",
      tenants: [],
      pmCompanyName: "",
      pmAgentName: "",
      pmContactPhone: "",
      pmContactEmail: "",
      hasApplianceInsurance: "No",
      applianceInsuranceCompany: "",
      applianceInsuranceTermYears: "",
      applianceInsurancePricePaid: "",
    };
    await saveRental(rental);
    await deleteDealById(deal.id);
    setDeals((prev) => prev.filter((d) => d.id !== deal.id));
    setActiveView("rental-management");
  }

  // Puts a deal back in Leads, under `tab` (by default the tab its lead
  // came from), and takes it off the CRM.
  async function moveDealToLeads(deal, tab = dealLeadTab(deal)) {
    const lead = leadForTab(
      buildLeadFromDeal(deal, currentUser?.id || ""),
      tab,
    );
    const conflict = findAddressConflict({ address: lead.address, leads });
    if (conflict) {
      alert(
        CRM_TEXT.theDealStaysInTheCrm(
          addressConflictMessage(lead.address, conflict),
        ),
      );
      return false;
    }
    if (
      !window.confirm(
        CRM_TEXT.moveToItWillBeRemoved(
          deal.address || CRM_TEXT.thisDeal,
          leadTabLabel(tab),
        ),
      )
    )
      return false;
    await saveLead(lead);
    await deleteDealById(deal.id);
    setLeads((prev) => [lead, ...prev]);
    setDeals((prev) => prev.filter((d) => d.id !== deal.id));
    setLeadsTab(tab);
    setActiveView("leads");
    return true;
  }

  // Removes deals that share an address, keeping the one with the most
  // details for each, with any details only the others had copied to it.
  // Contracts and photos live with each deal (and go with a deleted one),
  // so the kept deal keeps its own file fields.
  async function removeDuplicateDeals() {
    const groups = findAddressDuplicates(deals, dealAddress);
    const count = groups.reduce((n, g) => n + g.duplicates.length, 0);
    if (count === 0) {
      alert(CRM_TEXT.noDealsShareAnAddress);
      return;
    }
    const plural = (n) => (n === 1 ? "deal" : "deals");
    if (
      !window.confirm(
        CRM_TEXT.removeDuplicate(count, plural(count)) +
          CRM_TEXT.moreThanOneDeal(
            groups.length,
            groups.length === 1 ? CRM_TEXT.addressHas : CRM_TEXT.addressesHave,
          ) +
          CRM_TEXT.theDealWithTheMostDetails +
          CRM_TEXT.theOthersAreDeletedWithTheir,
      )
    )
      return;

    const saved = new Map();
    const removed = new Set();
    let failed = 0;
    for (const { keep, duplicates } of groups) {
      const original = deals.find((d) => d.id === keep.id);
      const merged = { ...keep };
      DEAL_FILE_FIELDS.forEach((field) => {
        if (field in original) merged[field] = original[field];
        else delete merged[field];
      });
      if (Object.keys(merged).some((key) => merged[key] !== original[key])) {
        try {
          saved.set(merged.id, (await saveDeal(merged)) || merged);
        } catch {
          // The merged details didn't save: keep the duplicates, so
          // nothing is lost.
          failed += duplicates.length;
          continue;
        }
      }
      const others = duplicates.filter((d) => d.id !== keep.id);
      const results = await Promise.allSettled(
        others.map((d) => deleteDealById(d.id)),
      );
      others.forEach((d, i) => {
        if (results[i].status === "fulfilled") removed.add(d.id);
        else failed += 1;
      });
    }
    setDeals((prev) =>
      prev.filter((d) => !removed.has(d.id)).map((d) => saved.get(d.id) || d),
    );
    alert(
      [
        CRM_TEXT.removedDuplicate(removed.size, plural(removed.size)),
        saved.size &&
          CRM_TEXT.copiedMissingDetailsTo(saved.size, plural(saved.size)),
        failed && CRM_TEXT.couldntBeRemovedTryAgain(failed),
      ]
        .filter(Boolean)
        .join("\n"),
    );
  }

  const {
    profileForm,
    setProfileForm,
    isProfileModalOpen,
    setIsProfileModalOpen,
    isProfileMenuOpen,
    setIsProfileMenuOpen,
    profileMenuRef,
    handleSaveProfile,
    handleProfileImageChange,
  } = useProfileManager({
    currentUser,
    setCurrentUser,
    sessionStorageKey: SESSION_STORAGE_KEY,
  });

  useScrollReveal([
    activeView,
    signingIn,
    isLoading,
    tableLoading,
    deals.length,
  ]);

  // Pages left while they were still working, kept running out of sight.
  const { kept: keptPages, report: reportWork } = useKeptPages(
    activeView,
    Boolean(currentUser),
  );

  // Keeps the address bar on the page shown. Going to another page adds a
  // history entry (so Back returns to it); switching Leads tabs doesn't.
  useEffect(() => {
    const path = pathForRoute(activeView, leadsTab);
    if (path === window.location.pathname) return;
    const samePage =
      routeFromPath(window.location.pathname).view === activeView;
    if (samePage) window.history.replaceState(null, "", path);
    else window.history.pushState(null, "", path);
  }, [activeView, leadsTab]);

  // Back and Forward.
  useEffect(() => {
    function handlePopState() {
      const route = routeFromPath(window.location.pathname);
      setActiveView(route.view);
      setLeadsTab(route.leadsTab);
    }
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
    // Leads opens on its usual tab next time.
    if (activeView !== "leads") setLeadsTab(null);
  }, [activeView]);

  function handleAuthenticated(user) {
    sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(user));
    setCurrentUser(user);
    setShowLogin(false);
    setSigningIn(true);
    // From the home page, or a PPC user: the dashboard. Else the page the
    // address asked for.
    if (user.role === "ppc" || activeView === "home") {
      setActiveView("dashboard");
    }
    setProfileForm(createProfileForm(user));
  }

  function handleSignOut() {
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
    setCurrentUser(null);
    setDeals([]);
    setLeads([]);
    resetForm();
    setFilters(createDefaultFilters());
    setActiveView("home");
    setIsProfileModalOpen(false);
    setAboutOpen(false);
    setIsProfileMenuOpen(false);
  }

  useIdleLogout({
    currentUser,
    timeoutMs: IDLE_LOGOUT_MS,
    onTimeout: () => {
      alert(CRM_TEXT.youHaveBeenLoggedOutAfter);
      handleSignOut();
      setShowLogin(true);
    },
  });

  // The home page is what "/" opens, even when signed in.
  const homePage =
    !currentUser || activeView === "home" ? (
      <>
        <HomePage
          theme={theme}
          onToggleTheme={toggleTheme}
          signedIn={Boolean(currentUser)}
          onOpenLogin={() =>
            currentUser ? setActiveView("dashboard") : setShowLogin(true)
          }
        />
        {showLogin && !currentUser && (
          <AuthGate
            inModal
            onAuthenticated={handleAuthenticated}
            onClose={() => setShowLogin(false)}
          />
        )}
      </>
    ) : null;
  // Signed in with a page still working, the app stays, hidden, behind it.
  if (homePage && (!currentUser || !keptPages.length)) return homePage;

  if (signingIn) {
    return (
      <div className="signing-in-screen">
        <YweSpinner size="lg" label={CRM_TEXT.signingYouIn} />
      </div>
    );
  }

  // PPC users only see the dashboard and the Deal Analyzer.
  const heroView =
    ppcOnly && !["dashboard", "deal-analyzer"].includes(activeView)
      ? "deal-analyzer"
      : activeView;

  const usersById = Object.fromEntries(
    allUsers.map((u) => [u.id, userDisplayName(u)]),
  );
  const pendingUsersCount = isAdmin
    ? allUsers.filter(
        (u) => u.role !== "admin" && u.approvalStatus === "pending",
      ).length
    : 0;
  const isMasterMode = isAdmin && dashboardMode === "master";
  const masterCallerNames = isAdmin
    ? [
        ...new Set([
          ...allUsers
            .filter(
              (u) =>
                u.id !== currentUser?.id &&
                u.role !== "admin" &&
                u.approvalStatus !== "rejected",
            )
            .map((u) => userDisplayName(u)),
          ...allDeals
            .filter((d) => d.userId !== currentUser?.id)
            .map((d) => d.createdByName || usersById[d.userId] || ""),
        ]),
      ]
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b))
    : [];
  const callerDealCount = (name) =>
    allDeals.filter((d) => {
      const owner = d.createdByName || usersById[d.userId] || "";
      return owner === name;
    }).length;
  const displayedDeals = isMasterMode ? allDeals : deals;
  const tempBaseDeals = isMasterMode
    ? allDeals.filter((d) => {
        if (!callerFilter) return true;
        const name = d.createdByName || usersById[d.userId] || "";
        return name === callerFilter;
      })
    : filteredDeals;
  const matchesTemp = (d, t) =>
    t === "cold"
      ? !d.leadTemperature || String(d.leadTemperature).toLowerCase() === "cold"
      : String(d.leadTemperature || "").toLowerCase() === t;
  const displayedFilteredDeals = tempFilter
    ? tempBaseDeals.filter((d) => matchesTemp(d, tempFilter))
    : tempBaseDeals;
  const toggleTempFilter = (t) =>
    setTempFilter((prev) => (prev === t ? "" : t));

  function canOpen(featureId) {
    if (isAdmin) return true;
    if (ppcOnly)
      return featureId === "dashboard" || featureId === "deal-analyzer";
    return hasFeatureAccess(currentUser, featureId);
  }

  function renderPage(view) {
    return view === "users" && isAdmin ? (
      <UsersAccessPanel users={allUsers} currentUserId={currentUser.id} />
    ) : view === "no-access" && !isAdmin ? (
      <div className="panel" style={{ padding: "2rem", textAlign: "center" }}>
        <h2>No access assigned yet</h2>
        <p style={{ color: "var(--muted)" }}>
          Your account is active, but an admin hasn&apos;t enabled any CRM
          sections for you yet.
        </p>
      </div>
    ) : view === "dashboard" && canOpen("dashboard") ? (
      <>
        {errorMessage && (
          <div
            className="error-banner"
            data-reveal
            style={{ "--reveal-delay": "40ms" }}
          >
            {errorMessage}
          </div>
        )}

        {isAdmin && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "0.75rem",
              flexWrap: "wrap",
              marginBottom: "0.9rem",
            }}
          >
            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
              <button
                type="button"
                className={`deal-tab-btn${!isMasterMode ? " deal-tab-btn--active" : ""}`}
                onClick={() => {
                  setDashboardMode("mine");
                  setCallerFilter("");
                }}
              >
                My Deals
                <span className="deal-tab-count">{deals.length}</span>
              </button>
              <button
                type="button"
                className={`deal-tab-btn${isMasterMode && !callerFilter ? " deal-tab-btn--active" : ""}`}
                onClick={() => {
                  setDashboardMode("master");
                  setCallerFilter("");
                }}
              >
                Master (All Callers)
                <span className="deal-tab-count">{allDeals.length}</span>
              </button>
              {masterCallerNames.map((name) => (
                <button
                  key={name}
                  type="button"
                  className={`deal-tab-btn${isMasterMode && callerFilter === name ? " deal-tab-btn--active" : ""}`}
                  onClick={() => {
                    setDashboardMode("master");
                    setCallerFilter(name);
                  }}
                >
                  {name}
                  <span className="deal-tab-count">
                    {callerDealCount(name)}
                  </span>
                </button>
              ))}
            </div>
            {isMasterMode && (
              <select
                aria-label="Filter by cold caller"
                value={callerFilter}
                onChange={(e) => setCallerFilter(e.target.value)}
                style={{
                  minWidth: "200px",
                  padding: "0.45rem 0.7rem",
                  borderRadius: "8px",
                  border: "1px solid var(--line)",
                  background: "var(--panel)",
                  color: "var(--text)",
                  fontSize: "0.85rem",
                }}
              >
                <option value="">All cold callers</option>
                {masterCallerNames.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}

        <DashboardReminders currentUser={currentUser} />

        {isAdmin && (
          <StatsGrid
            deals={displayedDeals}
            filteredDeals={displayedFilteredDeals}
            filters={filters}
          />
        )}
        <div
          data-reveal="zoom"
          style={{
            "--reveal-delay": "120ms",
            display: "grid",
            gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
            gap: "1rem",
            width: "100%",
            marginTop: "1rem",
            marginBottom: "1rem",
          }}
        >
          {[
            {
              id: "hot",
              label: "Hot Leads",
              subtitle:
                tempFilter === "hot"
                  ? "Showing only hot · click to clear"
                  : "Ready to follow up",
              icon: <Flame size={18} />,
              colorTheme: "red",
              outline: "#ef4444",
            },
            {
              id: "warm",
              label: "Warm Leads",
              subtitle:
                tempFilter === "warm"
                  ? "Showing only warm · click to clear"
                  : "Interested / nurturing",
              icon: <Sun size={18} />,
              colorTheme: "yellow",
              outline: "#f59e0b",
            },
            {
              id: "cold",
              label: "Cold Leads",
              subtitle:
                tempFilter === "cold"
                  ? "Showing only cold · click to clear"
                  : "Initial outreach",
              icon: <Snowflake size={18} />,
              colorTheme: "blue",
              outline: "#38bdf8",
            },
          ].map((tile) => {
            const active = tempFilter === tile.id;
            return (
              <div
                key={tile.id}
                role="button"
                tabIndex={0}
                aria-pressed={active}
                onClick={() => toggleTempFilter(tile.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    toggleTempFilter(tile.id);
                  }
                }}
                style={{
                  cursor: "pointer",
                  borderRadius: "14px",
                  outline: active ? `2px solid ${tile.outline}` : "none",
                  outlineOffset: "2px",
                  transition: "transform 0.15s ease, outline 0.15s ease",
                }}
              >
                <SimpleStat
                  icon={tile.icon}
                  label={tile.label}
                  value={
                    tempBaseDeals.filter((d) => matchesTemp(d, tile.id)).length
                  }
                  subtitle={tile.subtitle}
                  colorTheme={tile.colorTheme}
                />
              </div>
            );
          })}
        </div>

        <Modal
          isOpen={addDealOpen}
          onClose={closeAddDeal}
          title={CRM_TEXT.addPropertyLead}
          className="leads-add-modal"
          style={{
            width: "min(960px, 96vw)",
            maxWidth: "min(960px, 96vw)",
            height: "auto",
          }}
        >
          <Wholesale_form
            inModal
            addDeal={handleAddDeal}
            form={form}
            formError={formError}
            handleChange={handleChange}
            handleBlur={handleBlur}
            handleAddressBlur={handleAddressBlur}
            handleContractFileChange={handleContractFileChange}
            clearContractFile={clearContractFile}
          />
        </Modal>

        <Crm_filters
          filters={filters}
          states={states}
          propertyTypes={propertyTypes}
          months={months}
          years={years}
          RefreshCw={RefreshCw}
          setFilters={setFilters}
          onAddLead={() => setAddDealOpen(true)}
        />
        <LoadingScreen
          isLoading={isLoading || tableLoading}
          loadingContent={
            isLoading ? "Loading deals…" : "Loading updated deals…"
          }
        >
          <Wholesale_data
            filteredDeals={displayedFilteredDeals}
            filters={filters}
            deals={displayedDeals}
            deleteDeal={deleteDeal}
            persist={persist}
            saveDeal={saveDeal}
            fetchBuyers={(userId = currentUser.id) => fetchBuyers(userId)}
            saveBuyer={saveBuyer}
            setFilters={setFilters}
            saveContractVersion={saveContractVersion}
            fetchContractVersion={fetchContractVersion}
            deleteContractById={deleteContractById}
            photoStore={DEAL_PHOTO_STORE}
            currentUserId={currentUser.id}
            convertDealToRental={convertDealToRental}
            moveDealToLeads={ppcOnly ? undefined : moveDealToLeads}
            leads={leads}
            onRemoveDuplicates={
              ppcOnly || isMasterMode ? undefined : removeDuplicateDeals
            }
            canDial={isAdmin}
            showColdCaller={isMasterMode}
            usersById={usersById}
          />
        </LoadingScreen>
      </>
    ) : view === "deal-analyzer" && canOpen("deal-analyzer") ? (
      <DealAnalyzer />
    ) : canOpen("leads") && view === "leads" ? (
      <PotentialLeads
        currentUser={currentUser}
        leads={leads}
        leadsLoading={leadsLoading}
        setLeads={setLeads}
        saveLead={saveLead}
        deleteLeadById={deleteLeadById}
        saveLeadFile={saveLeadFile}
        leadPhotoStore={LEAD_PHOTO_STORE}
        updateLeadPatch={updateLeadPatch}
        fetchLeadFile={fetchLeadFile}
        deleteLeadFileById={deleteLeadFileById}
        saveDeal={saveDeal}
        deals={deals}
        setDeals={setDeals}
        setActiveView={setActiveView}
        ppcOnly={ppcOnly}
        initialTab={leadsTab}
        onTabChange={setLeadsTab}
        onOpenDeal={openDealFromSearch}
      />
    ) : isAdmin && view === "pm-deals" ? (
      <PMDealsTab
        currentUser={currentUser}
        fetchPmDeals={fetchPmDeals}
        savePmDeal={savePmDeal}
        deletePmDealById={deletePmDealById}
        savePmDealFile={savePmDealFile}
        fetchPmDealFile={fetchPmDealFile}
        deletePmDealFileById={deletePmDealFileById}
      />
    ) : canOpen("on-market-deals") && view === "on-market-deals" ? (
      <OnMarketDeals
        currentUser={currentUser}
        deals={deals}
        leads={leads}
        saveDeal={saveDeal}
        setDeals={setDeals}
        onOpenDeal={openDealFromSearch}
      />
    ) : isAdmin && view === "public-records" ? (
      <PublicRecords
        currentUser={currentUser}
        leads={leads}
        saveLead={saveLead}
        setLeads={setLeads}
        deals={deals}
        saveDeal={saveDeal}
        setDeals={setDeals}
        setActiveView={setActiveView}
      />
    ) : canOpen("hedge-funds") && view === "hedge-funds" ? (
      <HedgeFunds currentUser={currentUser} />
    ) : canOpen("title-companies") && view === "title-companies" ? (
      <TitleCompanies
        currentUser={currentUser}
        fetchTitleCompanies={fetchTitleCompanies}
        saveTitleCompany={saveTitleCompany}
        deleteTitleCompanyById={deleteTitleCompanyById}
      />
    ) : isAdmin && view === "rental-management" ? (
      <RentalManagement
        currentUser={currentUser}
        fetchRentals={fetchRentals}
        saveRental={saveRental}
        deleteRentalById={deleteRentalById}
      />
    ) : canOpen("buyers") && view === "buyers" ? (
      <Buyers theme={theme} currentUser={currentUser} />
    ) : canOpen("mortgage") && view === "mortgage" ? (
      <MortgageCalculator />
    ) : canOpen("invoice-generator") && view === "invoice-generator" ? (
      <InvoiceGenerator currentUser={currentUser} />
    ) : ppcOnly ? (
      <DealAnalyzer />
    ) : !isAdmin ? (
      <div className="panel" style={{ padding: "2rem", textAlign: "center" }}>
        <h2>No access assigned yet</h2>
        <p style={{ color: "var(--muted)" }}>
          Your account is active, but an admin hasn&apos;t enabled this section
          for you.
        </p>
      </div>
    ) : (
      <PotentialLeads
        currentUser={currentUser}
        leads={leads}
        leadsLoading={leadsLoading}
        setLeads={setLeads}
        saveLead={saveLead}
        deleteLeadById={deleteLeadById}
        saveLeadFile={saveLeadFile}
        leadPhotoStore={LEAD_PHOTO_STORE}
        updateLeadPatch={updateLeadPatch}
        fetchLeadFile={fetchLeadFile}
        deleteLeadFileById={deleteLeadFileById}
        saveDeal={saveDeal}
        deals={deals}
        setDeals={setDeals}
        setActiveView={setActiveView}
        ppcOnly={ppcOnly}
      />
    );
  }

  const shell = (
    <div
      className="app-shell"
      style={homePage ? { display: "none" } : undefined}
    >
      <CrmHeader
        currentUser={currentUser}
        activeView={activeView}
        setActiveView={setActiveView}
        isProfileMenuOpen={isProfileMenuOpen}
        theme={theme}
        onToggleTheme={toggleTheme}
        onToggleProfileMenu={() => setIsProfileMenuOpen((prev) => !prev)}
        onEditProfile={() => {
          setIsProfileMenuOpen(false);
          setIsProfileModalOpen(true);
        }}
        onSignOut={handleSignOut}
        profileMenuRef={profileMenuRef}
        isSidebarOpen={sidebarOpen}
        onToggleSidebar={setSidebarOpen}
        ppcOnly={ppcOnly}
        pendingUsersCount={pendingUsersCount}
        onOpenAbout={() => setAboutOpen(true)}
      />
      {aboutOpen && !ppcOnly && (
        <Suspense fallback={null}>
          <AboutModal isOpen onClose={() => setAboutOpen(false)} />
        </Suspense>
      )}
      <main className="main">
        {/* Brand header — always visible; resizes with .main as the sidebar
            opens/closes since .main is the flex-1 sibling of .app-sidebar */}
        <div className="app-brand-header">
          <img
            src={logo}
            alt={CRM_TEXT.youWinEstates}
            className="app-brand-logo"
          />
        </div>

        {/* Each page opens with its typed headline; Title Companies and
            the Invoice Generator show theirs with their own buttons. */}
        {PAGE_HEROES[heroView] && !OWN_HERO_VIEWS.has(heroView) && (
          <PageHero key={heroView} {...PAGE_HEROES[heroView]} />
        )}

        {[...keptPages, activeView]
          .filter((view) => view !== "home")
          .map((view) => (
            <Page
              key={view}
              view={view}
              shown={view === activeView}
              report={reportWork}
            >
              {renderPage(view)}
            </Page>
          ))}
        <footer
          className="app-footer"
          data-reveal="zoom"
          style={{ "--reveal-delay": "300ms" }}
        >
          <span>{CRM_TEXT.n2026YouWinEstates}</span>
          <span>{CRM_TEXT.proprietaryCrm}</span>
        </footer>
      </main>
      <NewVersionNotice />
      {!ppcOnly && (
        <SmsToastNotifier
          currentUserId={currentUser?.id}
          deals={deals}
          leads={leads}
          onOpenDeal={openDealFromSearch}
          onOpenLead={() => setActiveView("leads")}
        />
      )}
      <ProfileModal
        currentUser={currentUser}
        isOpen={isProfileModalOpen}
        profileForm={profileForm}
        setProfileForm={setProfileForm}
        onClose={() => setIsProfileModalOpen(false)}
        onSave={handleSaveProfile}
        onProfileImageChange={handleProfileImageChange}
      />
    </div>
  );

  // Always this shape, so a hidden page isn't remounted.
  return (
    <SmsAccessContext.Provider value={isAdmin}>
      <DialProvider currentUser={currentUser} enabled={isAdmin} deals={deals}>
        <UnreadSmsProvider userId={currentUser?.id} enabled={isAdmin}>
          <AnalysisStatusProvider userId={currentUser?.id}>
            {homePage}
            {shell}
          </AnalysisStatusProvider>
        </UnreadSmsProvider>
      </DialProvider>
    </SmsAccessContext.Provider>
  );
}

const rootElement = document.getElementById("root");
if (rootElement) {
  // Reuse the same root across Vite HMR re-executions of this module —
  // calling createRoot() again on every hot reload mounts a second,
  // independent React tree into the same DOM node alongside the first.
  const root = rootElement._reactRoot ?? createRoot(rootElement);
  rootElement._reactRoot = root;
  root.render(<Wholesale />);
}

export default Wholesale;
