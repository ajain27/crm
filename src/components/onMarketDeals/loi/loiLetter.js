// A letter of intent (LOI) to buy an on-market home: the form's defaults
// from the listing and the user's last letter, the terms table, the email
// to the listing agent. The PDF is LoiPdfTemplate, styled like the contracts.
import { HOME_TYPES } from "../marketDeals";

// The user's details and standing terms, kept for the next letter.
export const LOI_DEFAULTS_KEY = "omd-loi-defaults";

// Fields remembered between letters; the rest belong to one listing.
const REMEMBERED = [
  "company",
  "signerName",
  "signerTitle",
  "signerPhone",
  "signerEmail",
  "earnestMoney",
  "earnestTiming",
  "titleCompany",
  "titleCompanyCity",
  "inspectionDays",
  "closingDays",
  "closingCosts",
  "commission",
  "condition",
  "possession",
  "extraTerms",
  "intro",
  "closingText",
  "ccMe",
];

// The buyer, as on the contracts, until the user changes it.
export const BUYER_REP = "Ankit Jain";
const BUYER = {
  company: "You Win Estates",
  signerName: BUYER_REP,
  signerTitle: "Owner",
  signerPhone: "+1 206-822-8019",
  signerEmail: "youwinestates@gmail.com",
};

const STANDING_TERMS = {
  earnestMoney: "$500",
  earnestTiming:
    "to be deposited with the title company after the inspection period is over",
  titleCompany: "",
  titleCompanyCity: "",
  inspectionDays: "10",
  closingDays: "30",
  closingCosts: "Buyer will pay the seller's standard closing costs",
  commission:
    "Seller to pay the real estate commission for the seller's (listing) side",
  condition: "Property purchased as-is, where-is",
  possession: "At closing and funding",
  extraTerms: [],
  intro:
    "{company} is pleased to present the following terms for the purchase of your property. We are prepared to move directly to a written purchase contract on these terms:",
  closingText:
    "If these terms are acceptable, please sign below and return one copy. On receipt, we will prepare the purchase contract on these same terms and open escrow with {titleCompany}. This letter states our intent to proceed to a written purchase contract; it is not itself a purchase contract.",
  ccMe: true,
};

export function loadLoiDefaults() {
  try {
    return JSON.parse(localStorage.getItem(LOI_DEFAULTS_KEY)) || {};
  } catch {
    return {};
  }
}

export function saveLoiDefaults(form) {
  try {
    const kept = Object.fromEntries(REMEMBERED.map((k) => [k, form[k]]));
    localStorage.setItem(LOI_DEFAULTS_KEY, JSON.stringify(kept));
  } catch {
    // Storage full or blocked: the letter still sends.
  }
}

// "$115,000" from a listing price.
const dollars = (n) =>
  typeof n === "number" && n > 0
    ? `$${Math.round(n).toLocaleString("en-US")}`
    : "";

// "3 bed / 1 bath single-family residence".
export function propertyDescription(listing) {
  const parts = [];
  if (listing.beds != null) parts.push(`${listing.beds} bed`);
  if (listing.baths != null) parts.push(`${listing.baths} bath`);
  const type = {
    SINGLE_FAMILY: "single-family residence",
    MULTI_FAMILY: "multi-family property",
    CONDO: "condominium",
    TOWNHOUSE: "townhouse",
    MANUFACTURED: "manufactured home",
    LOT: "lot",
    APARTMENT: "apartment",
  }[listing.homeType];
  const size = parts.join(" / ");
  return [size, type || HOME_TYPES[listing.homeType]?.toLowerCase()]
    .filter(Boolean)
    .join(" ");
}

// "November 27, 2026" for an <input type="date"> value.
export function longDate(isoDate) {
  const [y, m, d] = String(isoDate || "")
    .split("-")
    .map(Number);
  if (!y || !m || !d) return "";
  return new Date(y, m - 1, d).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// The form for one listing: the listing's details, the agent to send to,
// and everything else from the user's last letter (or the standing terms).
export function initialLoiForm(listing, contacts = [], saved = {}) {
  const agent =
    contacts.find((c) => c.email && /agent/i.test(c.role || "")) ||
    contacts.find((c) => c.email) ||
    null;
  return {
    ...STANDING_TERMS,
    ...BUYER,
    ...Object.fromEntries(
      Object.entries(saved).filter(
        ([k, v]) => REMEMBERED.includes(k) && v != null,
      ),
    ),
    toEmail: agent?.email || "",
    agentName: agent?.name || "",
    date: todayIso(),
    sellerName: "",
    address: listing.address || "",
    description: propertyDescription(listing),
    price: dollars(listing.price),
    subject: "",
    message: "",
  };
}

// Whole numbers to words for "Ten (10) days".
const ONES = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen",
];
const TENS = [
  "",
  "",
  "twenty",
  "thirty",
  "forty",
  "fifty",
  "sixty",
  "seventy",
  "eighty",
  "ninety",
];
function numberWords(n) {
  if (n < 20) return ONES[n];
  if (n < 100)
    return TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : "");
  return String(n);
}

// "Ten (10) days"; text that isn't a whole number is used as typed.
export function daysPhrase(value) {
  const text = String(value || "").trim();
  if (!/^\d+$/.test(text)) return text;
  const n = Number(text);
  const words = numberWords(n);
  return `${words[0].toUpperCase()}${words.slice(1)} (${n}) day${n === 1 ? "" : "s"}`;
}

// "{company}" and "{titleCompany}" in the letter's paragraphs.
export function fillPlaceholders(text, form) {
  return String(text || "")
    .replaceAll(
      "{company} is ",
      form.company.trim() ? "{company} is " : "We are ",
    )
    .replaceAll("{company}", form.company.trim() || "We")
    .replaceAll(
      "{titleCompany}",
      form.titleCompany.trim() || "the title company",
    );
}

// The terms table: [label, value] rows, blank ones left out.
export function loiTerms(form) {
  const title = form.titleCompany.trim();
  const titleWhere = [title, form.titleCompanyCity.trim()]
    .filter(Boolean)
    .join(", ");
  const earnest = [
    form.earnestMoney.trim(),
    form.earnestTiming
      .trim()
      .replace(/\bthe title company\b/i, title || "the title company"),
  ]
    .filter(Boolean)
    .join(", ");
  const inspection = daysPhrase(form.inspectionDays);
  const closingDays = daysPhrase(form.closingDays).toLowerCase();
  const closing = [
    titleWhere,
    closingDays
      ? `on or before ${closingDays} following the executed purchase contract`
      : "",
  ]
    .filter(Boolean)
    .join(" — ");
  const rows = [
    [
      "Buyer",
      form.company.trim() ? `${form.company.trim()}, and/or assigns` : "",
    ],
    ["Purchase price", form.price.trim()],
    ["Earnest money", earnest],
    ["Closing costs", form.closingCosts.trim()],
    ["Commission", form.commission.trim()],
    [
      "Inspection period",
      inspection ? `${inspection} from the executed purchase contract` : "",
    ],
    ["Condition", form.condition.trim()],
    ["Closing", closing],
    ["Possession", form.possession.trim()],
    ...form.extraTerms.map((t) => [t.label.trim(), t.value.trim()]),
  ];
  return rows.filter(([label, value]) => label && value);
}

// "Dear Mr. Rangel:" can't be guessed (no gender), so the full name.
export function greeting(form) {
  return `Dear ${form.sellerName.trim() || "Seller"}:`;
}

// The street alone, for subjects and file names: "5100 S Karen St".
export function streetOf(address) {
  return String(address || "")
    .split(",")[0]
    .trim();
}

export function loiFilename(form) {
  const street = streetOf(form.address)
    .replace(/[^\w]+/g, "-")
    .replace(/^-|-$/g, "");
  return `${street || "Property"}-LOI-${form.date || todayIso()}.pdf`;
}

export function defaultSubject(form) {
  return `Letter of Intent — ${streetOf(form.address) || "your listing"}`;
}

export function defaultMessage(form) {
  const first = form.agentName.trim().split(/\s+/)[0];
  const signature = [
    form.signerName.trim(),
    [form.signerTitle.trim(), form.company.trim()].filter(Boolean).join(", "),
    form.signerPhone.trim(),
    form.signerEmail.trim(),
  ]
    .filter(Boolean)
    .join("\n");
  return [
    `Hi ${first || "there"},`,
    "",
    `Please find attached our letter of intent to purchase ${form.address.trim() || "your listing"}${form.price.trim() ? ` for ${form.price.trim()}` : ""}.`,
    "",
    "If your seller would like to move forward, please have them sign and return it, and we'll send over the purchase contract on the same terms. Happy to answer any questions.",
    "",
    "Thanks,",
    signature,
  ].join("\n");
}

// What's missing before the letter can go out, or [] when it's ready.
export function loiProblems(form) {
  const problems = [];
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.toEmail.trim())) {
    problems.push("the agent's email");
  }
  if (!form.address.trim()) problems.push("the property address");
  if (!form.price.trim()) problems.push("the purchase price");
  if (!form.company.trim()) problems.push("your company (the buyer)");
  if (!form.signerName.trim()) problems.push("your name");
  return problems;
}

// The letter's PDF as base64, for an email attachment.
export function blobBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Couldn't read the PDF."));
    reader.onload = () => resolve(reader.result.split(",")[1]);
    reader.readAsDataURL(blob);
  });
}
