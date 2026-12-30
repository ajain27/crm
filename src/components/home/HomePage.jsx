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

const LEGAL_DOCS = {
  terms: {
    title: "Terms of Service",
    updated: "December 2026",
    sections: [
      {
        heading: "1. Acceptance of Terms",
        body: "By accessing or using You Win Estates (youwinestates.com), you agree to be bound by these Terms of Service and all applicable local, state, and federal laws.",
      },
      {
        heading: "2. Platform Use & Accounts",
        body: "Access to CRM workspaces requires an authorized account. You are responsible for maintaining the confidentiality of your credentials and all activity under your account.",
      },
      {
        heading: "3. Real Estate & Financial Disclaimer",
        body: "You Win Estates provides software tools for organizing leads, analyzing potential real estate transactions, and managing workflows. Nothing on this platform constitutes legal, tax, financial, or licensed real estate brokerage advice. Always perform independent due diligence and consult qualified professionals.",
      },
      {
        heading: "4. Preview Data",
        body: "Figures, addresses, phone numbers, and analytics shown on the public homepage are randomly generated demo data for illustration only.",
      },
    ],
  },
  privacy: {
    title: "Privacy Policy",
    updated: "December 2026",
    sections: [
      {
        heading: "1. Information We Collect",
        body: "We collect account information you provide (such as name, email, and username) along with CRM data you choose to save within your authorized workspace.",
      },
      {
        heading: "2. How We Use Information",
        body: "Information is used strictly to operate, secure, and improve the You Win Estates platform, authenticate users, and deliver requested features such as scheduled syncs or email notifications.",
      },
      {
        heading: "3. Data Protection & Access",
        body: "Workspaces are protected with authentication controls, idle session timeouts, and encrypted HTTPS transport. We do not sell your private CRM account data to third parties.",
      },
      {
        heading: "4. Contact",
        body: "For privacy inquiries or data removal requests, contact support@youwinestates.com.",
      },
    ],
  },
  compliance: {
    title: "TCPA & DNC Compliance",
    updated: "December 2026",
    sections: [
      {
        heading: "1. Calling Hours & Consent",
        body: "Users of the integrated Power Dialer are solely responsible for complying with the Telephone Consumer Protection Act (TCPA), federal and state Do Not Call (DNC) registries, and applicable calling-hour restrictions.",
      },
      {
        heading: "2. Built-In Safeguards",
        body: "The platform enforces automated calling-window checks and maintains a Do Not Call suppression list to help teams manage outreach responsibly.",
      },
      {
        heading: "3. Public Records Data",
        body: "Off-market property records are sourced from publicly available government datasets. Availability, accuracy, and update cadence vary by municipality and county.",
      },
    ],
  },
  cookies: {
    title: "Cookie & Storage Notice",
    updated: "December 2026",
    sections: [
      {
        heading: "Essential Storage Only",
        body: "You Win Estates uses essential browser storage to remember your light/dark theme preference, table layout settings, and active sign-in session. We do not use third-party advertising trackers.",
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
          YWE
        </text>
      </svg>
    </span>
  );
}

// All numbers, addresses, names, phones, and metrics below are 100% fictional
// demo data used solely to preview what the You Win Estates CRM can do.

const SHOWCASE_TABS = [
  { id: "dashboard", label: "Dashboard", icon: Home },
  { id: "public-records", label: "Public Records", icon: FileSearch },
  { id: "dialer", label: "Power Dialer", icon: Phone },
  { id: "sms-chat", label: "SMS Chat", icon: MessageSquare },
  { id: "analyzer", label: "Deal Analyzer", icon: BarChart3 },
  { id: "hedge-funds", label: "Hedge Funds", icon: Briefcase },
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
    owner: "Marcus T. Holloway",
    distress: "Tax Delinquent",
    tone: "red",
    due: "$7,420",
    phones: 3,
    traced: true,
  },
  {
    address: "3308 Magnolia Rd, Atlanta, GA 30318",
    owner: "Sandra K. Benson",
    distress: "Probate",
    tone: "purple",
    due: "$11,850",
    phones: 2,
    traced: true,
  },
  {
    address: "602 Pinecrest Blvd, Seattle, WA 98108",
    owner: "David R. Whitaker",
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
    name: "Summit Residential Fund",
    states: ["MI", "OH", "GA"],
    assets: ["Single Family", "Build-to-Rent"],
    phone: "(555) 014-8820",
    ticket: "$120K – $450K",
  },
  {
    name: "Peachtree Capital Partners",
    states: ["GA"],
    assets: ["Multifamily", "Land"],
    phone: "(555) 019-3341",
    ticket: "$500K – $4M",
  },
  {
    name: "Pacific Crest Land Equity",
    states: ["WA"],
    assets: ["Land", "Single Family"],
    phone: "(555) 017-6205",
    ticket: "$250K – $2.5M",
  },
  {
    name: "Heartland Income REIT",
    states: ["OH", "MI"],
    assets: ["Single Family", "Multifamily"],
    phone: "(555) 012-7749",
    ticket: "$85K – $350K",
  },
];

const FEATURES = [
  {
    icon: Crosshair,
    title: "Multi-Channel Leads Hub",
    text: "Manage Residential, Commercial, PPC, PPL, Cold Calling, and County Records with shared filters, ratings, and live updates.",
    tone: "blue",
  },
  {
    icon: FileSearch,
    title: "Automated Public Records",
    text: "Weekly pulls for tax delinquent, probate, vacant, and distressed properties across MI, GA, OH, OK, WA — plus any state you add.",
    tone: "green",
  },
  {
    icon: Phone,
    title: "Power Dialer & Two-Way SMS",
    text: "Call queues or chat live with sellers and agents via Twilio directly inside every lead, deal, and listing — with inline reply toasts and STOP → DNC protection.",
    tone: "purple",
  },
  {
    icon: BarChart3,
    title: "Deal Analyzer & AI Comps",
    text: "Run wholesale MAO, flip, rental, Sub-To, and seller-finance numbers side by side with AI-assisted ARV & comps breakdowns.",
    tone: "orange",
  },
  {
    icon: Briefcase,
    title: "Hedge Funds & Buyers List",
    text: "Pitch single-family, multifamily, and land deals directly to institutional buyers and cash buyers with one-click calling.",
    tone: "blue",
  },
  {
    icon: Store,
    title: "On Market Deals Finder",
    text: 'Spot investor-friendly listings mentioning "as is", "TLC", or "motivated seller" and generate LOIs in seconds.',
    tone: "red",
  },
  {
    icon: Landmark,
    title: "PML Deals Tracking",
    text: "Track private money lenders, loan terms, documents, and automatic daily late-interest calculations.",
    tone: "purple",
  },
  {
    icon: Building2,
    title: "Title Companies Directory",
    text: "Keep investor-friendly title & closing contacts organized state by state for smooth, fast closings.",
    tone: "green",
  },
  {
    icon: KeyRound,
    title: "Rental Management",
    text: "Monitor tenants, leases, monthly rent, mortgages, and cash flow across every property you hold.",
    tone: "orange",
  },
  {
    icon: Receipt,
    title: "Invoice & Contract Tools",
    text: "Generate branded invoices, LOIs, JV agreements, and closing documents right inside the platform.",
    tone: "blue",
  },
  {
    icon: Calculator,
    title: "Mortgage Calculator",
    text: "Quickly estimate principal, interest, taxes, insurance, and carrying costs before locking up a deal.",
    tone: "green",
  },
  {
    icon: Users,
    title: "Team & Access Control",
    text: "Built-in account roles, idle auto-logout, Do Not Call protection, and synced dark/light workspace preferences.",
    tone: "purple",
  },
];

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Pull Off-Market Data",
    desc: "Automatically pull weekly tax delinquent, probate, vacant, and distressed government records by state.",
  },
  {
    step: "02",
    title: "Auto Skip Trace",
    desc: "Look up owner names and up to 5 verified phone numbers per property while filtering out apartments and dead leads.",
  },
  {
    step: "03",
    title: "Power Dial & Analyze",
    desc: "Call queues straight from your browser, log outcomes automatically, and run ARV / MAO numbers with AI comps.",
  },
  {
    step: "04",
    title: "Assign & Close Fast",
    desc: "Send contracts to vetted cash buyers and institutional hedge funds across MI, GA, WA, OH, and beyond.",
  },
];

function DashboardPreview() {
  const bars = [38, 52, 46, 71, 64, 88, 76, 94];
  return (
    <div className="hp-mock-body">
      <div className="hp-mock-kpis">
        <div className="hp-kpi hp-kpi--blue">
          <span>Demo Revenue (YTD)</span>
          <strong>$482,500</strong>
          <small>+24.8% vs last quarter</small>
        </div>
        <div className="hp-kpi hp-kpi--green">
          <span>Active Deals</span>
          <strong>18</strong>
          <small>6 under contract</small>
        </div>
        <div className="hp-kpi hp-kpi--purple">
          <span>Avg. Assignment Fee</span>
          <strong>$26,805</strong>
          <small>Demo average</small>
        </div>
        <div className="hp-kpi hp-kpi--orange">
          <span>Close Rate</span>
          <strong>94%</strong>
          <small>Simulated metric</small>
        </div>
      </div>

      <div className="hp-mock-split">
        <div className="hp-mock-card hp-mock-table-wrap">
          <div className="hp-mock-card-head">
            <span>Recent Deals Pipeline</span>
            <span className="hp-pill hp-pill--muted">Sample Data</span>
          </div>
          <div className="hp-mock-table">
            <div className="hp-mock-tr hp-mock-th">
              <span>Property</span>
              <span>Type</span>
              <span>Offer</span>
              <span>Est. Fee</span>
              <span>Status</span>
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
            <span>Monthly Fee Volume</span>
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
          <span className="hp-state-chip is-active">Michigan (142)</span>
          <span className="hp-state-chip">Georgia (98)</span>
          <span className="hp-state-chip">Ohio (116)</span>
          <span className="hp-state-chip">Oklahoma (64)</span>
          <span className="hp-state-chip">Washington (131)</span>
        </div>
        <span className="hp-pill hp-pill--green">
          <Sparkles size={12} /> Auto Skip Trace Active
        </span>
      </div>

      <div className="hp-mock-card hp-mock-table-wrap">
        <div className="hp-mock-table">
          <div className="hp-mock-tr hp-mock-th">
            <span>Property</span>
            <span>Owner</span>
            <span>Distress</span>
            <span>Due</span>
            <span>Skip Trace</span>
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
                  {r.traced ? `${r.phones} Phones Found` : "Pending"}
                </span>
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="hp-progress-strip">
        <div className="hp-progress-head">
          <span>Demo Batch Skip Trace</span>
          <span>18 / 24 Traced (75%)</span>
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
            <span className="hp-live-dot" /> Live Demo Call
          </span>
          <span className="hp-mono">02:14</span>
        </div>
        <h4>Marcus T. Holloway</h4>
        <p className="hp-muted">914 Birchwood Ave, Detroit, MI 48219</p>
        <div className="hp-wave" aria-hidden="true">
          {Array.from({ length: 18 }).map((_, i) => (
            <span key={i} style={{ animationDelay: `${i * 80}ms` }} />
          ))}
        </div>
        <div className="hp-dialer-nums">
          <span className="hp-pill hp-pill--blue">
            (555) 014-8821 · Calling
          </span>
          <span className="hp-pill hp-pill--muted">(555) 014-8822 · Next</span>
          <span className="hp-pill hp-pill--muted">
            (555) 014-8823 · Queued
          </span>
        </div>
        <div className="hp-dialer-outcomes">
          <span className="hp-outcome hp-outcome--green">Interested</span>
          <span className="hp-outcome">Voicemail</span>
          <span className="hp-outcome">Follow Up</span>
          <span className="hp-outcome hp-outcome--red">Wrong #</span>
        </div>
      </div>

      <div className="hp-mock-card">
        <div className="hp-mock-card-head">
          <span>Up Next in Queue</span>
          <span className="hp-pill hp-pill--blue">27 Leads</span>
        </div>
        <div className="hp-queue-list">
          {[
            ["Sandra K. Benson", "Atlanta, GA", "(555) 019-3402"],
            ["David R. Whitaker", "Seattle, WA", "(555) 017-9910"],
            ["Alicia M. Torres", "Columbus, OH", "(555) 013-4428"],
            ["Kevin P. Brooks", "Detroit, MI", "(555) 016-2075"],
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
            <MessageSquare size={12} /> Two-Way SMS · Demo Thread
          </span>
          <span className="hp-mono">(555) 010-2000</span>
        </div>
        <div className="hp-sms-thread">
          <div className="hp-sms-bubble hp-sms-bubble--out">
            Hi Marcus, reaching out about 914 Birchwood Ave — are you open to a
            cash offer this week?
            <span>9:42 AM · sent</span>
          </div>
          <div className="hp-sms-bubble hp-sms-bubble--in">
            Hey! Yes, the owner is flexible around $108k if you can close in 14
            days.
            <span>9:45 AM</span>
          </div>
          <div className="hp-sms-bubble hp-sms-bubble--out">
            Great, I will review comps and send our written offer today.
            <span>9:46 AM · sent</span>
          </div>
        </div>
        <div className="hp-sms-composer">
          <span>Type a message… (Enter to send)</span>
          <span className="hp-sms-send-pill">
            <Send size={12} /> Send
          </span>
        </div>
      </div>

      <div className="hp-mock-card hp-sms-toast-card">
        <div className="hp-mock-card-head">
          <span className="hp-pill hp-pill--green">
            <span className="hp-live-dot" /> Live Reply Notification
          </span>
        </div>
        <p className="hp-muted">
          When a seller or agent texts back, a popup appears in the corner so
          you can reply immediately without leaving your current screen.
        </p>
        <div className="hp-sms-demo-toast">
          <div className="hp-sms-demo-toast-head">
            <strong>New SMS · Sandra K. Benson</strong>
            <span>(555) 019-3402</span>
          </div>
          <p>Can we move our call to 3:00 PM today?</p>
          <div className="hp-sms-demo-toast-input">
            Sounds good, talk at 3 PM!
          </div>
          <div className="hp-sms-demo-toast-actions">
            <span className="hp-outcome">↗ Take me to the lead</span>
            <span className="hp-pill hp-pill--blue">Send Reply</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function AnalyzerPreview() {
  const rows = [
    ["Estimated ARV (AI Comps)", "$345,000", 100, "blue"],
    ["70% Rule Baseline", "$241,500", 70, "purple"],
    ["Estimated Rehab Budget", "$42,000", 24, "orange"],
    ["Max Allowable Offer (MAO)", "$177,500", 52, "green"],
    ["Target Wholesale Fee", "$22,000", 18, "green"],
  ];
  return (
    <div className="hp-mock-body hp-analyzer-grid">
      <div className="hp-mock-card">
        <div className="hp-mock-card-head">
          <span>4812 Maple Ridge Dr, Austin, TX</span>
          <span className="hp-pill hp-pill--green">Strong Deal</span>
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
            <Sparkles size={12} /> AI Verdict (Demo)
          </span>
        </div>
        <p className="hp-ai-text">
          Based on 5 simulated comparable sales within 0.6 miles, the property
          supports an ARV near <strong>$345,000</strong>. Locking up under{" "}
          <strong>$177,500</strong> leaves comfortable room for repairs and a{" "}
          <strong>$22,000+</strong> assignment fee.
        </p>
        <div className="hp-ai-tags">
          <span className="hp-pill hp-pill--green">Cash Buyer Friendly</span>
          <span className="hp-pill hp-pill--blue">Wholesale / Flip</span>
          <span className="hp-pill hp-pill--orange">Est. 90-Day Rehab</span>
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
              <span>Buy Box: {f.ticket}</span>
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
              <strong>You Win Estates</strong>
              <span>youwinestates.com</span>
            </div>
          </a>

          <nav className="hp-nav-links" aria-label="Homepage sections">
            <a href="#preview">Platform Preview</a>
            <a href="#features">Features</a>
            <a href="#workflow">How It Works</a>
          </nav>

          <div className="hp-nav-actions">
            <button
              type="button"
              className="hp-theme-btn"
              onClick={onToggleTheme}
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            >
              {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
            </button>
            <button
              type="button"
              className="primary-btn hp-login-btn"
              onClick={onOpenLogin}
            >
              <LogIn size={16} />
              {signedIn ? "Go to Dashboard" : "Log In"}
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
                All-in-One Wholesale Real Estate CRM
              </span>
              <h1>
                Find, Skip Trace, Dial &amp; Close{" "}
                <span className="hp-gradient-text">Off-Market Deals</span>{" "}
                Faster.
              </h1>
              <p className="hp-hero-sub">
                From automated weekly public records and skip tracing to an
                integrated Power Dialer, AI Deal Analyzer, and institutional
                Hedge Fund buyers — everything your wholesaling team needs in
                one command center.
              </p>

              <div className="hp-hero-ctas">
                <button
                  type="button"
                  className="primary-btn hp-cta-primary"
                  onClick={onOpenLogin}
                >
                  {signedIn ? "Go to Dashboard" : "Log In to Dashboard"}
                  <ArrowRight size={17} />
                </button>
                <a href="#preview" className="hp-cta-secondary">
                  Explore Live Preview
                </a>
              </div>

              <div className="hp-hero-stats">
                <div>
                  <strong>1,240+</strong>
                  <span>Demo Leads / mo</span>
                </div>
                <div>
                  <strong>$4.8M</strong>
                  <span>Sample Volume</span>
                </div>
                <div>
                  <strong>5+</strong>
                  <span>Auto-Pull States</span>
                </div>
                <div>
                  <strong>10+</strong>
                  <span>Built-in Tools</span>
                </div>
              </div>
              <p className="hp-demo-note">
                <ShieldCheck size={13} />
                All screenshots, metrics, and contacts shown on this page use
                random demo data for preview purposes only.
              </p>
            </div>

            {/* Hero Floating Interactive Dashboard Preview */}
            <div className="hp-hero-visual">
              <div className="hp-float-card hp-float-card--top">
                <CheckCircle2 size={16} className="hp-icon-green" />
                <div>
                  <strong>Assignment Closed</strong>
                  <span>+$28,500 · Demo Deal</span>
                </div>
              </div>

              <div className="hp-browser-frame">
                <div className="hp-browser-bar">
                  <div className="hp-dots">
                    <span />
                    <span />
                    <span />
                  </div>
                  <div className="hp-url">youwinestates.com/dashboard</div>
                </div>
                <DashboardPreview />
              </div>

              <div className="hp-float-card hp-float-card--bottom">
                <Sparkles size={16} className="hp-icon-blue" />
                <div>
                  <strong>Skip Trace Complete</strong>
                  <span>3 Verified Numbers Added</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── Interactive Module Showcase ── */}
        <section id="preview" className="hp-section" data-hp-reveal>
          <div className="hp-container">
            <div className="hp-section-head">
              <span className="hp-eyebrow">Interactive Dashboard Tour</span>
              <h2>See Every Workspace in Action</h2>
              <p>
                Click through the modules below to preview how You Win Estates
                brings leads, data, calling, underwriting, and buyers together.
                All numbers shown are fictional demo values.
              </p>
            </div>

            <div className="hp-tabs" role="tablist" aria-label="Platform views">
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
                  youwinestates.com/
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
              <span className="hp-eyebrow">Everything Included</span>
              <h2>Built for Modern Real Estate Wholesalers</h2>
              <p>
                Replace scattered spreadsheets, dialers, and folders with one
                fast, dark-and-light-ready operating system.
              </p>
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
              <span className="hp-eyebrow">Streamlined Pipeline</span>
              <h2>From Raw County Data to Closed Assignment</h2>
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
                <h2>Ready to open your command center?</h2>
                <p>
                  Sign in to access your live deals, leads, skip-traced public
                  records, power dialer, and buyers list.
                </p>
              </div>
              <button
                type="button"
                className="primary-btn hp-cta-primary"
                onClick={onOpenLogin}
              >
                <LogIn size={17} />
                {signedIn ? "Go to Dashboard" : "Log In Now"}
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
                  <strong>You Win Estates</strong>
                  <span>youwinestates.com</span>
                </div>
              </div>
              <p className="hp-footer-desc">
                The modern wholesale real estate operating system for sourcing
                off-market records, skip tracing, power dialing, underwriting,
                and connecting with institutional buyers.
              </p>
              <span className="hp-status-pill">
                <span className="hp-live-dot" />
                All systems operational
              </span>
            </div>

            <div className="hp-footer-col">
              <h4>Platform</h4>
              <a href="#preview" onClick={() => setActiveTab("dashboard")}>
                Dashboard
              </a>
              <a href="#preview" onClick={() => setActiveTab("public-records")}>
                Public Records
              </a>
              <a href="#preview" onClick={() => setActiveTab("dialer")}>
                Power Dialer
              </a>
              <a href="#preview" onClick={() => setActiveTab("analyzer")}>
                Deal Analyzer
              </a>
              <a href="#preview" onClick={() => setActiveTab("hedge-funds")}>
                Hedge Funds
              </a>
            </div>

            <div className="hp-footer-col">
              <h4>Product</h4>
              <a href="#features">Features</a>
              <a href="#workflow">How It Works</a>
              <button
                type="button"
                className="hp-footer-link-btn"
                onClick={onOpenLogin}
              >
                {signedIn ? "Go to Dashboard" : "Sign In to CRM"}
              </button>
              <a href="mailto:support@youwinestates.com">
                support@youwinestates.com
              </a>
            </div>

            <div className="hp-footer-col">
              <h4>Legal &amp; Compliance</h4>
              <button
                type="button"
                className="hp-footer-link-btn"
                onClick={() => setLegalKey("terms")}
              >
                Terms of Service
              </button>
              <button
                type="button"
                className="hp-footer-link-btn"
                onClick={() => setLegalKey("privacy")}
              >
                Privacy Policy
              </button>
              <button
                type="button"
                className="hp-footer-link-btn"
                onClick={() => setLegalKey("compliance")}
              >
                TCPA &amp; DNC Compliance
              </button>
              <button
                type="button"
                className="hp-footer-link-btn"
                onClick={() => setLegalKey("cookies")}
              >
                Cookie Notice
              </button>
            </div>
          </div>

          <div className="hp-footer-bottom">
            <div className="hp-footer-copy">
              <strong>
                © {new Date().getFullYear()} You Win Estates LLC. All rights
                reserved.
              </strong>
              <span>
                You Win Estates™ and the YWE logo are trademarks of You Win
                Estates LLC.
              </span>
            </div>
            <p className="hp-footer-legal-note">
              Equal Housing Opportunity · Real estate software platform — not a
              licensed brokerage, law firm, or tax advisor. Preview screenshots,
              contacts, and metrics on this page use simulated demo data.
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
                <span>Last updated: {LEGAL_DOCS[legalKey].updated}</span>
              </div>
              <button
                type="button"
                className="hp-legal-close"
                onClick={() => setLegalKey(null)}
                aria-label="Close legal notice"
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
