import { APP_TEXT } from "../constants/strings.js";

const seedDeals = [
  {
    id: crypto.randomUUID(),
    address: "123 Main St",
    city: "Austin",
    zipCode: "78701",
    state: "TX",
    arv: 450000,
    rehabCost: 45000,
    mao: 275000,
    offerStatus: "Not Sent",
    offerDate: "",
    sellerAccepted: "No",
    assigned: "No",
    notes: APP_TEXT.newLeadNeedsCompReview,
    closed: "No",
  },
];

const STORAGE_KEY = "wholesale-real-estate-crm-v2";
const BUYERS_STORAGE_KEY = "wholesale-buyers-crm-v1";

function normalizeDeal(deal) {
  return {
    ...deal,
    zipCode: deal.zipCode || deal.county || "",
  };
}

function getSavedDeals() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved).map(normalizeDeal) : seedDeals;
  } catch {
    return seedDeals;
  }
}

function getSavedBuyers() {
  try {
    const saved = localStorage.getItem(BUYERS_STORAGE_KEY);
    return saved ? JSON.parse(saved) : [];
  } catch {
    return [];
  }
}

function currency(value) {
  const number = Number(value || 0);
  return number.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });
}

function monthKey(dateString) {
  return dateString ? dateString.slice(0, 7) : "";
}

// Formats as you type: "8309987050" → "830-998-7050". A leading US country
// code is dropped once the full 11 digits are in.
function formatPhone(value) {
  const digits = String(value ?? "")
    .replace(/\D/g, "")
    .replace(/^1(?=\d{10}$)/, "")
    .slice(0, 10);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
  return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
}

// For showing a saved phone: a single US number reads "830-998-7050";
// anything else (extensions, several numbers, notes) is shown as saved.
function displayPhone(value) {
  const text = String(value ?? "").trim();
  const digits = text.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
  const onlyNumber = /^[\d\s().+-]*$/.test(text);
  return onlyNumber && digits.length === 10 ? formatPhone(digits) : text;
}

// annualRateDecimal: e.g. 0.065 for 6.5%
function calculateMonthlyPayment(
  loanPrincipal,
  annualRateDecimal,
  totalPayments,
) {
  if (loanPrincipal <= 0 || totalPayments <= 0) return 0;
  const r = annualRateDecimal / 12;
  if (r <= 0) return loanPrincipal / totalPayments;
  const factor = (1 + r) ** totalPayments;
  return loanPrincipal * ((r * factor) / (factor - 1));
}

// Remaining loan balance after `paymentsElapsed` amortized monthly payments
// have been made against a loan amortized over `totalPayments` months.
// annualRateDecimal: e.g. 0.065 for 6.5%
function calculateBalloonBalance(
  loanPrincipal,
  annualRateDecimal,
  totalPayments,
  paymentsElapsed,
) {
  if (
    loanPrincipal <= 0 ||
    totalPayments <= 0 ||
    paymentsElapsed <= 0 ||
    paymentsElapsed >= totalPayments
  )
    return 0;
  const r = annualRateDecimal / 12;
  const monthlyPayment = calculateMonthlyPayment(
    loanPrincipal,
    annualRateDecimal,
    totalPayments,
  );
  if (r <= 0) {
    return Math.max(0, loanPrincipal - monthlyPayment * paymentsElapsed);
  }
  const factor = (1 + r) ** paymentsElapsed;
  const remainingBalance =
    loanPrincipal * factor - monthlyPayment * ((factor - 1) / r);
  return Math.max(0, remainingBalance);
}

function findDuplicateByAddress(items, address) {
  return findDuplicateByField(items, "address", address);
}

// Generic duplicate finder. Pass excludeId to ignore the record being edited.
function findDuplicateByField(items, field, value, excludeId = null) {
  const normalized = (value || "").trim().toLowerCase();
  if (!normalized) return null;
  return (
    items.find(
      (item) =>
        item.id !== excludeId &&
        (item[field] || "").trim().toLowerCase() === normalized,
    ) ?? null
  );
}

function parseCurrency(value) {
  const n = Number(String(value || "").replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) ? n : 0;
}

function parsePercent(value) {
  const n = parseFloat(String(value || "").replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) ? n : 0;
}

function fmt(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(value);
}

function fmtCurrencyInput(value) {
  let raw = String(value || "").replace(/[^0-9.]/g, "");
  const firstDot = raw.indexOf(".");
  if (firstDot !== -1) {
    raw =
      raw.slice(0, firstDot + 1) + raw.slice(firstDot + 1).replace(/\./g, "");
  }
  if (!raw) return "";
  const [intPart, decPart] = raw.split(".");
  const formattedInt = parseInt(intPart || "0", 10).toLocaleString("en-US");
  return decPart === undefined
    ? "$" + formattedInt
    : "$" + formattedInt + "." + decPart.slice(0, 2);
}

function formatDate(dateStr) {
  if (!dateStr) return "—";
  const [y, m, d] = dateStr.split("-");
  return `${m}/${d}/${y}`;
}

// Input types whose value is free text and should have surrounding whitespace
// stripped once the user leaves the field.
const TRIMMABLE_INPUT_TYPES = new Set([
  "text",
  "email",
  "search",
  "tel",
  "url",
]);

// Returns an onBlur handler that strips surrounding whitespace from free-text
// inputs and reports the cleaned value through the given onChange handler.
function trimFieldOnBlur(onChange) {
  return (event) => {
    const { type, name, value } = event.target;
    if (
      onChange &&
      typeof value === "string" &&
      TRIMMABLE_INPUT_TYPES.has(type)
    ) {
      const trimmed = value.trim();
      if (trimmed !== value) {
        onChange({ target: { name, value: trimmed } });
      }
    }
  };
}

export {
  normalizeDeal,
  getSavedDeals,
  getSavedBuyers,
  BUYERS_STORAGE_KEY,
  currency,
  monthKey,
  formatPhone,
  displayPhone,
  calculateMonthlyPayment,
  calculateBalloonBalance,
  parseCurrency,
  parsePercent,
  fmt,
  fmtCurrencyInput,
  formatDate,
  findDuplicateByAddress,
  findDuplicateByField,
  trimFieldOnBlur,
};
