import { isVacantLot } from "../../../utils/vacantLot.js";
import {
  getAutoRehabCost,
  getRehabMultiplier,
  parseCurrency,
} from "../../dealAnalyzer/components/fixAndFlip/fixAndFlipConfig.js";

export const SESSION_STORAGE_KEY = "crmCurrentUser";
export const MAX_PROFILE_IMAGE_SIZE = 600 * 1024;
export const IDLE_LOGOUT_MS = 30 * 60 * 1000;
// How long the spinner shows after signing in, while the data loads.
export const SIGN_IN_SPINNER_MS = 2000;

export const DEAL_TYPES = ["Wholesale", "Potential Rental"];

export const ASSIGNED_PRICE_ERROR =
  "Assigned price must be more than the contract price.";

// An assignment has to sell the contract for more than it's under
// contract for. Only checked once both prices are filled in.
export function isAssignedPriceTooLow(contractPrice, assignedPrice) {
  return (
    contractPrice > 0 && assignedPrice > 0 && assignedPrice <= contractPrice
  );
}

export const months = [
  "All",
  "01",
  "02",
  "03",
  "04",
  "05",
  "06",
  "07",
  "08",
  "09",
  "10",
  "11",
  "12",
];

export function createDefaultFilters() {
  return {
    state: "All",
    propertyType: "All",
    offerAccepted: "All",
    offerStatus: "All",
    assigned: "All",
    search: "",
    closed: "All",
    offerMonth: "All",
    closedMonth: "All",
    year: "All",
  };
}

export function createEmptyDealForm() {
  return {
    dealType: "Wholesale",
    address: "",
    city: "",
    zipCode: "",
    state: "",
    propertyType: "Single Family",
    leadTemperature: "Cold",
    onMarket: "No",
    listedPrice: "",
    agentName: "",
    agentPhone: "",
    sellerFirstName: "",
    sellerLastName: "",
    sellerPhone: "",
    sellerPhones: [],
    sellerEmail: "",
    sellerEmails: [],
    askingPrice: "",
    occupant: "",
    sellingUrgency: "",
    sellerMotivation: "",
    followUpDate: "",
    listingUrl: "",
    rent: "",
    occupied: "No",
    arv: "",
    rehabType: "",
    squareFootage: "",
    // As typed: sq ft, or acres ("0.25 ac").
    lotSize: "",
    rehabCost: "",
    additionalRehabCost: "",
    desiredProfit: "",
    // The buyer's profit as a share of ARV ("30%"); empty means 30%.
    buyersProfit: "",
    mao: "",
    offerStatus: "Not Sent",
    offerDate: "",
    contractVersions: [],
    contractFileName: "",
    contractFileData: "",
    contractFileType: "",
    sellerAccepted: "No",
    contractPrice: "",
    assigned: "No",
    assignedPrice: "",
    buyerName: "",
    buyerEmail: "",
    jvDeal: "No",
    jvPartnerName: "",
    jvPartnerEmail: "",
    jvSplit: "",
    source: "",
    notes: "",
    closed: "No",
    closedDate: "",
    closedInMonth: "",
  };
}

// A new, empty deal for another property of `deal`'s seller: the seller's
// name, phones, email and the lead source carried over.
export function createDealFormForSeller(deal) {
  return {
    ...createEmptyDealForm(),
    sellerFirstName: deal?.sellerFirstName || "",
    sellerLastName: deal?.sellerLastName || "",
    sellerPhone: deal?.sellerPhone || "",
    sellerPhones: [...(deal?.sellerPhones || [])],
    sellerEmail: deal?.sellerEmail || "",
    sellerEmails: [...(deal?.sellerEmails || [])],
    source: deal?.source || "",
  };
}

// A deal is inactive when it was made inactive by hand, or its offer was
// rejected or withdrawn. Inactive deals show in the dashboard's Inactive tab.
export function isDealRejected(deal) {
  return (
    (deal.offerStatus || "Not Sent") === "Offer Sent" &&
    (deal.sellerAccepted || "No") === "No"
  );
}

export function isDealWithdrawn(deal) {
  return (deal.offerStatus || "Not Sent") === "Offer Withdrawn";
}

export function isDealInactive(deal) {
  return (
    deal.inactive === true || isDealRejected(deal) || isDealWithdrawn(deal)
  );
}

// An assigned deal that isn't closed or inactive is in progress; it shows in
// the dashboard's In Progress tab instead of Active.
export function isDealInProgress(deal) {
  return (
    (deal.assigned || "No") === "Yes" &&
    (deal.closed || "No") !== "Yes" &&
    !isDealInactive(deal)
  );
}

// A deal picked by hand for the dashboard's Potential Deals tab. Once it's
// assigned, inactive or closed it shows in that tab instead.
export function isDealPotential(deal) {
  return (
    deal.potential === true &&
    (deal.closed || "No") !== "Yes" &&
    !isDealInactive(deal) &&
    !isDealInProgress(deal)
  );
}

export function createContractVersion({
  name,
  type,
  data,
  uploadedAt = new Date().toISOString(),
}) {
  return {
    id: crypto.randomUUID(),
    name,
    type,
    data,
    uploadedAt,
  };
}

export function getContractVersions(deal) {
  const versions = Array.isArray(deal?.contractVersions)
    ? deal.contractVersions
        .filter((version) => version?.id)
        .map((version, index) => ({
          id: version.id || `contract-version-${index}`,
          name: version.name || deal?.contractFileName || "Contract",
          type:
            version.type ||
            deal?.contractFileType ||
            "application/octet-stream",
          data: version.data || "",
          uploadedAt: version.uploadedAt || "",
        }))
    : [];

  if (versions.length > 0) {
    return [...versions].sort((a, b) =>
      String(b.uploadedAt || "").localeCompare(String(a.uploadedAt || "")),
    );
  }

  if (deal?.contractFileData) {
    return [
      {
        id: `legacy-${deal.id || "contract"}`,
        name: deal.contractFileName || "Contract",
        type: deal.contractFileType || "application/octet-stream",
        data: deal.contractFileData,
        uploadedAt: deal.offerDate || "",
      },
    ];
  }

  return [];
}

export function createProfileForm(user = null) {
  return {
    firstName: user?.firstName || "",
    lastName: user?.lastName || "",
    profileImage: user?.profileImage || "",
  };
}

export function getWholesaleRehabDetails(form) {
  // Land has nothing to repair, unless a cost was entered.
  const noRehab =
    form?.rehabType === "no-rehab" ||
    (isVacantLot(form) &&
      !form.rehabType &&
      !form.rehabCost?.trim() &&
      !parseCurrency(form.additionalRehabCost));
  const sqft = parseInt(form?.squareFootage || "0", 10) || 0;
  const rehabMultiplier = getRehabMultiplier(form?.state);
  const autoRehabResult = getAutoRehabCost(form?.rehabType, sqft);
  const autoRehabCost =
    autoRehabResult !== null
      ? Math.round(autoRehabResult.cost * rehabMultiplier)
      : null;
  const manualRehabCost = parseCurrency(form?.rehabCost);
  const additionalRehabCost = parseCurrency(form?.additionalRehabCost);
  const baseRehabCost =
    autoRehabCost !== null ? autoRehabCost : manualRehabCost;
  const totalRehabCost = noRehab ? 0 : baseRehabCost + additionalRehabCost;
  const rehabCostReady =
    noRehab || autoRehabCost !== null || Boolean(form?.rehabCost?.trim());

  return {
    sqft,
    autoRehabCost,
    autoRehabEstimated: autoRehabResult?.estimated ?? false,
    isManualRehab: sqft > 5500 || !form?.rehabType,
    manualRehabCost,
    additionalRehabCost,
    baseRehabCost,
    totalRehabCost,
    rehabCostReady,
  };
}

export const DEFAULT_BUYERS_PROFIT_PCT = 30;

// The buyer's profit % a deal uses: its own, else the usual 30%.
export function getBuyersProfitPct(form) {
  const pct = Number.parseFloat(
    String(form?.buyersProfit ?? "").replace(/[^0-9.]/g, ""),
  );
  return Number.isFinite(pct) && pct < 100 ? pct : DEFAULT_BUYERS_PROFIT_PCT;
}

// ARV less the buyer's profit (30% gives the usual 70% rule), the rehab
// and our desired profit — the same formula as the Wholesale calculator.
export function getSuggestedWholesaleMao(form) {
  const arv = parseCurrency(form?.arv);
  const desiredProfit = parseCurrency(form?.desiredProfit);
  const { totalRehabCost } = getWholesaleRehabDetails(form);
  const suggestedMao =
    arv * (1 - getBuyersProfitPct(form) / 100) - totalRehabCost - desiredProfit;

  return Math.round(suggestedMao);
}

// The lead details a deal shows, as [deal field, the lead's field(s), the
// line the deal's notes have it on]. Deals added from leads before these
// fields existed have them on the lead they came from, or in their notes.
const LEAD_DETAIL_SOURCES = [
  ["sellerEmail", ["email", "sellerEmail"], "Email"],
  ["askingPrice", ["askingPrice"], "Asking Price"],
  ["occupant", ["occupant"], "Living in Property"],
  ["sellingUrgency", ["sellingUrgency"], "Selling Urgency"],
  ["sellerMotivation", ["sellerMotivation"], "Seller Motivation"],
  ["followUpDate", ["followUpDate"], null],
];

function leadDetailFromLead(deal, leadFields, notesLabel) {
  for (const field of leadFields) {
    if (deal.fromLead?.[field]) return deal.fromLead[field];
  }
  if (!notesLabel) return "";
  const match = String(deal.notes || "").match(
    new RegExp(`^${notesLabel}:[ \\t]*(.+?)[ \\t]*$`, "m"),
  );
  return match ? match[1] : "";
}

export const DEAL_LEAD_DETAILS = LEAD_DETAIL_SOURCES.map(([field]) => field);

// A deal's `field` (one of DEAL_LEAD_DETAILS): its own value, else the one
// on the lead it came from or in its notes.
export function dealLeadDetail(deal, field) {
  if (deal?.[field] !== undefined) return deal[field];
  const [, leadFields, notesLabel] =
    LEAD_DETAIL_SOURCES.find(([f]) => f === field) || [];
  return leadFields
    ? leadDetailFromLead(deal || {}, leadFields, notesLabel)
    : "";
}
