import { describe, expect, it } from "vitest";
import {
  DEFAULT_USER_PERMISSIONS,
  firstAllowedView,
  hasFeatureAccess,
  isAdminUser,
  normalizePermissions,
  userDisplayName,
} from "./permissionsShared";

describe("permissionsShared", () => {
  it("gives admin full access including admin-only features", () => {
    const admin = { role: "admin" };
    expect(isAdminUser(admin)).toBe(true);
    expect(hasFeatureAccess(admin, "public-records")).toBe(true);
    expect(hasFeatureAccess(admin, "rental-management")).toBe(true);
    expect(hasFeatureAccess(admin, "pm-deals")).toBe(true);
    expect(hasFeatureAccess(admin, "users")).toBe(true);
    expect(hasFeatureAccess(admin, "master-dashboard")).toBe(true);
  });

  it("hard-blocks public records, rentals, and pml deals for cold callers", () => {
    const caller = {
      role: "member",
      permissions: {
        dashboard: true,
        "public-records": true,
        "rental-management": true,
        "pm-deals": true,
        "hedge-funds": true,
      },
    };
    expect(hasFeatureAccess(caller, "public-records")).toBe(false);
    expect(hasFeatureAccess(caller, "rental-management")).toBe(false);
    expect(hasFeatureAccess(caller, "pm-deals")).toBe(false);
    expect(hasFeatureAccess(caller, "users")).toBe(false);
    expect(hasFeatureAccess(caller, "dashboard")).toBe(true);
    expect(hasFeatureAccess(caller, "hedge-funds")).toBe(true);
    expect(hasFeatureAccess(caller, "title-companies")).toBe(false);
  });

  it("normalizes permissions and picks first allowed view", () => {
    expect(
      normalizePermissions({ "hedge-funds": true, "pm-deals": true }),
    ).toEqual({
      ...DEFAULT_USER_PERMISSIONS,
      "hedge-funds": true,
    });
    expect(
      firstAllowedView({
        role: "member",
        permissions: { "on-market-deals": true },
      }),
    ).toBe("on-market-deals");
    expect(
      firstAllowedView({
        role: "member",
        permissions: {},
      }),
    ).toBe("no-access");
  });

  it("builds cold caller display name from signup name", () => {
    expect(userDisplayName({ firstName: "Jordan", lastName: "Lee" })).toBe(
      "Jordan Lee",
    );
    expect(userDisplayName({ username: "jlee" })).toBe("jlee");
  });
});
