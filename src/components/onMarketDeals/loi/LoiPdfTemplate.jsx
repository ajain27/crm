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
        <h1>LETTER OF INTENT TO PURCHASE</h1>
      </div>

      <div className="oa-pdf-body">
        <div className="oa-pdf-fields">
          <Field label="Date:" value={date} />
          <Field label="Buyer Name:" value={buyer} />
          <Field label="Seller Name(s):" value={form.sellerName.trim()} />
          <Field label="Property Address:" value={form.address.trim()} />
          {form.description.trim() && (
            <Field label="Property:" value={form.description.trim()} />
          )}
        </div>

        <p className="oa-pdf-intro">{greeting(form)}</p>
        <p className="oa-pdf-intro loi-pdf-text">
          {fillPlaceholders(form.intro, form)}
        </p>

        <Section number={1} title="PROPOSED TERMS">
          <div className="oa-pdf-fields loi-pdf-terms">
            {terms
              .filter(([label]) => label !== "Buyer")
              .map(([label, value], i) => (
                <Field key={i} label={`${label}:`} value={value} />
              ))}
          </div>
        </Section>

        <Section number={2} title="ACCEPTANCE & NEXT STEPS">
          <p className="loi-pdf-text">
            {fillPlaceholders(form.closingText, form)}
          </p>
        </Section>

        <div className="oa-pdf-signatures loi-pdf-signatures">
          <div className="oa-pdf-sig-box">
            <h3>SELLER</h3>
            <SigLine label="Printed Name" value={form.sellerName.trim()} />
            <SigLine label="Title / Capacity" />
            <SigLine label="Signature" />
            <SigLine label="Date" />
          </div>
          <div className="oa-pdf-sig-box">
            <h3>BUYER</h3>
            <SigLine label="Company" value={buyer} />
            <SigLine
              label="Authorized Representative"
              value={[form.signerName.trim(), form.signerTitle.trim()]
                .filter(Boolean)
                .join(", ")}
            />
            <SigLine
              label="Signature"
              signature={
                same(form.signerName, BUYER_REP) ? COMPANY_SIGNATURE : undefined
              }
            />
            <SigLine label="Date" value={date} />
          </div>
        </div>
      </div>

      <div className="oa-pdf-footer">YOU WIN ESTATES — LETTER OF INTENT</div>
    </div>,
    document.body,
  );
});

export default LoiPdfTemplate;
