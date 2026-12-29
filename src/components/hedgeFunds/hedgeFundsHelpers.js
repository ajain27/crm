// Pure helpers for filtering, stats, dialer mapping, and CSV export of Hedge Funds.

import {
  hedgeFundDialId,
  hedgeFundPhones,
} from "../../utils/hedgeFundDialShared";

export function dialLeadOfHedgeFund(fund) {
  const phones = hedgeFundPhones(fund);
  return {
    id: hedgeFundDialId(fund.id),
    hedgeFundId: fund.id,
    phoneResults: fund.phoneResults || {},
    firstName: fund.contactName || "",
    lastName: "",
    sellerName: fund.name || "",
    address: fund.address || fund.markets || (fund.states || []).join(", "),
    city: "",
    state: (fund.states || [])[0] || "",
    zip: "",
    phone: phones[0] || "",
    phone2: phones[1] || "",
    phones: phones.slice(2),
    email: fund.email || "",
    notes: fund.notes || "",
    callCount: Number(fund.callCount) || 0,
    doNotCall: fund.doNotCall === true,
  };
}

export function computeHedgeFundStats(funds = []) {
  const stats = {
    total: funds.length,
    singleFamily: 0,
    multifamily: 0,
    land: 0,
    other: 0,
  };
  for (const f of funds) {
    const types = Array.isArray(f.assetTypes) ? f.assetTypes : [];
    if (types.includes("Single Family")) stats.singleFamily += 1;
    if (types.includes("Multifamily")) stats.multifamily += 1;
    if (types.includes("Land")) stats.land += 1;
    if (
      types.includes("Commercial") ||
      types.includes("Distressed / Debt") ||
      types.includes("Build-to-Rent")
    ) {
      stats.other += 1;
    }
  }
  return stats;
}

export function filterHedgeFunds(
  funds = [],
  { state = "all", assetType = "", search = "" } = {},
) {
  const q = String(search || "")
    .trim()
    .toLowerCase();
  const stateUpper = String(state || "all").toUpperCase();

  return funds
    .filter((f) => {
      const states = Array.isArray(f.states)
        ? f.states.map((s) => String(s).toUpperCase())
        : [];
      if (stateUpper !== "ALL" && !states.includes(stateUpper)) return false;

      if (assetType) {
        const types = Array.isArray(f.assetTypes) ? f.assetTypes : [];
        if (!types.includes(assetType)) return false;
      }

      if (q) {
        const phoneDigits = String(f.phone || "").replace(/\D/g, "");
        const haystack = [
          f.name,
          states.join(" "),
          (f.assetTypes || []).join(" "),
          f.strategy,
          f.markets,
          f.contactName,
          f.phone,
          phoneDigits,
          f.email,
          f.website,
          f.address,
          f.notes,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();

        const haystackDigits = haystack.replace(/\D/g, "");
        const tokens = q.split(/\s+/).filter(Boolean);
        const allMatch = tokens.every((token) => {
          if (haystack.includes(token)) return true;
          const tokenDigits = token.replace(/\D/g, "");
          if (
            tokenDigits.length >= 3 &&
            tokenDigits === token.replace(/[\s()\-+.]/g, "")
          ) {
            return (
              phoneDigits.includes(tokenDigits) ||
              haystackDigits.includes(tokenDigits)
            );
          }
          const cleanToken = token.replace(/[^a-z0-9]/g, "");
          return (
            cleanToken &&
            haystack.replace(/[^a-z0-9\s]/g, "").includes(cleanToken)
          );
        });
        if (!allMatch) return false;
      }

      return true;
    })
    .sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")));
}

export function exportHedgeFundsCsv(funds = []) {
  const escape = (val) => {
    const str = String(val ?? "");
    return /[",\r\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };
  const headers = [
    "Name",
    "States",
    "Asset Types",
    "Strategy",
    "Markets",
    "Contact",
    "Phone",
    "Email",
    "Website",
    "Address",
    "Notes",
  ];
  const lines = [headers.map(escape).join(",")];
  for (const f of funds) {
    lines.push(
      [
        f.name,
        (f.states || []).join(" | "),
        (f.assetTypes || []).join(" | "),
        f.strategy,
        f.markets,
        f.contactName,
        f.phone,
        f.email,
        f.website,
        f.address,
        f.notes,
      ]
        .map(escape)
        .join(","),
    );
  }
  return lines.join("\n");
}
