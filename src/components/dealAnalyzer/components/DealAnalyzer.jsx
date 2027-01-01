import { useState } from "react";
import FixAndFlipTab from "./fixAndFlip/FixAndFlipTab";
import SubToTab from "./subTo/SubToTab";
import WholesaleTab from "./wholesale/WholesaleTab";
import MultiFamilyTab from "./multiFamily/MultiFamilyTab";
import NovationTab from "./novation/NovationTab";
import RentalTab from "./rental/RentalTab";
import FindCompsTab from "./findComps/FindCompsTab";
import SellerFinanceTab from "./sellerFinance/SellerFinanceTab";
import { DEAL_ANALYZER_TEXT } from "../../../constants/strings";

const analyzerTabs = [
  {
    id: "find-comps",
    label: DEAL_ANALYZER_TEXT.findComps,
    eyebrow: "Comparable Sales",
    title: DEAL_ANALYZER_TEXT.findPropertyComps,
    description: DEAL_ANALYZER_TEXT.searchForComparableSoldPropertiesAnd,
    prompts: [
      DEAL_ANALYZER_TEXT.useSoldCompsWithin05,
      DEAL_ANALYZER_TEXT.matchBedBathCountAndSimilar,
      DEAL_ANALYZER_TEXT.adjustForConditionLotSizeAnd,
    ],
  },
  {
    id: "wholesale",
    label: DEAL_ANALYZER_TEXT.wholesale,
    eyebrow: "Wholesale Analysis",
    title: DEAL_ANALYZER_TEXT.maoCalculator,
    description: DEAL_ANALYZER_TEXT.calculateTheMaximumAllowableOfferBased,
    prompts: [
      DEAL_ANALYZER_TEXT.confirmArvWithRecentSoldComps,
      DEAL_ANALYZER_TEXT.verifyRehabScopeAndCostEstimates,
      DEAL_ANALYZER_TEXT.alignWholesaleFeeWithYourBuyers,
    ],
  },
  {
    id: "rental",
    label: DEAL_ANALYZER_TEXT.rental,
    eyebrow: "Rental Analysis",
    title: DEAL_ANALYZER_TEXT.cashFlowReturns,
    description: DEAL_ANALYZER_TEXT.evaluateARentalPropertysMonthlyCash,
    prompts: [
      DEAL_ANALYZER_TEXT.verifyRentEstimateWithLocalMarket,
      DEAL_ANALYZER_TEXT.confirmDscrRateAndConfirmThe,
      DEAL_ANALYZER_TEXT.accountForVacancyMaintenanceAndManagement,
    ],
  },
  {
    id: "fix-flip",
    label: DEAL_ANALYZER_TEXT.fixNFlip,
    eyebrow: "Rehab Analysis",
    title: DEAL_ANALYZER_TEXT.renovationProfitCheck,
    description: DEAL_ANALYZER_TEXT.pressureTestYourAcquisitionConstructionAnd,
    prompts: [
      DEAL_ANALYZER_TEXT.arvSupportFromNearbySoldComps,
      DEAL_ANALYZER_TEXT.rehabScopeTimelineAndContingencyBudget,
      DEAL_ANALYZER_TEXT.holdingCostsClosingCostsAndTarget,
    ],
  },
  {
    id: "subto",
    label: DEAL_ANALYZER_TEXT.subTo,
    eyebrow: "Creative Finance",
    title: DEAL_ANALYZER_TEXT.subjectToDealReview,
    description: DEAL_ANALYZER_TEXT.breakDownTakeoverTermsSellerPain,
    prompts: [
      DEAL_ANALYZER_TEXT.existingLoanBalanceInterestRateAnd,
      DEAL_ANALYZER_TEXT.sellerCashNeededAtClosingAnd,
      DEAL_ANALYZER_TEXT.exitPathHoldWrapOrNovation,
    ],
  },

  {
    id: "multi-family",
    label: DEAL_ANALYZER_TEXT.multiFamily,
    eyebrow: "Multi-Family Analysis",
    title: DEAL_ANALYZER_TEXT.rentalIncomeReturns,
    description: DEAL_ANALYZER_TEXT.analyzeNoiCapRateCashFlow,
    prompts: [
      DEAL_ANALYZER_TEXT.confirmRentsWithLocalCompsAnd,
      DEAL_ANALYZER_TEXT.accountForVacancyManagementAndMaintenance,
      DEAL_ANALYZER_TEXT.stressTestCashFlowAtHigher,
    ],
  },
  {
    id: "novation",
    label: DEAL_ANALYZER_TEXT.novation,
    eyebrow: "Novation Analysis",
    title: DEAL_ANALYZER_TEXT.listPriceProfitCheck,
    description: DEAL_ANALYZER_TEXT.analyzeTheSpreadBetweenYourContract,
    prompts: [
      DEAL_ANALYZER_TEXT.confirmListPriceWithRecentSold,
      DEAL_ANALYZER_TEXT.verifyAgentCommissionAndClosingCost,
      DEAL_ANALYZER_TEXT.accountForHoldingPeriodAndMonthly,
    ],
  },
  {
    id: "seller-finance",
    label: DEAL_ANALYZER_TEXT.sellerFinance,
    eyebrow: "Creative Finance",
    title: DEAL_ANALYZER_TEXT.sellerFinancedNoteReview,
    description: DEAL_ANALYZER_TEXT.combineAnyAdditionalLendersWithA,
    prompts: [
      DEAL_ANALYZER_TEXT.confirmThePercentageOfPurchasePrice,
      DEAL_ANALYZER_TEXT.verifyTheNotesInterestRateAnd,
      DEAL_ANALYZER_TEXT.planAheadForTheBalloonPayment,
    ],
  },
];

function DealAnalyzer() {
  const [activeTab, setActiveTab] = useState("find-comps");
  const currentTab =
    analyzerTabs.find((tab) => tab.id === activeTab) || analyzerTabs[0];

  return (
    <>
      <section
        className="panel deal-analyzer-panel"
        data-reveal="left"
        style={{ "--reveal-delay": "80ms" }}
      >
        <div
          className="deal-analyzer-tabs"
          role="tablist"
          aria-label={DEAL_ANALYZER_TEXT.dealTypes}
        >
          {analyzerTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              className={`deal-analyzer-tab ${activeTab === tab.id ? "active" : ""}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="deal-analyzer-content">
          {activeTab === "wholesale" && <WholesaleTab tab={currentTab} />}
          {activeTab === "subto" && <SubToTab tab={currentTab} />}
          {activeTab === "fix-flip" && <FixAndFlipTab tab={currentTab} />}
          {activeTab === "multi-family" && <MultiFamilyTab tab={currentTab} />}
          {activeTab === "novation" && <NovationTab tab={currentTab} />}
          {activeTab === "rental" && <RentalTab tab={currentTab} />}
          {activeTab === "find-comps" && <FindCompsTab tab={currentTab} />}
          {activeTab === "seller-finance" && (
            <SellerFinanceTab tab={currentTab} />
          )}
        </div>
      </section>
    </>
  );
}

export default DealAnalyzer;
