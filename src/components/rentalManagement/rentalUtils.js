import { parseCurrency } from "../../utils/utils";

export const TENANT_TYPES = ["Regular", "Section 8"];

// How a property management fee is charged.
export const PM_FEE_TYPES = [
  ["flat", "$ per month"],
  ["percent", "% of rent"],
];

// How often the appliance insurance price is paid. Monthly unless set
// otherwise (records saved before this choice existed are monthly).
export const INSURANCE_PAID_EVERY = [
  ["month", "Every month"],
  ["year", "Every year"],
  ["term", "Once for the whole term"],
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
// `rent` defaults to the property's monthly rent.
export function monthlyCashflow(rental, rent) {
  const r = rent ?? parseCurrency(rental?.monthlyRent);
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

// Rent collected from a tenant up to today: months from the lease start
// through today (or the lease end, if that's earlier), counting the current
// month. A lease that hasn't started yet has collected nothing.
export function calculateTenantTotalRent(
  tenant,
  propertyRentFallback = "0",
  today = new Date(),
) {
  const monthlyRent = parseCurrency(tenant.monthlyRent || propertyRentFallback);
  const todayStr = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-");

  if (tenant.leaseStartDate && tenant.leaseStartDate > todayStr) return 0;

  // Current tenants without an end date are still paying: count to today.
  let endDate = tenant.leaseEndDate || (tenant.isCurrent ? todayStr : "");
  if (endDate && endDate > todayStr) endDate = todayStr;

  const months = calculateLeaseDurationMonths(tenant.leaseStartDate, endDate);
  return monthlyRent * Math.max(1, months);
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

  // For edit form, handle tenants array
  return {
    ...base,
    tenants: (form.tenants || []).filter((t) => t.name.trim()),
  };
}
