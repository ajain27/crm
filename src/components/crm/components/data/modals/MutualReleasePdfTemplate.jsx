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
import "./MutualReleasePdfTemplate.css";
import { CRM_TEXT } from "../../../../../constants/strings";

const COMPANY = {
  name: CRM_TEXT.youWinEstates2,
  tagline: CRM_TEXT.realEstateInvestmentAcquisitions,
  web: "https://www.uvinestates.com/",
  email: "youwinestates@gmail.com",
  phone: "+1 206-822-8019",
};

const BUYER_NAME = CRM_TEXT.youWinEstatesAndOrAssigns;
const BUYER_COMPANY = CRM_TEXT.youWinEstates;
const BUYER_REP = "Ankit Jain";
const BUYER_INITIALS = "AJ";

// How the EMD is handled, as chosen in the Cancel Deal window.
export const EMD_NONE = "none";
export const EMD_REFUND = "refund";
export const EMD_OTHER = "other";

// A date as e.g. "October 18, 2026"; today when none is given. A
// "YYYY-MM-DD" date is read as a local date so it doesn't shift a day.
export function formatReleaseDate(isoDate) {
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
function Blank({ children, wide }) {
  return children ? (
    <span className="oa-pdf-inline-field">{children}</span>
  ) : (
    <span className={`asg-pdf-blank${wide ? " mr-pdf-blank-wide" : ""}`} />
  );
}

// One "check one" option in the EMD section, marked when it's the one
// chosen.
function CheckOption({ checked, children }) {
  return (
    <p className="mr-pdf-check-row">
      <span className="mr-pdf-check-box">{checked ? "X" : ""}</span>
      <span>{children}</span>
    </p>
  );
}

// Mutual Release & Cancellation Agreement, generated from a deal to cancel
// it. Reproduces the uploaded You Win Estates release clause for clause.
// Seller Name(s), Property Address and the Agreement Date (the deal's Offer
// Date) are filled in from the deal; the Escrow / File No. and how the EMD
// is handled come from the Cancel Deal window. Buyer signs it;
// both signature dates are today, and the Seller's printed name is filled in.
const MutualReleasePdfTemplate = forwardRef(function MutualReleasePdfTemplate(
  {
    sellerName,
    propertyAddress,
    agreementDate,
    escrowNumber,
    emdHandling = EMD_NONE,
    emdAmount = 0,
    emdOther = "",
  },
  ref,
) {
  const today = formatReleaseDate();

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
        <h1>{CRM_TEXT.mutualReleaseCancellationAgreement2}</h1>
      </div>

      <div className="oa-pdf-body">
        <p className="oa-pdf-intro">
          {CRM_TEXT.thisMutualReleaseAndCancellationAgreement}
          <strong>{CRM_TEXT.release}</strong>
          {CRM_TEXT.isEnteredIntoAndMadeEffective4}
          <strong>{CRM_TEXT.releaseDate}</strong>
          {CRM_TEXT.byAndBetweenThePartiesSpecified3}{" "}
          <strong>{CRM_TEXT.agreement}</strong>).
        </p>

        <div className="oa-pdf-fields">
          <Field label={CRM_TEXT.sellerNameS} value={sellerName} />
          <Field label={CRM_TEXT.buyerName} value={BUYER_NAME} />
          <Field label={CRM_TEXT.propertyAddress} value={propertyAddress} />
          <Field
            label={CRM_TEXT.agreementDate2}
            value={agreementDate ? formatReleaseDate(agreementDate) : ""}
          />
          <Field label={CRM_TEXT.escrowFileNo2} value={escrowNumber} />
        </div>

        <Section number={1} title={CRM_TEXT.cancellationOfAgreement}>
          <p>{CRM_TEXT.buyerAndSellerMutuallyAgreeThat}</p>
        </Section>

        <Section number={2} title={CRM_TEXT.earnestMoneyDepositEmd3}>
          <p>{CRM_TEXT.thePartiesAgreeTheEmdShall}</p>
          <div className="mr-pdf-checks">
            <CheckOption checked={emdHandling === EMD_NONE}>
              {CRM_TEXT.noEmdWasDepositedWithAny}
            </CheckOption>
            <CheckOption checked={emdHandling === EMD_REFUND}>
              {CRM_TEXT.theEmdOf}{" "}
              <Blank>
                {emdHandling === EMD_REFUND && emdAmount > 0
                  ? fmt(emdAmount)
                  : null}
              </Blank>{" "}
              {CRM_TEXT.shallBeRefunded}{" "}
              <strong>{CRM_TEXT.inFullToBuyer}</strong>.
            </CheckOption>
            <CheckOption checked={emdHandling === EMD_OTHER}>
              {CRM_TEXT.other2}{" "}
              <Blank wide>
                {emdHandling === EMD_OTHER ? emdOther.trim() : null}
              </Blank>
            </CheckOption>
          </div>
          <p>{CRM_TEXT.eachPartyShallSignWithinThree}</p>
        </Section>

        <Section number={3} title={CRM_TEXT.mutualRelease}>
          <p>{CRM_TEXT.eachPartyForItselfAndIts}</p>
        </Section>

        <Section number={4} title={CRM_TEXT.sellerFreeToMarketSellThe}>
          <p>{CRM_TEXT.sellerIsFreeToMarketList}</p>
        </Section>

        <Section number={5} title={CRM_TEXT.assigneesPartnersThirdParties}>
          <p>{CRM_TEXT.buyerRepresentsThatItHasNot}</p>
        </Section>

        <Section number={6} title={CRM_TEXT.recordedDocumentsMarketingAccess}>
          <p>{CRM_TEXT.buyerRepresentsThatItHasNot2}</p>
        </Section>

        <Section number={7} title={CRM_TEXT.mutualIndemnificationHoldHarmless}>
          <p>
            {CRM_TEXT.eachPartyThe}{" "}
            <strong>{CRM_TEXT.indemnifyingParty}</strong>
            {CRM_TEXT.shallIndemnifyDefendAndHoldHarmless}
          </p>
        </Section>

        <Section number={8} title={CRM_TEXT.noBrokerFeesOrCommissions}>
          <p>{CRM_TEXT.eachPartyRepresentsThatNoReal}</p>
        </Section>

        <Section number={9} title={CRM_TEXT.noAdmissionOfLiability}>
          <p>{CRM_TEXT.thisReleaseIsACompromiseAnd}</p>
        </Section>

        <Section number={10} title={CRM_TEXT.authorityVoluntaryAgreement}>
          <p>{CRM_TEXT.eachPersonSigningThisReleaseRepresents}</p>
        </Section>

        <Section number={11} title={CRM_TEXT.generalProvisions}>
          <p>{CRM_TEXT.thisReleaseIsTheEntireAgreement}</p>
        </Section>

        <div className="oa-pdf-warning">{CRM_TEXT.thisIsIntendedToBeA2}</div>

        <div className="oa-pdf-signatures">
          <div className="oa-pdf-sig-box">
            <h3>{CRM_TEXT.seller2}</h3>
            <SigLine label={CRM_TEXT.signature} />
            <SigLine label={CRM_TEXT.printedName} value={sellerName} />
            <SigLine label={CRM_TEXT.date2} value={today} />
          </div>
          <div className="oa-pdf-sig-box">
            <h3>{CRM_TEXT.buyer}</h3>
            <SigLine label={CRM_TEXT.company} value={BUYER_COMPANY} />
            <SigLine
              label={CRM_TEXT.authorizedRepresentative}
              value={BUYER_REP}
            />
            <SigLine label={CRM_TEXT.signature} signature={COMPANY_SIGNATURE} />
            <SigLine label={CRM_TEXT.date2} value={today} />
            <p className="oa-pdf-sig-caption">{BUYER_NAME}</p>
          </div>
        </div>
      </div>

      <div className="oa-pdf-footer mr-pdf-footer">
        <span>{CRM_TEXT.youWinEstatesMutualReleaseCancellation}</span>
        <span>
          {CRM_TEXT.sellerInitials} <span className="mr-pdf-initials" />{" "}
          {CRM_TEXT.buyerInitials}{" "}
          <span className="mr-pdf-initials oa-pdf-sig-script">
            {BUYER_INITIALS}
          </span>
        </span>
      </div>
    </div>,
    document.body,
  );
});

export default MutualReleasePdfTemplate;
