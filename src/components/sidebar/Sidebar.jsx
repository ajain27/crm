import { BarChart3, Calculator, Home, Moon, Sun, Users } from "lucide-react";
import { SIDEBAR_TEXT } from "../../constants/strings";

function Sidebar({
  activeView,
  setActiveView,
  currentUser,
  isOpen,
  theme,
  onToggleTheme,
}) {
  const fullName = [currentUser?.firstName, currentUser?.lastName]
    .filter(Boolean)
    .join(" ");
  const displayName =
    fullName || currentUser?.username || currentUser?.email || "CRM User";
  const initials = String(displayName || "U")
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <aside className={`sidebar ${isOpen ? "open" : "closed"}`}>
      <nav>
        <a
          className={activeView === "dashboard" ? "active" : ""}
          onClick={() => setActiveView("dashboard")}
        >
          <Home size={18} />
          {SIDEBAR_TEXT.dashboard}
        </a>
        <a
          className={activeView === "buyers" ? "active" : ""}
          onClick={() => setActiveView("buyers")}
        >
          <Users size={18} />
          {SIDEBAR_TEXT.buyersList}
        </a>
        <a
          className={activeView === "deal-analyzer" ? "active" : ""}
          onClick={() => setActiveView("deal-analyzer")}
        >
          <BarChart3 size={18} />
          {SIDEBAR_TEXT.dealAnalyzer}
        </a>
        <a
          className={activeView === "mortgage" ? "active" : ""}
          onClick={() => setActiveView("mortgage")}
        >
          <Calculator size={18} />
          {SIDEBAR_TEXT.mortgageCalculator}
        </a>
      </nav>
      <div className="user-card">
        <button
          type="button"
          className="secondary-btn sidebar-theme-btn"
          onClick={onToggleTheme}
        >
          {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
          {theme === "dark" ? SIDEBAR_TEXT.lightTheme : SIDEBAR_TEXT.darkTheme}
        </button>
        <div className="user-meta">
          <div className="user-info">
            <div className="avatar">
              {currentUser?.profileImage ? (
                <img
                  src={currentUser.profileImage}
                  alt={displayName}
                  className="avatar-image"
                />
              ) : (
                initials
              )}
            </div>
            <strong>{displayName}</strong>
          </div>
        </div>
      </div>
    </aside>
  );
}

export default Sidebar;
