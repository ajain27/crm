import { useState, useEffect, useRef } from "react";
import { Field, AnimatedAmount } from "../../../elements/elements";
import { useAddressAutocomplete } from "../../../../hooks/useAddressAutocomplete";
import {
  parseCurrency,
  parsePercent,
  fmtCurrencyInput,
  fmt,
  calculateMonthlyPayment,
  calculateBalloonBalance,
} from "../../../../utils/utils";
import AdditionalLenders, {
  calcLenderTotal,
  createEmptyLender,
} from "../additionalLenders/AdditionalLenders";
import SellerFinancePieChart from "./SellerFinancePieChart";
import SellerFinancePdfTemplate from "./SellerFinancePdfTemplate";
import SellerFinanceSellerReportPdfTemplate from "./SellerFinanceSellerReportPdfTemplate";
import OfferAgreementPdfTemplate from "./OfferAgreementPdfTemplate";
import { useGenerateReport } from "../pdfExport/useGenerateReport";
import GenerateReportButton from "../pdfExport/GenerateReportButton";
import PdfReportPreviewModal from "../pdfExport/PdfReportPreviewModal";
import { DEAL_ANALYZER_TEXT } from "../../../../constants/strings";

const PROP_MGMT_PCT = 10;

// One decimal place, trimmed to a whole number when it lands on one — used
// for the "Seller Financing (X%)" labels, since at 100% + a down payment
// the true financed share of the price is no longer the round number typed
// into the Seller Financing (%) field.
function formatPct(n) {
  const rounded = Math.round(n * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

// The lender always funds the selected share (LTV) of the purchase price,
// regardless of how much the seller carries. When seller financing + the
// lender's share add up to more than 100% of the price, that excess pays the
// lender fees and closing costs first, and whatever's left goes back to the
// buyer.
const LENDER_LTV_OPTIONS = ["70", "75", "80", "85"];
const DEFAULT_LENDER_LTV_PCT = "80";

const DEFAULT_LENDER_FEES = {
  originationFees: "$2,500",
  legalFees: "$3,000",
  appraisalFees: "$750",
  underwritingFees: "$1,600",
};

// Models the seller note's payment schedule for all three payment types:
//   - amortized: level P&I payments for the whole term, with an optional
//     balloon of the remaining balance.
//   - interestOnly: interest-only payments; the full principal comes due as
//     a balloon — at the balloon year if one is set, otherwise at term end.
//   - hybrid: interest-only for `ioMonths`, then the full principal
//     amortizes over whatever term remains — self-paying off by term end
//     unless a balloon year cuts it short.
// `earlyBalloonMonths` is 0 when no balloon year is set (or it's >= the
// term, which isn't an "early" balloon).
function computeSellerNote({
  amount,
  annualRateDecimal,
  termMonths,
  paymentType,
  ioMonths,
  earlyBalloonMonths,
}) {
  const zero = {
    monthly: 0,
    phase2Monthly: null,
    ioMonths: 0,
    monthsElapsed: 0,
    balloon: 0,
    balloonDueMonths: 0,
    balloonIsFullPrincipal: false,
    totalReceived: 0,
    totalInterest: 0,
  };
  if (amount <= 0 || termMonths <= 0) return zero;

  if (paymentType === "interestOnly") {
    const monthly = (amount * annualRateDecimal) / 12;
    const balloonDueMonths = earlyBalloonMonths || termMonths;
    const totalReceived = monthly * balloonDueMonths + amount;
    return {
      ...zero,
      monthly,
      monthsElapsed: balloonDueMonths,
      balloon: amount,
      balloonDueMonths,
      balloonIsFullPrincipal: true,
      totalReceived,
      totalInterest: totalReceived - amount,
    };
  }

  if (paymentType === "hybrid") {
    // Need at least one amortized month after the interest-only period.
    const clampedIoMonths = Math.min(
      Math.max(ioMonths, 0),
      Math.max(termMonths - 1, 0),
    );
    const monthly = (amount * annualRateDecimal) / 12;
    const remainingTermMonths = termMonths - clampedIoMonths;
    const phase2Monthly = calculateMonthlyPayment(
      amount,
      annualRateDecimal,
      remainingTermMonths,
    );

    if (earlyBalloonMonths > 0 && earlyBalloonMonths <= clampedIoMonths) {
      // Balloon falls inside the interest-only period — no principal has
      // been paid down yet, so the full amount is due.
      const totalReceived = monthly * earlyBalloonMonths + amount;
      return {
        ...zero,
        monthly,
        phase2Monthly,
        ioMonths: clampedIoMonths,
        monthsElapsed: earlyBalloonMonths,
        balloon: amount,
        balloonDueMonths: earlyBalloonMonths,
        balloonIsFullPrincipal: true,
        totalReceived,
        totalInterest: totalReceived - amount,
      };
    }

    if (earlyBalloonMonths > clampedIoMonths) {
      // Balloon falls inside the amortized period — the remaining balance
      // is whatever's left of the phase-2 amortization schedule.
      const monthsIntoPhase2 = earlyBalloonMonths - clampedIoMonths;
      const balloon = calculateBalloonBalance(
        amount,
        annualRateDecimal,
        remainingTermMonths,
        monthsIntoPhase2,
      );
      const totalReceived =
        monthly * clampedIoMonths + phase2Monthly * monthsIntoPhase2 + balloon;
      return {
        ...zero,
        monthly,
        phase2Monthly,
        ioMonths: clampedIoMonths,
        monthsElapsed: earlyBalloonMonths,
        balloon,
        balloonDueMonths: earlyBalloonMonths,
        balloonIsFullPrincipal: false,
        totalReceived,
        totalInterest: totalReceived - amount,
      };
    }

    // No early balloon — the phase-2 schedule is sized to the remaining
    // term, so it pays itself off completely by the end of the note.
    const totalReceived =
      monthly * clampedIoMonths + phase2Monthly * remainingTermMonths;
    return {
      ...zero,
      monthly,
      phase2Monthly,
      ioMonths: clampedIoMonths,
      monthsElapsed: termMonths,
      balloon: 0,
      balloonDueMonths: 0,
      balloonIsFullPrincipal: false,
      totalReceived,
      totalInterest: totalReceived - amount,
    };
  }

  // Amortized (default).
  const monthly = calculateMonthlyPayment(
    amount,
    annualRateDecimal,
    termMonths,
  );
  const balloonDueMonths = earlyBalloonMonths;
  const balloon = balloonDueMonths
    ? calculateBalloonBalance(
        amount,
        annualRateDecimal,
        termMonths,
        balloonDueMonths,
      )
    : 0;
  const monthsElapsed = balloonDueMonths || termMonths;
  const totalReceived = monthly * monthsElapsed + balloon;
  return {
    ...zero,
    monthly,
    monthsElapsed,
    balloon,
    balloonDueMonths,
    balloonIsFullPrincipal: false,
    totalReceived,
    totalInterest: totalReceived - amount,
  };
}

const RENT_INCREMENTS = [0, 50, 100, 150, 200, 250];

// Cash flow at each rent increment, holding debt service, taxes, insurance
// and appliance insurance fixed — only rent and the property-management fee
// (which is a % of rent) move. `debtService` is the seller note + lender
// payment for whichever phase is being modeled; pass `debtServiceAfterIo`
// for a hybrid note to get a second column for after the interest-only
// period ends.
function computeRentSensitivity({
  monthlyRentAmount,
  debtService,
  debtServiceAfterIo,
  monthlyTaxes,
  monthlyInsurance,
  applianceInsuranceAmt,
}) {
  const fixedCosts = monthlyTaxes + monthlyInsurance + applianceInsuranceAmt;
  return RENT_INCREMENTS.map((increment) => {
    const rent = monthlyRentAmount + increment;
    const propMgmtFee = rent * (PROP_MGMT_PCT / 100);
    const cashFlow = rent - (debtService + fixedCosts + propMgmtFee);
    const cashFlowAfterIo =
      debtServiceAfterIo > 0
        ? rent - (debtServiceAfterIo + fixedCosts + propMgmtFee)
        : null;
    return { increment, rent, propMgmtFee, cashFlow, cashFlowAfterIo };
  });
}

// Amortized (P&I) monthly payment for a single lender — always based on the
// standard amortization formula, never an interest-only shortcut. A lender
// with no term contributes $0 until a term is entered.
function calcLenderAmortizedBreakdown(lenders) {
  return lenders.map((l, idx) => {
    const amount = parseCurrency(l.amount);
    const rate = parsePercent(l.rate);
    const termYears = parseInt(l.term || "0", 10) || 0;
    return {
      id: l.id,
      index: idx + 1,
      amount,
      rate,
      term: termYears,
      monthlyPayment: calculateMonthlyPayment(
        amount,
        rate / 100,
        termYears * 12,
      ),
    };
  });
}

const initialForm = {
  propertyAddress: "",
  purchasePrice: "",
  sellerFinancePct: "",
  downPayment: "",
  sellerFinanceRate: "",
  sellerFinancePaymentType: "amortized",
  sellerFinanceTermYears: "",
  sellerFinanceHybridMonths: "",
  sellerFinanceBalloonYears: "",
  lenderLtvPct: DEFAULT_LENDER_LTV_PCT,
  originationFees: "",
  legalFees: "",
  appraisalFees: "",
  underwritingFees: "",
  closingCosts: "",
  monthlyRent: "",
  yearlyTaxes: "",
  yearlyInsurance: "",
  applianceInsurance: "",
};

const CURRENCY_FIELDS = new Set([
  "purchasePrice",
  "downPayment",
  "originationFees",
  "legalFees",
  "appraisalFees",
  "underwritingFees",
  "closingCosts",
  "monthlyRent",
  "yearlyTaxes",
  "yearlyInsurance",
  "applianceInsurance",
]);
const PERCENT_FIELDS = new Set(["sellerFinancePct", "sellerFinanceRate"]);
// Digits-only fields — years and the hybrid interest-only month count.
const YEAR_FIELDS = new Set([
  "sellerFinanceTermYears",
  "sellerFinanceBalloonYears",
  "sellerFinanceHybridMonths",
]);

function SellerFinanceTab({ tab }) {
  const [form, setForm] = useState(initialForm);
  const [summary, setSummary] = useState(null);
  const {
    printRef: fullReportRef,
    exporting: exportingFullReport,
    handleGenerateReport: handleGenerateFullReport,
    previewImage: fullReportPreviewImage,
    closePreview: closeFullReportPreview,
    downloadReport: downloadFullReport,
  } = useGenerateReport("seller-finance-report");
  const {
    printRef: sellerReportRef,
    exporting: exportingSellerReport,
    handleGenerateReport: handleGenerateSellerReport,
    previewImage: sellerReportPreviewImage,
    closePreview: closeSellerReportPreview,
    downloadReport: downloadSellerReport,
  } = useGenerateReport("seller-finance-seller-copy");
  const {
    printRef: offerRef,
    exporting: exportingOffer,
    handleGenerateReport: handleGenerateOffer,
    previewImage: offerPreviewImage,
    closePreview: closeOfferPreview,
    downloadReport: downloadOffer,
  } = useGenerateReport("seller-finance-purchase-agreement");
  // Show one lender row on load (instead of an empty state behind an "Add
  // Lender" click) — marked `auto` so it behaves exactly like a
  // freshly-added row and picks up the remaining balance as the user fills
  // in Purchase Price and Seller Financing %.
  const [lenders, setLenders] = useState(() => [
    createEmptyLender("", "", "", true),
  ]);

  function handleChange(e) {
    const { name, value } = e.target;
    setSummary(null);
    if (CURRENCY_FIELDS.has(name)) {
      setForm((prev) => ({ ...prev, [name]: fmtCurrencyInput(value) }));
      return;
    }
    if (PERCENT_FIELDS.has(name)) {
      setForm((prev) => ({ ...prev, [name]: value.replace(/[^0-9.]/g, "") }));
      return;
    }
    if (YEAR_FIELDS.has(name)) {
      setForm((prev) => ({ ...prev, [name]: value.replace(/[^0-9]/g, "") }));
      return;
    }
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  const addressInputRef = useRef(null);
  useAddressAutocomplete(addressInputRef, ({ formatted }) => {
    handleChange({ target: { name: "propertyAddress", value: formatted } });
  });

  function handleBlur(e) {
    const { name, value } = e.target;
    if (PERCENT_FIELDS.has(name) && value) {
      const numeric = value.replace(/[^0-9.]/g, "");
      if (numeric) setForm((prev) => ({ ...prev, [name]: `${numeric}%` }));
    }
  }

  const purchasePrice = parseCurrency(form.purchasePrice);

  const sellerFinancePct = parsePercent(form.sellerFinancePct);
  // A 100% seller-financed deal has no lender at all — hide the lender and
  // lender-fee UI entirely instead of showing a section full of zeros.
  const isFullySellerFinanced = sellerFinancePct >= 100;
  // At 100%, the buyer can still put a down payment in at closing — the
  // seller only carries a note for what's left, instead of the full price.
  // Only kicks in once a down payment is actually entered, so a plain
  // >=100% (including an intentionally over-financed >100%) still behaves
  // exactly as before.
  const downPaymentAmt = parseCurrency(form.downPayment);
  const sellerFinanceAmount =
    isFullySellerFinanced && downPaymentAmt > 0
      ? Math.max(0, purchasePrice - downPaymentAmt)
      : purchasePrice * (sellerFinancePct / 100);
  // What's actually financed as a share of the price — matches
  // sellerFinancePct except at 100% with a down payment entered, where the
  // financed share drops below the round number typed into that field.
  const sellerFinanceDisplayPct =
    purchasePrice > 0
      ? formatPct((sellerFinanceAmount / purchasePrice) * 100)
      : formatPct(sellerFinancePct);
  const sellerFinanceRatePct = parsePercent(form.sellerFinanceRate);
  const sellerFinanceTermYears =
    parseInt(form.sellerFinanceTermYears || "0", 10) || 0;
  const sellerFinanceBalloonYears =
    parseInt(form.sellerFinanceBalloonYears || "0", 10) || 0;
  const totalPayments = sellerFinanceTermYears * 12;
  const annualRateDecimal = sellerFinanceRatePct / 100;

  const isInterestOnly = form.sellerFinancePaymentType === "interestOnly";
  const isHybrid = form.sellerFinancePaymentType === "hybrid";
  const hasEarlyBalloon =
    sellerFinanceBalloonYears > 0 &&
    sellerFinanceBalloonYears < sellerFinanceTermYears;
  const sellerFinanceHybridMonths =
    parseInt(form.sellerFinanceHybridMonths || "0", 10) || 0;

  // Interest-only: the seller collects just the interest each month and the
  // entire principal comes due as a balloon — at the balloon year if one is
  // set, otherwise at the end of the note term. Hybrid: interest-only for
  // the chosen number of months, then the remaining principal amortizes
  // over the rest of the term (self-paying off by term end unless a
  // balloon year cuts it short). Amortized: level P&I payments for the
  // whole term, with an optional balloon of the remaining balance.
  const sellerNote = computeSellerNote({
    amount: sellerFinanceAmount,
    annualRateDecimal,
    termMonths: totalPayments,
    paymentType: form.sellerFinancePaymentType,
    ioMonths: sellerFinanceHybridMonths,
    earlyBalloonMonths: hasEarlyBalloon ? sellerFinanceBalloonYears * 12 : 0,
  });
  const sellerFinanceMonthly = sellerNote.monthly;
  const sellerFinanceHybridPhase2Monthly = sellerNote.phase2Monthly;
  const sellerFinanceHybridIoMonths = sellerNote.ioMonths;
  const sellerFinanceBalloon = sellerNote.balloon;
  const sellerFinanceBalloonDueYears = sellerNote.balloonDueMonths / 12;
  const sellerFinanceBalloonIsFullPrincipal = sellerNote.balloonIsFullPrincipal;

  // Total interest the seller earns by carrying the note: the sum of every
  // payment they actually collect (across both phases, up to the balloon or
  // the full term) plus the balloon itself, minus the principal financed.
  const downPaymentAmount = purchasePrice - sellerFinanceAmount;
  const sellerNoteMonthsElapsed = sellerNote.monthsElapsed;
  const sellerNoteTotalReceived = sellerNote.totalReceived;
  const sellerNoteTotalInterest = sellerNote.totalInterest;

  const lenderTotal = calcLenderTotal(lenders);
  // Total the lenders fund — the selected LTV share of the price,
  // independent of the seller note. No lender at all once the seller
  // carries 100%.
  const lenderLtvPct = Number(form.lenderLtvPct) || 0;
  const lenderCap = isFullySellerFinanced
    ? 0
    : purchasePrice * (lenderLtvPct / 100);
  const remainingForLender = Math.max(0, lenderCap - lenderTotal);
  const newLenderAmount =
    remainingForLender > 0
      ? fmtCurrencyInput(String(Math.round(remainingForLender)))
      : "";

  // Keep every still-"auto" lender's amount in sync with the purchase price
  // as it changes after the row was added — otherwise the seeded amount
  // goes stale the moment the user edits Purchase Price afterward. Once the
  // user types into a lender's Amount field directly, AdditionalLenders
  // clears that row's `auto` flag and this effect leaves it alone.
  // Manually-set lenders are treated as fixed and subtracted first;
  // remaining auto lenders (in order) each absorb whatever's left of the
  // lender's LTV share after any earlier lenders.
  useEffect(() => {
    setLenders((prev) => {
      let used = 0;
      let changed = false;
      const next = prev.map((l) => {
        if (!l.auto) {
          used += parseCurrency(l.amount);
          return l;
        }
        const target = Math.max(0, lenderCap - used);
        const suggested =
          target > 0 ? fmtCurrencyInput(String(Math.round(target))) : "";
        used += target;
        if (suggested === l.amount) return l;
        changed = true;
        return { ...l, amount: suggested };
      });
      return changed ? next : prev;
    });
  }, [lenderCap]);
  // A lender row always exists in the UI (there's one on load), so filter
  // out empty placeholder rows before computing payments/totals shown in
  // the results — otherwise every deal would show a stray "$0" lender.
  // Once seller financing leaves a gap for a lender, seed the typical
  // lender fees once. After that the fields are the user's to edit or clear.
  const feeDefaultsApplied = useRef(false);
  useEffect(() => {
    if (feeDefaultsApplied.current) return;
    if (!form.sellerFinancePct.trim()) return;
    if (lenderTotal <= 0 || sellerFinancePct >= 100) return;
    feeDefaultsApplied.current = true;
    setForm((prev) => ({
      ...prev,
      originationFees:
        prev.originationFees || DEFAULT_LENDER_FEES.originationFees,
      legalFees: prev.legalFees || DEFAULT_LENDER_FEES.legalFees,
      appraisalFees: prev.appraisalFees || DEFAULT_LENDER_FEES.appraisalFees,
      underwritingFees:
        prev.underwritingFees || DEFAULT_LENDER_FEES.underwritingFees,
    }));
  }, [lenderTotal, sellerFinancePct, form.sellerFinancePct]);
  // Once seller financing covers the full purchase price, there's no
  // lender left to carry — clear out any lenders and lender-related fees
  // so a stale value from before doesn't linger, hidden, and re-arm the
  // fee defaults in case financing later drops back below 100%. Dropping
  // back below 100% with no lender rows left reseeds a single fresh auto
  // row, same as the one the tab starts with.
  useEffect(() => {
    if (isFullySellerFinanced) {
      feeDefaultsApplied.current = false;
      setLenders((prev) => (prev.length === 0 ? prev : []));
      setForm((prev) =>
        prev.originationFees ||
        prev.legalFees ||
        prev.appraisalFees ||
        prev.underwritingFees ||
        prev.closingCosts
          ? {
              ...prev,
              originationFees: "",
              legalFees: "",
              appraisalFees: "",
              underwritingFees: "",
              closingCosts: "",
            }
          : prev,
      );
    } else {
      setLenders((prev) =>
        prev.length === 0
          ? [createEmptyLender(newLenderAmount, "", "", true)]
          : prev,
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFullySellerFinanced]);
  const activeLenders = lenders.filter((l) => parseCurrency(l.amount) > 0);
  const lenderBreakdown = calcLenderAmortizedBreakdown(activeLenders);
  const lenderMonthlyPayment = lenderBreakdown.reduce(
    (sum, l) => sum + l.monthlyPayment,
    0,
  );

  const originationFeesAmt = parseCurrency(form.originationFees);
  const legalFeesAmt = parseCurrency(form.legalFees);
  const appraisalFeesAmt = parseCurrency(form.appraisalFees);
  const underwritingFeesAmt = parseCurrency(form.underwritingFees);
  const closingCostsAmt = parseCurrency(form.closingCosts);
  const totalLenderFees =
    originationFeesAmt + legalFeesAmt + appraisalFeesAmt + underwritingFeesAmt;
  const totalCashToClose = totalLenderFees + closingCostsAmt;

  const unfinancedPrincipal = purchasePrice - lenderTotal - sellerFinanceAmount;
  // Seller financing + lender debt beyond the purchase price (e.g. 30% seller
  // + 80% lender = 10% over). That excess pays the lender fees and closing
  // costs first; the buyer only brings cash for whatever it doesn't cover,
  // and anything left over after all costs goes back to the buyer.
  const excessFinancing = Math.max(0, -unfinancedPrincipal);
  const buyerNetAtClosing = unfinancedPrincipal + totalCashToClose;
  const buyerCashToClose = Math.max(0, buyerNetAtClosing);
  const cashBackToBuyer = Math.max(0, -buyerNetAtClosing);
  const isOverFinanced = purchasePrice > 0 && excessFinancing > 0;
  const totalMonthlyPayment = sellerFinanceMonthly + lenderMonthlyPayment;

  const monthlyRentAmount = parseCurrency(form.monthlyRent);
  const yearlyTaxesAmt = parseCurrency(form.yearlyTaxes);
  const monthlyTaxes = yearlyTaxesAmt / 12;
  const yearlyInsuranceAmt = parseCurrency(form.yearlyInsurance);
  const monthlyInsurance = yearlyInsuranceAmt / 12;
  const applianceInsuranceAmt = parseCurrency(form.applianceInsurance);
  const propMgmtFee = monthlyRentAmount * (PROP_MGMT_PCT / 100);
  const totalMonthlyExpenses =
    totalMonthlyPayment +
    monthlyTaxes +
    monthlyInsurance +
    applianceInsuranceAmt +
    propMgmtFee;
  const cashFlow = monthlyRentAmount - totalMonthlyExpenses;
  const isCashFlowNegative = cashFlow < 0;

  // Once the hybrid note's interest-only period ends, the seller note
  // payment steps up to the amortized amount — recompute cash flow with
  // that higher payment so the drop is visible instead of hiding behind
  // the interest-only figure for the life of the deal.
  const hasHybridPhase2 = isHybrid && sellerFinanceHybridPhase2Monthly > 0;
  const totalMonthlyPaymentAfterIo = hasHybridPhase2
    ? sellerFinanceHybridPhase2Monthly + lenderMonthlyPayment
    : 0;
  const totalMonthlyExpensesAfterIo = hasHybridPhase2
    ? totalMonthlyPaymentAfterIo +
      monthlyTaxes +
      monthlyInsurance +
      applianceInsuranceAmt +
      propMgmtFee
    : 0;
  const cashFlowAfterIo = hasHybridPhase2
    ? monthlyRentAmount - totalMonthlyExpensesAfterIo
    : 0;
  const isCashFlowAfterIoNegative = cashFlowAfterIo < 0;

  // Predictive analysis: how cash flow moves if achieved rent comes in
  // higher than what's entered, in $50 steps up to +$250.
  const rentSensitivity = computeRentSensitivity({
    monthlyRentAmount,
    debtService: totalMonthlyPayment,
    debtServiceAfterIo: totalMonthlyPaymentAfterIo,
    monthlyTaxes,
    monthlyInsurance,
    applianceInsuranceAmt,
  });

  const isFormComplete = Boolean(
    form.purchasePrice?.trim() &&
    form.sellerFinancePct?.trim() &&
    form.sellerFinanceRate?.trim() &&
    form.sellerFinanceTermYears?.trim() &&
    (!isHybrid || form.sellerFinanceHybridMonths?.trim()) &&
    form.monthlyRent?.trim(),
  );

  function handleCalculate() {
    if (!isFormComplete) return;
    setSummary({
      propertyAddress: form.propertyAddress.trim(),
      purchasePrice,
      sellerFinancePct,
      sellerFinanceDisplayPct,
      sellerFinanceAmount,
      sellerFinanceRatePct,
      sellerFinanceTermYears,
      sellerFinanceBalloonYears: sellerFinanceBalloonDueYears,
      sellerFinanceBalloon,
      sellerFinanceBalloonIsFullPrincipal,
      sellerFinanceMonthly,
      sellerFinanceHybridPhase2Monthly,
      sellerFinanceHybridIoMonths,
      sellerFinancePaymentType: form.sellerFinancePaymentType,
      isInterestOnly,
      isHybrid,
      isFullySellerFinanced,
      downPaymentAmount,
      sellerNoteMonthsElapsed,
      sellerNoteTotalReceived,
      sellerNoteTotalInterest,
      lenderLtvPct,
      lenderCount: activeLenders.length,
      lenderBreakdown,
      lenderTotal,
      lenderMonthlyPayment,
      originationFeesAmt,
      legalFeesAmt,
      appraisalFeesAmt,
      underwritingFeesAmt,
      totalLenderFees,
      closingCostsAmt,
      totalCashToClose,
      unfinancedPrincipal,
      excessFinancing,
      buyerCashToClose,
      cashBackToBuyer,
      totalMonthlyPayment,
      monthlyRentAmount,
      yearlyTaxesAmt,
      monthlyTaxes,
      yearlyInsuranceAmt,
      monthlyInsurance,
      applianceInsuranceAmt,
      propMgmtFee,
      totalMonthlyExpenses,
      cashFlow,
      hasHybridPhase2,
      totalMonthlyPaymentAfterIo,
      totalMonthlyExpensesAfterIo,
      cashFlowAfterIo,
      rentSensitivity,
      isOverFinanced,
      isCashFlowNegative,
      isCashFlowAfterIoNegative,
    });
  }

  return (
    <>
      <div className="deal-analyzer-hero">
        <span className="deal-analyzer-eyebrow">{tab.eyebrow}</span>
        <h2>{tab.title}</h2>
        <p>{tab.description}</p>
      </div>

      <div
        className="deal-analyzer-cards"
        data-reveal-group
        style={{ "--reveal-delay": "120ms" }}
      >
        {tab.prompts.map((prompt) => (
          <article key={prompt} className="deal-analyzer-card">
            <strong>{DEAL_ANALYZER_TEXT.reviewFocus}</strong>
            <p>{prompt}</p>
          </article>
        ))}
      </div>

      <section
        className="deal-analyzer-form"
        data-reveal="left"
        style={{ "--reveal-delay": "160ms" }}
      >
        <div className="panel-header deal-analyzer-form-header">
          <div>
            <h2>{DEAL_ANALYZER_TEXT.sellerFinanceInputs}</h2>
            <p>{DEAL_ANALYZER_TEXT.enterThePurchasePriceAndThe}</p>
          </div>
        </div>

        <div className="deal-analyzer-section-label">
          {DEAL_ANALYZER_TEXT.property}
        </div>
        <div className="deal-analyzer-form-grid seller-finance-property-grid">
          <Field
            ref={addressInputRef}
            label={DEAL_ANALYZER_TEXT.propertyAddress}
            name="propertyAddress"
            value={form.propertyAddress}
            onChange={handleChange}
            placeholder={DEAL_ANALYZER_TEXT.eG123MainStAustin}
          />
          <Field
            currency
            label={DEAL_ANALYZER_TEXT.purchasePrice}
            name="purchasePrice"
            value={form.purchasePrice}
            onChange={handleChange}
            onBlur={handleBlur}
            placeholder={DEAL_ANALYZER_TEXT.eG250000}
            required
          />
        </div>

        <div className="deal-analyzer-section-label">
          {DEAL_ANALYZER_TEXT.sellerFinancingPromissoryNote}
        </div>
        <div className="deal-analyzer-form-grid">
          <Field
            label={DEAL_ANALYZER_TEXT.sellerFinancing4}
            name="sellerFinancePct"
            value={form.sellerFinancePct}
            onChange={handleChange}
            onBlur={handleBlur}
            placeholder={DEAL_ANALYZER_TEXT.eG20}
            required
          />
          {isFullySellerFinanced && (
            <Field
              currency
              label={DEAL_ANALYZER_TEXT.downPaymentOptional}
              name="downPayment"
              value={form.downPayment}
              onChange={handleChange}
              onBlur={handleBlur}
              placeholder={DEAL_ANALYZER_TEXT.eG30000}
            />
          )}
          {sellerFinanceAmount > 0 && (
            <label className="field deal-analyzer-output">
              <span>
                {DEAL_ANALYZER_TEXT.sellerFinancingAmount}
                {isFullySellerFinanced && downPaymentAmt > 0
                  ? DEAL_ANALYZER_TEXT.afterDownPayment
                  : ""}
              </span>
              <input value={fmt(sellerFinanceAmount)} readOnly tabIndex={-1} />
            </label>
          )}
          <Field
            label={DEAL_ANALYZER_TEXT.interestRateYear}
            name="sellerFinanceRate"
            value={form.sellerFinanceRate}
            onChange={handleChange}
            onBlur={handleBlur}
            placeholder={DEAL_ANALYZER_TEXT.eG6}
            required
          />
          <label className="field">
            <span>{DEAL_ANALYZER_TEXT.paymentType}</span>
            <select
              name="sellerFinancePaymentType"
              value={form.sellerFinancePaymentType}
              onChange={handleChange}
            >
              <option value="amortized">
                {DEAL_ANALYZER_TEXT.amortizedPrincipalInterest}
              </option>
              <option value="interestOnly">
                {DEAL_ANALYZER_TEXT.interestOnly2}
              </option>
              <option value="hybrid">
                {DEAL_ANALYZER_TEXT.hybridInterestOnlyThenAmortized}
              </option>
            </select>
          </label>
          <Field
            label={DEAL_ANALYZER_TEXT.noteTermYears}
            name="sellerFinanceTermYears"
            value={form.sellerFinanceTermYears}
            onChange={handleChange}
            placeholder={DEAL_ANALYZER_TEXT.eG10}
            required
          />
          {isHybrid && (
            <Field
              label={DEAL_ANALYZER_TEXT.interestOnlyPeriodMonths}
              name="sellerFinanceHybridMonths"
              value={form.sellerFinanceHybridMonths}
              onChange={handleChange}
              placeholder={DEAL_ANALYZER_TEXT.eG12}
              required
            />
          )}
          <Field
            label={
              isInterestOnly
                ? DEAL_ANALYZER_TEXT.principalDueAtYears
                : DEAL_ANALYZER_TEXT.balloonPaymentAtYears
            }
            name="sellerFinanceBalloonYears"
            value={form.sellerFinanceBalloonYears}
            onChange={handleChange}
            placeholder={
              isInterestOnly
                ? DEAL_ANALYZER_TEXT.defaultsToNoteTermOptional
                : DEAL_ANALYZER_TEXT.eG5Optional
            }
          />
          {sellerFinanceAmount > 0 && totalPayments > 0 && (
            <label className="field deal-analyzer-output">
              <span>
                {isHybrid
                  ? DEAL_ANALYZER_TEXT.monthlyPaymentMonths1InterestOnly(
                      sellerFinanceHybridIoMonths || "N",
                    )
                  : DEAL_ANALYZER_TEXT.monthlyPayment3(
                      isInterestOnly ? DEAL_ANALYZER_TEXT.interestOnly3 : "",
                    )}
              </span>
              <input value={fmt(sellerFinanceMonthly)} readOnly tabIndex={-1} />
            </label>
          )}
          {isHybrid &&
            sellerFinanceAmount > 0 &&
            sellerFinanceHybridPhase2Monthly > 0 && (
              <label className="field deal-analyzer-output">
                <span>
                  {DEAL_ANALYZER_TEXT.monthlyPaymentMonth}{" "}
                  {sellerFinanceHybridIoMonths + 1}
                  {DEAL_ANALYZER_TEXT.amortized2}
                </span>
                <input
                  value={fmt(sellerFinanceHybridPhase2Monthly)}
                  readOnly
                  tabIndex={-1}
                />
              </label>
            )}
          {sellerFinanceBalloonDueYears > 0 && sellerFinanceBalloon > 0 && (
            <label className="field deal-analyzer-output">
              <span>
                {sellerFinanceBalloonIsFullPrincipal
                  ? DEAL_ANALYZER_TEXT.principalDue
                  : DEAL_ANALYZER_TEXT.balloonPayment}{" "}
                {DEAL_ANALYZER_TEXT.atYear} {sellerFinanceBalloonDueYears}
              </span>
              <input value={fmt(sellerFinanceBalloon)} readOnly tabIndex={-1} />
            </label>
          )}
        </div>

        {!isFullySellerFinanced && (
          <>
            <AdditionalLenders
              leadingField={
                <label className="field">
                  <span>{DEAL_ANALYZER_TEXT.lenderLtv}</span>
                  <select
                    name="lenderLtvPct"
                    value={form.lenderLtvPct}
                    onChange={handleChange}
                  >
                    {LENDER_LTV_OPTIONS.map((pct) => (
                      <option key={pct} value={pct}>
                        {pct}%
                      </option>
                    ))}
                  </select>
                </label>
              }
              lenders={lenders}
              setLenders={setLenders}
              onMutate={() => setSummary(null)}
              newLenderAmount={newLenderAmount}
            />

            <div className="deal-analyzer-section-label">
              {DEAL_ANALYZER_TEXT.lenderFeesClosingCosts}
            </div>
            <div className="deal-analyzer-form-grid">
              <Field
                currency
                label={DEAL_ANALYZER_TEXT.originationFees}
                name="originationFees"
                value={form.originationFees}
                onChange={handleChange}
                onBlur={handleBlur}
                placeholder={DEAL_ANALYZER_TEXT.eG2500}
              />
              <Field
                currency
                label={DEAL_ANALYZER_TEXT.docFees}
                name="legalFees"
                value={form.legalFees}
                onChange={handleChange}
                onBlur={handleBlur}
                placeholder={DEAL_ANALYZER_TEXT.eG1000}
              />
              <Field
                currency
                label={DEAL_ANALYZER_TEXT.appraisalFees}
                name="appraisalFees"
                value={form.appraisalFees}
                onChange={handleChange}
                onBlur={handleBlur}
                placeholder={DEAL_ANALYZER_TEXT.eG500}
              />
              <Field
                currency
                label={DEAL_ANALYZER_TEXT.underwritingFees}
                name="underwritingFees"
                value={form.underwritingFees}
                onChange={handleChange}
                onBlur={handleBlur}
                placeholder={DEAL_ANALYZER_TEXT.eG500}
              />
              {totalLenderFees > 0 && (
                <label className="field deal-analyzer-output">
                  <span>{DEAL_ANALYZER_TEXT.totalLenderFees}</span>
                  <input value={fmt(totalLenderFees)} readOnly tabIndex={-1} />
                </label>
              )}
              <Field
                currency
                label={DEAL_ANALYZER_TEXT.closingCosts}
                name="closingCosts"
                value={form.closingCosts}
                onChange={handleChange}
                onBlur={handleBlur}
                placeholder={DEAL_ANALYZER_TEXT.eG2500}
              />
              {totalCashToClose > 0 && (
                <label className="field deal-analyzer-output deal-analyzer-output-red">
                  <span>{DEAL_ANALYZER_TEXT.totalCashToCloseCosts}</span>
                  <input value={fmt(totalCashToClose)} readOnly tabIndex={-1} />
                </label>
              )}
            </div>
          </>
        )}

        {purchasePrice > 0 && (
          <div className="deal-analyzer-form-grid seller-finance-cash-grid">
            <label
              className={`field deal-analyzer-output ${
                buyerCashToClose > 0 ? "deal-analyzer-output-red" : ""
              }`}
            >
              <span>{DEAL_ANALYZER_TEXT.buyerCashToClose}</span>
              <input value={fmt(buyerCashToClose)} readOnly tabIndex={-1} />
            </label>
            {cashBackToBuyer > 0 && (
              <label className="field deal-analyzer-output deal-analyzer-output-positive">
                <span>{DEAL_ANALYZER_TEXT.cashBackToBuyer}</span>
                <input value={fmt(cashBackToBuyer)} readOnly tabIndex={-1} />
              </label>
            )}
          </div>
        )}

        <div className="deal-analyzer-section-label">
          {DEAL_ANALYZER_TEXT.rentCashFlow}
        </div>
        <div className="deal-analyzer-form-grid">
          <div style={{ gridColumn: "1 / -1" }}>
            <a
              href="https://www.huduser.gov/portal/datasets/fmr/fmrs/FY2026_code/select_Geography.odn"
              target="_blank"
              rel="noopener noreferrer"
              className="deal-analyzer-rent-estimate-btn"
            >
              {DEAL_ANALYZER_TEXT.getRentEstimate}
            </a>
          </div>
          <Field
            currency
            label={DEAL_ANALYZER_TEXT.monthlyRent}
            name="monthlyRent"
            value={form.monthlyRent}
            onChange={handleChange}
            onBlur={handleBlur}
            placeholder={DEAL_ANALYZER_TEXT.eG2200}
            required
          />
          <Field
            currency
            label={DEAL_ANALYZER_TEXT.yearlyPropertyTax}
            name="yearlyTaxes"
            value={form.yearlyTaxes}
            onChange={handleChange}
            onBlur={handleBlur}
            placeholder={DEAL_ANALYZER_TEXT.eG3000}
          />
          {monthlyTaxes > 0 && (
            <label className="field deal-analyzer-output">
              <span>
                {DEAL_ANALYZER_TEXT.monthlyPropertyTax}{" "}
                <span className="deal-analyzer-auto-badge">÷ 12</span>
              </span>
              <input value={fmt(monthlyTaxes)} readOnly tabIndex={-1} />
            </label>
          )}
          <Field
            currency
            label={DEAL_ANALYZER_TEXT.yearlyInsurance}
            name="yearlyInsurance"
            value={form.yearlyInsurance}
            onChange={handleChange}
            onBlur={handleBlur}
            placeholder={DEAL_ANALYZER_TEXT.eG1200}
          />
          {monthlyInsurance > 0 && (
            <label className="field deal-analyzer-output">
              <span>
                {DEAL_ANALYZER_TEXT.monthlyInsurance}{" "}
                <span className="deal-analyzer-auto-badge">÷ 12</span>
              </span>
              <input value={fmt(monthlyInsurance)} readOnly tabIndex={-1} />
            </label>
          )}
          <Field
            currency
            label={DEAL_ANALYZER_TEXT.applianceInsuranceMonthly}
            name="applianceInsurance"
            value={form.applianceInsurance}
            onChange={handleChange}
            onBlur={handleBlur}
            placeholder={DEAL_ANALYZER_TEXT.eG50}
          />
          {propMgmtFee > 0 && (
            <label className="field deal-analyzer-output">
              <span>
                {DEAL_ANALYZER_TEXT.propertyManagement2}
                {PROP_MGMT_PCT}%)
              </span>
              <input value={fmt(propMgmtFee)} readOnly tabIndex={-1} />
            </label>
          )}
          {(sellerFinanceMonthly > 0 || lenderMonthlyPayment > 0) && (
            <label className="field deal-analyzer-output">
              <span>{DEAL_ANALYZER_TEXT.totalMonthlyDebtService}</span>
              <input value={fmt(totalMonthlyPayment)} readOnly tabIndex={-1} />
            </label>
          )}
          {totalMonthlyExpenses > 0 && (
            <label className="field deal-analyzer-output">
              <span>{DEAL_ANALYZER_TEXT.totalMonthlyExpenses}</span>
              <input value={fmt(totalMonthlyExpenses)} readOnly tabIndex={-1} />
            </label>
          )}
          {monthlyRentAmount > 0 && (
            <label
              className={`field deal-analyzer-output ${
                isCashFlowNegative
                  ? "deal-analyzer-output-red"
                  : "deal-analyzer-output-positive"
              }`}
            >
              <span>
                {DEAL_ANALYZER_TEXT.cashFlow}
                {isHybrid
                  ? DEAL_ANALYZER_TEXT.months1(sellerFinanceHybridIoMonths)
                  : ""}
              </span>
              <input value={fmt(cashFlow)} readOnly tabIndex={-1} />
            </label>
          )}
          {hasHybridPhase2 && monthlyRentAmount > 0 && (
            <label
              className={`field deal-analyzer-output ${
                isCashFlowAfterIoNegative
                  ? "deal-analyzer-output-red"
                  : "deal-analyzer-output-positive"
              }`}
            >
              <span>
                {DEAL_ANALYZER_TEXT.cashFlowMonth3}{" "}
                {sellerFinanceHybridIoMonths + 1}+)
              </span>
              <input value={fmt(cashFlowAfterIo)} readOnly tabIndex={-1} />
            </label>
          )}
        </div>

        <div className="deal-analyzer-actions">
          <button
            className="primary-btn form-btn"
            type="button"
            onClick={handleCalculate}
            disabled={!isFormComplete}
          >
            {DEAL_ANALYZER_TEXT.calculate}
          </button>
        </div>

        {summary ? (
          <div className="deal-analyzer-summary">
            <div
              className={`deal-analyzer-final-verdict ${
                summary.isCashFlowNegative
                  ? "deal-analyzer-verdict-negative"
                  : "deal-analyzer-verdict-positive"
              }`}
            >
              <span>
                {DEAL_ANALYZER_TEXT.monthlyCashFlow}
                {summary.isHybrid
                  ? DEAL_ANALYZER_TEXT.months1(
                      summary.sellerFinanceHybridIoMonths,
                    )
                  : ""}
              </span>
              <strong>
                <AnimatedAmount value={summary.cashFlow} format={fmt} />
              </strong>
              {summary.hasHybridPhase2 && (
                <p className="deal-analyzer-verdict-reason">
                  {DEAL_ANALYZER_TEXT.dropsTo} {fmt(summary.cashFlowAfterIo)}
                  {DEAL_ANALYZER_TEXT.moFromMonth}{" "}
                  {summary.sellerFinanceHybridIoMonths + 1}{" "}
                  {DEAL_ANALYZER_TEXT.onOnceTheNoteAmortizes}
                </p>
              )}
            </div>

            <div
              className="deal-analyzer-summary-grid"
              style={{ marginTop: "1.25rem" }}
            >
              <div
                className="deal-analyzer-section-label"
                style={{ gridColumn: "1 / -1", marginTop: 0 }}
              >
                {DEAL_ANALYZER_TEXT.capitalStack}
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.purchasePrice}</span>
                <strong>
                  <AnimatedAmount value={summary.purchasePrice} format={fmt} />
                </strong>
              </div>
              <div>
                <span>
                  {DEAL_ANALYZER_TEXT.sellerFinancing5}
                  {summary.sellerFinanceDisplayPct}%)
                </span>
                <strong className="deal-analyzer-return-negative">
                  <AnimatedAmount
                    value={summary.sellerFinanceAmount}
                    format={fmt}
                  />
                </strong>
              </div>
              {summary.downPaymentAmount > 0 && (
                <div>
                  <span>{DEAL_ANALYZER_TEXT.downPaymentCashAtClosing}</span>
                  <strong className="deal-analyzer-return-negative">
                    <AnimatedAmount
                      value={summary.downPaymentAmount}
                      format={fmt}
                    />
                  </strong>
                </div>
              )}
              {summary.lenderTotal > 0 && (
                <div>
                  <span>
                    {DEAL_ANALYZER_TEXT.lenderTotal}
                    {summary.lenderCount} {DEAL_ANALYZER_TEXT.lender}
                    {summary.lenderCount !== 1 ? "s" : ""})
                  </span>
                  <strong className="deal-analyzer-return-negative">
                    <AnimatedAmount value={summary.lenderTotal} format={fmt} />
                  </strong>
                </div>
              )}
              {summary.originationFeesAmt > 0 && (
                <div>
                  <span>{DEAL_ANALYZER_TEXT.originationFees}</span>
                  <strong className="deal-analyzer-return-negative">
                    <AnimatedAmount
                      value={summary.originationFeesAmt}
                      format={fmt}
                    />
                  </strong>
                </div>
              )}
              {summary.legalFeesAmt > 0 && (
                <div>
                  <span>{DEAL_ANALYZER_TEXT.docFees}</span>
                  <strong className="deal-analyzer-return-negative">
                    <AnimatedAmount value={summary.legalFeesAmt} format={fmt} />
                  </strong>
                </div>
              )}
              {summary.appraisalFeesAmt > 0 && (
                <div>
                  <span>{DEAL_ANALYZER_TEXT.appraisalFees}</span>
                  <strong className="deal-analyzer-return-negative">
                    <AnimatedAmount
                      value={summary.appraisalFeesAmt}
                      format={fmt}
                    />
                  </strong>
                </div>
              )}
              {summary.underwritingFeesAmt > 0 && (
                <div>
                  <span>{DEAL_ANALYZER_TEXT.underwritingFees}</span>
                  <strong className="deal-analyzer-return-negative">
                    <AnimatedAmount
                      value={summary.underwritingFeesAmt}
                      format={fmt}
                    />
                  </strong>
                </div>
              )}
              {summary.closingCostsAmt > 0 && (
                <div>
                  <span>{DEAL_ANALYZER_TEXT.closingCosts}</span>
                  <strong className="deal-analyzer-return-negative">
                    <AnimatedAmount
                      value={summary.closingCostsAmt}
                      format={fmt}
                    />
                  </strong>
                </div>
              )}
              <div>
                <span>
                  <strong>{DEAL_ANALYZER_TEXT.buyerCashToClose}</strong>
                </span>
                <strong
                  className={
                    summary.buyerCashToClose > 0
                      ? "deal-analyzer-return-negative"
                      : "deal-analyzer-return-positive"
                  }
                >
                  <AnimatedAmount
                    value={summary.buyerCashToClose}
                    format={fmt}
                  />
                </strong>
              </div>
              {summary.cashBackToBuyer > 0 && (
                <div>
                  <span>
                    <strong>{DEAL_ANALYZER_TEXT.cashBackToBuyer}</strong>
                  </span>
                  <strong className="deal-analyzer-return-positive">
                    <AnimatedAmount
                      value={summary.cashBackToBuyer}
                      format={fmt}
                    />
                  </strong>
                </div>
              )}

              <div
                className="deal-analyzer-section-label"
                style={{ gridColumn: "1 / -1" }}
              >
                {DEAL_ANALYZER_TEXT.sellerNotePromissoryNote}
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.noteRate}</span>
                <strong>{summary.sellerFinanceRatePct}%</strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.noteTerm}</span>
                <strong>
                  {summary.sellerFinanceTermYears} {DEAL_ANALYZER_TEXT.years}
                </strong>
              </div>
              <div>
                <span>
                  {DEAL_ANALYZER_TEXT.sellerNoteMonthlyPayment2}
                  {summary.isInterestOnly
                    ? DEAL_ANALYZER_TEXT.interestOnly
                    : summary.isHybrid
                      ? DEAL_ANALYZER_TEXT.months1InterestOnly2(
                          summary.sellerFinanceHybridIoMonths,
                        )
                      : ""}
                </span>
                <strong className="deal-analyzer-return-negative">
                  <AnimatedAmount
                    value={summary.sellerFinanceMonthly}
                    format={fmt}
                  />
                </strong>
              </div>
              {summary.isHybrid &&
                summary.sellerFinanceHybridPhase2Monthly > 0 && (
                  <div>
                    <span>
                      {DEAL_ANALYZER_TEXT.sellerNoteMonthlyPaymentMonth}{" "}
                      {summary.sellerFinanceHybridIoMonths + 1}
                      {DEAL_ANALYZER_TEXT.amortized2}
                    </span>
                    <strong className="deal-analyzer-return-negative">
                      <AnimatedAmount
                        value={summary.sellerFinanceHybridPhase2Monthly}
                        format={fmt}
                      />
                    </strong>
                  </div>
                )}
              <div>
                <span>
                  {summary.sellerFinanceBalloonIsFullPrincipal
                    ? DEAL_ANALYZER_TEXT.principalDue
                    : DEAL_ANALYZER_TEXT.balloonDue}
                </span>
                <strong className="deal-analyzer-return-negative">
                  {summary.sellerFinanceBalloonYears > 0
                    ? DEAL_ANALYZER_TEXT.atYear2(
                        fmt(summary.sellerFinanceBalloon),
                        summary.sellerFinanceBalloonYears,
                      )
                    : DEAL_ANALYZER_TEXT.none}
                </strong>
              </div>

              {summary.lenderBreakdown.length > 0 && (
                <>
                  <div
                    className="deal-analyzer-section-label"
                    style={{ gridColumn: "1 / -1" }}
                  >
                    {DEAL_ANALYZER_TEXT.lenderPayments}
                  </div>
                  {summary.lenderBreakdown.map((lender) => (
                    <div key={lender.id}>
                      <span>
                        {DEAL_ANALYZER_TEXT.lender3} {lender.index} (
                        {fmt(lender.amount)}
                        {lender.rate > 0 ? ` @ ${lender.rate}%` : ""}
                        {lender.term > 0
                          ? DEAL_ANALYZER_TEXT.yr3(lender.term)
                          : ""}
                        )
                      </span>
                      {lender.term > 0 ? (
                        <strong className="deal-analyzer-return-negative">
                          <AnimatedAmount
                            value={lender.monthlyPayment}
                            format={fmt}
                          />
                        </strong>
                      ) : (
                        <strong className="deal-analyzer-return-negative">
                          {DEAL_ANALYZER_TEXT.addATermToAmortize}
                        </strong>
                      )}
                    </div>
                  ))}
                  <div>
                    <span>{DEAL_ANALYZER_TEXT.totalLenderPayment}</span>
                    <strong className="deal-analyzer-return-negative">
                      <AnimatedAmount
                        value={summary.lenderMonthlyPayment}
                        format={fmt}
                      />
                    </strong>
                  </div>
                </>
              )}

              <div
                className="deal-analyzer-section-label"
                style={{ gridColumn: "1 / -1" }}
              >
                {DEAL_ANALYZER_TEXT.cashFlow}
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.monthlyRent}</span>
                <strong className="deal-analyzer-return-positive">
                  <AnimatedAmount
                    value={summary.monthlyRentAmount}
                    format={fmt}
                  />
                </strong>
              </div>
              <div>
                <span>{DEAL_ANALYZER_TEXT.totalMonthlyDebtService}</span>
                <strong className="deal-analyzer-return-negative">
                  <AnimatedAmount
                    value={summary.totalMonthlyPayment}
                    format={fmt}
                  />
                </strong>
              </div>
              {summary.monthlyTaxes > 0 && (
                <div>
                  <span>{DEAL_ANALYZER_TEXT.propertyTax12Monthly}</span>
                  <strong className="deal-analyzer-return-negative">
                    <AnimatedAmount value={summary.monthlyTaxes} format={fmt} />
                  </strong>
                </div>
              )}
              {summary.monthlyInsurance > 0 && (
                <div>
                  <span>{DEAL_ANALYZER_TEXT.insurance12Monthly}</span>
                  <strong className="deal-analyzer-return-negative">
                    <AnimatedAmount
                      value={summary.monthlyInsurance}
                      format={fmt}
                    />
                  </strong>
                </div>
              )}
              {summary.applianceInsuranceAmt > 0 && (
                <div>
                  <span>{DEAL_ANALYZER_TEXT.applianceInsurance}</span>
                  <strong className="deal-analyzer-return-negative">
                    <AnimatedAmount
                      value={summary.applianceInsuranceAmt}
                      format={fmt}
                    />
                  </strong>
                </div>
              )}
              {summary.propMgmtFee > 0 && (
                <div>
                  <span>
                    {DEAL_ANALYZER_TEXT.propertyManagement2}
                    {PROP_MGMT_PCT}%)
                  </span>
                  <strong className="deal-analyzer-return-negative">
                    <AnimatedAmount value={summary.propMgmtFee} format={fmt} />
                  </strong>
                </div>
              )}
              <div>
                <span>
                  <strong>{DEAL_ANALYZER_TEXT.totalMonthlyExpenses}</strong>
                </span>
                <strong className="deal-analyzer-return-negative">
                  <AnimatedAmount
                    value={summary.totalMonthlyExpenses}
                    format={fmt}
                  />
                </strong>
              </div>
              {summary.hasHybridPhase2 && (
                <div>
                  <span>
                    {DEAL_ANALYZER_TEXT.cashFlowMonth3}{" "}
                    {summary.sellerFinanceHybridIoMonths + 1}
                    +)
                  </span>
                  <strong
                    className={
                      summary.isCashFlowAfterIoNegative
                        ? "deal-analyzer-return-negative"
                        : "deal-analyzer-return-positive"
                    }
                  >
                    <AnimatedAmount
                      value={summary.cashFlowAfterIo}
                      format={fmt}
                    />
                  </strong>
                </div>
              )}
            </div>

            {summary.monthlyRentAmount > 0 && (
              <>
                <div
                  className="deal-analyzer-section-label"
                  style={{ marginTop: "1.25rem" }}
                >
                  {DEAL_ANALYZER_TEXT.rentSensitivityIfAchievedRentIs}
                </div>
                <div className="deal-analyzer-summary-grid">
                  {summary.rentSensitivity.map((row) => (
                    <div key={row.increment}>
                      <span>
                        {row.increment === 0
                          ? DEAL_ANALYZER_TEXT.currentRent
                          : DEAL_ANALYZER_TEXT.rent2(row.increment)}{" "}
                        ({fmt(row.rent)})
                      </span>
                      <strong
                        className={
                          row.cashFlow < 0
                            ? "deal-analyzer-return-negative"
                            : "deal-analyzer-return-positive"
                        }
                      >
                        <AnimatedAmount value={row.cashFlow} format={fmt} />
                      </strong>
                      {row.cashFlowAfterIo !== null && (
                        <strong
                          className={
                            row.cashFlowAfterIo < 0
                              ? "deal-analyzer-return-negative"
                              : "deal-analyzer-return-positive"
                          }
                          style={{ fontSize: "0.8rem", opacity: 0.85 }}
                        >
                          {fmt(row.cashFlowAfterIo)}{" "}
                          {DEAL_ANALYZER_TEXT.afterMonth}{" "}
                          {summary.sellerFinanceHybridIoMonths + 1}
                        </strong>
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}

            <SellerFinancePieChart
              title={DEAL_ANALYZER_TEXT.monthlyExpensesBreakdown2(
                summary.isHybrid
                  ? DEAL_ANALYZER_TEXT.months1(
                      summary.sellerFinanceHybridIoMonths,
                    )
                  : "",
              )}
              sellerNotePayment={summary.sellerFinanceMonthly}
              lenderMonthlyPayment={summary.lenderMonthlyPayment}
              monthlyTaxes={summary.monthlyTaxes}
              monthlyInsurance={summary.monthlyInsurance}
              applianceInsuranceAmt={summary.applianceInsuranceAmt}
              propMgmtFee={summary.propMgmtFee}
              cashFlow={summary.cashFlow}
            />

            {summary.hasHybridPhase2 && (
              <SellerFinancePieChart
                title={DEAL_ANALYZER_TEXT.monthlyExpensesBreakdownMonthAmortized(
                  summary.sellerFinanceHybridIoMonths + 1,
                )}
                sellerNotePayment={summary.sellerFinanceHybridPhase2Monthly}
                lenderMonthlyPayment={summary.lenderMonthlyPayment}
                monthlyTaxes={summary.monthlyTaxes}
                monthlyInsurance={summary.monthlyInsurance}
                applianceInsuranceAmt={summary.applianceInsuranceAmt}
                propMgmtFee={summary.propMgmtFee}
                cashFlow={summary.cashFlowAfterIo}
              />
            )}

            <div
              className="deal-analyzer-calculation"
              style={{ marginTop: "1rem" }}
            >
              {DEAL_ANALYZER_TEXT.buyerCashAtClosingPurchasePrice}
              {summary.lenderLtvPct}
              {DEAL_ANALYZER_TEXT.ofPriceLenderFeesClosingCosts}
              <span>
                {fmt(summary.purchasePrice)} −{" "}
                {fmt(summary.sellerFinanceAmount)} − {fmt(summary.lenderTotal)}{" "}
                + {fmt(summary.totalLenderFees)} +{" "}
                {fmt(summary.closingCostsAmt)} ={" "}
                {summary.cashBackToBuyer > 0
                  ? DEAL_ANALYZER_TEXT.cashBackToBuyer2(
                      fmt(summary.cashBackToBuyer),
                    )
                  : DEAL_ANALYZER_TEXT.cashToClose(
                      fmt(summary.buyerCashToClose),
                    )}
              </span>
              {DEAL_ANALYZER_TEXT.monthlyCashFlowMonthlyRentSeller}
              <span>
                {fmt(summary.monthlyRentAmount)} − (
                {fmt(summary.sellerFinanceMonthly)} +{" "}
                {fmt(summary.lenderMonthlyPayment)} +{" "}
                {fmt(summary.monthlyTaxes)} + {fmt(summary.monthlyInsurance)} +{" "}
                {fmt(summary.applianceInsuranceAmt)} +{" "}
                {fmt(summary.propMgmtFee)}) = {fmt(summary.cashFlow)}
              </span>
              <span>{DEAL_ANALYZER_TEXT.negativeCashFlowIsFlaggedRed}</span>
              <span>
                {summary.isInterestOnly
                  ? DEAL_ANALYZER_TEXT.theSellerNoteIsInterestOnly
                  : summary.isHybrid
                    ? DEAL_ANALYZER_TEXT.theSellerNoteIsInterestOnly2(
                        summary.sellerFinanceHybridIoMonths,
                      )
                    : DEAL_ANALYZER_TEXT.theSellerNoteIsFullyAmortized}
                {DEAL_ANALYZER_TEXT.amortizedPaymentsUseMPX}
              </span>
              {summary.monthlyRentAmount > 0 && (
                <span>
                  {DEAL_ANALYZER_TEXT.rentSensitivityHoldsDebtServiceTaxes}
                </span>
              )}
            </div>

            <div
              className="deal-analyzer-actions"
              style={{ marginTop: "1.25rem", gap: "0.75rem" }}
            >
              <GenerateReportButton
                onClick={handleGenerateFullReport}
                exporting={exportingFullReport}
                label={DEAL_ANALYZER_TEXT.generateFullReport}
                bare
              />
              <GenerateReportButton
                onClick={handleGenerateSellerReport}
                exporting={exportingSellerReport}
                label={DEAL_ANALYZER_TEXT.generateSellerCopy}
                bare
              />
              <GenerateReportButton
                onClick={handleGenerateOffer}
                exporting={exportingOffer}
                label={DEAL_ANALYZER_TEXT.generateOffer}
                bare
              />
            </div>

            {exportingFullReport && (
              <SellerFinancePdfTemplate ref={fullReportRef} summary={summary} />
            )}
            {exportingSellerReport && (
              <SellerFinanceSellerReportPdfTemplate
                ref={sellerReportRef}
                summary={summary}
              />
            )}
            {exportingOffer && (
              <OfferAgreementPdfTemplate ref={offerRef} summary={summary} />
            )}
          </div>
        ) : null}
      </section>

      <PdfReportPreviewModal
        previewImage={fullReportPreviewImage}
        onClose={closeFullReportPreview}
        onDownload={downloadFullReport}
      />
      <PdfReportPreviewModal
        previewImage={sellerReportPreviewImage}
        onClose={closeSellerReportPreview}
        onDownload={downloadSellerReport}
      />
      <PdfReportPreviewModal
        previewImage={offerPreviewImage}
        onClose={closeOfferPreview}
        onDownload={downloadOffer}
      />
    </>
  );
}

export default SellerFinanceTab;
