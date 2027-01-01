import { forwardRef } from "react";
import { createPortal } from "react-dom";
import {
  AgreementHeader,
  COMPANY_SIGNATURE,
  Field,
  Section,
  SigLine,
} from "../../dealAnalyzer/components/sellerFinance/OfferAgreementPdfTemplate";
import {
  BUYER_REP,
  fillPlaceholders,
  greeting,
  loiTerms,
  longDate,
} from "./loiLetter";
import "./LoiPdfTemplate.css";
import { ON_MARKET_DEALS_TEXT } from "../../../constants/strings";

const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

// The letter of intent, in the same style as the purchase agreement and the
// other contracts (see OfferAgreementPdfTemplate): rendered off-screen and
// captured by renderElementToPdfAssets. The buyer's line is signed, as on
// the contracts, only when the signer is the company's representative. The
// seller signs and dates it by hand.
const LoiPdfTemplate = forwardRef(function LoiPdfTemplate({ form }, ref) {
  const terms = loiTerms(form);
  const buyer = terms.find(([label]) => label === "Buyer")?.[1];
  const date = longDate(form.date);
  return createPortal(
    <div className="oa-pdf-container oa-pdf-container--light-header" ref={ref}>
      <AgreementHeader />

      <div className="oa-pdf-title-bar">
        <h1>{ON_MARKET_DEALS_TEXT.letterOfIntentToPurchase}</h1>
      </div>

      <div className="oa-pdf-body">
        <div className="oa-pdf-fields">
          <Field label={ON_MARKET_DEALS_TEXT.date} value={date} />
          <Field label={ON_MARKET_DEALS_TEXT.buyerName} value={buyer} />
          <Field
            label={ON_MARKET_DEALS_TEXT.sellerNameS}
            value={form.sellerName.trim()}
          />
          <Field
            label={ON_MARKET_DEALS_TEXT.propertyAddress2}
            value={form.address.trim()}
          />
          {form.description.trim() && (
            <Field
              label={ON_MARKET_DEALS_TEXT.property}
              value={form.description.trim()}
            />
          )}
        </div>

        <p className="oa-pdf-intro">{greeting(form)}</p>
        <p className="oa-pdf-intro loi-pdf-text">
          {fillPlaceholders(form.intro, form)}
        </p>

        <Section number={1} title={ON_MARKET_DEALS_TEXT.proposedTerms}>
          <div className="oa-pdf-fields loi-pdf-terms">
            {terms
              .filter(([label]) => label !== "Buyer")
              .map(([label, value], i) => (
                <Field key={i} label={`${label}:`} value={value} />
              ))}
          </div>
        </Section>

        <Section number={2} title={ON_MARKET_DEALS_TEXT.acceptanceNextSteps}>
          <p className="loi-pdf-text">
            {fillPlaceholders(form.closingText, form)}
          </p>
        </Section>

        <div className="oa-pdf-signatures loi-pdf-signatures">
          <div className="oa-pdf-sig-box">
            <h3>{ON_MARKET_DEALS_TEXT.seller2}</h3>
            <SigLine
              label={ON_MARKET_DEALS_TEXT.printedName}
              value={form.sellerName.trim()}
            />
            <SigLine label={ON_MARKET_DEALS_TEXT.titleCapacity} />
            <SigLine label={ON_MARKET_DEALS_TEXT.signature} />
            <SigLine label={ON_MARKET_DEALS_TEXT.date2} />
          </div>
          <div className="oa-pdf-sig-box">
            <h3>{ON_MARKET_DEALS_TEXT.buyer}</h3>
            <SigLine label={ON_MARKET_DEALS_TEXT.company} value={buyer} />
            <SigLine
              label={ON_MARKET_DEALS_TEXT.authorizedRepresentative}
              value={[form.signerName.trim(), form.signerTitle.trim()]
                .filter(Boolean)
                .join(", ")}
            />
            <SigLine
              label={ON_MARKET_DEALS_TEXT.signature}
              signature={
                same(form.signerName, BUYER_REP) ? COMPANY_SIGNATURE : undefined
              }
            />
            <SigLine label={ON_MARKET_DEALS_TEXT.date2} value={date} />
          </div>
        </div>
      </div>

      <div className="oa-pdf-footer">
        {ON_MARKET_DEALS_TEXT.youWinEstatesLetterOfIntent}
      </div>
    </div>,
    document.body,
  );
});

export default LoiPdfTemplate;
