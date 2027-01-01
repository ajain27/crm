// Single source of truth for non-admin (cold caller) feature permissions.
// Cold callers can NEVER access Public Records, Rentals, or PML Deals.

export const GRANTABLE_FEATURES = [
  {
    id: "dashboard",
    label: "Dashboard",
    description:
      "Their own blank-slate deals board (visible in Master Dashboard).",
  },
  {
    id: "on-market-deals",
    label: "On Market Deals",
    description: "Search on-market properties (Sniper Outreach is Admin-only).",
  },
  {
    id: "hedge-funds",
    label: "Hedge Funds",
    description: "Institutional buyer directory by state.",
  },
  {
    id: "title-companies",
    label: "Title Companies",
    description: "Title company directory.",
  },
];

// Hard-blocked for all non-admin users regardless of saved flags.
export const ADMIN_ONLY_FEATURES = new Set([
  "public-records",
  "rental-management",
  "pm-deals",
  "users",
  "master-dashboard",
]);

export const GRANTABLE_FEATURE_IDS = new Set(
  GRANTABLE_FEATURES.map((f) => f.id),
);

export const DEFAULT_USER_PERMISSIONS = {
  dashboard: false,
  "on-market-deals": false,
  "hedge-funds": false,
  "title-companies": false,
};

// Legacy owner accounts created without a `role` field are treated as admin
// (matching firestoreService.js). Every self-signup has role "member" or "ppc".
export function isAdminUser(user) {
  return Boolean(user && (!user.role || user.role === "admin"));
}

export function normalizePermissions(raw = {}) {
  const out = { ...DEFAULT_USER_PERMISSIONS };
  for (const feature of GRANTABLE_FEATURES) {
    out[feature.id] = Boolean(raw?.[feature.id]);
  }
  return out;
}

export function userDisplayName(user) {
  if (!user) return "";
  const full = [user.firstName, user.lastName].filter(Boolean).join(" ").trim();
  return full || user.username || user.email || "";
}

// Whether `user` may open `featureId`.
export function hasFeatureAccess(user, featureId) {
  if (!user) return false;
  if (isAdminUser(user)) return true;
  if (ADMIN_ONLY_FEATURES.has(featureId)) return false;
  if (!GRANTABLE_FEATURE_IDS.has(featureId)) return false;
  if (user.permissions && typeof user.permissions === "object") {
    return user.permissions[featureId] === true;
  }
  // Legacy accounts created before per-feature permissions: dashboard only.
  return user.role === "ppc" && featureId === "dashboard";
}

// First allowed view for a signed-in user after login.
export function firstAllowedView(user) {
  if (isAdminUser(user)) return "dashboard";
  for (const f of GRANTABLE_FEATURES) {
    if (hasFeatureAccess(user, f.id)) return f.id;
  }
  return "no-access";
}
