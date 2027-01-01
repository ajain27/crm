import { useEffect, useState } from "react";
import {
  ArrowRight,
  BarChart3,
  Briefcase,
  Building2,
  Calculator,
  CheckCircle2,
  Crosshair,
  FileSearch,
  Home,
  KeyRound,
  Landmark,
  LogIn,
  MessageSquare,
  Moon,
  Phone,
  Receipt,
  Send,
  ShieldCheck,
  Sparkles,
  Store,
  Sun,
  TrendingUp,
  Users,
  X,
  Zap,
} from "lucide-react";
import "./HomePage.css";
import { HOME_TEXT } from "../../constants/strings";

const LEGAL_DOCS = {
  terms: {
    title: HOME_TEXT.termsOfService,
    updated: "December 2026",
    sections: [
      {
        heading: HOME_TEXT.n1AcceptanceOfTerms,
        body: HOME_TEXT.byAccessingOrUsingYouWin,
      },
      {
        heading: HOME_TEXT.n2PlatformUseAccounts,
        body: HOME_TEXT.accessToCrmWorkspacesRequiresAn,
      },
      {
        heading: HOME_TEXT.n3RealEstateFinancialDisclaimer,
        body: HOME_TEXT.youWinEstatesProvidesSoftwareTools,
      },
      {
        heading: HOME_TEXT.n4PreviewData,
        body: HOME_TEXT.figuresAddressesPhoneNumbersAndAnalytics,
      },
    ],
  },
  privacy: {
    title: HOME_TEXT.privacyPolicy,
    updated: "December 2026",
    sections: [
      {
        heading: HOME_TEXT.n1InformationWeCollect,
        body: HOME_TEXT.weCollectAccountInformationYouProvide,
      },
      {
        heading: HOME_TEXT.n2HowWeUseInformation,
        body: HOME_TEXT.informationIsUsedStrictlyToOperate,
      },
      {
        heading: HOME_TEXT.n3DataProtectionAccess,
        body: HOME_TEXT.workspacesAreProtectedWithAuthenticationControls,
      },
      {
        heading: HOME_TEXT.n4Contact,
        body: HOME_TEXT.forPrivacyInquiriesOrDataRemoval,
      },
    ],
  },
  compliance: {
    title: HOME_TEXT.tcpaDncCompliance,
    updated: "December 2026",
    sections: [
      {
        heading: HOME_TEXT.n1CallingHoursConsent,
        body: HOME_TEXT.usersOfTheIntegratedPowerDialer,
      },
      {
        heading: HOME_TEXT.n2BuiltInSafeguards,
        body: HOME_TEXT.thePlatformEnforcesAutomatedCallingWindow,
      },
      {
        heading: HOME_TEXT.n3PublicRecordsData,
        body: HOME_TEXT.offMarketPropertyRecordsAreSourced,
      },
    ],
  },
  cookies: {
    title: HOME_TEXT.cookieStorageNotice,
    updated: "December 2026",
    sections: [
      {
        heading: HOME_TEXT.essentialStorageOnly,
        body: HOME_TEXT.youWinEstatesUsesEssentialBrowser,
      },
    ],
  },
};

function BrandMark() {
  return (
    <span className="hp-brand-mark" aria-hidden="true">
      <svg viewBox="0 0 56 42" width="40" height="30" fill="none">
        <defs>
          <linearGradient
            id="yweRoof"
            x1="6"
            y1="14"
            x2="50"
            y2="4"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="var(--blue)" />
            <stop offset="50%" stopColor="var(--purple)" />
            <stop offset="100%" stopColor="var(--green)" />
          </linearGradient>
          <linearGradient
            id="yweText"
            x1="8"
            y1="20"
            x2="48"
            y2="34"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="var(--blue)" />
            <stop offset="55%" stopColor="var(--purple)" />
            <stop offset="100%" stopColor="var(--green)" />
          </linearGradient>
        </defs>
        <path
          d="M6 15L28 4.5L50 15"
          stroke="url(#yweRoof)"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect
          x="24.5"
          y="10.5"
          width="3"
          height="3"
          rx="0.7"
          fill="var(--orange)"
        />
        <rect
          x="28.5"
          y="10.5"
          width="3"
          height="3"
          rx="0.7"
          fill="var(--green)"
        />
        <text
          x="28"
          y="33"
          textAnchor="middle"
          fill="url(#yweText)"
          fontSize="17"
          fontWeight="800"
          letterSpacing="1.2"
          fontFamily="Hanken Grotesk, system-ui, sans-serif"
        >
          {HOME_TEXT.ywe}
        </text>
      </svg>
    </span>
  );
}

// All numbers, addresses, names, phones, and metrics below are 100% fictional
// demo data used solely to preview what the You Win Estates CRM can do.

const SHOWCASE_TABS = [
  { id: "dashboard", label: HOME_TEXT.dashboard, icon: Home },
  { id: "public-records", label: HOME_TEXT.publicRecords, icon: FileSearch },
  { id: "dialer", label: HOME_TEXT.powerDialer, icon: Phone },
  { id: "sms-chat", label: HOME_TEXT.smsChat, icon: MessageSquare },
  { id: "analyzer", label: HOME_TEXT.dealAnalyzer, icon: BarChart3 },
  { id: "hedge-funds", label: HOME_TEXT.hedgeFunds, icon: Briefcase },
];

const FAKE_DEALS = [
  {
    address: "4812 Maple Ridge Dr, Austin, TX",
    type: "Single Family",
    offer: "$218,000",
    fee: "$26,500",
    status: "Under Contract",
    tone: "green",
  },
  {
    address: "7209 Oak Hollow Ln, Detroit, MI",
    type: "Duplex",
    offer: "$94,500",
    fee: "$18,200",
    status: "Assigned",
    tone: "blue",
  },
  {
    address: "1134 Peachtree Ct, Atlanta, GA",
    type: "Single Family",
    offer: "$245,000",
    fee: "$31,000",
    status: "Negotiating",
    tone: "orange",
  },
  {
    address: "2840 Cedar Crest Ave, Columbus, OH",
    type: "Land (1.8 ac)",
    offer: "$68,000",
    fee: "$14,800",
    status: "Offer Sent",
    tone: "purple",
  },
];

const FAKE_RECORDS = [
  {
    address: "914 Birchwood Ave, Detroit, MI 48219",
    owner: HOME_TEXT.marcusTHolloway,
    distress: "Tax Delinquent",
    tone: "red",
    due: "$7,420",
    phones: 3,
    traced: true,
  },
  {
    address: "3308 Magnolia Rd, Atlanta, GA 30318",
    owner: HOME_TEXT.sandraKBenson,
    distress: "Probate",
    tone: "purple",
    due: "$11,850",
    phones: 2,
    traced: true,
  },
  {
    address: "602 Pinecrest Blvd, Seattle, WA 98108",
    owner: HOME_TEXT.davidRWhitaker,
    distress: "Vacant",
    tone: "orange",
    due: "—",
    phones: 4,
    traced: true,
  },
  {
    address: "1521 Elm Terrace, Columbus, OH 43211",
    owner: "Unknown Owner",
    distress: "Distressed",
    tone: "blue",
    due: "$4,190",
    phones: 0,
    traced: false,
  },
];

const FAKE_FUNDS = [
  {
    name: HOME_TEXT.summitResidentialFund,
    states: ["MI", "OH", "GA"],
    assets: ["Single Family", "Build-to-Rent"],
    phone: "(555) 014-8820",
    ticket: "$120K – $450K",
  },
  {
    name: HOME_TEXT.peachtreeCapitalPartners,
    states: ["GA"],
    assets: ["Multifamily", "Land"],
    phone: "(555) 019-3341",
    ticket: "$500K – $4M",
  },
  {
    name: HOME_TEXT.pacificCrestLandEquity,
    states: ["WA"],
    assets: ["Land", "Single Family"],
    phone: "(555) 017-6205",
    ticket: "$250K – $2.5M",
  },
  {
    name: HOME_TEXT.heartlandIncomeReit,
    states: ["OH", "MI"],
    assets: ["Single Family", "Multifamily"],
    phone: "(555) 012-7749",
    ticket: "$85K – $350K",
  },
];

const FEATURES = [
  {
    icon: Crosshair,
    title: HOME_TEXT.multiChannelLeadsHub,
    text: HOME_TEXT.manageResidentialCommercialPpcPplCold,
    tone: "blue",
  },
  {
    icon: FileSearch,
    title: HOME_TEXT.automatedPublicRecords,
    text: HOME_TEXT.weeklyPullsForTaxDelinquentProbate,
    tone: "green",
  },
  {
    icon: Phone,
    title: HOME_TEXT.powerDialerTwoWaySms,
    text: HOME_TEXT.callQueuesOrChatLiveWith,
    tone: "purple",
  },
  {
    icon: BarChart3,
    title: HOME_TEXT.dealAnalyzerAiComps,
    text: HOME_TEXT.runWholesaleMaoFlipRentalSub,
    tone: "orange",
  },
  {
    icon: Briefcase,
    title: HOME_TEXT.hedgeFundsBuyersList,
    text: HOME_TEXT.pitchSingleFamilyMultifamilyAndLand,
    tone: "blue",
  },
  {
    icon: Store,
    title: HOME_TEXT.onMarketDealsFinder,
    text: HOME_TEXT.spotInvestorFriendlyListingsMentioningAs,
    tone: "red",
  },
  {
    icon: Landmark,
    title: HOME_TEXT.pmlDealsTracking,
    text: HOME_TEXT.trackPrivateMoneyLendersLoanTerms,
    tone: "purple",
  },
  {
    icon: Building2,
    title: HOME_TEXT.titleCompaniesDirectory,
    text: HOME_TEXT.keepInvestorFriendlyTitleClosingContacts,
    tone: "green",
  },
  {
    icon: KeyRound,
    title: HOME_TEXT.rentalManagement,
    text: HOME_TEXT.monitorTenantsLeasesMonthlyRentMortgages,
    tone: "orange",
  },
  {
    icon: Receipt,
    title: HOME_TEXT.invoiceContractTools,
    text: HOME_TEXT.generateBrandedInvoicesLoisJvAgreements,
    tone: "blue",
  },
  {
    icon: Calculator,
    title: HOME_TEXT.mortgageCalculator,
    text: HOME_TEXT.quicklyEstimatePrincipalInterestTaxesInsurance,
    tone: "green",
  },
  {
    icon: Users,
    title: HOME_TEXT.teamAccessControl,
    text: HOME_TEXT.builtInAccountRolesIdleAuto,
    tone: "purple",
  },
];

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: HOME_TEXT.pullOffMarketData,
    desc: HOME_TEXT.automaticallyPullWeeklyTaxDelinquentProbate,
  },
  {
    step: "02",
    title: HOME_TEXT.autoSkipTrace,
    desc: HOME_TEXT.lookUpOwnerNamesAndUp,
  },
  {
    step: "03",
    title: HOME_TEXT.powerDialAnalyze,
    desc: HOME_TEXT.callQueuesStraightFromYourBrowser,
  },
  {
    step: "04",
    title: HOME_TEXT.assignCloseFast,
    desc: HOME_TEXT.sendContractsToVettedCashBuyers,
  },
];

function DashboardPreview() {
  const bars = [38, 52, 46, 71, 64, 88, 76, 94];
  return (
    <div className="hp-mock-body">
      <div className="hp-mock-kpis">
        <div className="hp-kpi hp-kpi--blue">
          <span>{HOME_TEXT.demoRevenueYtd}</span>
          <strong>$482,500</strong>
          <small>{HOME_TEXT.n248VsLastQuarter}</small>
        </div>
        <div className="hp-kpi hp-kpi--green">
          <span>{HOME_TEXT.activeDeals}</span>
          <strong>18</strong>
          <small>{HOME_TEXT.n6UnderContract}</small>
        </div>
        <div className="hp-kpi hp-kpi--purple">
          <span>{HOME_TEXT.avgAssignmentFee}</span>
          <strong>$26,805</strong>
          <small>{HOME_TEXT.demoAverage}</small>
        </div>
        <div className="hp-kpi hp-kpi--orange">
          <span>{HOME_TEXT.closeRate}</span>
          <strong>94%</strong>
          <small>{HOME_TEXT.simulatedMetric}</small>
        </div>
      </div>

      <div className="hp-mock-split">
        <div className="hp-mock-card hp-mock-table-wrap">
          <div className="hp-mock-card-head">
            <span>{HOME_TEXT.recentDealsPipeline}</span>
            <span className="hp-pill hp-pill--muted">
              {HOME_TEXT.sampleData}
            </span>
          </div>
          <div className="hp-mock-table">
            <div className="hp-mock-tr hp-mock-th">
              <span>{HOME_TEXT.property}</span>
              <span>{HOME_TEXT.type}</span>
              <span>{HOME_TEXT.offer}</span>
              <span>{HOME_TEXT.estFee}</span>
              <span>{HOME_TEXT.status}</span>
            </div>
            {FAKE_DEALS.map((d) => (
              <div className="hp-mock-tr" key={d.address}>
                <span className="hp-mock-strong">{d.address}</span>
                <span>{d.type}</span>
                <span>{d.offer}</span>
                <span className="hp-mock-fee">{d.fee}</span>
                <span>
                  <span className={`hp-pill hp-pill--${d.tone}`}>
                    {d.status}
                  </span>
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="hp-mock-card hp-mock-chart">
          <div className="hp-mock-card-head">
            <span>{HOME_TEXT.monthlyFeeVolume}</span>
            <TrendingUp size={15} className="hp-icon-green" />
          </div>
          <div className="hp-bars">
            {bars.map((h, i) => (
              <div key={i} className="hp-bar-col">
                <div
                  className="hp-bar"
                  style={{ height: `${h}%`, animationDelay: `${i * 70}ms` }}
                />
                <span>
                  {["May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][i]}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function PublicRecordsPreview() {
  return (
    <div className="hp-mock-body">
      <div className="hp-mock-toolbar">
        <div className="hp-state-chips">
          <span className="hp-state-chip is-active">
            {HOME_TEXT.michigan142}
          </span>
          <span className="hp-state-chip">{HOME_TEXT.georgia98}</span>
          <span className="hp-state-chip">{HOME_TEXT.ohio116}</span>
          <span className="hp-state-chip">{HOME_TEXT.oklahoma64}</span>
          <span className="hp-state-chip">{HOME_TEXT.washington131}</span>
        </div>
        <span className="hp-pill hp-pill--green">
          <Sparkles size={12} /> {HOME_TEXT.autoSkipTraceActive}
        </span>
      </div>

      <div className="hp-mock-card hp-mock-table-wrap">
        <div className="hp-mock-table">
          <div className="hp-mock-tr hp-mock-th">
            <span>{HOME_TEXT.property}</span>
            <span>{HOME_TEXT.owner}</span>
            <span>{HOME_TEXT.distress}</span>
            <span>{HOME_TEXT.due}</span>
            <span>{HOME_TEXT.skipTrace}</span>
          </div>
          {FAKE_RECORDS.map((r) => (
            <div className="hp-mock-tr" key={r.address}>
              <span className="hp-mock-strong">{r.address}</span>
              <span>{r.owner}</span>
              <span>
                <span className={`hp-pill hp-pill--${r.tone}`}>
                  {r.distress}
                </span>
              </span>
              <span>{r.due}</span>
              <span>
                <span
                  className={`hp-pill hp-pill--${r.traced ? "green" : "muted"}`}
                >
                  {r.traced
                    ? HOME_TEXT.phonesFound(r.phones)
                    : HOME_TEXT.pending}
                </span>
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="hp-progress-strip">
        <div className="hp-progress-head">
          <span>{HOME_TEXT.demoBatchSkipTrace}</span>
          <span>{HOME_TEXT.n1824Traced75}</span>
        </div>
        <div className="hp-progress-track">
          <div className="hp-progress-fill" style={{ width: "75%" }} />
        </div>
      </div>
    </div>
  );
}

function DialerPreview() {
  return (
    <div className="hp-mock-body hp-dialer-grid">
      <div className="hp-mock-card hp-dialer-active">
        <div className="hp-mock-card-head">
          <span className="hp-pill hp-pill--green">
            <span className="hp-live-dot" /> {HOME_TEXT.liveDemoCall}
          </span>
          <span className="hp-mono">02:14</span>
        </div>
        <h4>{HOME_TEXT.marcusTHolloway}</h4>
        <p className="hp-muted">{HOME_TEXT.n914BirchwoodAveDetroitMi48219}</p>
        <div className="hp-wave" aria-hidden="true">
          {Array.from({ length: 18 }).map((_, i) => (
            <span key={i} style={{ animationDelay: `${i * 80}ms` }} />
          ))}
        </div>
        <div className="hp-dialer-nums">
          <span className="hp-pill hp-pill--blue">
            {HOME_TEXT.n5550148821Calling}
          </span>
          <span className="hp-pill hp-pill--muted">
            {HOME_TEXT.n5550148822Next}
          </span>
          <span className="hp-pill hp-pill--muted">
            {HOME_TEXT.n5550148823Queued}
          </span>
        </div>
        <div className="hp-dialer-outcomes">
          <span className="hp-outcome hp-outcome--green">
            {HOME_TEXT.interested}
          </span>
          <span className="hp-outcome">{HOME_TEXT.voicemail}</span>
          <span className="hp-outcome">{HOME_TEXT.followUp}</span>
          <span className="hp-outcome hp-outcome--red">{HOME_TEXT.wrong}</span>
        </div>
      </div>

      <div className="hp-mock-card">
        <div className="hp-mock-card-head">
          <span>{HOME_TEXT.upNextInQueue}</span>
          <span className="hp-pill hp-pill--blue">{HOME_TEXT.n27Leads}</span>
        </div>
        <div className="hp-queue-list">
          {[
            [HOME_TEXT.sandraKBenson, "Atlanta, GA", "(555) 019-3402"],
            [HOME_TEXT.davidRWhitaker, "Seattle, WA", "(555) 017-9910"],
            [HOME_TEXT.aliciaMTorres, "Columbus, OH", "(555) 013-4428"],
            [HOME_TEXT.kevinPBrooks, "Detroit, MI", "(555) 016-2075"],
          ].map(([name, loc, ph]) => (
            <div className="hp-queue-item" key={name}>
              <div>
                <strong>{name}</strong>
                <span>{loc}</span>
              </div>
              <span className="hp-mono">{ph}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function SmsChatPreview() {
  return (
    <div className="hp-mock-body hp-dialer-grid">
      <div className="hp-mock-card hp-sms-card">
        <div className="hp-mock-card-head">
          <span className="hp-pill hp-pill--blue">
            <MessageSquare size={12} /> {HOME_TEXT.twoWaySmsDemoThread}
          </span>
          <span className="hp-mono">(555) 010-2000</span>
        </div>
        <div className="hp-sms-thread">
          <div className="hp-sms-bubble hp-sms-bubble--out">
            {HOME_TEXT.hiMarcusReachingOutAbout914}
            <span>{HOME_TEXT.n942AmSent}</span>
          </div>
          <div className="hp-sms-bubble hp-sms-bubble--in">
            {HOME_TEXT.heyYesTheOwnerIsFlexible}
            <span>{HOME_TEXT.n945Am}</span>
          </div>
          <div className="hp-sms-bubble hp-sms-bubble--out">
            {HOME_TEXT.greatIWillReviewCompsAnd}
            <span>{HOME_TEXT.n946AmSent}</span>
          </div>
        </div>
        <div className="hp-sms-composer">
          <span>{HOME_TEXT.typeAMessageEnterToSend}</span>
          <span className="hp-sms-send-pill">
            <Send size={12} /> {HOME_TEXT.send}
          </span>
        </div>
      </div>

      <div className="hp-mock-card hp-sms-toast-card">
        <div className="hp-mock-card-head">
          <span className="hp-pill hp-pill--green">
            <span className="hp-live-dot" /> {HOME_TEXT.liveReplyNotification}
          </span>
        </div>
        <p className="hp-muted">{HOME_TEXT.whenASellerOrAgentTexts}</p>
        <div className="hp-sms-demo-toast">
          <div className="hp-sms-demo-toast-head">
            <strong>{HOME_TEXT.newSmsSandraKBenson}</strong>
            <span>(555) 019-3402</span>
          </div>
          <p>{HOME_TEXT.canWeMoveOurCallTo}</p>
          <div className="hp-sms-demo-toast-input">
            {HOME_TEXT.soundsGoodTalkAt3Pm}
          </div>
          <div className="hp-sms-demo-toast-actions">
            <span className="hp-outcome">{HOME_TEXT.takeMeToTheLead}</span>
            <span className="hp-pill hp-pill--blue">{HOME_TEXT.sendReply}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function AnalyzerPreview() {
  const rows = [
    [HOME_TEXT.estimatedArvAiComps, "$345,000", 100, "blue"],
    ["70% Rule Baseline", "$241,500", 70, "purple"],
    [HOME_TEXT.estimatedRehabBudget, "$42,000", 24, "orange"],
    [HOME_TEXT.maxAllowableOfferMao, "$177,500", 52, "green"],
    [HOME_TEXT.targetWholesaleFee, "$22,000", 18, "green"],
  ];
  return (
    <div className="hp-mock-body hp-analyzer-grid">
      <div className="hp-mock-card">
        <div className="hp-mock-card-head">
          <span>{HOME_TEXT.n4812MapleRidgeDrAustinTx}</span>
          <span className="hp-pill hp-pill--green">{HOME_TEXT.strongDeal}</span>
        </div>
        <div className="hp-metric-bars">
          {rows.map(([label, val, pct, tone]) => (
            <div className="hp-metric-row" key={label}>
              <div className="hp-metric-top">
                <span>{label}</span>
                <strong>{val}</strong>
              </div>
              <div className="hp-progress-track">
                <div
                  className={`hp-progress-fill hp-fill--${tone}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="hp-mock-card hp-ai-box">
        <div className="hp-mock-card-head">
          <span className="hp-pill hp-pill--purple">
            <Sparkles size={12} /> {HOME_TEXT.aiVerdictDemo}
          </span>
        </div>
        <p className="hp-ai-text">
          {HOME_TEXT.basedOn5SimulatedComparableSales} <strong>$345,000</strong>
          {HOME_TEXT.lockingUpUnder} <strong>$177,500</strong>{" "}
          {HOME_TEXT.leavesComfortableRoomForRepairsAnd}{" "}
          <strong>$22,000+</strong> {HOME_TEXT.assignmentFee}
        </p>
        <div className="hp-ai-tags">
          <span className="hp-pill hp-pill--green">
            {HOME_TEXT.cashBuyerFriendly}
          </span>
          <span className="hp-pill hp-pill--blue">
            {HOME_TEXT.wholesaleFlip}
          </span>
          <span className="hp-pill hp-pill--orange">
            {HOME_TEXT.est90DayRehab}
          </span>
        </div>
      </div>
    </div>
  );
}

function HedgeFundsPreview() {
  return (
    <div className="hp-mock-body">
      <div className="hp-funds-grid">
        {FAKE_FUNDS.map((f) => (
          <div className="hp-fund-card" key={f.name}>
            <div className="hp-fund-head">
              <strong>{f.name}</strong>
              <span className="hp-pill hp-pill--blue">
                {f.states.join(" · ")}
              </span>
            </div>
            <div className="hp-fund-assets">
              {f.assets.map((a) => (
                <span key={a} className="hp-pill hp-pill--green">
                  {a}
                </span>
              ))}
            </div>
            <div className="hp-fund-meta">
              <span>
                {HOME_TEXT.buyBox} {f.ticket}
              </span>
              <span className="hp-mono">{f.phone}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// `signedIn`: the login buttons go to the dashboard instead (`onOpenLogin`
// does either).
export default function HomePage({
  theme,
  onToggleTheme,
  onOpenLogin,
  signedIn = false,
}) {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [legalKey, setLegalKey] = useState(null);

  useEffect(() => {
    if (!legalKey) return;
    const onKey = (e) => {
      if (e.key === "Escape") setLegalKey(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [legalKey]);

  useEffect(() => {
    const items = document.querySelectorAll("[data-hp-reveal]");
    if (!items.length || typeof IntersectionObserver === "undefined") {
      items.forEach((el) => el.classList.add("is-visible"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 },
    );
    items.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <div className="hp-root">
      {/* Ambient theme-aware background orbs */}
      <div className="hp-bg-orbs" aria-hidden="true">
        <span className="hp-orb hp-orb--1" />
        <span className="hp-orb hp-orb--2" />
        <span className="hp-orb hp-orb--3" />
      </div>

      {/* ── Sticky Navigation ── */}
      <header className="hp-nav">
        <div className="hp-container hp-nav-inner">
          <a href="#top" className="hp-brand">
            <BrandMark />
            <div className="hp-brand-text">
              <strong>{HOME_TEXT.youWinEstates}</strong>
              <span>{HOME_TEXT.youwinestatesCom}</span>
            </div>
          </a>

          <nav className="hp-nav-links" aria-label={HOME_TEXT.homepageSections}>
            <a href="#preview">{HOME_TEXT.platformPreview}</a>
            <a href="#features">{HOME_TEXT.features}</a>
            <a href="#workflow">{HOME_TEXT.howItWorks}</a>
          </nav>

          <div className="hp-nav-actions">
            <button
              type="button"
              className="hp-theme-btn"
              onClick={onToggleTheme}
              aria-label={HOME_TEXT.switchToMode(
                theme === "dark" ? "light" : "dark",
              )}
              title={HOME_TEXT.switchToMode(
                theme === "dark" ? "light" : "dark",
              )}
            >
              {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
            </button>
            <button
              type="button"
              className="primary-btn hp-login-btn"
              onClick={onOpenLogin}
            >
              <LogIn size={16} />
              {signedIn ? HOME_TEXT.goToDashboard : HOME_TEXT.logIn}
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* ── Hero Section ── */}
        <section className="hp-hero">
          <div className="hp-container hp-hero-inner">
            <div className="hp-hero-copy">
              <span className="hp-eyebrow">
                <Zap size={13} />
                {HOME_TEXT.allInOneWholesaleRealEstate}
              </span>
              <h1>
                {HOME_TEXT.findSkipTraceDialClose}{" "}
                <span className="hp-gradient-text">
                  {HOME_TEXT.offMarketDeals}
                </span>{" "}
                {HOME_TEXT.faster}
              </h1>
              <p className="hp-hero-sub">
                {HOME_TEXT.fromAutomatedWeeklyPublicRecordsAnd}
              </p>

              <div className="hp-hero-ctas">
                <button
                  type="button"
                  className="primary-btn hp-cta-primary"
                  onClick={onOpenLogin}
                >
                  {signedIn
                    ? HOME_TEXT.goToDashboard
                    : HOME_TEXT.logInToDashboard}
                  <ArrowRight size={17} />
                </button>
                <a href="#preview" className="hp-cta-secondary">
                  {HOME_TEXT.exploreLivePreview}
                </a>
              </div>

              <div className="hp-hero-stats">
                <div>
                  <strong>1,240+</strong>
                  <span>{HOME_TEXT.demoLeadsMo}</span>
                </div>
                <div>
                  <strong>$4.8M</strong>
                  <span>{HOME_TEXT.sampleVolume}</span>
                </div>
                <div>
                  <strong>5+</strong>
                  <span>{HOME_TEXT.autoPullStates}</span>
                </div>
                <div>
                  <strong>10+</strong>
                  <span>{HOME_TEXT.builtInTools}</span>
                </div>
              </div>
              <p className="hp-demo-note">
                <ShieldCheck size={13} />
                {HOME_TEXT.allScreenshotsMetricsAndContactsShown}
              </p>
            </div>

            {/* Hero Floating Interactive Dashboard Preview */}
            <div className="hp-hero-visual">
              <div className="hp-float-card hp-float-card--top">
                <CheckCircle2 size={16} className="hp-icon-green" />
                <div>
                  <strong>{HOME_TEXT.assignmentClosed}</strong>
                  <span>{HOME_TEXT.n28500DemoDeal}</span>
                </div>
              </div>

              <div className="hp-browser-frame">
                <div className="hp-browser-bar">
                  <div className="hp-dots">
                    <span />
                    <span />
                    <span />
                  </div>
                  <div className="hp-url">
                    {HOME_TEXT.youwinestatesComDashboard}
                  </div>
                </div>
                <DashboardPreview />
              </div>

              <div className="hp-float-card hp-float-card--bottom">
                <Sparkles size={16} className="hp-icon-blue" />
                <div>
                  <strong>{HOME_TEXT.skipTraceComplete}</strong>
                  <span>{HOME_TEXT.n3VerifiedNumbersAdded}</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── Interactive Module Showcase ── */}
        <section id="preview" className="hp-section" data-hp-reveal>
          <div className="hp-container">
            <div className="hp-section-head">
              <span className="hp-eyebrow">
                {HOME_TEXT.interactiveDashboardTour}
              </span>
              <h2>{HOME_TEXT.seeEveryWorkspaceInAction}</h2>
              <p>{HOME_TEXT.clickThroughTheModulesBelowTo}</p>
            </div>

            <div
              className="hp-tabs"
              role="tablist"
              aria-label={HOME_TEXT.platformViews}
            >
              {SHOWCASE_TABS.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === id}
                  className={`hp-tab-btn${activeTab === id ? " is-active" : ""}`}
                  onClick={() => setActiveTab(id)}
                >
                  <Icon size={15} />
                  {label}
                </button>
              ))}
            </div>

            <div className="hp-showcase-frame">
              <div className="hp-browser-bar">
                <div className="hp-dots">
                  <span />
                  <span />
                  <span />
                </div>
                <div className="hp-url">
                  {HOME_TEXT.youwinestatesCom2}
                  {activeTab === "dashboard" ? "" : activeTab}
                </div>
              </div>
              <div key={activeTab} className="hp-tab-panel">
                {activeTab === "dashboard" && <DashboardPreview />}
                {activeTab === "public-records" && <PublicRecordsPreview />}
                {activeTab === "dialer" && <DialerPreview />}
                {activeTab === "sms-chat" && <SmsChatPreview />}
                {activeTab === "analyzer" && <AnalyzerPreview />}
                {activeTab === "hedge-funds" && <HedgeFundsPreview />}
              </div>
            </div>
          </div>
        </section>

        {/* ── Features Grid ── */}
        <section id="features" className="hp-section" data-hp-reveal>
          <div className="hp-container">
            <div className="hp-section-head">
              <span className="hp-eyebrow">{HOME_TEXT.everythingIncluded}</span>
              <h2>{HOME_TEXT.builtForModernRealEstateWholesalers}</h2>
              <p>{HOME_TEXT.replaceScatteredSpreadsheetsDialersAndFolders}</p>
            </div>

            <div className="hp-features-grid">
              {FEATURES.map(({ icon: Icon, title, text, tone }) => (
                <article className="hp-feature-card" key={title}>
                  <div className={`hp-feature-icon hp-tone--${tone}`}>
                    <Icon size={19} />
                  </div>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ── Workflow Section ── */}
        <section id="workflow" className="hp-section" data-hp-reveal>
          <div className="hp-container">
            <div className="hp-section-head">
              <span className="hp-eyebrow">
                {HOME_TEXT.streamlinedPipeline}
              </span>
              <h2>{HOME_TEXT.fromRawCountyDataToClosed}</h2>
            </div>
            <div className="hp-steps-grid">
              {WORKFLOW_STEPS.map(({ step, title, desc }) => (
                <div className="hp-step-card" key={step}>
                  <span className="hp-step-num">{step}</span>
                  <h3>{title}</h3>
                  <p>{desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── Bottom CTA Banner ── */}
        <section className="hp-section" data-hp-reveal>
          <div className="hp-container">
            <div className="hp-cta-banner">
              <div>
                <h2>{HOME_TEXT.readyToOpenYourCommandCenter}</h2>
                <p>{HOME_TEXT.signInToAccessYourLive}</p>
              </div>
              <button
                type="button"
                className="primary-btn hp-cta-primary"
                onClick={onOpenLogin}
              >
                <LogIn size={17} />
                {signedIn ? HOME_TEXT.goToDashboard : HOME_TEXT.logInNow}
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="hp-footer">
        <div className="hp-container">
          <div className="hp-footer-grid">
            <div className="hp-footer-brand">
              <div className="hp-brand">
                <BrandMark />
                <div className="hp-brand-text">
                  <strong>{HOME_TEXT.youWinEstates}</strong>
                  <span>{HOME_TEXT.youwinestatesCom}</span>
                </div>
              </div>
              <p className="hp-footer-desc">
                {HOME_TEXT.theModernWholesaleRealEstateOperating}
              </p>
              <span className="hp-status-pill">
                <span className="hp-live-dot" />
                {HOME_TEXT.allSystemsOperational}
              </span>
            </div>

            <div className="hp-footer-col">
              <h4>{HOME_TEXT.platform}</h4>
              <a href="#preview" onClick={() => setActiveTab("dashboard")}>
                {HOME_TEXT.dashboard}
              </a>
              <a href="#preview" onClick={() => setActiveTab("public-records")}>
                {HOME_TEXT.publicRecords}
              </a>
              <a href="#preview" onClick={() => setActiveTab("dialer")}>
                {HOME_TEXT.powerDialer}
              </a>
              <a href="#preview" onClick={() => setActiveTab("analyzer")}>
                {HOME_TEXT.dealAnalyzer}
              </a>
              <a href="#preview" onClick={() => setActiveTab("hedge-funds")}>
                {HOME_TEXT.hedgeFunds}
              </a>
            </div>

            <div className="hp-footer-col">
              <h4>{HOME_TEXT.product}</h4>
              <a href="#features">{HOME_TEXT.features}</a>
              <a href="#workflow">{HOME_TEXT.howItWorks}</a>
              <button
                type="button"
                className="hp-footer-link-btn"
                onClick={onOpenLogin}
              >
                {signedIn ? HOME_TEXT.goToDashboard : HOME_TEXT.signInToCrm}
              </button>
              <a href="mailto:support@youwinestates.com">
                {HOME_TEXT.supportYouwinestatesCom}
              </a>
            </div>

            <div className="hp-footer-col">
              <h4>{HOME_TEXT.legalCompliance}</h4>
              <button
                type="button"
                className="hp-footer-link-btn"
                onClick={() => setLegalKey("terms")}
              >
                {HOME_TEXT.termsOfService}
              </button>
              <button
                type="button"
                className="hp-footer-link-btn"
                onClick={() => setLegalKey("privacy")}
              >
                {HOME_TEXT.privacyPolicy}
              </button>
              <button
                type="button"
                className="hp-footer-link-btn"
                onClick={() => setLegalKey("compliance")}
              >
                {HOME_TEXT.tcpaDncCompliance}
              </button>
              <button
                type="button"
                className="hp-footer-link-btn"
                onClick={() => setLegalKey("cookies")}
              >
                {HOME_TEXT.cookieNotice}
              </button>
            </div>
          </div>

          <div className="hp-footer-bottom">
            <div className="hp-footer-copy">
              <strong>
                © {new Date().getFullYear()}{" "}
                {HOME_TEXT.youWinEstatesLlcAllRights}
              </strong>
              <span>{HOME_TEXT.youWinEstatesAndTheYwe}</span>
            </div>
            <p className="hp-footer-legal-note">
              {HOME_TEXT.equalHousingOpportunityRealEstateSoftware}
            </p>
          </div>
        </div>
      </footer>

      {legalKey && LEGAL_DOCS[legalKey] && (
        <div
          className="hp-legal-overlay"
          onClick={() => setLegalKey(null)}
          role="dialog"
          aria-modal="true"
          aria-label={LEGAL_DOCS[legalKey].title}
        >
          <div className="hp-legal-modal" onClick={(e) => e.stopPropagation()}>
            <div className="hp-legal-head">
              <div>
                <h3>{LEGAL_DOCS[legalKey].title}</h3>
                <span>
                  {HOME_TEXT.lastUpdated} {LEGAL_DOCS[legalKey].updated}
                </span>
              </div>
              <button
                type="button"
                className="hp-legal-close"
                onClick={() => setLegalKey(null)}
                aria-label={HOME_TEXT.closeLegalNotice}
              >
                <X size={18} />
              </button>
            </div>
            <div className="hp-legal-body">
              {LEGAL_DOCS[legalKey].sections.map((sec) => (
                <div key={sec.heading} className="hp-legal-sec">
                  <h4>{sec.heading}</h4>
                  <p>{sec.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
