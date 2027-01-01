import { forwardRef } from "react";
import { fmt } from "../fixAndFlip/fixAndFlipConfig";
import DealPdfLayout, {
  PdfRow,
  PdfSectionTitle,
} from "../pdfExport/DealPdfLayout";
import WholesalePieChartPdf from "./WholesalePieChartPdf";
import { DEAL_ANALYZER_TEXT } from "../../../../constants/strings";

const WholesalePdfTemplate = forwardRef(function WholesalePdfTemplate(
  { result },
  ref,
) {
  if (!result) return null;

  return (
    <DealPdfLayout
      ref={ref}
      tagline="Wholesale Deal Summary"
      verdictLabel={DEAL_ANALYZER_TEXT.maximumAllowableOfferMao}
      verdictValue={fmt(result.mao)}
      verdictPositive={result.mao > 0}
    >
      {result.propertyAddress && (
        <>
          <PdfSectionTitle>{DEAL_ANALYZER_TEXT.property}</PdfSectionTitle>
          <PdfRow
            label={DEAL_ANALYZER_TEXT.propertyAddress}
            value={result.propertyAddress}
          />
        </>
      )}

      <PdfSectionTitle>{DEAL_ANALYZER_TEXT.breakdown}</PdfSectionTitle>
      <PdfRow
        label={DEAL_ANALYZER_TEXT.arv}
        value={fmt(result.arv)}
        tone="positive"
      />
      <PdfRow
        label={DEAL_ANALYZER_TEXT.rehabCost}
        value={fmt(result.baseRehab)}
        tone="negative"
      />
      {result.additionalRehab > 0 && (
        <PdfRow
          label={DEAL_ANALYZER_TEXT.additionalRehab}
          value={fmt(result.additionalRehab)}
          tone="negative"
        />
      )}
      <PdfRow
        label={DEAL_ANALYZER_TEXT.totalRehab}
        value={fmt(result.rehab)}
        tone="negative"
      />
      <PdfRow
        label={DEAL_ANALYZER_TEXT.assignmentFee}
        value={fmt(result.wholesaleFee)}
        tone="positive"
      />
      <PdfRow
        label={DEAL_ANALYZER_TEXT.buyersProfit4}
        value={`${result.buyersProfitPct}%`}
      />
      <PdfRow
        label={DEAL_ANALYZER_TEXT.assignDealMaoAssignmentFee}
        value={fmt(result.assignDeal)}
        bold
        tone="positive"
      />

      <PdfSectionTitle>{DEAL_ANALYZER_TEXT.arvAllocation}</PdfSectionTitle>
      <WholesalePieChartPdf summary={result} />

      <p className="mm-pdf-formula">
        {DEAL_ANALYZER_TEXT.maoArv1BuyersProfitTotal}
        <br />
        {fmt(result.arv)} × (1 − {result.buyersProfitPct}%) −{" "}
        {fmt(result.rehab)} − {fmt(result.wholesaleFee)} = {fmt(result.mao)}
      </p>
    </DealPdfLayout>
  );
});

export default WholesalePdfTemplate;
