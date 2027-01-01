import { forwardRef } from "react";
import { createPortal } from "react-dom";
import { fmt } from "../../../../utils/utils";
import "./OfferAgreementPdfTemplate.css";
import { DEAL_ANALYZER_TEXT } from "../../../../constants/strings";

const SELLER = {
  name: DEAL_ANALYZER_TEXT.youWinEstates2,
  tagline: DEAL_ANALYZER_TEXT.realEstateInvestmentAcquisitions,
  web: "https://www.uvinestates.com/",
  email: "youwinestates@gmail.com",
  phone: "+1 206-822-8019",
};

const BUYER_NAME = DEAL_ANALYZER_TEXT.youWinEstatesLlc;
const BUYER_COMPANY = DEAL_ANALYZER_TEXT.youWinEstatesLlc;
const BUYER_REP = "Ankit Jain";
const EMD_AMOUNT = 2000;

function todayFormatted() {
  return new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export function Field({ label, value }) {
  return (
    <div className="oa-pdf-field-row">
      <span className="oa-pdf-field-label">{label}</span>
      <span className={`oa-pdf-field-value${value ? " oa-pdf-filled" : ""}`}>
        {value || " "}
      </span>
    </div>
  );
}

export function Section({ number, title, children, isNew }) {
  return (
    <div className={`oa-pdf-section${isNew ? " oa-pdf-section-new" : ""}`}>
      <h2>
        {number}. {title}
      </h2>
      {children}
    </div>
  );
}

// Approximation of the You Win Estates house/key/checkmark icon — a house
// roofline behind an orange key whose round bow holds a checkmark instead
// of a keyhole, with a couple of small sparkle accents. Built as inline
// SVG (no source image file was available to embed directly).
export function BrandIcon() {
  return (
    <svg viewBox="0 0 100 100" className="oa-pdf-brand-icon-svg">
      <polygon
        points="50,16 86,48 72,48 72,56 60,56 60,38 40,38 40,56 28,56 28,48 14,48"
        fill="#16223f"
      />
      <rect x="60" y="22" width="8" height="14" fill="#16223f" />
      <path
        d="M78 24 L80.5 29 L86 31.5 L80.5 34 L78 39 L75.5 34 L70 31.5 L75.5 29 Z"
        fill="#8ec9ff"
      />
      <path
        d="M87 36 L88.3 38.7 L91 40 L88.3 41.3 L87 44 L85.7 41.3 L83 40 L85.7 38.7 Z"
        fill="#8ec9ff"
      />
      <rect x="52" y="60" width="34" height="12" rx="3" fill="#f5811f" />
      <rect x="70" y="72" width="6" height="9" fill="#f5811f" />
      <rect x="79" y="72" width="6" height="11" fill="#f5811f" />
      <circle
        cx="38"
        cy="66"
        r="21"
        fill="#f5811f"
        stroke="#16223f"
        strokeWidth="3"
      />
      <path
        d="M28 66 L35 73 L50 55"
        fill="none"
        stroke="#fff"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// The contracts' letterhead: brand on the left, contact details on the right.
// White card with a blue top edge inside `oa-pdf-container--light-header`.
export function AgreementHeader() {
  return (
    <div className="oa-pdf-header">
      <div className="oa-pdf-brand">
        <div className="oa-pdf-brand-icon">
          <BrandIcon />
        </div>
        <div>
          <p className="oa-pdf-company-name">{SELLER.name}</p>
          <p className="oa-pdf-tagline">{SELLER.tagline}</p>
        </div>
      </div>
      <div className="oa-pdf-contact">
        <p>
          <strong>{DEAL_ANALYZER_TEXT.web} </strong>
          {SELLER.web}
        </p>
        <p>
          <strong>{DEAL_ANALYZER_TEXT.email} </strong>
          {SELLER.email}
        </p>
        <p>
          <strong>{DEAL_ANALYZER_TEXT.phone} </strong>
          {SELLER.phone}
        </p>
      </div>
    </div>
  );
}

// You Win Estates' signature on its own signature lines, as on the signed
// contract templates.
export const COMPANY_SIGNATURE = "Ankit jain";

// `signature` is drawn in a handwriting font (see pdfExport, which waits
// for it to load before capturing).
export function SigLine({ label, value, signature }) {
  return (
    <div className="oa-pdf-sig-line">
      <div className="oa-pdf-sig-line-rule">
        {signature ? (
          <span className="oa-pdf-sig-script">{signature}</span>
        ) : (
          value && <span className="oa-pdf-sig-value">{value}</span>
        )}
      </div>
      <span className="oa-pdf-sig-line-label">{label}</span>
    </div>
  );
}

// Purchase & Sale Agreement, generated from the Seller Finance tab's
// calculated numbers once a summary exists. Modeled on the uploaded You
// Win Estates contract template — the source template's clauses are
// reproduced verbatim (minus "Successors, Assignment & Novation", dropped
// per request), with one new clause added: "2. SELLER FINANCING",
// inserted after "1. PURCHASE PRICE & FINANCIAL TERMS". Seller Name(s) is
// left blank, same as the source template, since the calculator doesn't
// collect it — Purchase Price, Property Address, the Seller-Financed
// Amount and the Effective Date (today, since that's when this offer is
// generated) are filled in; the EMD is a flat $2,000. For a hybrid note,
// the interest-only month count is stated too, but not the dollar
// payment amounts, since those can still change before closing.
const OfferAgreementPdfTemplate = forwardRef(function OfferAgreementPdfTemplate(
  { summary },
  ref,
) {
  if (!summary) return null;
  if (typeof document === "undefined") return null;

  return createPortal(
    <div className="oa-pdf-container" ref={ref}>
      <div className="oa-pdf-header">
        <div className="oa-pdf-brand">
          <div className="oa-pdf-brand-icon">
            <BrandIcon />
          </div>
          <div>
            <p className="oa-pdf-company-name">{SELLER.name}</p>
            <p className="oa-pdf-tagline">{SELLER.tagline}</p>
          </div>
        </div>
        <div className="oa-pdf-contact">
          <p>
            <strong>{DEAL_ANALYZER_TEXT.email} </strong>
            {SELLER.email}
          </p>
          <p>
            <strong>{DEAL_ANALYZER_TEXT.phone} </strong>
            {SELLER.phone}
          </p>
        </div>
      </div>

      <div className="oa-pdf-title-bar">
        <h1>{DEAL_ANALYZER_TEXT.purchaseAndSaleAgreement}</h1>
      </div>

      <div className="oa-pdf-body">
        <p className="oa-pdf-intro">
          {DEAL_ANALYZER_TEXT.thisPurchaseAndSaleAgreement}
          <strong>{DEAL_ANALYZER_TEXT.agreement}</strong>
          {DEAL_ANALYZER_TEXT.isEnteredIntoAndMadeEffective}
          <strong>{DEAL_ANALYZER_TEXT.effectiveDate}</strong>
          {DEAL_ANALYZER_TEXT.byAndBetweenThePartiesSpecified}
        </p>

        <div className="oa-pdf-fields">
          <Field
            label={DEAL_ANALYZER_TEXT.effectiveDate2}
            value={todayFormatted()}
          />
          <Field label={DEAL_ANALYZER_TEXT.sellerNameS} value="" />
          <Field label={DEAL_ANALYZER_TEXT.buyerName} value={BUYER_NAME} />
          <Field
            label={DEAL_ANALYZER_TEXT.propertyAddress2}
            value={summary.propertyAddress}
          />
        </div>

        <Section
          number={1}
          title={DEAL_ANALYZER_TEXT.purchasePriceFinancialTerms}
        >
          <p>
            {DEAL_ANALYZER_TEXT.purchasePrice2}{" "}
            <span className="oa-pdf-inline-field">
              {fmt(summary.purchasePrice)}
            </span>{" "}
            {DEAL_ANALYZER_TEXT.earnestMoneyDepositEmd}{" "}
            <span className="oa-pdf-inline-field">{fmt(EMD_AMOUNT)}</span>
          </p>
          <p>{DEAL_ANALYZER_TEXT.thePurchasePriceShallBePaid}</p>
        </Section>

        <Section number={2} title={DEAL_ANALYZER_TEXT.sellerFinancing} isNew>
          <p>
            <strong>{DEAL_ANALYZER_TEXT.downPayment5}</strong>{" "}
            {summary.isFullySellerFinanced ? (
              summary.downPaymentAmount > 0 ? (
                <>
                  {DEAL_ANALYZER_TEXT.buyerShallPayADownPayment}{" "}
                  <span className="oa-pdf-inline-field">
                    {fmt(summary.downPaymentAmount)}
                  </span>{" "}
                  {DEAL_ANALYZER_TEXT.atTheTimeOfClosingIn}
                </>
              ) : (
                <>{DEAL_ANALYZER_TEXT.buyerShallPayNoDownPayment}</>
              )
            ) : (
              <>{DEAL_ANALYZER_TEXT.buyerShallPayADownPayment2}</>
            )}
          </p>
          <p>
            <strong>{DEAL_ANALYZER_TEXT.sellerFinancedAmount}</strong>{" "}
            {DEAL_ANALYZER_TEXT.theRemainingBalanceOfThePurchase}{" "}
            <span className="oa-pdf-inline-field">
              {fmt(summary.sellerFinanceAmount)}
            </span>{" "}
            {DEAL_ANALYZER_TEXT.the}{" "}
            <strong>{DEAL_ANALYZER_TEXT.sellerFinancing2}</strong>
            {DEAL_ANALYZER_TEXT.shallBeFinancedBySeller}
          </p>
          {summary.isHybrid && (
            <p>
              <strong>{DEAL_ANALYZER_TEXT.paymentStructure}</strong>{" "}
              {DEAL_ANALYZER_TEXT.theSellerFinancingShallBeStructured}{" "}
              {summary.sellerFinanceHybridIoMonths}{" "}
              {DEAL_ANALYZER_TEXT.monthsFollowingClosingAfterWhichPayments}
            </p>
          )}
          <p>
            <strong>{DEAL_ANALYZER_TEXT.lienPosition}</strong>{" "}
            {DEAL_ANALYZER_TEXT.theSellerFinancingShallBeSecured}
          </p>
        </Section>

        <Section number={3} title={DEAL_ANALYZER_TEXT.inspectionDueDiligence}>
          <p>
            {DEAL_ANALYZER_TEXT.buyerShallHaveAFeasibilityAnd}
            <strong>{DEAL_ANALYZER_TEXT.inspectionPeriod}</strong>
            {DEAL_ANALYZER_TEXT.toEvaluateThePropertyBuyerIts}
          </p>
        </Section>

        <Section number={4} title={DEAL_ANALYZER_TEXT.closingTargetedTimeline}>
          <p>{DEAL_ANALYZER_TEXT.targetedClosingDate21DaysAfter}</p>
          <p>{DEAL_ANALYZER_TEXT.ifClosingCannotBeCompletedWithin}</p>
        </Section>

        <Section number={5} title={DEAL_ANALYZER_TEXT.conditionRiskOfLoss}>
          <p>{DEAL_ANALYZER_TEXT.sellerShallMaintainThePropertyIn}</p>
        </Section>

        <Section number={6} title={DEAL_ANALYZER_TEXT.defaultRemedies}>
          <p>{DEAL_ANALYZER_TEXT.ifBuyerDefaultsUnderThisAgreement}</p>
        </Section>

        <Section number={7} title={DEAL_ANALYZER_TEXT.entireAgreement}>
          <p>{DEAL_ANALYZER_TEXT.thisContractConstitutesTheFinalAnd}</p>
        </Section>

        <Section
          number={8}
          title={DEAL_ANALYZER_TEXT.offerExpirationAcceptance}
        >
          <p>{DEAL_ANALYZER_TEXT.thisOfferIsStrictlyConditionedUpon}</p>
        </Section>

        <div className="oa-pdf-warning">
          {DEAL_ANALYZER_TEXT.thisIsIntendedToBeA}
        </div>

        <div className="oa-pdf-signatures">
          <div className="oa-pdf-sig-box">
            <h3>{DEAL_ANALYZER_TEXT.seller2}</h3>
            <SigLine label={DEAL_ANALYZER_TEXT.signature} />
            <SigLine label={DEAL_ANALYZER_TEXT.printedName} />
            <SigLine label={DEAL_ANALYZER_TEXT.date} value={todayFormatted()} />
          </div>
          <div className="oa-pdf-sig-box">
            <h3>{DEAL_ANALYZER_TEXT.buyer}</h3>
            <SigLine label={DEAL_ANALYZER_TEXT.company} value={BUYER_COMPANY} />
            <SigLine
              label={DEAL_ANALYZER_TEXT.authorizedRepresentative}
              value={BUYER_REP}
            />
            <SigLine
              label={DEAL_ANALYZER_TEXT.signature}
              signature={COMPANY_SIGNATURE}
            />
            <SigLine label={DEAL_ANALYZER_TEXT.date} value={todayFormatted()} />
            <p className="oa-pdf-sig-caption">{BUYER_NAME}</p>
          </div>
        </div>
      </div>

      <div className="oa-pdf-footer">
        {DEAL_ANALYZER_TEXT.youWinEstatesPurchaseAndSale}
      </div>
    </div>,
    document.body,
  );
});

export default OfferAgreementPdfTemplate;
