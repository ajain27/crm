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
import "./AssignmentPdfTemplate.css";
import { numberToWords } from "./WholesaleOfferPdfTemplate";
import { CRM_TEXT } from "../../../../../constants/strings";

const COMPANY = {
  name: CRM_TEXT.youWinEstates2,
  tagline: CRM_TEXT.realEstateInvestmentAcquisitions,
  web: "https://www.uvinestates.com/",
  email: "youwinestates@gmail.com",
  phone: "+1 206-822-8019",
};

const ASSIGNOR_NAME = CRM_TEXT.youWinEstatesLlc;
const ASSIGNOR_REP = "Ankit Jain";

// A date as e.g. "October 18, 2026"; today when none is given. A
// "YYYY-MM-DD" date is read as a local date so it doesn't shift a day.
function formatDate(isoDate) {
  const [y, m, d] = String(isoDate || "")
    .split("-")
    .map(Number);
  const date = y && m && d ? new Date(y, m - 1, d) : new Date();
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

// A value written into a sentence, or a dotted line to fill in by hand.
function Blank({ children }) {
  return children ? (
    <span className="oa-pdf-inline-field">{children}</span>
  ) : (
    <span className="asg-pdf-blank" />
  );
}

// Assignment of Contract generated from an assigned deal. Reproduces the
// uploaded You Win Estates assignment clause for clause; the Assignee is
// the deal's buyer, the Seller the deal's seller, the Assignment Price its
// Assigned Price, and the Assignee Deposit the EMD entered when generating it.
// The assignee's Authorized Representative is the name entered when
// generating it (a blank line if none). The Original Agreement is dated the deal's
// Offer Date (today if it has none); both signature dates are today. The
// Closing clause names the closing date chosen when generating it (a blank
// line to fill in by hand if none is given). Section 2's Inspection Period
// runs the number of days chosen when generating it (zero allowed), and the
// Assignee Deposit may be $0.
const AssignmentPdfTemplate = forwardRef(function AssignmentPdfTemplate(
  {
    assigneeName,
    assigneeRep,
    sellerName,
    propertyAddress,
    assignedPrice,
    originalAgreementDate,
    closingDate,
    depositAmount,
    inspectionDays = 0,
  },
  ref,
) {
  const deposit = Number(depositAmount);
  const hasDeposit =
    depositAmount !== "" && depositAmount != null && deposit >= 0;
  const days = Math.max(0, Number(inspectionDays) || 0);
  const today = formatDate();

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
        <h1>{CRM_TEXT.assignmentOfContract}</h1>
      </div>

      <div className="oa-pdf-body">
        <p className="oa-pdf-intro">
          {CRM_TEXT.thisAssignmentOfContract}
          <strong>{CRM_TEXT.assignment}</strong>
          {CRM_TEXT.isEnteredIntoAndMadeEffective}
          <strong>{CRM_TEXT.effectiveDate}</strong>
          {CRM_TEXT.byAndBetweenThePartiesSpecified}
        </p>

        <div className="oa-pdf-fields">
          <Field label={CRM_TEXT.assignorName} value={ASSIGNOR_NAME} />
          <Field label={CRM_TEXT.assigneeNameS} value={assigneeName} />
          <Field label={CRM_TEXT.sellerNameS} value={sellerName} />
          <Field label={CRM_TEXT.propertyAddress} value={propertyAddress} />
        </div>

        <Section number={1} title={CRM_TEXT.recitalsOriginalAgreement}>
          <p>
            {CRM_TEXT.assignorAsBuyerEnteredIntoThat}{" "}
            <strong>{CRM_TEXT.originalAgreement}</strong>
            {CRM_TEXT.withSellerDated}{" "}
            <Blank>{formatDate(originalAgreementDate)}</Blank>
            {CRM_TEXT.forThePurchaseOfTheProperty}
          </p>
        </Section>

        <Section number={2} title={CRM_TEXT.assignmentPriceFinancialTerms}>
          <p>
            <strong>{CRM_TEXT.assignmentPrice} </strong>
            <Blank>{assignedPrice > 0 ? fmt(assignedPrice) : null}</Blank>
            &nbsp;&nbsp;&nbsp; <strong>{CRM_TEXT.assigneeDeposit} </strong>
            <Blank>{hasDeposit ? fmt(deposit) : null}</Blank>
          </p>
          <p>{CRM_TEXT.theAssignmentPriceIsTheTotal}</p>
          <p>
            <strong>{CRM_TEXT.inspectionPeriodEarnestMoney}</strong>{" "}
            {CRM_TEXT.assigneeShallHave} {numberToWords(days)} ({days}){" "}
            {days === 1 ? CRM_TEXT.day : CRM_TEXT.days}{" "}
            {CRM_TEXT.followingTheEffectiveDateToInspect}{" "}
            <strong>{CRM_TEXT.inspectionPeriod2}</strong>
            {CRM_TEXT.regardlessOfSection7TheAssignee}
          </p>
        </Section>

        <Section
          number={3}
          title={CRM_TEXT.assignmentOfRightsAssumptionOfObligations}
        >
          <p>{CRM_TEXT.assignorHerebyAssignsTransfersAndConveys}</p>
        </Section>

        <Section number={4} title={CRM_TEXT.releaseOfAssignor}>
          <p>{CRM_TEXT.uponExecutionOfThisAssignmentAnd}</p>
        </Section>

        <Section number={5} title={CRM_TEXT.closing}>
          <p>
            {CRM_TEXT.closingShallOccurThroughTheEscrow}{" "}
            <Blank>{closingDate ? formatDate(closingDate) : null}</Blank>{" "}
            {CRM_TEXT.the} <strong>{CRM_TEXT.closingDate2}</strong>
            {CRM_TEXT.unlessExtendedOrModifiedByThe}
          </p>
        </Section>

        <Section number={6} title={CRM_TEXT.representationsConditionOfProperty}>
          <p>{CRM_TEXT.assigneeAcknowledgesThatItHasReceived}</p>
        </Section>

        <Section number={7} title={CRM_TEXT.defaultRemedies}>
          <p>{CRM_TEXT.ifAssigneeDefaultsUnderThisAssignment}</p>
        </Section>

        <Section number={8} title={CRM_TEXT.entireAgreement}>
          <p>{CRM_TEXT.thisAssignmentTogetherWithTheOriginal}</p>
        </Section>

        <div className="oa-pdf-warning">{CRM_TEXT.thisIsIntendedToBeA}</div>

        <div className="oa-pdf-signatures">
          <div className="oa-pdf-sig-box">
            <h3>{CRM_TEXT.assignor}</h3>
            <SigLine label={CRM_TEXT.company} value={ASSIGNOR_NAME} />
            <SigLine
              label={CRM_TEXT.authorizedRepresentative}
              value={ASSIGNOR_REP}
            />
            <SigLine label={CRM_TEXT.signature} signature={COMPANY_SIGNATURE} />
            <SigLine label={CRM_TEXT.date2} value={today} />
          </div>
          <div className="oa-pdf-sig-box">
            <h3>{CRM_TEXT.assignee}</h3>
            <SigLine label={CRM_TEXT.printedNameCompany} value={assigneeName} />
            <SigLine
              label={CRM_TEXT.authorizedRepresentative}
              value={assigneeRep}
            />
            <SigLine label={CRM_TEXT.signature} />
            <SigLine label={CRM_TEXT.date2} value={today} />
          </div>
        </div>
      </div>

      <div className="oa-pdf-footer">
        {CRM_TEXT.youWinEstatesAssignmentOfContract}
      </div>
    </div>,
    document.body,
  );
});

export default AssignmentPdfTemplate;
