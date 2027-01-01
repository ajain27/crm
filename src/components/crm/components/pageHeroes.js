import {
  BarChart3,
  Briefcase,
  Building2,
  Calculator,
  Crosshair,
  FileSearch,
  Home,
  KeyRound,
  Landmark,
  Receipt,
  Store,
  Users,
} from "lucide-react";
import { CRM_TEXT } from "../../../constants/strings.js";

// Each page's opening banner (PageHero), by view: the label and icon from
// the menu, a headline typed out one letter at a time (the `accent` part
// highlighted), and what the page is for.
const hero = (icon, eyebrow, [before, accent, after = ""], description) => ({
  icon,
  eyebrow,
  headline: [
    { text: before },
    { text: accent, className: "page-hero-accent" },
    ...(after ? [{ text: after }] : []),
  ],
  description,
});

export const PAGE_HEROES = {
  dashboard: hero(
    Home,
    "Dashboard",
    ["Your deals, ", "at a glance."],
    CRM_TEXT.trackEveryDealFromOfferTo,
  ),
  leads: hero(
    Crosshair,
    "Leads",
    [CRM_TEXT.turnLeadsInto, "closed deals."],
    CRM_TEXT.residentialCommercialPpcPplAndCold,
  ),
  "deal-analyzer": hero(
    BarChart3,
    "Deal Analyzer",
    [CRM_TEXT.runTheNumbers, "before you offer."],
    CRM_TEXT.compsAndArvWholesaleMaoRentals,
  ),
  "on-market-deals": hero(
    Store,
    CRM_TEXT.onMarketDeals,
    ["Find your ", "on-market deals", " here."],
    CRM_TEXT.homesForSaleWhoseListingReads,
  ),
  "public-records": hero(
    FileSearch,
    "Public Records",
    ["Off-market ", "government leads", ", weekly."],
    CRM_TEXT.taxDelinquentProbateVacantAndDistressed,
  ),
  "hedge-funds": hero(
    Briefcase,
    "Hedge Funds",
    ["Institutional buyers ", "ready to close."],
    CRM_TEXT.singleFamilyMultifamilyLandAndCommercial,
  ),
  "pm-deals": hero(
    Landmark,
    "PML Deals",
    ["Keep your ", "private money", " on track."],
    CRM_TEXT.trackBorrowerDetailsAndLoanTerms,
  ),
  "title-companies": hero(
    Building2,
    "Title Companies",
    [CRM_TEXT.yourClosingTeam, "state by state."],
    CRM_TEXT.manageYourTitleAndClosingContacts,
  ),
  "rental-management": hero(
    KeyRound,
    "Rental Management",
    [CRM_TEXT.keepYourRentals, "cash-flowing."],
    CRM_TEXT.tenantsLeasesRentAndMortgageFor,
  ),
  mortgage: hero(
    Calculator,
    "Mortgage Calculator",
    [CRM_TEXT.knowYourPayment, "before you buy."],
    CRM_TEXT.workOutMonthlyPaymentsCarryingCosts,
  ),
  buyers: hero(
    Users,
    "Buyers List",
    [CRM_TEXT.theRightBuyer, "for every deal."],
    CRM_TEXT.yourCashBuyersWhereTheyBuy,
  ),
  "invoice-generator": hero(
    Receipt,
    "Invoice Generator",
    ["Get paid ", "faster."],
    CRM_TEXT.createSendAndScheduleInvoicesIn,
  ),
};
