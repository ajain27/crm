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
import {
  AdditionalClause,
  numberToWords,
  businessDays,
} from "./WholesaleOfferPdfTemplate";
import "../../../../dealAnalyzer/components/sellerFinance/OfferAgreementPdfTemplate.css";
import "./CommercialOfferPdfTemplate.css";
import { CRM_TEXT } from "../../../../../constants/strings";

const BUYER_NAME = CRM_TEXT.youWinEstatesAndOrAssigns;

// A clause added when generating the offer follows Closing Costs.
export const COMMERCIAL_ADDITIONAL_CLAUSE_NUMBER = 12;

export const DEFAULT_COMMERCIAL_OPTIONS = {
  inspectionDays: 30,
  closingDays: 60,
  emdDays: 3,
};

export const ACCEPTANCE = CRM_TEXT.mutualAcceptanceSellerBuyerSigned;

export function todayFormatted() {
  return new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

// 30 → "Thirty (30)".
function spelled(n) {
  const words = numberToWords(n);
  return `${words[0].toUpperCase()}${words.slice(1)} (${n})`;
}

export function days(n) {
  return `${spelled(n)} calendar ${n === 1 ? "day" : "days"}`;
}

// The Key Terms section: `rows` are [term, period, counted from].
export function KeyTerms({ rows }) {
  return (
    <div className="oa-pdf-section oa-pdf-key-terms">
      <h2>{CRM_TEXT.keyTerms}</h2>
      <p>{CRM_TEXT.thePeriodsBelowControlWhereverThis}</p>
      <div className="oa-pdf-key-grid" role="table">
        <div className="oa-pdf-key-row oa-pdf-key-head" role="row">
          <span role="columnheader">{CRM_TEXT.term}</span>
          <span role="columnheader">{CRM_TEXT.period}</span>
          <span role="columnheader">{CRM_TEXT.countedFrom}</span>
        </div>
        {rows.map(([term, period, from]) => (
          <div className="oa-pdf-key-row" role="row" key={term}>
            <span role="cell">{term}</span>
            <span role="cell" className="oa-pdf-key-period">
              {period}
            </span>
            <span role="cell">{from}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// Key Terms is built from divs, not a <table>: the app's global table
// styles shade rows with color-mix(), which html2canvas can't parse.
// The Key Terms rows: the inspection period and closing timeline come from
// the offer options (removal is due by closing), as does when the EMD is
// due; the rest are fixed.
export function commercialKeyTerms({
  inspectionDays,
  closingDays,
  emdDays = DEFAULT_COMMERCIAL_OPTIONS.emdDays,
}) {
  return [
    [CRM_TEXT.inspectionPeriod, days(inspectionDays), ACCEPTANCE],
    [
      CRM_TEXT.closingDate,
      CRM_TEXT.onOrBefore(
        days(closingDays).replace(/^\w/, (c) => c.toLowerCase()),
      ),
      ACCEPTANCE,
    ],
    [
      CRM_TEXT.removalDeadline,
      `${days(closingDays)}, and before closing`,
      ACCEPTANCE,
    ],
    [
      CRM_TEXT.earnestMoneyDelivery,
      businessDays(emdDays).replace(/^\w/, (c) => c.toUpperCase()),
      ACCEPTANCE,
    ],
    [
      CRM_TEXT.offerExpiration,
      CRM_TEXT.twentyFour24Hours,
      CRM_TEXT.deliveryOfOfferToSeller,
    ],
  ];
}

// Commercial Purchase and Sale Agreement: the uploaded You Win Estates
// commercial contract, clause for clause. Lot and building only; the
// seller removes equipment, tools and inventory. Seller Name(s), Property
// Address and Purchase Price come from the deal; the EMD, inspection period
// and closing timeline are chosen when generating.
const CommercialOfferPdfTemplate = forwardRef(
  function CommercialOfferPdfTemplate(
    {
      sellerName,
      propertyAddress,
      purchasePrice,
      emdAmount = 100,
      inspectionDays = DEFAULT_COMMERCIAL_OPTIONS.inspectionDays,
      closingDays = DEFAULT_COMMERCIAL_OPTIONS.closingDays,
      emdDays = DEFAULT_COMMERCIAL_OPTIONS.emdDays,
      additionalClause = null,
      inline = false,
    },
    ref,
  ) {
    const today = todayFormatted();
    if (typeof document === "undefined") return null;

    const page = (
      <div className="oa-pdf-container" ref={ref}>
        <div className="oa-pdf-header">
          <div className="oa-pdf-brand">
            <div className="oa-pdf-brand-icon">
              <BrandIcon />
            </div>
            <div>
              <p className="oa-pdf-company-name">{CRM_TEXT.youWinEstates2}</p>
              <p className="oa-pdf-tagline">
                {CRM_TEXT.realEstateInvestmentAcquisitions}
              </p>
            </div>
          </div>
          <div className="oa-pdf-contact">
            <p>
              <strong>{CRM_TEXT.web} </strong>
              {CRM_TEXT.httpsWwwUvinestatesCom}
            </p>
            <p>
              <strong>{CRM_TEXT.email} </strong>
              {CRM_TEXT.youwinestatesGmailCom}
            </p>
            <p>
              <strong>{CRM_TEXT.phone2} </strong>+1 206-822-8019
            </p>
          </div>
        </div>

        <div className="oa-pdf-title-bar">
          <h1>{CRM_TEXT.commercialPurchaseAndSaleAgreement}</h1>
        </div>

        <div className="oa-pdf-body">
          <p className="oa-pdf-intro">
            {CRM_TEXT.thisCommercialPurchaseAndSaleAgreement}
            <strong>{CRM_TEXT.agreement}</strong>
            {CRM_TEXT.isEnteredIntoAndMadeEffective2}
            <strong>{CRM_TEXT.effectiveDate}</strong>
            {CRM_TEXT.byAndBetweenThePartiesSpecified}
          </p>

          <div className="oa-pdf-fields">
            <Field label={CRM_TEXT.sellerNameS} value={sellerName} />
            <Field label={CRM_TEXT.buyerName} value={BUYER_NAME} />
            <Field label={CRM_TEXT.propertyAddress} value={propertyAddress} />
          </div>

          <KeyTerms
            rows={commercialKeyTerms({ inspectionDays, closingDays, emdDays })}
          />

          <Section number={1} title={CRM_TEXT.purchasePriceFinancialTerms}>
            <p>
              {CRM_TEXT.purchasePrice}{" "}
              <span className="oa-pdf-inline-field">
                {purchasePrice > 0 ? fmt(purchasePrice) : "$ ________________"}
              </span>{" "}
              {CRM_TEXT.earnestMoneyDepositEmd2}{" "}
              <span className="oa-pdf-inline-field">{fmt(emdAmount)}</span>
            </p>
            <p>{CRM_TEXT.thePurchasePriceIsPaidFor}</p>
          </Section>

          <Section number={2} title={CRM_TEXT.propertyIncludedExcluded}>
            <p>
              <strong>{CRM_TEXT.aLotAndBuildingOnly}</strong>{" "}
              {CRM_TEXT.thisSaleCoversOnlyTheLand}{" "}
              <strong>{CRM_TEXT.property2}</strong>
              {CRM_TEXT.nothingElseIsSoldUnderThis}
            </p>
            <p>
              <strong>{CRM_TEXT.bExcludedItems}</strong>{" "}
              {CRM_TEXT.theFollowingAreExcludedFromThe}{" "}
              <strong>{CRM_TEXT.excludedItems}</strong>
              {CRM_TEXT.buyerDoesNotAssumeAnyOf}
            </p>
            <p>
              <strong>{CRM_TEXT.cRemovalOfEquipmentToolsAnd}</strong>{" "}
              {CRM_TEXT.sellerShallAtSellersSoleExpense}
            </p>
          </Section>

          <Section number={3} title={CRM_TEXT.inspectionDueDiligence}>
            <p>
              {CRM_TEXT.buyerShallHaveAFeasibilityAnd}
              <strong>{CRM_TEXT.inspectionPeriod2}</strong>
              {CRM_TEXT.toEvaluateThePropertyThisMay}
            </p>
          </Section>

          <Section number={4} title={CRM_TEXT.closingTargetedTimeline}>
            <p>
              <strong>{CRM_TEXT.aClosingDate}</strong>{" "}
              {CRM_TEXT.closingShallOccurWithinThePeriod}{" "}
              <strong>{CRM_TEXT.closingDate2}</strong>
              {CRM_TEXT.ifTheClosingDateFallsOn}
            </p>
            <p>
              <strong>{CRM_TEXT.bEarnestMoney}</strong>{" "}
              {CRM_TEXT.buyerShallDeliverTheEmdTo}
            </p>
            <p>
              <strong>{CRM_TEXT.cDelaysNotCausedByEither}</strong>{" "}
              {CRM_TEXT.ifClosingCannotOccurByThe}
            </p>
            <p>
              <strong>{CRM_TEXT.dSellersFailureToClose}</strong>{" "}
              {CRM_TEXT.ifClosingDoesNotOccurBecause}
            </p>
            <p>
              <strong>{CRM_TEXT.eBuyersFailureToClose}</strong>{" "}
              {CRM_TEXT.ifTheInspectionPeriodHasExpired}
            </p>
            <p>
              <strong>{CRM_TEXT.fAssignmentAndReleaseOfEmd}</strong>{" "}
              {CRM_TEXT.anyAssignmentOrNovationUnderSection}
            </p>
          </Section>

          <Section number={5} title={CRM_TEXT.conditionAsIsSaleInsurance}>
            <p>
              <strong>{CRM_TEXT.aAsIsSaleNoRepairs}</strong>{" "}
              {CRM_TEXT.theBuildingAndPropertyAreSold}{" "}
              <strong>{CRM_TEXT.asIsWhereIs}</strong>{" "}
              {CRM_TEXT.withAllFaultsSellerWillNot}
            </p>
            <p>
              <strong>{CRM_TEXT.bInsuranceLotAndBuildingOnly}</strong>{" "}
              {CRM_TEXT.untilTheDayOfClosingSeller}
            </p>
            <p>
              <strong>{CRM_TEXT.cDamageBeforeClosing}</strong>{" "}
              {CRM_TEXT.ifTheLotOrBuildingIs}
            </p>
          </Section>

          <Section number={6} title={CRM_TEXT.defaultRemedies}>
            <p>{CRM_TEXT.ifBuyerDefaultsUnderThisAgreement}</p>
          </Section>

          <Section number={7} title={CRM_TEXT.successorsAssignmentNovation}>
            <p>
              {CRM_TEXT.thisAgreementShallBindAndBenefit}
              <strong>{CRM_TEXT.assigneeNewBuyer}</strong>
              {CRM_TEXT.uponExecutionOfANovationAgreement}
            </p>
          </Section>

          <Section number={8} title={CRM_TEXT.entireAgreement}>
            <p>{CRM_TEXT.thisContractConstitutesTheFinalAnd}</p>
          </Section>

          <Section number={9} title={CRM_TEXT.liensTaxesEncumbrances}>
            <p>{CRM_TEXT.sellerShallConveyTitleToThe}</p>
          </Section>

          <Section number={10} title={CRM_TEXT.offerExpirationAcceptance}>
            <p>{CRM_TEXT.thisOfferIsStrictlyConditionedUpon}</p>
          </Section>

          <Section number={11} title={CRM_TEXT.closingCosts}>
            <p>{CRM_TEXT.allClosingCostsAssociatedWithThis}</p>
          </Section>

          <AdditionalClause
            clause={additionalClause}
            number={COMMERCIAL_ADDITIONAL_CLAUSE_NUMBER}
          />

          <div className="oa-pdf-warning">{CRM_TEXT.thisIsIntendedToBeA}</div>

          <div className="oa-pdf-signatures">
            <div className="oa-pdf-sig-box">
              <h3>{CRM_TEXT.seller2}</h3>
              <SigLine label={CRM_TEXT.signature} />
              <SigLine label={CRM_TEXT.printedName} value={sellerName} />
              <SigLine label={CRM_TEXT.date2} value={today} />
            </div>
            <div className="oa-pdf-sig-box">
              <h3>{CRM_TEXT.buyer}</h3>
              <SigLine label={CRM_TEXT.company} value="You Win Estates" />
              <SigLine
                label={CRM_TEXT.authorizedRepresentative}
                value="Ankit Jain"
              />
              <SigLine
                label={CRM_TEXT.signature}
                signature={COMPANY_SIGNATURE}
              />
              <SigLine label={CRM_TEXT.date2} value={today} />
              <p className="oa-pdf-sig-caption">{BUYER_NAME}</p>
            </div>
          </div>
        </div>

        <div className="oa-pdf-footer">
          {CRM_TEXT.youWinEstatesCommercialPurchaseAnd}
        </div>
      </div>
    );
    // `inline` renders it in place, to read its text (see
    // offerAgreementText).
    return inline ? page : createPortal(page, document.body);
  },
);

export default CommercialOfferPdfTemplate;
