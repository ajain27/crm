import { forwardRef } from "react";
import { createPortal } from "react-dom";
import { fmt } from "../../../../../utils/utils";
import {
  BrandIcon,
  Field,
  Section,
  SigLine,
  COMPANY_SIGNATURE,
} from "../../../../dealAnalyzer/components/sellerFinance/OfferAgreementPdfTemplate";
import "../../../../dealAnalyzer/components/sellerFinance/OfferAgreementPdfTemplate.css";
import { CRM_TEXT } from "../../../../../constants/strings";

const COMPANY = {
  name: CRM_TEXT.youWinEstates2,
  tagline: CRM_TEXT.realEstateInvestmentAcquisitions,
  web: "https://www.uvinestates.com/",
  phone: "+1 206-822-8019",
};

const BUYER_COMPANY = CRM_TEXT.youWinEstates;
const BUYER_REP = "Ankit Jain";

const COMPANY_EMAIL = "youwinestates@gmail.com";

// The two uploaded agreements differ only in assignment: the assignable one
// names the buyer "and/or assigns" and has the Successors, Assignment &
// Novation clause; the no-assignment one drops both.
const VARIANTS = {
  assignable: {
    buyerName: CRM_TEXT.youWinEstatesAndOrAssigns,
    sigCaption: CRM_TEXT.youwinEstatesAndOrAssigns,
  },
  noAssignment: {
    buyerName: CRM_TEXT.youWinEstates,
    sigCaption: CRM_TEXT.youwinEstates,
  },
};

// The offer's generation date, e.g. "October 6, 2026".
function todayFormatted() {
  return new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export const DEFAULT_OFFER_OPTIONS = {
  allowAssignment: true,
  emdAmount: 100,
  emdDays: 3,
  inspectionDays: 14,
  closingDays: 21,
};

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

// 14 → "fourteen", 21 → "twenty-one", 120 → "one hundred twenty", for the
// "fourteen (14) calendar days" wording.
export function numberToWords(n) {
  if (n < 20) return ONES[n];
  if (n < 100)
    return TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : "");
  const rest = n % 100;
  return `${ONES[Math.floor(n / 100)]} hundred${rest ? ` ${numberToWords(rest)}` : ""}`;
}

// 3 → "three (3) business days", for when the EMD is due.
export function businessDays(n) {
  return `${numberToWords(n)} (${n}) business ${n === 1 ? "day" : "days"}`;
}

// Section 3 of the assignable agreement: when closing is due, when the
// EMD goes hard, and what happens when closing slips — for a title or
// agency delay, a seller who won't close, or a buyer who can't — and that
// an assignment changes none of it. `liensSection` is the Liens, Taxes &
// Encumbrances clause's number.
function AssignableClosingTerms({ closingDays, emdDays, liensSection }) {
  const liens = `Section ${liensSection}`;
  return (
    <>
      <p>
        <strong>{CRM_TEXT.aClosingDate}</strong>{" "}
        {CRM_TEXT.closingShallOccurOnOrBefore} {numberToWords(closingDays)} (
        {closingDays}
        {CRM_TEXT.calendar} {closingDays === 1 ? CRM_TEXT.day : CRM_TEXT.days}{" "}
        {CRM_TEXT.afterTheEffectiveDateThe}{" "}
        <strong>{CRM_TEXT.closingDate2}</strong>
        {CRM_TEXT.ifTheClosingDateFallsOn}
      </p>
      <p>
        <strong>{CRM_TEXT.bEarnestMoney}</strong>{" "}
        {CRM_TEXT.buyerShallDeliverTheEmdTo3} {businessDays(emdDays)}{" "}
        {CRM_TEXT.afterTheEffectiveDateIfBuyer} {liens}.
      </p>
      <p>
        <strong>{CRM_TEXT.cDelaysNotCausedByEither}</strong>{" "}
        {CRM_TEXT.ifClosingCannotOccurByThe3}{" "}
        <strong>{CRM_TEXT.extensionPeriod}</strong>
        {CRM_TEXT.duringTheExtensionPeriodSellerShall} {liens}
        {CRM_TEXT.andCloseThePartiesMayAgree}
      </p>
      <p>
        <strong>{CRM_TEXT.dSellersFailureToClose}</strong>{" "}
        {CRM_TEXT.ifClosingDoesNotOccurBecause3} {liens}
        {CRM_TEXT.orOtherwisePerformThisAgreementShall}
      </p>
      <p>
        <strong>{CRM_TEXT.eBuyersFailureToClose}</strong>{" "}
        {CRM_TEXT.ifTheInspectionPeriodHasExpired3}
      </p>
      <p>
        <strong>{CRM_TEXT.fAssignmentAndReleaseOfEmd}</strong>{" "}
        {CRM_TEXT.anyAssignmentOrNovationUnderSection3}
      </p>
    </>
  );
}

// The section number a clause added when generating the offer gets: the
// one after Closing Costs.
export function additionalClauseNumber(allowAssignment) {
  return allowAssignment ? 11 : 10;
}

// A clause added when generating the offer ({ title, subsections:
// [{ heading, text }] }), as a numbered section. Several subsections are
// lettered (a), (b)… with their headings in bold, like Section 3's.
export function AdditionalClause({ clause, number }) {
  const parts = (clause?.subsections || []).filter((s) => s.text);
  if (parts.length === 0) return null;
  const lettered = parts.length > 1;
  return (
    <Section number={number} title={clause.title || CRM_TEXT.additionalTerms}>
      {parts.map((part, i) => {
        const label = [
          lettered && `(${String.fromCharCode(97 + i)})`,
          part.heading && `${part.heading.replace(/[.:]\s*$/, "")}.`,
        ]
          .filter(Boolean)
          .join(" ");
        return (
          <p key={i}>
            {label && <strong>{label}</strong>}
            {label && " "}
            {part.text}
          </p>
        );
      })}
    </Section>
  );
}

// Purchase & Sale Agreement generated from a dashboard deal. Reproduces the
// uploaded You Win Estates wholesale contracts clause for clause; Seller
// Name(s), Property Address and Purchase Price come from the deal, and the
// EMD, inspection period, closing timeline and assignment variant are chosen
// when generating. A clause added when generating ({ title, body }) is
// the last numbered section.
const WholesaleOfferPdfTemplate = forwardRef(function WholesaleOfferPdfTemplate(
  {
    sellerName,
    propertyAddress,
    purchasePrice,
    allowAssignment = DEFAULT_OFFER_OPTIONS.allowAssignment,
    emdAmount = DEFAULT_OFFER_OPTIONS.emdAmount,
    emdDays = DEFAULT_OFFER_OPTIONS.emdDays,
    inspectionDays = DEFAULT_OFFER_OPTIONS.inspectionDays,
    closingDays = DEFAULT_OFFER_OPTIONS.closingDays,
    additionalClause = null,
    inline = false,
  },
  ref,
) {
  const variant = allowAssignment ? VARIANTS.assignable : VARIANTS.noAssignment;
  const today = todayFormatted();
  // Clauses after Default & Remedies shift up by one without assignment.
  const afterRemedies = allowAssignment ? 7 : 6;

  if (typeof document === "undefined") return null;

  const page = (
    <div className="oa-pdf-container oa-pdf-container--light-header" ref={ref}>
      <div className="oa-pdf-header">
        <div className="oa-pdf-brand">
          <div className="oa-pdf-brand-icon">
            <BrandIcon />
          </div>
          <div>
            <p className="oa-pdf-company-name">{COMPANY.name}</p>
            <p className="oa-pdf-tagline">{COMPANY.tagline}</p>
          </div>
        </div>
        <div className="oa-pdf-contact">
          <p>
            <strong>{CRM_TEXT.web} </strong>
            {COMPANY.web}
          </p>
          <p>
            <strong>{CRM_TEXT.email} </strong>
            {COMPANY_EMAIL}
          </p>
          <p>
            <strong>{CRM_TEXT.phone2} </strong>
            {COMPANY.phone}
          </p>
        </div>
      </div>

      <div className="oa-pdf-title-bar">
        <h1>{CRM_TEXT.purchaseAndSaleAgreement}</h1>
      </div>

      <div className="oa-pdf-body">
        <p className="oa-pdf-intro">
          {CRM_TEXT.thisPurchaseAndSaleAgreement}
          <strong>{CRM_TEXT.agreement}</strong>
          {CRM_TEXT.isEnteredIntoAndMadeEffective}
          <strong>{CRM_TEXT.effectiveDate}</strong>
          {CRM_TEXT.byAndBetweenThePartiesSpecified}
        </p>

        <div className="oa-pdf-fields">
          <Field label={CRM_TEXT.sellerNameS} value={sellerName} />
          <Field label={CRM_TEXT.buyerName} value={variant.buyerName} />
          <Field label={CRM_TEXT.propertyAddress} value={propertyAddress} />
        </div>

        <Section number={1} title={CRM_TEXT.purchasePriceFinancialTerms}>
          <p>
            {CRM_TEXT.purchasePrice}{" "}
            <span className="oa-pdf-inline-field">
              {purchasePrice > 0 ? fmt(purchasePrice) : "$ ________________"}
            </span>{" "}
            {CRM_TEXT.earnestMoneyDepositEmd2}{" "}
            <span className="oa-pdf-inline-field">{fmt(emdAmount)}</span>
          </p>
          <p>
            {CRM_TEXT.thePurchasePriceShallBePaid}
            {!allowAssignment &&
              CRM_TEXT.buyerShallDeliverTheEmdTo4(businessDays(emdDays))}
          </p>
        </Section>

        <Section number={2} title={CRM_TEXT.inspectionDueDiligence}>
          <p>
            {CRM_TEXT.buyerShallHaveAFeasibilityAnd2}{" "}
            {numberToWords(inspectionDays)} ({inspectionDays}
            {CRM_TEXT.calendar}{" "}
            {inspectionDays === 1 ? CRM_TEXT.day : CRM_TEXT.days}{" "}
            {CRM_TEXT.followingTheEffectiveDate}
            <strong>{CRM_TEXT.inspectionPeriod2}</strong>
            {CRM_TEXT.toEvaluateThePropertyBuyerIts}
          </p>
        </Section>

        <Section number={3} title={CRM_TEXT.closingTargetedTimeline}>
          {allowAssignment ? (
            <AssignableClosingTerms
              closingDays={closingDays}
              emdDays={emdDays}
              liensSection={afterRemedies + 1}
            />
          ) : (
            <>
              <p>
                <strong>{CRM_TEXT.targetedClosingDate}</strong> {closingDays}{" "}
                {closingDays === 1 ? CRM_TEXT.day : CRM_TEXT.days}{" "}
                {CRM_TEXT.afterMutualAcceptance}
              </p>
              <p>
                {CRM_TEXT.ifClosingCannotBeCompletedWithin}{" "}
                {numberToWords(closingDays)} ({closingDays}
                {CRM_TEXT.dayTimeframeAndTheInspectionPeriod}
              </p>
            </>
          )}
        </Section>

        <Section number={4} title={CRM_TEXT.conditionRiskOfLoss}>
          <p>{CRM_TEXT.sellerShallMaintainThePropertyIn}</p>
        </Section>

        <Section number={5} title={CRM_TEXT.defaultRemedies}>
          <p>{CRM_TEXT.ifBuyerDefaultsUnderThisAgreement}</p>
        </Section>

        {allowAssignment && (
          <Section number={6} title={CRM_TEXT.successorsAssignmentNovation}>
            <p>
              {CRM_TEXT.thisAgreementShallBindAndBenefit}
              <strong>{CRM_TEXT.assigneeNewBuyer}</strong>
              {CRM_TEXT.uponExecutionOfANovationAgreement}
            </p>
          </Section>
        )}

        <Section number={afterRemedies} title={CRM_TEXT.entireAgreement}>
          <p>{CRM_TEXT.thisContractConstitutesTheFinalAnd}</p>
        </Section>

        <Section
          number={afterRemedies + 1}
          title={CRM_TEXT.liensTaxesEncumbrances}
        >
          <p>{CRM_TEXT.sellerShallConveyTitleToThe2}</p>
        </Section>

        <Section
          number={afterRemedies + 2}
          title={CRM_TEXT.offerExpirationAcceptance}
        >
          <p>{CRM_TEXT.thisOfferIsStrictlyConditionedUpon2}</p>
        </Section>

        <Section number={afterRemedies + 3} title={CRM_TEXT.closingCosts}>
          <p>
            {CRM_TEXT.allClosingCostsAssociatedWithThis3}
            {allowAssignment && CRM_TEXT.orIfThisAgreementIsAssigned}{" "}
            {CRM_TEXT.atTheTimeOfClosingIncluding} {afterRemedies + 1}{" "}
            {CRM_TEXT.areUnchanged}
          </p>
        </Section>

        <AdditionalClause
          clause={additionalClause}
          number={additionalClauseNumber(allowAssignment)}
        />

        <div className="oa-pdf-warning">{CRM_TEXT.thisIsIntendedToBeA}</div>

        <div className="oa-pdf-signatures">
          <div className="oa-pdf-sig-box">
            <h3>{CRM_TEXT.seller2}</h3>
            <SigLine label={CRM_TEXT.signature} />
            <SigLine label={CRM_TEXT.printedName} value={sellerName} />
            <SigLine label={CRM_TEXT.effectiveDate3} value={today} />
          </div>
          <div className="oa-pdf-sig-box">
            <h3>{CRM_TEXT.buyer}</h3>
            <SigLine label={CRM_TEXT.company} value={BUYER_COMPANY} />
            <SigLine
              label={CRM_TEXT.authorizedRepresentative}
              value={BUYER_REP}
            />
            <SigLine label={CRM_TEXT.signature} signature={COMPANY_SIGNATURE} />
            <SigLine label={CRM_TEXT.effectiveDate3} value={today} />
            <p className="oa-pdf-sig-caption">{variant.sigCaption}</p>
          </div>
        </div>
      </div>

      <div className="oa-pdf-footer">
        {CRM_TEXT.youWinEstatesPurchaseAndSale}
      </div>
    </div>
  );
  // `inline` renders it in place, to read its text (see offerAgreementText).
  return inline ? page : createPortal(page, document.body);
});

export default WholesaleOfferPdfTemplate;
