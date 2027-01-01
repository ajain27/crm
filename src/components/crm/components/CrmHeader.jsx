import {
  BarChart3,
  Calculator,
  Home,
  Landmark,
  Moon,
  Sun,
  Users,
  Crosshair,
  Building2,
  Briefcase,
  KeyRound,
  TrendingUp,
  Receipt,
  Menu,
  Store,
  FileSearch,
  Info,
} from "lucide-react";
import { useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import logo from "../../../assets/logo.png";
import { usePrimeRate } from "../../../hooks/usePrimeRate";
import { CRM_TEXT } from "../../../constants/strings";
import {
  hasFeatureAccess,
  isAdminUser,
} from "../../../utils/permissionsShared";

const NAV_ITEMS = [
  { id: "dashboard", label: CRM_TEXT.dashboard, icon: Home },
  { id: "leads", label: CRM_TEXT.leads, icon: Crosshair },
  { id: "deal-analyzer", label: CRM_TEXT.dealAnalyzer, icon: BarChart3 },
  { id: "on-market-deals", label: CRM_TEXT.onMarketDeals, icon: Store },
  { id: "public-records", label: CRM_TEXT.publicRecords, icon: FileSearch },
  { id: "hedge-funds", label: CRM_TEXT.hedgeFunds, icon: Briefcase },
  { id: "pm-deals", label: CRM_TEXT.pmlDeals, icon: Landmark },
  { id: "title-companies", label: CRM_TEXT.titleCompanies, icon: Building2 },
  { id: "rental-management", label: CRM_TEXT.rentalManagement, icon: KeyRound },
  { id: "mortgage", label: CRM_TEXT.mortgageCalculator, icon: Calculator },
  { id: "buyers", label: CRM_TEXT.buyersList, icon: Users },
  { id: "invoice-generator", label: CRM_TEXT.invoiceGenerator, icon: Receipt },
];

function buildDisplayName(currentUser) {
  return (
    [currentUser?.firstName, currentUser?.lastName].filter(Boolean).join(" ") ||
    currentUser?.username ||
    currentUser?.email ||
    "CRM User"
  );
}

function buildProfileInitial(currentUser) {
  return String(
    currentUser?.firstName ||
      currentUser?.username ||
      currentUser?.email ||
      "U",
  )
    .trim()
    .charAt(0)
    .toUpperCase();
}

// Where the profile menu floats (fixed, over the page, so the sidebar
// doesn't clip it): above the user card in the full sidebar, beside the
// avatar in the icon-only rail.
function profileMenuPosition(card, sidebarOpen) {
  if (!card) return null;
  const rect = card.getBoundingClientRect();
  const fromBottom = window.innerHeight - rect.bottom;
  const rail = !sidebarOpen && window.innerWidth > 900;
  return rail
    ? {
        left:
          (card.closest(".app-sidebar") || card).getBoundingClientRect().right +
          10,
        bottom: Math.max(8, fromBottom),
        width: 240,
      }
    : {
        left: rect.left,
        bottom: window.innerHeight - rect.top + 8,
        width: rect.width,
      };
}

function CrmHeader({
  currentUser,
  activeView,
  setActiveView,
  isProfileMenuOpen,
  theme,
  onToggleTheme,
  onToggleProfileMenu,
  onEditProfile,
  onSignOut,
  profileMenuRef,
  isSidebarOpen = false,
  onToggleSidebar = () => {},
  ppcOnly = false,
  // Opens the About window (the technical documentation); not for PPC users.
  onOpenAbout,
  pendingUsersCount = 0,
}) {
  const displayName = buildDisplayName(currentUser);
  const profileInitial = buildProfileInitial(currentUser);
  const primeRate = usePrimeRate();
  const isAdmin = isAdminUser(currentUser);
  const navItems = isAdmin
    ? [
        ...NAV_ITEMS,
        {
          id: "users",
          label:
            pendingUsersCount > 0 ? `Users (${pendingUsersCount})` : "Users",
          icon: Users,
        },
      ]
    : ppcOnly && !currentUser?.permissions
      ? NAV_ITEMS.filter(
          (item) => item.id === "dashboard" || item.id === "deal-analyzer",
        )
      : NAV_ITEMS.filter((item) => hasFeatureAccess(currentUser, item.id));

  const primeAriaLabel = CRM_TEXT.primeRate(primeRate.rate.toFixed(2));
  const primeTooltip = primeRate.asOf
    ? CRM_TEXT.usPrimeRateAsOf(
        primeRate.asOf,
        primeRate.source === "fallback" && primeRate.error
          ? CRM_TEXT.couldntLoadTodaysRate
          : "",
      )
    : CRM_TEXT.usPrimeRate;

  const [menuPosition, setMenuPosition] = useState(null);
  useLayoutEffect(() => {
    if (!isProfileMenuOpen) return undefined;
    const place = () =>
      setMenuPosition(
        profileMenuPosition(profileMenuRef?.current, isSidebarOpen),
      );
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [isProfileMenuOpen, isSidebarOpen, profileMenuRef]);

  function handleNav(id) {
    setActiveView(id);
    // Close drawer on mobile; sidebar stays open on desktop
    if (typeof window !== "undefined" && window.innerWidth <= 900) {
      onToggleSidebar(false);
    }
  }

  return (
    <>
      {/* ── Mobile top bar (hidden on desktop) ── */}
      <div className="app-mobile-bar">
        <button
          type="button"
          className="mobile-hamburger"
          onClick={() => onToggleSidebar(true)}
          aria-label={CRM_TEXT.openNavigation}
        >
          <Menu size={20} />
        </button>
        <img src={logo} alt={CRM_TEXT.youWinEstates} className="mobile-logo" />
        {/* Phones/tablets: the prime rate sits in the bar, where the fixed
            corner badge would be hidden behind it. */}
        <div
          className="prime-rate-fixed prime-rate-in-bar"
          title={primeTooltip}
          aria-label={primeAriaLabel}
        >
          <TrendingUp size={12} />
          <span>{CRM_TEXT.prime}</span>
          <strong>{primeRate.rate.toFixed(2)}%</strong>
        </div>
      </div>

      {/* ── Backdrop (mobile only — CSS hides it on desktop) ── */}
      {isSidebarOpen && (
        <div
          className="sidebar-backdrop"
          onClick={() => onToggleSidebar(false)}
          aria-hidden="true"
        />
      )}

      {/* ── Sidebar ── */}
      <aside className={`app-sidebar${isSidebarOpen ? " is-open" : ""}`}>
        {/* Header — hamburger toggle, YouTube-style */}
        <div className="sb-header">
          <button
            type="button"
            className="sb-hamburger-btn"
            onClick={() => onToggleSidebar(!isSidebarOpen)}
            aria-label={
              isSidebarOpen ? CRM_TEXT.closeNavigation : CRM_TEXT.openNavigation
            }
            title={
              isSidebarOpen ? CRM_TEXT.collapseSidebar : CRM_TEXT.expandSidebar
            }
          >
            <Menu size={19} />
          </button>
          <img
            src={logo}
            alt={CRM_TEXT.youWinEstates}
            className="sb-header-logo"
          />
        </div>

        {/* Nav */}
        <nav className="sb-nav" aria-label={CRM_TEXT.mainNavigation}>
          {navItems.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className={`sb-nav-item${activeView === id ? " active" : ""}`}
              onClick={() => handleNav(id)}
              aria-current={activeView === id ? "page" : undefined}
              title={label}
            >
              <Icon size={17} />
              <span>{label}</span>
            </button>
          ))}
          {!ppcOnly && onOpenAbout && (
            <button
              type="button"
              className="sb-nav-item"
              onClick={() => {
                onOpenAbout();
                if (typeof window !== "undefined" && window.innerWidth <= 900) {
                  onToggleSidebar(false);
                }
              }}
              title={CRM_TEXT.about}
            >
              <Info size={17} />
              <span>{CRM_TEXT.about}</span>
            </button>
          )}
        </nav>

        {/* Spacer */}
        <div className="sb-spacer" />

        {/* Bottom */}
        <div className="sb-bottom">
          {/* User card */}
          <div className="sb-user-wrap" ref={profileMenuRef}>
            {/* Profile dropdown — floats over the page, beside the card */}
            {isProfileMenuOpen &&
              createPortal(
                <div
                  className="profile-menu-dropdown sb-profile-menu"
                  style={menuPosition || undefined}
                >
                  <div className="profile-menu-header">
                    <strong>{displayName}</strong>
                    <span>{currentUser?.email}</span>
                  </div>
                  <button
                    type="button"
                    className="profile-menu-item"
                    onClick={onEditProfile}
                  >
                    {CRM_TEXT.editProfile}
                  </button>
                  <button
                    type="button"
                    className="profile-menu-item danger"
                    onClick={onSignOut}
                  >
                    {CRM_TEXT.signOut}
                  </button>
                </div>,
                document.body,
              )}

            <div className="sb-user-row">
              {/* Avatar + name (triggers profile menu) */}
              <button
                type="button"
                className="sb-user-btn"
                onClick={onToggleProfileMenu}
                aria-label={CRM_TEXT.openProfileMenu}
              >
                <div className="sb-avatar">
                  {currentUser?.profileImage ? (
                    <img
                      src={currentUser.profileImage}
                      alt={
                        currentUser.firstName ||
                        currentUser.username ||
                        CRM_TEXT.profile
                      }
                      className="sb-avatar-img"
                    />
                  ) : (
                    profileInitial
                  )}
                </div>
                <div className="sb-user-info">
                  <strong>{displayName}</strong>
                  <span>{currentUser?.email}</span>
                </div>
              </button>

              {/* Theme toggle — next to avatar */}
              <button
                type="button"
                className="sb-theme-btn"
                onClick={onToggleTheme}
                aria-label={
                  theme === "dark"
                    ? CRM_TEXT.switchToLightTheme
                    : CRM_TEXT.switchToDarkTheme
                }
                title={
                  theme === "dark" ? CRM_TEXT.lightMode : CRM_TEXT.darkMode
                }
              >
                {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* ── Fixed prime rate badge — top-right on desktop (in the mobile
          bar on smaller screens) ── */}
      <div
        className="prime-rate-fixed prime-rate-corner"
        title={primeTooltip}
        aria-label={primeAriaLabel}
      >
        <TrendingUp size={12} />
        <span>{CRM_TEXT.prime}</span>
        <strong>{primeRate.rate.toFixed(2)}%</strong>
      </div>
    </>
  );
}

export default CrmHeader;
