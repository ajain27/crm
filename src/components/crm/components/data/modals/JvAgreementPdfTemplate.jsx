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
import "./JvAgreementPdfTemplate.css";
import { CRM_TEXT } from "../../../../../constants/strings";

const COMPANY = {
  name: CRM_TEXT.youWinEstates2,
  tagline: CRM_TEXT.realEstateInvestmentAcquisitions,
  web: "https://www.uvinestates.com/",
  email: "youwinestates@gmail.com",
  phone: "+1 206-822-8019",
};

const PARTY_A_NAME = CRM_TEXT.youWinEstatesLlc;
const PARTY_A_REP = "Ankit Jain";

// The assignment fee (Assigned Price minus Contract Price) is the JV's
// proceeds: Party B gets the JV Split and Party A the rest. An amount that
// can't be worked out yet (no assigned price, or a split bigger than the
// fee) is left blank to fill in by hand.
export function getJvAmounts({ contractPrice, assignedPrice, jvSplit }) {
  const fee =
    assignedPrice > 0 && contractPrice > 0 ? assignedPrice - contractPrice : 0;
  const total = fee > 0 ? fee : null;
  const partyB = jvSplit > 0 ? jvSplit : null;
  const partyA =
    total != null && (partyB ?? 0) <= total ? total - (partyB ?? 0) : null;
  return { total, partyA, partyB };
}

// The agreement's generation date, e.g. "October 18, 2026".
function todayFormatted() {
  return new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function Amount({ value }) {
  return value != null ? fmt(value) : "$";
}

// Joint Venture Agreement generated from a JV deal. Reproduces the uploaded
// You Win Estates JV agreement clause for clause; Party B and the Property
// Address come from the deal, and the disbursement table splits the
// assignment fee. The Effective Date and both signature dates are today.
const JvAgreementPdfTemplate = forwardRef(function JvAgreementPdfTemplate(
  {
    partnerName,
    propertyAddress,
    titleCompany,
    contractPrice,
    assignedPrice,
    jvSplit,
  },
  ref,
) {
  const amounts = getJvAmounts({ contractPrice, assignedPrice, jvSplit });
  const today = todayFormatted();

  if (typeof document === "undefined") return null;

  return createPortal(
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
            {COMPANY.email}
          </p>
          <p>
            <strong>{CRM_TEXT.phone2} </strong>
            {COMPANY.phone}
          </p>
        </div>
      </div>

      <div className="oa-pdf-title-bar">
        <h1>{CRM_TEXT.jointVentureAgreement}</h1>
      </div>

      <div className="oa-pdf-body">
        <p className="oa-pdf-intro">
          {CRM_TEXT.thisJointVentureAgreement}
          <strong>{CRM_TEXT.agreement}</strong>
          {CRM_TEXT.isEnteredIntoAndMadeEffective3}
          <strong>{CRM_TEXT.effectiveDate}</strong>
          {CRM_TEXT.byAndBetweenThePartiesSpecified2}{" "}
          <strong>{CRM_TEXT.party}</strong> {CRM_TEXT.andTogetherThe}{" "}
          <strong>{CRM_TEXT.parties}</strong>
          {CRM_TEXT.forTheLimitedPurposeOfThe}
        </p>

        <div className="oa-pdf-fields">
          <Field label={CRM_TEXT.partyAName} value={PARTY_A_NAME} />
          <Field label={CRM_TEXT.partyBNameS} value={partnerName} />
          <Field label={CRM_TEXT.propertyAddress} value={propertyAddress} />
          {/* Section 3 instructs the Title / Escrow Company "named above";
              blank to fill in when the deal doesn't name one. */}
          <Field label={CRM_TEXT.titleEscrowCompany} value={titleCompany} />
          <Field label={CRM_TEXT.effectiveDate2} value={today} />
        </div>

        <Section number={1} title={CRM_TEXT.purposeScopeOfJointVenture}>
          <p>
            {CRM_TEXT.thePartiesHerebyFormALimited}{" "}
            <strong>{CRM_TEXT.jointVenture}</strong>
            {CRM_TEXT.solelyForThePurposeOfAcquiring}{" "}
            <strong>{CRM_TEXT.transaction}</strong>
            {CRM_TEXT.thisJointVentureIsLimitedTo}
          </p>
        </Section>

        <Section number={2} title={CRM_TEXT.rolesContributions}>
          <p>
            {CRM_TEXT.unlessOtherwiseAgreedInWritingParty}{" "}
            <strong>{CRM_TEXT.purchaseAgreement}</strong>
            {CRM_TEXT.andShallCoordinateTheTransactionWith}
          </p>
        </Section>

        <Section number={3} title={CRM_TEXT.compensationDisbursementAtClosing}>
          <p>{CRM_TEXT.inConsiderationOfTheirRespectiveContributions}</p>
          {/* Divs, not a <table>: the app's global table styles use
              color-mix(), which html2canvas can't render. */}
          <div className="jv-pdf-payees">
            <div className="jv-pdf-payees-row jv-pdf-payees-head">
              <span>{CRM_TEXT.payee}</span>
              <span>{CRM_TEXT.payeeName}</span>
              <span>{CRM_TEXT.amountToBeDisbursed}</span>
            </div>
            <div className="jv-pdf-payees-row">
              <span>{CRM_TEXT.partyA}</span>
              <span>{PARTY_A_NAME}</span>
              <span>
                <Amount value={amounts.partyA} />
              </span>
            </div>
            <div className="jv-pdf-payees-row">
              <span>{CRM_TEXT.partyB}</span>
              <span>{partnerName}</span>
              <span>
                <Amount value={amounts.partyB} />
              </span>
            </div>
            <div className="jv-pdf-payees-row">
              <span>{CRM_TEXT.totalJvProceeds}</span>
              <span />
              <span>
                <Amount value={amounts.total} />
              </span>
            </div>
          </div>
          <p>{CRM_TEXT.thePartiesHerebyJointlyAuthorizeAnd}</p>
        </Section>

        <Section number={4} title={CRM_TEXT.expenses}>
          <p>{CRM_TEXT.unlessOtherwiseAgreedInWritingEach}</p>
        </Section>

        <Section number={5} title={CRM_TEXT.noClosingNoCompensation}>
          <p>{CRM_TEXT.compensationUnderThisAgreementIsEarned}</p>
        </Section>

        <Section number={6} title={CRM_TEXT.nonCircumventionConfidentiality}>
          <p>{CRM_TEXT.neitherPartyShallDirectlyOrIndirectly}</p>
        </Section>

        <Section number={7} title={CRM_TEXT.independentPartiesAuthority}>
          <p>{CRM_TEXT.eachPartyIsAnIndependentContractor}</p>
        </Section>

        <Section number={8} title={CRM_TEXT.termTermination}>
          <p>{CRM_TEXT.thisAgreementShallTerminateAutomaticallyUpon}</p>
        </Section>

        <Section number={9} title={CRM_TEXT.governingLawDisputes}>
          <p>{CRM_TEXT.thisAgreementShallBeGovernedBy}</p>
        </Section>

        <Section number={10} title={CRM_TEXT.entireAgreement}>
          <p>{CRM_TEXT.thisAgreementConstitutesTheFinalAnd}</p>
        </Section>

        <div className="oa-pdf-warning">{CRM_TEXT.thisIsIntendedToBeA}</div>

        <div className="oa-pdf-signatures">
          <div className="oa-pdf-sig-box">
            <h3>{CRM_TEXT.partyA2}</h3>
            <SigLine label={CRM_TEXT.company} value={PARTY_A_NAME} />
            <SigLine
              label={CRM_TEXT.authorizedRepresentative}
              value={PARTY_A_REP}
            />
            <SigLine label={CRM_TEXT.signature} signature={COMPANY_SIGNATURE} />
            <SigLine label={CRM_TEXT.date2} value={today} />
          </div>
          <div className="oa-pdf-sig-box">
            <h3>{CRM_TEXT.partyB2}</h3>
            <SigLine label={CRM_TEXT.company} value={partnerName} />
            <SigLine label={CRM_TEXT.authorizedRepresentative} />
            <SigLine label={CRM_TEXT.signature} />
            <SigLine label={CRM_TEXT.date2} value={today} />
          </div>
        </div>
      </div>

      <div className="oa-pdf-footer">
        {CRM_TEXT.youWinEstatesJointVentureAgreement}
      </div>
    </div>,
    document.body,
  );
});

export default JvAgreementPdfTemplate;
