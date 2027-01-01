import { parseCurrency, fmtCurrencyInput } from "../../utils/utils";
import { RENTAL_MANAGEMENT_TEXT } from "../../constants/strings.js";

export const TENANT_TYPES = ["Regular", "Section 8"];

// How a property management fee is charged.
export const PM_FEE_TYPES = [
  ["flat", "$ per month"],
  ["percent", "% of rent"],
];

// How often the appliance insurance price is paid. Monthly unless set
// otherwise (records saved before this choice existed are monthly).
export const INSURANCE_PAID_EVERY = [
  ["month", RENTAL_MANAGEMENT_TEXT.everyMonth],
  ["year", RENTAL_MANAGEMENT_TEXT.everyYear],
  ["term", RENTAL_MANAGEMENT_TEXT.onceForTheWholeTerm],
];

// Monthly property management fee: a flat amount, or a percent of `rent`.
export function monthlyPmFee(rental, rent) {
  if (rental?.hasPmFee !== "Yes") return 0;
  const amount = parseCurrency(rental.pmFeeAmount);
  return rental.pmFeeType === "percent" ? (rent * amount) / 100 : amount;
}

// Appliance insurance spread over months.
export function monthlyApplianceInsurance(rental) {
  if (rental?.hasApplianceInsurance !== "Yes") return 0;
  const price = parseCurrency(rental.applianceInsurancePricePaid);
  const every = rental.applianceInsurancePaidEvery || "month";
  if (every === "month") return price;
  if (every === "year") return price / 12;
  const years = parseFloat(rental.applianceInsuranceTermYears) || 1;
  return price / (years * 12);
}

// Rent − mortgage − management fee − appliance insurance, per month.
// `rent` defaults to this month's rent (rent changes included).
export function monthlyCashflow(rental, rent) {
  const r = rent ?? propertyCurrentRent(rental);
  return (
    r -
    parseCurrency(rental?.monthlyMortgage) -
    monthlyPmFee(rental, r) -
    monthlyApplianceInsurance(rental)
  );
}

export function createEmptyTenant(isCurrent = false) {
  return {
    id: crypto.randomUUID(),
    name: "",
    phone: "",
    email: "",
    type: "Regular",
    monthlyRent: "",
    leaseStartDate: "",
    leaseEndDate: "",
    isCurrent,
  };
}

export function calculateLeaseDurationMonths(startDate, endDate) {
  if (!startDate || !endDate) return 0;
  if (endDate < startDate) return 0;
  // Read "YYYY-MM-DD" as a calendar date. new Date("2026-10-01") is UTC
  // midnight, which is Sep 30 in US time zones and added a month.
  const [sy, sm] = String(startDate).split("-").map(Number);
  const [ey, em] = String(endDate).split("-").map(Number);
  const months = (ey - sy) * 12 + (em - sm) + 1;
  return Math.max(0, months);
}

// ── Rent history ──
// A tenant's `monthlyRent` is the rent from the start of the lease. Each
// entry in `rentChanges` ({ from: "YYYY-MM", rent: "$1,700" }) sets a new
// rent from that month on, until the next change.

function dateStr(d) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}

// "YYYY-MM" for a Date or a "YYYY-MM-DD" string.
export function monthKey(value = new Date()) {
  return typeof value === "string"
    ? value.slice(0, 7)
    : dateStr(value).slice(0, 7);
}

// "Oct 2026" for "2026-10".
export function formatMonth(ym) {
  const [y, m] = String(ym).split("-").map(Number);
  if (!y || !m) return "—";
  return new Date(y, m - 1, 1).toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
  });
}

function nextMonth(ym) {
  const [y, m] = ym.split("-").map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
}

// Every month from `startYm` through `endYm`, inclusive.
export function monthsBetween(startYm, endYm) {
  const out = [];
  if (!startYm || !endYm || endYm < startYm) return out;
  for (let ym = startYm; ym <= endYm; ym = nextMonth(ym)) out.push(ym);
  return out;
}

export function sortedRentChanges(tenant) {
  return [...(tenant?.rentChanges || [])]
    .filter((c) => c && c.from)
    .sort((a, b) => a.from.localeCompare(b.from));
}

// The rent in effect for `ym`: the latest change from that month or earlier,
// else the starting rent (else `fallback`).
export function rentForMonth(tenant, ym, fallback = "0") {
  let rent = tenant?.monthlyRent || fallback;
  for (const change of sortedRentChanges(tenant)) {
    if (change.from <= ym) rent = change.rent;
    else break;
  }
  return parseCurrency(rent);
}

// The tenant's rent this month.
export function currentTenantRent(tenant, fallback = "0", today = new Date()) {
  return rentForMonth(tenant, monthKey(today), fallback);
}

// The months a tenant has paid for, up to today: lease start through today
// (or the lease end, if earlier). Current tenants without an end date are
// still paying. Empty without a start date or before the lease starts.
export function tenantRentMonths(tenant, today = new Date()) {
  if (!tenant?.leaseStartDate) return [];
  const thisMonth = monthKey(today);
  let end = tenant.leaseEndDate
    ? monthKey(tenant.leaseEndDate)
    : tenant.isCurrent
      ? thisMonth
      : "";
  if (!end) return [];
  if (end > thisMonth) end = thisMonth;
  if (tenant.leaseStartDate > dateStr(today)) return [];
  return monthsBetween(monthKey(tenant.leaseStartDate), end);
}

// One row per month, with the rent for that month and whether it changed.
export function tenantRentLog(tenant, fallback = "0", today = new Date()) {
  const changeMonths = new Set(sortedRentChanges(tenant).map((c) => c.from));
  return tenantRentMonths(tenant, today).map((ym) => ({
    month: ym,
    rent: rentForMonth(tenant, ym, fallback),
    changed: changeMonths.has(ym),
  }));
}

// Rent collected from a tenant up to today, month by month at the rent in
// effect each month. A lease that hasn't started yet has collected nothing.
// Without lease dates, one month at the current rent (as before).
export function calculateTenantTotalRent(
  tenant,
  propertyRentFallback = "0",
  today = new Date(),
) {
  if (tenant.leaseStartDate && tenant.leaseStartDate > dateStr(today)) return 0;
  const months = tenantRentMonths(tenant, today);
  if (!months.length) {
    return currentTenantRent(tenant, propertyRentFallback, today);
  }
  return months.reduce(
    (sum, ym) => sum + rentForMonth(tenant, ym, propertyRentFallback),
    0,
  );
}

// The property's rent for a month: the tenant whose lease covers that month,
// else the current tenant, else the property-level rent.
export function propertyRentForMonth(rental, ym) {
  const tenants = rental?.tenants || [];
  const covering = tenants.find((t) => {
    if (!t.leaseStartDate || monthKey(t.leaseStartDate) > ym) return false;
    if (t.leaseEndDate) return monthKey(t.leaseEndDate) >= ym;
    return Boolean(t.isCurrent);
  });
  const tenant = covering || getCurrentTenant(tenants);
  if (tenant && (tenant.monthlyRent || sortedRentChanges(tenant).length)) {
    return rentForMonth(tenant, ym, rental.monthlyRent);
  }
  return parseCurrency(rental?.monthlyRent);
}

// The property's rent this month.
export function propertyCurrentRent(rental, today = new Date()) {
  return propertyRentForMonth(rental, monthKey(today));
}

export function getCurrentTenant(tenants) {
  if (!tenants || tenants.length === 0) return null;
  // Find the tenant marked as current
  const current = tenants.find((t) => t.isCurrent);
  if (current) return current;
  // Fallback to most recent if none marked as current
  return tenants.length > 0 ? tenants[tenants.length - 1] : null;
}

export function normalizeRentalForm(form, isAddForm = false) {
  const base = {
    address: form.address.trim(),
    city: form.city.trim(),
    state: form.state,
    zipCode: (form.zipCode || "").trim(),
    purchaseDate: form.purchaseDate,
    monthlyMortgage: form.monthlyMortgage,
    monthlyRent: form.monthlyRent,
    pmCompanyName: (form.pmCompanyName || "").trim(),
    pmAgentName: (form.pmAgentName || "").trim(),
    pmContactPhone: form.pmContactPhone || "",
    pmContactEmail: (form.pmContactEmail || "").trim(),
    hasPmFee: form.hasPmFee || "No",
    pmFeeType: form.hasPmFee === "Yes" ? form.pmFeeType || "flat" : "",
    pmFeeAmount: form.hasPmFee === "Yes" ? form.pmFeeAmount || "" : "",
    hasApplianceInsurance: form.hasApplianceInsurance || "No",
    applianceInsurancePaidEvery:
      form.hasApplianceInsurance === "Yes"
        ? form.applianceInsurancePaidEvery || "month"
        : "",
    applianceInsuranceCompany:
      form.hasApplianceInsurance === "Yes"
        ? (form.applianceInsuranceCompany || "").trim()
        : "",
    applianceInsuranceTermYears:
      form.hasApplianceInsurance === "Yes"
        ? form.applianceInsuranceTermYears || ""
        : "",
    applianceInsurancePricePaid:
      form.hasApplianceInsurance === "Yes"
        ? form.applianceInsurancePricePaid || ""
        : "",
  };

  if (isAddForm) {
    // For add form, create initial tenant from form fields (marked as current)
    const leaseStartDate = form.rentDepositDate || "";
    return {
      ...base,
      tenants: form.tenantName.trim()
        ? [
            {
              id: crypto.randomUUID(),
              name: form.tenantName.trim(),
              phone: form.tenantPhone,
              email: form.tenantEmail.trim(),
              type: form.tenantType || "Regular",
              monthlyRent: form.monthlyRent,
              leaseStartDate,
              leaseEndDate: "",
              isCurrent: true,
            },
          ]
        : [{ ...createEmptyTenant(true), leaseStartDate }],
    };
  }

  // For edit form, handle tenants array. The property's Monthly Rent is
  // kept in step with this month's rent from the rent log.
  const tenants = (form.tenants || []).filter((t) => t.name.trim());
  const current = getCurrentTenant(tenants);
  const tenantHasRent =
    current && (current.monthlyRent || (current.rentChanges || []).length);
  return {
    ...base,
    monthlyRent: tenantHasRent
      ? fmtCurrencyInput(String(currentTenantRent(current, form.monthlyRent)))
      : base.monthlyRent,
    tenants,
  };
}
