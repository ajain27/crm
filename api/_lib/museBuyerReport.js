// The end-buyer report: a deal sheet the CRM turns into a PDF to send to
// investors. Asked for beside "Analyze with AI", as its own request (kind
// "buyer-report"), and carrying only the property's address: nothing the CRM
// holds (caller notes, the seller's price, the contract) goes to Muse with
// it, so none of it can end up in front of a buyer. Muse finds the facts,
// the comps and the price range; the profit is worked out in
// src/utils/buyerReportShared.js. Travels as in museAnalysis.js.

import {
  HARD_MONEY,
  MIN_RENTAL_RETURN,
  buyerNumbers,
  isRental,
  paysAt,
  rentalNumbers,
} from "../../src/utils/buyerReportShared.js";
import { sameHome } from "./comps/subject.js";
import {
  COMPS_GUIDE,
  cleanComps,
  compsTask,
  number,
  text,
} from "./museComps.js";

const TASK = [
  "Write a deal report on the property at record.address for an END BUYER: an investor deciding whether to buy it, renovate it and resell it, or keep it as a rental.",
  'First decide which buyer pays the most for it, and send it as strategy: "rental" when landlords are the likely buyers (2 or more units, already rented, or an area where investors buy for rent), else "flip". Price the whole report for that buyer.',
  "Use only your own research of public sources. Don't use anything from a CRM, from another request about this property, or from a conversation: no caller notes, no seller's price, no earlier answer.",
  "For a flip, buyRange is the price range the END BUYER can pay and still make a good profit after repairs, closing costs, hard money (points and interest), holding costs and selling costs. Aim for a profit of at least 10-15% of the ARV at the top of the range. The CRM works the profit out from your numbers and refuses a range that loses money.",
  "For a rental, buyRange is what a landlord can pay: aim for a yearly return of at least 7% at the top of the range, which is the rent less operatingCosts, over everything put in (price, repairs, closing, and hard money and holding costs until it's rented). Check it against what similar rentals sold for. rent is the whole property's market rent, all units. The CRM works the return out and refuses a range under 5%, or where the price plus repairs is more than the ARV.",
  "Never mention an assignment, a wholesaler, a contract price, a fee, the seller, the seller's motivation, the asking or list price, or what anyone else is paying. The buyer reads this. Don't write buyRange or any price to buy it at in the text fields either: the CRM may show a different one.",
  "Be honest: name the real risks and what you couldn't verify. An inside look you didn't have is something to verify, not a fact.",
  "If there's no price at which a buyer makes money, answer with { id, error } saying why.",
].join(" ");

export function buyerReportTask() {
  return `${TASK} For the comps and ARV: ${compsTask({})}`;
}

export const BUYER_REPORT_GUIDE = {
  id: "The request's id",
  buyerReport: {
    ...COMPS_GUIDE.comps,
    headline: "The opportunity in one line, up to 140 characters",
    strategy: '"rental" when a landlord is the best buyer, else "flip"',
    operatingCosts:
      "For a rental, required: the landlord's yearly expenses divided by 12, in dollars a month: taxes, insurance, vacancy, upkeep, management and any utilities the owner pays. No loan payments",
    overview:
      "The deal in 3 to 5 sentences: the property, the area, why it works",
    condition:
      "What's known of its condition from public photos and listings, and what isn't known",
    repairs: {
      total:
        "Repairs to reach the ARV, in dollars, one number (0 for a vacant lot)",
      items: [{ item: "e.g. Roof", cost: 9000 }],
    },
    buyRange: {
      low: "In dollars",
      high: "In dollars: the most the buyer should pay",
    },
    holdMonths:
      "Months from buying to reselling, repairs included, e.g. 6. For a rental, months until it's repaired and rented",
    monthlyCosts:
      "Taxes, insurance and utilities while holding, in dollars a month, without the loan",
    hardMoney: {
      ratePercent: "Typical yearly rate today, e.g. 12",
      points: "e.g. 2",
      ltcPercent: "Share of the price lent, e.g. 90",
    },
    exit: "The buyer's best exit, in a few words, e.g. Renovate and resell",
    highlights: ["Up to 6 reasons it's a good deal, one line each"],
    risks: ["Up to 6 risks or things to verify before buying, one line each"],
    area: "The neighborhood and its demand: 2 to 4 sentences, facts about the market only, never about who lives there",
  },
};

// Things only the wholesaler should see. Muse is told not to write them; a
// sentence that has one anyway is dropped.
const INTERNAL =
  /\bassign(?:s|ed|ing|ment|or|ee)?\b|wholesal|under contract|contract (?:price|it|at|for)|purchase price|walk[- ]?away|\b(?:asking|asks?|list(?:ed|ing)?)\b[^.]{0,20}(?:price|\$)|\bseller(?!['’]s market)|motivat|\bMAO\b|maximum allowable|cold call|\bcaller\b|\bCRM\b|\b(?:our|my) (?:fee|spread|profit|offer|price)|\bfinder['’]?s fee/i;

// The text without those sentences.
export function forBuyers(value, max) {
  return (
    text(value, 4000)
      .split(/(?<=[.!?])\s+(?=[A-Z"“(])/)
      .filter((sentence) => !INTERNAL.test(sentence))
      .join(" ")
      // Cut at a word.
      .replace(
        new RegExp(`^(.{0,${max - 1}}\\S)(?:\\s[\\s\\S]*)?$`),
        (all, cut) => (all.length > max ? `${cut}…` : all),
      )
  );
}

const lines = (list) =>
  (Array.isArray(list) ? list : [])
    .map((line) => forBuyers(line, 180))
    .filter(Boolean)
    .slice(0, 6);

const within = (value, low, high, fallback) =>
  value !== null && value >= low && value <= high ? value : fallback;

function cleanRepairs(repairs) {
  const items = (Array.isArray(repairs?.items) ? repairs.items : [])
    .map((r) => ({ item: forBuyers(r?.item, 60), cost: number(r?.cost) }))
    .filter((r) => r.item && r.cost !== null)
    .slice(0, 12);
  const total = number(repairs?.total, { zero: true });
  // Items that don't add up to the total would confuse the buyer.
  const sum = items.reduce((n, r) => n + r.cost, 0);
  const addsUp = total > 0 && Math.abs(sum - total) <= total * 0.02;
  return { total, items: addsUp ? items : [] };
}

// Muse's `buyerReport` as { report } to save, or { error } saying what to
// fix.
export function cleanBuyerReport(answer, address) {
  if (!answer || typeof answer !== "object" || !Array.isArray(answer.comps)) {
    return {
      error:
        "This is a buyer-report request: send buyerReport { arv, comps: [...], repairs, buyRange, ... } (see respondWith)",
    };
  }
  // The property itself isn't a comp, and its row could show what it's
  // listed or was bought for.
  const others = answer.comps.filter(
    (c) => !sameHome(text(c?.address), address),
  );
  const { comps, error } = cleanComps({ ...answer, comps: others }, address);
  if (error) return { error: error.replaceAll("comps.", "buyerReport.") };

  const arv = comps.arvEstimate;
  const repairs = comps.lot
    ? { total: 0, items: [] }
    : cleanRepairs(answer.repairs);
  if (repairs.total === null) {
    return {
      error: "buyerReport.repairs.total must be one number (0 for none)",
    };
  }
  const low = number(answer.buyRange?.low);
  const high = number(answer.buyRange?.high);
  if (low === null || high === null || low > high) {
    return {
      error:
        "buyerReport.buyRange needs low and high, each one number, low first",
    };
  }
  const holdMonths = within(number(answer.holdMonths), 1, 36, null);
  if (holdMonths === null) {
    return { error: "buyerReport.holdMonths must be a number from 1 to 36" };
  }
  const monthlyCosts = number(answer.monthlyCosts, { zero: true });
  if (monthlyCosts === null) {
    return { error: "buyerReport.monthlyCosts must be one number" };
  }
  // A lot has no rent.
  const strategy =
    answer.strategy === "rental" && !comps.lot ? "rental" : "flip";
  const operatingCosts = number(answer.operatingCosts);
  if (strategy === "rental") {
    if (!(comps.rentEstimate > 0)) {
      return {
        error:
          "buyerReport.rent is required for a rental: the whole property's monthly market rent, one number",
      };
    }
    // Under a quarter of the rent leaves something out.
    if (operatingCosts === null || operatingCosts < comps.rentEstimate / 4) {
      return {
        error:
          "buyerReport.operatingCosts is required for a rental: monthly taxes, insurance, vacancy, upkeep and management, one number, at least 25% of the rent",
      };
    }
  }
  const overview = forBuyers(answer.overview, 900);
  if (!overview) {
    return {
      error:
        "buyerReport.overview is required, written for the buyer: nothing about the seller, an asking price, a contract or an assignment",
    };
  }
  const terms = answer.hardMoney || {};
  const report = {
    strategy,
    operatingCosts: strategy === "rental" ? operatingCosts : null,
    arv,
    lot: comps.lot,
    rent: comps.rentEstimate,
    summary: forBuyers(comps.summary, 700),
    property: comps.property,
    photoUrl: comps.photoUrl,
    comps: comps.topComps.map((c) => ({
      ...c,
      reason: forBuyers(c.reason, 160),
    })),
    headline: forBuyers(answer.headline, 140),
    overview,
    condition: forBuyers(answer.condition, 500),
    repairs,
    buyRange: { low, high },
    holdMonths,
    monthlyCosts,
    hardMoney: {
      ratePercent: within(
        number(terms.ratePercent),
        5,
        20,
        HARD_MONEY.ratePercent,
      ),
      points: within(
        number(terms.points, { zero: true }),
        0,
        6,
        HARD_MONEY.points,
      ),
      ltcPercent: within(
        number(terms.ltcPercent),
        50,
        100,
        HARD_MONEY.ltcPercent,
      ),
    },
    exit: forBuyers(answer.exit, 80),
    highlights: lines(answer.highlights),
    risks: lines(answer.risks),
    area: forBuyers(answer.area, 600),
  };
  if (!paysAt(report, high)) {
    if (isRental(report)) {
      const { yearlyReturn } = rentalNumbers(report, high);
      return {
        error: `buyerReport.buyRange.high ($${high.toLocaleString("en-US")}) is too much for a landlord: the yearly return is ${(yearlyReturn * 100).toFixed(1)}% (at least ${MIN_RENTAL_RETURN * 100}% is needed), and the price plus repairs can't be more than the ARV. Lower the range, or send { id, error } if no price works`,
      };
    }
    const { profit } = buyerNumbers(report, high);
    return {
      error: `buyerReport.buyRange.high ($${high.toLocaleString("en-US")}) loses the buyer money: with your ARV, repairs, ${holdMonths} months of holding, hard money and 8% selling costs the profit is $${Math.round(profit).toLocaleString("en-US")}. Lower the range, or send { id, error } if no price works`,
    };
  }
  return { report };
}
