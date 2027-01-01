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
import { AdditionalClause, businessDays } from "./WholesaleOfferPdfTemplate";
import {
  ACCEPTANCE,
  DEFAULT_COMMERCIAL_OPTIONS,
  KeyTerms,
  days,
  todayFormatted,
} from "./CommercialOfferPdfTemplate";
import "../../../../dealAnalyzer/components/sellerFinance/OfferAgreementPdfTemplate.css";
import "./CommercialOfferPdfTemplate.css";
import { CRM_TEXT } from "../../../../../constants/strings";

const BUYER_NAME = CRM_TEXT.youWinEstatesAndOrAssigns;

// A clause added when generating the offer follows Closing Costs.
export const MULTIFAMILY_ADDITIONAL_CLAUSE_NUMBER = 15;

const capitalize = (text) => text.replace(/^\w/, (c) => c.toUpperCase());

// The Key Terms rows: the inspection period, closing timeline and when the
// EMD is due come from the offer options; the rest are fixed.
export function multifamilyKeyTerms({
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
    [CRM_TEXT.documentDelivery, CRM_TEXT.five5BusinessDays, ACCEPTANCE],
    [
      CRM_TEXT.earnestMoneyDelivery,
      capitalize(businessDays(emdDays)),
      ACCEPTANCE,
    ],
    [
      CRM_TEXT.offerExpiration,
      CRM_TEXT.twentyFour24Hours,
      CRM_TEXT.deliveryOfOfferToSeller,
    ],
  ];
}

// Paragraphs headed "(a) Title." like the PDF's lettered subsections.
function Sub({ label, children }) {
  return (
    <p>
      <strong>{label}</strong> {children}
    </p>
  );
}

// Multifamily Purchase and Sale Agreement: the uploaded You Win Estates
// multifamily contract, clause for clause. Sold subject to the leases, with
// the seller's rent roll and records, rent and deposit prorations, and
// limits on operating the property before closing. Seller Name(s),
// Property Address and Purchase Price come from the deal; the EMD,
// inspection period and closing timeline are chosen when generating.
const MultifamilyOfferPdfTemplate = forwardRef(
  function MultifamilyOfferPdfTemplate(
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
          <h1>{CRM_TEXT.multifamilyPurchaseAndSaleAgreement}</h1>
        </div>

        <div className="oa-pdf-body">
          <p className="oa-pdf-intro">
            {CRM_TEXT.thisMultifamilyPurchaseAndSaleAgreement}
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
            rows={multifamilyKeyTerms({ inspectionDays, closingDays, emdDays })}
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
            <p>{CRM_TEXT.thePurchasePriceIsPaidFor2}</p>
          </Section>

          <Section number={2} title={CRM_TEXT.propertyIncludedExcluded}>
            <Sub label={CRM_TEXT.aProperty}>
              {CRM_TEXT.thisSaleCoversTheLandAt}{" "}
              <strong>{CRM_TEXT.property2}</strong>).
            </Sub>
            <Sub label={CRM_TEXT.bExcludedItems}>
              {CRM_TEXT.theFollowingAreExcludedFromThe2}{" "}
              <strong>{CRM_TEXT.excludedItems}</strong>
              {CRM_TEXT.buyerDoesNotAssumeSellersEmployees}
            </Sub>
            <Sub label={CRM_TEXT.cSaleSubjectToLeases}>
              {CRM_TEXT.thePropertyIsSoldSubjectTo}{" "}
              <strong>{CRM_TEXT.leases}</strong>
              {CRM_TEXT.anyUnitThatIsVacantOn}
            </Sub>
          </Section>

          <Section number={3} title={CRM_TEXT.sellerDocumentDelivery}>
            <p>
              {CRM_TEXT.withinTheDocumentDeliveryPeriodStated}{" "}
              <strong>{CRM_TEXT.rentRoll}</strong>
              {CRM_TEXT.iiAllLeasesAmendmentsAndTenant}
            </p>
          </Section>

          <Section number={4} title={CRM_TEXT.inspectionDueDiligence}>
            <p>
              {CRM_TEXT.buyerShallHaveAFeasibilityAnd}
              <strong>{CRM_TEXT.inspectionPeriod2}</strong>
              {CRM_TEXT.toEvaluateThePropertyThisMay2}
            </p>
          </Section>

          <Section number={5} title={CRM_TEXT.closingTargetedTimeline}>
            <Sub label={CRM_TEXT.aClosingDate}>
              {CRM_TEXT.closingShallOccurWithinThePeriod}{" "}
              <strong>{CRM_TEXT.closingDate2}</strong>
              {CRM_TEXT.ifTheClosingDateFallsOn}
            </Sub>
            <Sub label={CRM_TEXT.bEarnestMoney}>
              {CRM_TEXT.buyerShallDeliverTheEmdTo2}
            </Sub>
            <Sub label={CRM_TEXT.cDelaysNotCausedByEither}>
              {CRM_TEXT.ifClosingCannotOccurByThe2}
            </Sub>
            <Sub label={CRM_TEXT.dSellersFailureToClose}>
              {CRM_TEXT.ifClosingDoesNotOccurBecause2}
            </Sub>
            <Sub label={CRM_TEXT.eBuyersFailureToClose}>
              {CRM_TEXT.ifTheInspectionPeriodHasExpired2}
            </Sub>
            <Sub label={CRM_TEXT.fAssignmentAndReleaseOfEmd}>
              {CRM_TEXT.anyAssignmentOrNovationUnderSection2}
            </Sub>
          </Section>

          <Section number={6} title={CRM_TEXT.rentsDepositsProrations}>
            <Sub label={CRM_TEXT.aRents}>
              {CRM_TEXT.rentActuallyCollectedForTheMonth}
            </Sub>
            <Sub label={CRM_TEXT.bSecurityDepositsAndPrepaidRent}>
              {CRM_TEXT.atClosingBuyerShallReceiveA}
            </Sub>
            <Sub label={CRM_TEXT.cExpenses}>
              {CRM_TEXT.currentPeriodPropertyTaxesUtilitiesPaid}
            </Sub>
            <Sub label={CRM_TEXT.dNotClosingCosts}>
              {CRM_TEXT.theCreditsAndProrationsInThis}
            </Sub>
          </Section>

          <Section number={7} title={CRM_TEXT.operationOfPropertyBeforeClosing}>
            <Sub label={CRM_TEXT.aOrdinaryCourse}>
              {CRM_TEXT.fromTheEffectiveDateUntilClosing}
            </Sub>
            <Sub label={CRM_TEXT.bLeasing}>
              {CRM_TEXT.sellerShallNotEnterIntoRenew}
            </Sub>
            <Sub label={CRM_TEXT.cServiceContracts}>
              {CRM_TEXT.sellerShallNotEnterIntoAny}
            </Sub>
            <Sub label={CRM_TEXT.dClosingDeliveries}>
              {CRM_TEXT.atClosingSellerShallDeliverAn}
            </Sub>
          </Section>

          <Section number={8} title={CRM_TEXT.conditionAsIsSaleInsurance}>
            <Sub label={CRM_TEXT.aAsIsSaleNoRepairs}>
              {CRM_TEXT.theBuildingsAndPropertyAreSold}{" "}
              <strong>{CRM_TEXT.asIsWhereIs}</strong>{" "}
              {CRM_TEXT.withAllFaultsSellerWillNot2}
            </Sub>
            <Sub label={CRM_TEXT.bInsurance}>
              {CRM_TEXT.untilTheDayOfClosingSeller2}
            </Sub>
            <Sub label={CRM_TEXT.cDamageBeforeClosing}>
              {CRM_TEXT.ifThePropertyIsDamagedBefore}
            </Sub>
          </Section>

          <Section number={9} title={CRM_TEXT.defaultRemedies}>
            <p>{CRM_TEXT.ifBuyerDefaultsUnderThisAgreement}</p>
          </Section>

          <Section number={10} title={CRM_TEXT.successorsAssignmentNovation}>
            <p>
              {CRM_TEXT.thisAgreementShallBindAndBenefit}
              <strong>{CRM_TEXT.assigneeNewBuyer}</strong>
              {CRM_TEXT.uponExecutionOfANovationAgreement}
            </p>
          </Section>

          <Section number={11} title={CRM_TEXT.entireAgreement}>
            <p>{CRM_TEXT.thisContractConstitutesTheFinalAnd}</p>
          </Section>

          <Section number={12} title={CRM_TEXT.liensTaxesEncumbrances}>
            <p>{CRM_TEXT.sellerShallConveyTitleToThe}</p>
          </Section>

          <Section number={13} title={CRM_TEXT.offerExpirationAcceptance}>
            <p>{CRM_TEXT.thisOfferIsStrictlyConditionedUpon}</p>
          </Section>

          <Section number={14} title={CRM_TEXT.closingCosts}>
            <p>{CRM_TEXT.allClosingCostsAssociatedWithThis2}</p>
          </Section>

          <AdditionalClause
            clause={additionalClause}
            number={MULTIFAMILY_ADDITIONAL_CLAUSE_NUMBER}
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
          {CRM_TEXT.youWinEstatesMultifamilyPurchaseAnd}
        </div>
      </div>
    );
    // `inline` renders it in place, to read its text (see
    // offerAgreementText).
    return inline ? page : createPortal(page, document.body);
  },
);

export default MultifamilyOfferPdfTemplate;
