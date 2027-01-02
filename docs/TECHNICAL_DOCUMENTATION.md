# You Win Estates CRM — Technical Documentation

**Last updated:** 2027-01-02 · **For:** engineers who build, run or take over this app

This document explains how the CRM works: what it's built from, how its parts talk to each other, where data lives and how each main feature runs, end to end. Diagrams use UML notation (component, deployment, class, sequence and state diagrams), drawn with Mermaid.

The app shows this document under **About** in the sidebar, where it can also be downloaded as a PDF. The PDF is built from this file, so it's always the version that's deployed. **When you add or change a feature, update this file in the same change** (see [Keeping this document current](#keeping-this-document-current)).

## 1. Overview

The CRM runs a wholesale real estate business: it tracks a property from the first lead to a closed deal, and also covers buyers, private money loans, rentals and invoices.

| Layer | Technology |
|---|---|
| App (browser) | React 19, Vite 8, Tailwind CSS 4, lucide-react icons |
| Data | Cloud Firestore (Firebase JS SDK in the browser, Firebase Admin on the server) |
| Server | 12 Vercel serverless functions in `api/` (Node, ES modules) |
| Calls | Twilio Programmable Voice (browser Voice SDK + TwiML app) |
| Email | Gmail SMTP through nodemailer (most email); Resend (invoices) |
| Comps and listings | Serper (Google search), Firecrawl / Crawl4AI / Jina (page scraping), Redfin sold data, US Census and OpenStreetMap geocoding, Overpass (highways) |
| AI | Anthropic Claude: reviews comps, drafts contract clauses |
| Hosting | Vercel (static app + functions + cron jobs) |
| Tests | Vitest, Testing Library, jsdom |

### Who uses it

```mermaid
flowchart LR
  admin(["Admin user"])
  ppc(["PPC user (self sign-up)"])
  seller(["Seller"])
  web(["Website visitor"])
  cron(["Vercel Cron"])

  subgraph CRM["You Win Estates CRM"]
    uc1["Manage deals on the Dashboard"]
    uc2["Analyze a deal"]
    uc3["Work leads, import CSV, run comps"]
    uc4["Power dial leads"]
    uc5["Buyers, PML deals, rentals, title companies"]
    uc6["Create and schedule invoices"]
    uc7["Submit a lead form"]
    uc8["Send follow-up emails and scheduled invoices"]
  end

  admin --> uc1 & uc2 & uc3 & uc4 & uc5 & uc6
  ppc --> uc1 & uc2
  web --> uc7
  uc4 -.calls.-> seller
  cron --> uc8
  uc8 -.emails.-> seller
```

Accounts made through **Sign up** get the role `ppc` and only see the Dashboard and the Deal Analyzer. Accounts without that role (set by hand in Firestore) see everything.

## 2. Deployment

```mermaid
flowchart TB
  subgraph Client["User's browser"]
    SPA["React app (dist/)"]
    TSDK["Twilio Voice SDK"]
  end

  subgraph Vercel["Vercel"]
    Static["Static hosting + rewrites"]
    Fn["Serverless functions (api/*.js, max 12)"]
    Cron["Cron: 13:00 and 14:00 UTC"]
  end

  subgraph Google["Google Cloud / Firebase"]
    FS[("Cloud Firestore")]
    Gmail["Gmail SMTP"]
  end

  WP["WordPress site (ywe-leads-api plugin)"]
  Twilio["Twilio Voice"]
  Resend["Resend"]
  Scrape["Serper, Firecrawl, Crawl4AI, Jina"]
  Data["Redfin, Zillow, Realtor.com, Census, OpenStreetMap"]
  Claude["Anthropic Claude"]

  SPA -- "HTTPS" --> Static
  SPA -- "Firestore SDK" --> FS
  SPA -- "/api/*" --> Fn
  TSDK -- "WebRTC" --> Twilio
  Twilio -- "TwiML webhook" --> Fn
  Cron --> Fn
  Fn -- "Firebase Admin" --> FS
  Fn --> Gmail
  Fn --> Resend
  Fn --> Scrape
  Fn --> Data
  Fn --> Claude
  Fn -- "leads API" --> WP
  WP -- "lead webhook" --> Fn
```

- **Static app:** `npm run build` writes `dist/`. `vercel.json` rewrites every path that isn't `/api/...` to `index.html`, so addresses like `/leads/ppl` load the app.
- **Functions:** each file in `api/` is one function. Vercel's Hobby plan allows **12**, and there are 12, so new server work goes into an existing function as an `action` (see section 6). Shared server code lives in `api/_lib/`; folders starting with `_` aren't served.
- **Locally:** `npm run dev` runs Vite (port 5173) and `dev-api.mjs` (port 3001), an Express server that imports the same handlers. Vite forwards `/api/*` to it.

## 3. Front-end architecture

### 3.1 Entry point, routing and session

There is no router library. `index.html` loads `src/components/crm/components/Crm.jsx`, whose `Wholesale` component is the whole app shell:

- **Session:** `/` is the public home page (`home/HomePage.jsx`, demo data only), signed in or not (signed in, its buttons go to the dashboard); signed-out visitors see it at every address; **Log In** opens `AuthGate` over it, and an activation link opens it by itself. `AuthGate` signs the user in; the user object is kept in `sessionStorage` (`crmCurrentUser`), so a refresh keeps the session but closing the tab ends it. `useIdleLogout` signs out after 30 minutes idle.
- **Pages:** `activeView` holds the page. `viewRoute.js` maps it to and from the address bar (`/dashboard`, `/leads/ppl`, `/buyers`…), using `history.pushState` for page changes and `replaceState` for Leads tab changes; `popstate` handles Back and Forward.
- **Work in the background:** a page is unmounted when left, unless it called `useKeepWorking(true)` (`keepWorking/keepWorking.js`). Then the shell keeps it mounted but hidden (`useKeptPages`, `Page.jsx`), with its open windows, until the user returns. Used by the On Market Deals search, Public Records refreshes, skip trace batches and CSV imports, Title Companies imports and buyer mail merges. It isn't used during a power dialer call, and a refresh, closing the tab or signing out still ends the work.
- **Shared data:** deals (`useDealsData`, a live `subscribeToDeals` Firestore listener) and leads (`subscribeToLeads`, also live) are held once in the shell and passed down, because the Dashboard, Leads and the dialer all use both.
- **About:** the sidebar's About item (hidden from PPC users) opens `AboutModal` (`src/components/about/`). It loads this file with Vite's `?raw` import, renders it with `marked` and draws the diagrams with `mermaid` (`renderTechDoc.js`), both loaded only when About opens. **Download PDF** (`techDocPdf.js`) lays the document out on A4 pages with the You Win Estates header on page 1, breaks pages between blocks (keeping headings with what follows), draws each page with html2canvas and saves it with jsPDF.

| View id | Address | Component |
|---|---|---|
| `dashboard` | `/dashboard` | Stats, filters and deals table (`crm/components/data`) |
| `leads` | `/leads/<tab>` | `leads/PotentialLeads.jsx` |
| `deal-analyzer` | `/deal-analyzer` | `dealAnalyzer/components/DealAnalyzer.jsx` |
| `on-market-deals` | `/on-market-deals` | `onMarketDeals/OnMarketDeals.jsx` |
| `public-records` | `/public-records` | `publicRecords/PublicRecords.jsx` |
| `hedge-funds` | `/hedge-funds` | `hedgeFunds/HedgeFunds.jsx` |
| `pm-deals` | `/pm-deals` | `pmDeals/PMDealsTab.jsx` |
| `title-companies` | `/title-companies` | `titleCompanies/TitleCompanies.jsx` |
| `rental-management` | `/rental-management` | `rentalManagement/RentalManagement.jsx` |
| `mortgage` | `/mortgage` | `mortgageCalculator/MortgageCalculator.jsx` |
| `buyers` | `/buyers` | `buyers/components/Buyers.jsx` |
| `invoice-generator` | `/invoice-generator` | `invoiceGenerator/InvoiceGenerator.jsx` |

Leads tabs: `residential`, `commercial`, `ppc`, `ppl`, `coldcall`, `badleads`, `county`.

### 3.2 Components

```mermaid
flowchart TB
  Crm["Crm.jsx (app shell)"]
  Auth["AuthGate"]
  Header["CrmHeader (sidebar nav, profile, About)"]
  About["AboutModal"]
  Dash["Dashboard: StatsGrid, Crm_filters, Wholesale_data"]
  Leads["PotentialLeads"]
  Lists["Lead lists (Residential, Commercial, Campaign, County Records)"]
  Detail["LeadDetailModal / CommercialLeadDetailModal"]
  Dialer["PowerDialer"]
  Comps["LeadCompsPanel"]
  Others["DealAnalyzer, OnMarketDeals, PMDealsTab, TitleCompanies, RentalManagement, Buyers, MortgageCalculator, InvoiceGenerator"]

  FSvc["firebase/firestoreService.js"]
  DNC["firebase/doNotCallStore.js"]
  Svc["services/*.js (comps, dialer, listings, history, clause)"]
  Utils["utils/, constants/, hooks/"]
  API[["/api/* functions"]]
  FS[("Firestore")]

  Crm --> Auth & Header & Dash & Leads & Others
  Header --> About
  Leads --> Lists & Detail & Dialer
  Detail --> Comps
  Dash & Leads & Others --> FSvc
  Dialer --> Svc
  Comps --> Svc
  Leads --> DNC
  Svc --> API
  FSvc --> FS
  DNC --> FS
  Crm & Leads & Others --> Utils
```

Loading: pages, lists, maps and windows show the animated YWE spinner (`loader/YweSpinner.jsx`), through `LoadingScreen` or `useMinLoading`, which keep it up for at least a second (`MIN_LOADING_MS`). Buttons and photo thumbnails use the small ring (`elements/Spinner.jsx`).

| Folder | What's in it |
|---|---|
| `src/components/<area>/` | One folder per page or area; tests sit next to the code (`*.test.jsx`) |
| `src/firebase/` | All Firestore reads and writes (`firestoreService.js`), and the Do Not Call list |
| `src/services/` | Browser wrappers around `/api/*` calls |
| `src/utils/`, `src/constants/` | Pure JavaScript shared logic. `api/` may import from here (never the other way round) |
| `src/hooks/` | Shared React hooks (theme, idle logout, address autocomplete, prime rate…) |
| `api/_lib/` | Server-only code: comps, listings, scraping, property history, dialer, WordPress leads, clause drafting |

**Rule:** the app must never import from `api/`. In development Vite forwards `/api/...` URLs to the local API, so such an import 404s and the app goes blank. Put shared code in `src/utils/` or `src/constants/`.

#### Tables

Every data table is a `ResizableTable` (`src/components/elements/ResizableTable.jsx`), or an `AccordionTable`, which wraps it and turns into cards on narrow screens. The user can:

- **Resize** a column by dragging the right edge of its header (double-click resets the widths).
- **Move** a column by dragging its header sideways, or with Alt + ← → on a focused header button.
- **Remove** a column with the × on its header. No data is deleted: removed columns are listed above the table to add back, with **Reset columns** to undo everything.

```mermaid
flowchart LR
  Head["Header row (names the columns)"] --> RT["ResizableTable"]
  RT --> Prefs["useTableColumns: order, removed"]
  RT --> Drag["useColumnDrag"]
  RT --> Size["useColumnResize: widths"]
  Drag --> Prefs
  Prefs --> LS[("localStorage")]
  Size --> LS
  RT -- "context" --> Row["TableRow / TableSummaryRow: places the cells"]
```

To build a table, write `<TableRow>` instead of `<tr>`, with one cell per header in the default order. Columns are known by their header text; one without text (checkbox, row buttons) stays in place. On a header, `data-column="keep"` means it can't be removed (the column that heads the card on phones) and `data-column="fixed"` that it can't be moved either. Use `TableSummaryRow` for totals or group rows. Choices are kept in this browser only: `columnPrefs:<key>` and `columnWidths:<key>:<count>`; each county list has its own order and removed columns.

**Lists of records use `DataTable`** (`src/components/elements/DataTable.jsx`): the same table with a border, rounded corners and a hover highlight on every row. The Dashboard, lead lists, County Records, Buyers and Title Companies are built with it. `cards` sets when rows turn into cards: `"narrow"` (default), `"wide"` for tables with many columns, or `false` to stay a table. `roomy` adds padding.

#### Spelling correction while typing

`useAutocorrect` (in `Crm.jsx`) starts one listener on the document (`src/utils/autocorrect/`), so every notes box and text field is covered without setup.

```mermaid
flowchart LR
  Key["Space or Enter typed, or field left"] --> F{"Writing field? (fields.js)"}
  F -- yes --> T["Common typos (typos.js)"]
  T -- "not there" --> D["Word list: one clearly likeliest word (correctWord.js)"]
  T --> R["Replace the word (autocorrect.js)"]
  D --> R
  R -- "Backspace right after" --> U["Put it back, and remember in localStorage"]
```

- **Covered:** every `<textarea>`, and text inputs that hold ordinary writing. Names, addresses, emails, phones, links, amounts and searches are recognized by their name, label or placeholder and never changed. `data-autocorrect="off"` on a field or a wrapper turns it off there.
- **Careful by design:** a word is only changed when one everyday word is clearly the likeliest. Known words, capitalized words (likely names) and all-capitals (ARV, MLS) are left alone, apart from the common typos. Anything else misspelled gets the browser's red underline.
- **Word list:** `words.txt` (about 300 KB compressed) loads the first time a writing field is used. `scripts/build-autocorrect-words.mjs` rebuilds it; add trade words and typos in `typos.js`.
- Undone words are kept in this browser only, under `autocorrectIgnored`.

**Text.** The wording people see (labels, buttons, messages, contract and PDF text, API errors) lives in `src/constants/strings.js`, one object per part of the app: `LEADS_TEXT`, `CRM_TEXT`, `ON_MARKET_DEALS_TEXT`, `API_TEXT` and so on. Text with a value in it is a function (`CRM_TEXT.copy(phone)`). Put new wording there, not in a component. The field names, routes and default values for WordPress leads are in `src/constants/wordpressLeads.js`; `WP_LEAD_FIELDS` (fetched leads) and `WEBHOOK_LEAD_FIELDS` (leads sent to the webhook) list every name a form may use for each field, and the first with a value wins. Only server code imports it. Not in either file: other values the app saves or compares (deal statuses, sources), notes text the app reads back (`compsNote.js`, `Call 2 (…):` lines), CSV headers, the reference lists of hedge funds and title companies, Muse's instructions, and developer log messages.

## 4. Data model

All data is in Cloud Firestore. Every top-level record carries the `userId` of its owner, and the app queries by it. There's no Firebase Storage (the project is on the free Spark plan), so files are stored inside Firestore as base64 data URLs.

```mermaid
classDiagram
  class User {
    id
    username
    email
    passwordHash  (SHA-256)
    role  (ppc or admin)
    active
    profileImage
  }
  class Deal {
    id
    userId
    address, city, state, zipCode
    sellerFirstName, sellerLastName
    sellerPhone, sellerPhones[]
    sellerEmail, sellerEmails[]
    arv, rehabCost, mao
    offerStatus, sellerAccepted
    contractPrice, assignedPrice
    buyerName, jvDeal
    closed, closedDate
    contractVersions[]  (metadata only)
    inactive
    potential
  }
  class Contract {
    id
    name, type
    data  (base64, or chunkCount)
  }
  class Photo {
    id
    userId
    data  (base64)
    uploadedAt
  }
  class Lead {
    id
    userId
    leadType  (residential or commercial)
    source, ppcSource, pplSource
    address, sellerName
    phone, phone2, email
    quality / ppcQuality
    callCount, lastCalledAt, lastCallOutcome
    doNotCall
    notes
    emailSequence
    wpLeadId
  }
  class LeadFile {
    id
    name, type
    data  (base64, or chunkCount)
  }
  class EmailSequence {
    status  (running, stopped, completed)
    currentStep
    startedAt
    nextSendAt
    senderName
  }
  class Buyer
  class PmDeal {
    borrower, amountLent
    rate, term, dueDate
  }
  class PmDealFile
  class Rental {
    address, purchaseDate
    monthlyMortgage
    tenants[]
  }
  class Tenant {
    name, rent
    leaseStart, leaseEnd
    rentChanges[]
  }
  class TitleCompany
  class Invoice
  class ScheduledPayment {
    toEmail, dueDate
    status  (pending or sent)
    htmlContent
  }
  class CountyRecordImport {
    name, columns[]
    rowCount, deletedRows[]
  }
  class Chunk {
    index
    rows  (JSON text)
  }
  class CountyComps
  class DoNotCall {
    phone  (E.164)
    reason, addedBy
  }
  class UserStats {
    ppcDeletedCount
  }
  class PasswordReset {
    otp, expiresAt, used
  }
  class AccountActivation {
    userId, expiresAt
  }

  User "1" --> "*" Deal
  User "1" --> "*" Lead
  User "1" --> "*" Buyer
  User "1" --> "*" PmDeal
  User "1" --> "*" Rental
  User "1" --> "*" TitleCompany
  User "1" --> "*" Invoice
  User "1" --> "*" ScheduledPayment
  User "1" --> "*" CountyRecordImport
  User "1" --> "1" UserStats
  Deal "1" *-- "*" Contract : contracts
  Deal "1" *-- "*" Photo : photos
  Lead "1" *-- "*" LeadFile : files
  Lead "1" *-- "*" Photo : photos
  Lead "1" *-- "0..1" EmailSequence
  PmDeal "1" *-- "*" PmDealFile : files
  Rental "1" *-- "*" Tenant
  CountyRecordImport "1" *-- "*" Chunk : chunks
  CountyRecordImport "1" *-- "*" CountyComps : comps
```

| Collection | Holds | Subcollections |
|---|---|---|
| `users` | Accounts (username, email, SHA-256 password hash, role, active) | — |
| `accountActivations` | One-time sign-up activation tokens | — |
| `passwordResets` | 6-digit reset codes, keyed by email, valid 15 minutes | — |
| `properties` | CRM deals (the Dashboard) | `contracts`, `photos` |
| `leads` | Every lead on every Leads tab except County Records | `files`, `photos` |
| `buyers` | The buyers list | — |
| `pmDeals` | Private money loans | `files` |
| `rentals` | Rental properties, with tenants as an array | — |
| `titleCompanies` | Title and closing contacts | — |
| `invoices`, `scheduledPayments` | Invoices, and payments the cron job emails on their due date | — |
| `countyRecordImports` | Imported county CSV lists | `chunks` (the rows), `comps` |
| `publicRecords` | Weekly pulled off-market government property records (MI, GA, OH, OK, WA) with skip-trace contacts | — |
| `publicRecordsDeleted` | Deleted public records (id, state, street, city, parcel number, date), written in the same batch as the delete, so no pull adds them again | — |
| `publicRecordsMeta` | Weekly sync timestamps, source logs, and next scheduled pull dates per state and globally | — |
| `publicRecordsSettings` | Per-user state tabs, custom government API feeds and weekly pull preferences | — |
| `doNotCall` | Numbers never to dial, keyed by digits of the E.164 number | — |
| `analysisRequests` | **Analyze with AI**, **Run comps** and **Buyer PDF** requests for Muse: `kind` (lead, deal, listing, comps or buyer-report), `recordId` (for a listing, `listing:<id>`, with the listing itself as `record`; for comps, made from the address, with `address`, `property` and Muse's `comps`; for a buyer report, `buyer:<address>`, with `address` and Muse's `buyerReport`), `status` (pending, in-progress, done, failed, cancelled), Muse's `summary` and `result`; `userNotes`, what the user asked Muse to consider | — |
| `dialContacts` | People called through the power dialer who aren't a lead, deal or record, one document per user and number (`<userId>_<digits>`): `phone`, `name`, `address`, `state`, `source`, `notes` (call log), `callCount`, `phoneResults`, `pendingCalls` (calls about a listed home not yet on its deal: `address`, `line`, `outcome`, `at`) | — |
| `listingNotes` | What a user wrote on On Market Deals homes, one document per user and home (`<userId>_<listingId>`): `address`, `notes`, `outcome` (how the last call went), `outcomeAt`, `talkResult` (`good`, `bad`, `follow_up`), `followUpDate`, `contacts` (who lists it), `agent` (the name, `phones` and email a user typed for the agent), `updatedAt` | — |
| `listingComps` | Comps a user saved on On Market Deals homes, one document per user and home (`<userId>_<listingId>`): `result`, `summary`, and `arv`, the ARV chosen with **Use ARV** | — |
| `importedListings` | On Market Deals homes imported from Redfin CSV files, one document per user and home (`<userId>_redfin-<Redfin home id>`): the file's facts (price, beds, baths, size, `homeType`, `daysOnMarket`, MLS#, Redfin link…), `importedAt`, `updatedAt` | — |
| `reminders` | Dashboard reminders, one document each, shown only to the user who made them: `userId`, `text`, `date` (`YYYY-MM-DD`), `notes`, `done`, `createdAt`, `updatedAt` | — |
| `smsReads` | One document per user: `userId` and `threads`, up to when they read each text conversation (`{ [threadKey]: ISO time }`), for the unread badges | — |
| `smsMessages` | Two-way Twilio SMS messages keyed by normalized 10-digit `threadKey`, with `phone`, `direction` (`inbound`/`outbound`), `body`, `status`, `twilioSid`, `userId`, `recordType`, `recordId`, `address`, `contactName`, `createdAt` | — |
| `userStats` | Per-user counters (deleted PPC leads) | — |

### 4.1 Large files

A Firestore document is capped at 1 MB. `saveFileDoc` in `firestoreService.js` splits any file over 700 KB into sibling documents `<id>~0`, `<id>~1`… and writes the main document last with `chunkCount`, so a file only shows as saved once every part is. Files are capped at 15 MB. Photos are compressed in the browser first (`utils/compressImage.js`; HEIC is converted with `heic-to`).

```mermaid
sequenceDiagram
  participant UI as Deal window
  participant S as firestoreService
  participant F as Firestore
  UI->>S: saveContractVersion(file as data URL)
  alt data is 700 KB or less
    S->>F: set contracts/{id} with data
  else larger
    loop each 700 KB part
      S->>F: set contracts/{id}~n (part n)
    end
    S->>F: set contracts/{id} with chunkCount (written last)
  end
  UI->>S: fetchContractVersion(id)
  S->>F: get contracts/{id}
  opt chunkCount is set
    S->>F: get every {id}~n
    S-->>UI: parts joined in order
  end
```

## 5. Main flows

### 5.1 Sign-up, sign-in and password reset

Authentication is custom; Firebase Authentication isn't used. Passwords are hashed with SHA-256 in the browser, and the session is kept in `sessionStorage`. Because the login is checked only in the browser, **server functions never trust it**: each function checks what it needs itself (the dialer, for example, looks up the user and lead in Firestore with Firebase Admin on every request).

```mermaid
sequenceDiagram
  actor U as User
  participant A as AuthGate
  participant S as firestoreService
  participant F as Firestore
  participant E as /api/send-email
  U->>A: Sign up
  A->>S: createUserAccount()
  S->>F: users/{id} with role ppc, active false
  S->>F: accountActivations/{token}
  S->>E: activation link
  E-->>U: email from the business Gmail
  U->>A: opens link with ?activate=token
  A->>S: activateUserAccount(token)
  S->>F: set users/{id}.active = true, delete token
  U->>A: Sign in (username or email + password)
  A->>S: signInUser()
  S->>F: read users, compare SHA-256 hash
  S-->>A: user (without the hash)
  A->>A: sessionStorage crmCurrentUser
```

Password reset writes a 6-digit code to `passwordResets/{email}`, emails it through `/api/send-email`, and `confirmPasswordReset` checks the code and expiry before saving the new hash.

### 5.2 Lead lifecycle

Leads come from the website (webhook and WordPress sync), CSV imports, county record lists and manual entry. Which Leads tab a lead appears on is worked out from its fields (`leadTabOf` in `leads/leadUtils.js`), not stored:

- **PPC:** `ppcSource` is set, or the source reads as PPC.
- **PPL:** `pplSource` is set, or the source mentions PPL, "pay per lead" or Leadzolo (commercial leads stay on Commercial).
- **Cold Calling:** a residential lead whose source is "Cold Call" (PPC and PPL come first); a thumbs down (`quality = bad`) moves it to **Bad Leads**. The "Bad leads" rating filter on Cold Calling shows them there too, without the power dial button.
- **Residential / Commercial:** by `leadType`.
- **County Records:** a separate store (`countyRecordImports`); a record becomes a deal through **Add to CRM**.

```mermaid
stateDiagram-v2
  [*] --> Lead : webhook, WordPress sync, CSV import, manual
  state Lead {
    [*] --> Unrated
    Unrated --> Good : thumbs up
    Unrated --> Bad : thumbs down, dialer Bad lead, or email sequence ends unanswered
    Good --> Bad
    Bad --> Good
  }
  Lead --> DoNotCall : Add to Do Not Call in the lead window
  Lead --> Deal : Add to CRM (every property of the seller)
  Deal --> Lead : Move to Leads
  state Deal {
    [*] --> NotSent
    NotSent --> OfferSent
    OfferSent --> Accepted : seller accepted
    OfferSent --> Inactive : rejected
    NotSent --> Withdrawn
    Accepted --> Assigned : assigned to a buyer
    Assigned --> Closed
    Accepted --> Closed
  }
  Deal --> Rental : Convert to rental
  Lead --> [*] : deleted
  Closed --> [*]
```

The Dashboard's tabs come from these fields: **Closed** (`closed`), **Inactive** (`inactive`, rejected or withdrawn), **In Progress** (`assigned`), **Potential Deals** (`potential`, set with **Add to Potential** in the deal window and cleared with **Move to Active**; both move all of the seller's properties on that tab, since they share a row) and **Active** (the rest). The first that fits wins, in that order.

A seller with several properties is one "seller group": leads on the same tab that share a phone, an email or a full name (`groupLeadsBySeller`; MLS leads are never grouped, since their contacts are the agent's). Ratings, Do Not Call and Add to CRM apply to the whole group. Before a deal is saved, `findAddressConflict` stops a second deal at the same address. The lead's AI analysis shows on its deal too, through the lead's id in `fromLead` (`museAnalysis/museRecordIds.js`); a request Muse hadn't picked up yet goes on with the deal, since the lead is deleted (`requestedRecord` in `api/_lib/museAnalysis.js`).

### 5.3 Leads from the website

```mermaid
sequenceDiagram
  participant W as WordPress form
  participant H as /api/lead-webhook
  participant F as Firestore
  participant M as Gmail SMTP
  participant B as Browser (Leads page)
  participant L as /api/wp-leads
  W->>H: POST lead (x-webhook-secret)
  H->>H: check WEBHOOK_SECRET, map field names
  H->>F: leads/{id} for WEBHOOK_USER_ID
  H->>M: new-lead notification
  Note over B,L: Backup path: the page also pulls from WordPress
  B->>L: GET (on load and on demand)
  L->>W: WordPress leads API (with WEBHOOK_SECRET)
  W-->>L: leads
  L-->>B: leads
  B->>F: saveLead() for any the CRM doesn't have yet
  B->>L: POST delete, once a PPC lead moves to the CRM
```

The webhook accepts many field-name spellings (WordPress, Zapier) and needs at least an address, name, email or phone. `useWordPressLeadSync` dedupes by `wpLeadId` and by identity keys (phone, email, address).

### 5.4 Power dialer

The power dialer calls a queue of leads from the browser. The person talks through the computer; Twilio bridges the call to the seller. `buildDialQueue` (`leads/dialer/dialerQueue.js`) keeps one lead per phone number and leaves out leads with no valid number or marked Do Not Call. The rating filter on each list lets you dial only the good leads.

A lead's numbers are dialed one by one. **Talked**, **Call back** and **Add to CRM** finish the lead; any other outcome, **Did not connect** included, and a call that didn't go through (except a Twilio login or microphone problem), moves to its next number. The lead is saved once, when it's finished, with how each number went in one notes line (`leadOutcome`, `attemptsNote` in `dialerQueue.js`): it's rated bad only when no number was a voicemail, no answer or did not connect. If the server blocks a number, the lead is left and the calls already made are saved.

How the last call to each number went is saved as `phoneResults` (`{ "2065550123": "wrong_number" }`) on the lead, deal or public record, or on the county list (`countyRecordImports`), and shows as a tag beside the number (`PhoneResult`) in the lists and in the dialer.

During an answered call, **Keypad** opens a phone keypad (`DialerKeypad`) for phone menus and extensions. Keys can be clicked or typed; each goes to the call as a tone through Twilio's `call.sendDigits`, spaced 240 ms apart so fast presses aren't dropped.

The Dashboard uses the same dialer, from the same Twilio caller ID: each deal's phone cell has a **Call** button (hidden for `ppc` users) that opens it with that one deal. The deal goes to the dialer as `deal:<id>` (`utils/dealDialShared.js`, shared with the server so both agree on a deal's numbers: `sellerPhone`, else `agentPhone`, then `sellerPhones`). The outcomes are the lead ones without **Add to CRM** and **Bad lead**; the call is counted on the deal's `callCount` and noted in its notes. County records go as `county:<importId>:<row>`.

**Every call goes through the dialer; the app has no `tel:` links.** A phone number anywhere is a `DialLink`, which opens the page's own dialer (Leads, Dashboard, County Records, Public Records, Hedge Funds), starting with the number clicked, so the call is logged on that record. Anyone else (a listing's agent on On Market Deals, a buyer, a title company, a property manager) is called through `DialProvider`, mounted once in `Crm.jsx` and reached with `useDial()`. The server only dials numbers it finds on a saved record, so the provider first saves the person in `dialContacts` and dials `contact:<docId>`; that document also keeps the call notes, shown the next time they're called. A call about an On Market listing also goes on the home's deal: it waits in `pendingCalls` until a Dashboard deal has that address, then `useCallNotesToDeals` puts it at the top of the deal's notes (`Call to Alan Davidov · Listing agent (12/31/2026): …`) and takes it off the contact in one transaction, so it works whether the call or **Add to CRM** came first. Users who can't dial (`ppc`) see numbers as plain text. Text buttons still open the device's Messages app.

```mermaid
sequenceDiagram
  actor U as User
  participant D as PowerDialer (browser)
  participant V as /api/voice
  participant F as Firestore
  participant T as Twilio
  actor S as Seller
  D->>V: dialer-token (userId)
  V->>F: user active and not ppc?
  V-->>D: 1-hour access token (identity crm-userId)
  loop each number of each lead, until someone is reached
    D->>V: dialer-check (leadId, phone)
    V->>F: lead, deal or county record: owner, numbers, doNotCall
    V-->>D: ok, or the reasons it's blocked
    D->>T: device.connect(To, leadId, phone)
    T->>V: dialer-twiml (signed)
    V->>V: verify X-Twilio-Signature
    V->>F: same checks again
    V-->>T: Dial callerId, answerOnBridge, 25 s
    T->>S: rings
    S-->>T: answers or not
    T-->>D: accept or disconnect
    opt phone menu or extension
      U->>D: Keypad keys
      D->>T: call.sendDigits
    end
    U->>D: outcome + notes (or Skip / close)
    D->>F: when the lead is finished: callCount +1, lastCallOutcome, notes line, rating, DNC
  end
```

The server allows a call only if the lead (or deal, or county record) belongs to the user, the number is one of the lead's own numbers, the number isn't on the Do Not Call list, and it's within calling hours in the seller's time zone (worked out from the address; `DIALER_CALL_START_HOUR`–`DIALER_CALL_END_HOUR`, default 9–20). It checks twice: when the page asks, and again when Twilio requests the TwiML.

```mermaid
stateDiagram-v2
  [*] --> connecting : dialer opens, gets token
  connecting --> checking : device ready
  connecting --> error : token or device failed
  error --> connecting : Call again
  checking --> blocked : server says no
  blocked --> checking : next lead (after 4 s) or Skip
  checking --> ringing : connect()
  ringing --> connected : answered
  ringing --> ended : rang out, rejected or failed
  connected --> ended : hang up
  ended --> checking : next number, or lead logged and next lead
  ended --> ready : paused
  ready --> checking : Call
  ended --> done : last lead
  done --> [*]
```

| Outcome | What's saved |
|---|---|
| No answer (logged on its own after 4 s) | Outcome and a "Call n (date): No answer" notes line |
| Left voicemail | Outcome and notes line |
| Talked, Call back | Waits for notes, then outcome and notes line |
| Bad lead, Wrong number | Outcome and notes line; PPC: `ppcQuality = bad`; others: the seller group rated bad (Cold Calling moves to Bad Leads) |
| Did not connect (`no_connect`) | Outcome and notes line; the lead isn't rated |
| Do not call (`dnc`, no longer a button) | Older calls still show it. Leads are put on the list with **Add to Do Not Call** in the lead window; numbers on it are still never dialed |
| Add to CRM | A deal per property of the seller, with the call on it; a message on the next lead says whether it was added |

County records are dialed through the same path: their id is `county:<importId>:<rowIndex>`, and the server reads the row from the import's chunks.

### 5.5 Comps and ARV

**Run comps** in every lead, deal, county record and On Market Deals listing window, and **Find Comps** in the Deal Analyzer, ask Muse (§5.9). `RunCompsModal.jsx` writes a request with `kind: "comps"` to `analysisRequests` and watches it. The request carries the address and known facts, and its `recordId` is made from the address (`compsRecordId`), so it needs no lead or deal lookup. Muse gets its own `task` and `respondWith` with it (`api/_lib/museComps.js`): sold comps always (3 to 5, the ARV from them), same building or complex for a unit, with pending and active listings only as extras. An answer with no sold comp, or a sold one without its date or link, is refused. The server checks the answer (`cleanComps`; a 400 tells Muse what to fix) and stores it in the shape `/api/run-comps` returns, each comp with a `status` (sold, pending, active), which the Comps tab, note, report and copied text show. Muse takes minutes: the window can be closed, and opening Run comps again picks up a waiting request, or an answer under a day old that isn't saved on the record yet (`museRequestId`); otherwise it sends a new one. **Vacant lots** (property type Land, or Muse says `vacantLot`) are valued off new construction: Muse sends sold homes built within 2 years of the sale, and the server averages their sold prices and values the lot at 10% of that (`LOT_VALUE_SHARE`, `src/utils/vacantLot.js`). That lot value is saved as `arvEstimate`, with `lot` holding the average, so everything that uses the ARV runs from it; the Analyze window drops repairs and novation. Muse is also asked for the property's own price history, tax history and main photo link, which fill the history tabs and the photo frame.

```mermaid
sequenceDiagram
  actor U as User
  participant W as Run comps window
  participant F as Firestore
  participant H as /api/lead-webhook?muse=
  participant M as Muse
  U->>W: Run comps
  W->>F: analysisRequests: kind comps, address, status pending
  M->>H: GET ?muse=pending
  H-->>M: request with task and respondWith
  M->>H: POST ?muse=result { id, comps }
  H->>H: check and clean the comps
  H->>F: status done, comps
  F-->>W: live update: show and save the comps
```

On Market Deals and Find Comps open the same window. In On Market Deals the user then picks **Save comps**, or **Use ARV**, which also makes it the ARV that fills Analyze (`manualSave`); they're saved per user in `listingComps` (`firebase/listingCompsStore.js`), so they show on any device, and Muse comps a browser had kept are moved there. In Find Comps the window closes when Muse answers and the comps show in the page, kept in `localStorage`. Comps they had saved from the app's own search aren't shown any more. Correcting the facts in Find Comps asks Muse again with them (`matchFacts`).

`/api/run-comps` (`api/_lib/comps/runComps.js`) still holds the app's own comps search, but no page uses it for comps now. It finds comparable sales and an after-repair value for an address. A unit is only compared with condos and townhouses, and only with its own building or complex when that had sales in the last 12 months (`comps/address.js` reads `TX-361` and `State Highway 361` as the same road). Its listing page must be for the same unit. It gets no ARV from comps when its size isn't known.

```mermaid
sequenceDiagram
  participant UI as Comps panel
  participant R as /api/run-comps
  participant Se as Serper
  participant Sc as Scraper (Firecrawl, Crawl4AI, Jina)
  participant G as Census / OSM geocoder
  participant RF as Redfin sold data
  participant O as Overpass (highways)
  participant C as Claude
  UI->>R: POST address
  R->>Se: find Zillow, Redfin, Realtor.com pages
  R->>Sc: read subject facts, history, photo, estimates
  R->>G: coordinates
  R->>RF: sold homes nearby, last 90 days
  R->>O: major highways around the subject
  R->>R: drop sales across highways and distressed sales, rank by rules
  opt ANTHROPIC_API_KEY set
    R->>C: review top candidates (renovated, as-is, irrelevant)
    R->>R: pick the 5 in code: renovated, unknown, then as-is, in ranking order
  end
  R->>R: ARV from comps (upper-quartile price per sq ft), blended with Zestimate and Redfin Estimate
  R-->>UI: subject, comps, ARV, history, photo
```

A comp is a sale within 0.5 miles in the last 90 days with the same beds and baths, built within 5 years, of the same type. When none qualify, the search widens to 12 months and 2, 5, then 10 miles. Claude only judges the candidates (removes bad ones, labels each kept sale renovated, as-is or unknown); the 5 comps are picked in code (`pickReviewed` in `api/_lib/comps/review.js`): renovated first, then unknown, then as-is, each in the ranking's order (rules met, closest, most recent). Claude Opus 5.5 takes no `temperature`, so its answers vary from run to run; picking in code means the same judgments always give the same comps and ARV, and a re-run only changes where Claude judges a sale differently or the sales data changed. The same function also returns a property's Redfin link (`redfinLink: true`) and drafts contract clauses with Claude (`draftClause`), because of the 12-function limit.

### 5.6 On Market Deals and property history

`/api/market-listings` reads Zillow searches for a city or whole state, 2 pages per keyword, one keyword at a time ("as is", "TLC", "motivated seller"…) from the page's `__NEXT_DATA__`, and merges in Redfin's for-sale data (year built, HOA, MLS#). With `{ detailsUrl }` it returns one listing's details; with `{ historyAddress }` it returns a property's sale, listing and tax history (`api/_lib/propertyHistory.js`). History is looked up only with **Load history** in the lead and deal windows, never on opening one, because a lookup reads up to 3 pages at 5 Firecrawl credits each. With `{ photoAddress, photoUrl? }` it returns the property's main listing photo (`api/_lib/listingPhoto.js`): Muse's link if there is one, else from its Zillow page, opened straight from the address without a search, else Redfin or Realtor.com, else Street View. A lead or deal window without photos asks for it by itself, once per property and browser (`elements/photos/useListingPhoto.js`), and saves it as the main photo; **Find photo** asks again. When Serper is out of credits, history says so, and comps read only the Zillow page. `api/_lib/scraper.js` picks the scraper: Firecrawl first, then Crawl4AI, then Jina, skipping one that's out of credits for a while.

**Add to CRM** in a listing's window makes a Dashboard deal from it (`onMarketDeals/listingDeal.js`): address, price, size, listing link and agent, the ARV chosen with **Use ARV**, the saved comps, and the listing's facts, contacts and description in the notes. The deal keeps the listing's id (`listingId`), so the listing's AI analysis, finished or still waiting, shows on the deal too (`museAnalysis/museRecordIds.js`; deals added before that field use the id in their Zillow link). It checks deals and leads for the address first (`findAddressConflict`): a home already on the Dashboard gets a button that opens it there, one already in Leads can't be added again.

**Import CSV** on On Market Deals reads a file downloaded from a Redfin search (**Download All**) in the browser (`onMarketDeals/redfinImport.js`) and saves its homes to `importedListings`. They show in two tabs (`ImportedListings.jsx`): **Multi Family**, and **Single Family** for everything else (houses, condos, townhouses and manufactured homes; the Type column says which). Land, sold homes and rows without an address are left out, and the page says how many; `SALE TYPE` isn't kept. A home imported again is updated, not doubled. Each tab has a price range and a **County** filter (`priceRanges` and `counties`, remembered in the browser). Redfin's file has no county, so it is worked out in the browser from the home's coordinates (`hooks/useListingCounties.js`, `utils/countyLookup.js`) with the Census county map in the `us-atlas` package, downloaded the first time a tab with homes opens; it isn't saved. The map's lines are simplified, so a home near a county line can land on the wrong side (99.7% of points around Detroit are right, 97–99% around Atlanta and New York), and a home without coordinates is under "County not known". A home added to the CRM leaves every On Market list (search results, favorites, imported tabs) while a deal has its address, and comes back if the deal is deleted (`dealAddressMatcher`); Public Records and County Records do the same. **Notes** in a home's window (`ListingNotes.jsx`) save as they're typed, with a **Call result** menu (`LISTING_OUTCOMES` in `listingCalls.js`, also a column in the imported tabs, and one badge on every home's row or card, like "Talked · Bad lead", `CallBadge.jsx`). The power dialer's calls about the home show below them, and a newer call's outcome sets the menu. **Called** asks what happened (did not connect, left voicemail, no answer), saved as the outcome itself like the dialer's. **Talked** asks how it went (good lead, bad lead, follow up), and a follow-up asks for a date: on that day the home is marked and first in every On Market list (`dueFirst`), and it stays there until another result is picked (one that didn't reach them keeps the follow-up). **Add to CRM** starts the deal's notes with them; from then on notes are kept on the deal. They aren't sent to Muse. An imported home's window is the same as a search result's; as the file has no agent or photos, they load from the home's Redfin page (`{ redfinUrl, detailsAddress }`, `api/_lib/redfinListing.js`), one scraper page the first time a home is opened. If that fails or names nobody with a phone, its Zillow page is found by address, and used only when it is that very home (`sameHome` in `api/_lib/comps/subject.js`). A search result does it the other way round: Zillow, then Redfin when its link is known (`fetchHomeDetails`).

```mermaid
flowchart LR
  CSV["Redfin CSV"] --> Parse["parseRedfinCsv"]
  Parse --> FS[("importedListings")]
  FS --> Single["Single Family tab"]
  FS --> Multi["Multi Family tab"]
  Single --> Win["Listing window"]
  Multi --> Win
  Win -- "redfinUrl, detailsAddress" --> API["/api/market-listings"]
  API --> Redfin["Redfin page: agent, photos"]
  API -. "if that fails" .-> Zillow["Zillow page"]
```

### 5.7 Scheduled jobs

```mermaid
sequenceDiagram
  participant C as Vercel Cron
  participant E as /api/send-scheduled-lead-emails
  participant I as /api/send-scheduled-invoices
  participant F as Firestore
  participant G as Gmail SMTP
  participant R as Resend
  C->>E: 14:00 UTC daily (Bearer CRON_SECRET)
  E->>F: leads where emailSequence running and nextSendAt has passed
  loop each lead due
    E->>G: step n of the sequence
    E->>F: currentStep +1, next nextSendAt
    opt last step sent
      E->>F: status completed, ppcQuality bad
    end
  end
  C->>I: 13:00 UTC daily (Bearer CRON_SECRET)
  I->>F: scheduledPayments pending and due today or earlier
  loop each payment due
    I->>R: invoice email
    I->>F: status sent, sentAt
  end
```

The seller follow-up sequence (`src/constants/emailSequence.js`) is 6 emails on days 0, 1, 3, 7, 14 and 30 after **Run Automation** is clicked on a lead. Locally, `LOCAL_TEST_INTERVAL_SECONDS` shortens the gaps and `scripts/watch-lead-automation.mjs` calls the job every few seconds.

### 5.8 Other pages

| Page | How it works |
|---|---|
| Deal Analyzer | Runs entirely in the browser: wholesale MAO, rentals (DSCR), fix and flip, multi-family, Sub-To, seller finance, novation. Reports export to PDF (`utils/pdfExport.js`, jsPDF + html2canvas). |
| Buyers | `buyers` collection; mail merge sends through `/api/send-email`. |
| PML Deals | `pmDeals` with files; late interest grows daily after the due date (`computeDeal` in `PMDealsTable.jsx`). |
| Rental Management | `rentals` with tenants as an array; rent changes are logged per month (`rentChanges`); expired leases show red. |
| Title Companies | `titleCompanies`, grouped by state. |
| Mortgage Calculator | Browser only. |
| Prime rate (top bar) | Live from the New York Fed, with no key: the top of the Fed's target range plus 3 points (`primeRateService.js`, `usePrimeRate`). Looked up every 6 hours; if that fails, the last rate stays. |
| Invoice Generator | Builds invoices as HTML and PDF, sends them through `/api/send-invoice` (Resend), and saves installments to `scheduledPayments` for the cron job. |
| On Market Deals → LOI | Writes a letter of intent, in the same letterhead and style as the contracts (`loi/LoiPdfTemplate.jsx`), and emails it through `/api/send-email`. |

### 5.9 Analyze with AI (Muse)

Every lead window (all Leads tabs but County Records), every deal window and every On Market Deals listing window has **Analyze with AI**. It asks Muse, Meta's AI agent, to analyze the lead, deal or listing (comps, spread, buyer fit, next step). A listing isn't in Firestore, so its request (`kind: "listing"`) carries it as `record` (`onMarketDeals/listingRecord.js`: facts, Zillow description, and comps if run), and Muse gets its own `task` with it; the analysis shows in the listing's window. Muse can't be called directly; it works on its own schedule, so the CRM leaves it requests and Muse polls for them. The window first offers an optional box for notes Muse should consider (prefilled with the last analysis's), then **Start analysis** sends the request (**Analyze again** brings the same box back, in place of the analysis, with **Back to analysis** to return); with a request already waiting it goes straight to the progress. The notes go on the request as `userNotes` (up to 2,000 characters, `utils/museNotesShared.js`), and the server adds to its `task` that Muse must weigh them; without any, Muse gets what it always got. They show above the finished analysis, **Ask Muse again** reuses them, and they never go in the buyer report. **Buyer PDF** in this window is off until there is a finished analysis. The window and the button show a spinner until Muse answers. The browser writes the request straight to `analysisRequests` (`firebase/museAnalysisStore.js`) and watches it, so the window shows the result the moment Muse writes it back. The latest finished analysis also shows on the Details tab as **AI Analysis** (summary, with the full write-up behind **Show full analysis**), with a status line while a newer request is waiting. Each request saves a `fingerprint` of the saved lead or deal (`museAnalysis/museFingerprint.js`; the email automation's progress, ARV and MAO don't count): while the latest analysis has the record's current fingerprint, the button's tooltip says nothing changed since, but it stays on, so the user can ask Muse again any time. While Muse hasn't answered, the window shows how long ago it was asked and has **Cancel request**, which cancels the analysis and the buyer report asked for with it (`cancelWaitingMuseRequests`), and stays while only the report is being made: each request becomes `cancelled`, Muse is no longer offered it, a result it sends for it is refused (409), and the user can ask again. The **best number**, **best exit strategy** and **walk-away number** are highlighted at the top of the window and of the Details tab section (`MuseVerdict.jsx`). Muse sends them as `verdict` `{ arv, bestNumber, bestExit, walkAway }`, which each poll's `respondWith` asks for; for one it left out, and for older analyses, `verdictAnswers.js` uses what the write-up says outright (an option marked `(best)`, `Walk-away: $22K`) and never works a price out. When an analysis lands, the server saves its ARV on the lead or deal (`museArvNumber` in `utils/museArvShared.js`, `api/_lib/museRecordArv.js`), in place of a different one; of a range it takes the low end. A deal's MAO moves with it when it was the calculated one, not when typed in. An open window shows the new ARV and keeps unsaved edits, and the ARV and MAO don't count in the fingerprint. An On Market listing isn't stored as a record, so its window reads the ARV from the analysis: it shows beside the listing (`ArvHighlight`, as on leads), fills **Analyze** and goes on the deal with **Add to CRM**, unless the user picked one from comps with **Use ARV**. Muse's plain-text write-up is laid out by `MuseAnalysisText` (ALL-CAPS lines as headings, `- ` and `1. ` lines as lists, list labels in bold; a section written as one long paragraph is broken up: a leading capitals heading, inline `A) … B) … C)` options as a list, one per line, and sentences opening with a label like `Objections:` as their own paragraphs), built from React elements, never HTML. Comps Muse runs together in a sentence are shown one per row, with the price, sold date and price per sq ft (read by `museAnalysis/museComps.js`, shown by the shared `elements/CompRows.jsx`); **Copy comps** (`elements/CopyCompsButton.jsx`, shared with the comps panel) copies them as a numbered plain-text list (`compsCopyText`). Muse reaches the CRM through `api/lead-webhook.js` (`?muse=`, kept there for the 12-function limit; logic in `api/_lib/museAnalysis.js`), with the shared secret `MUSE_ANALYSIS_SECRET` in `x-muse-secret`. Every poll also notes the time in `analysisRequests/muse-status` (`lastPollAt`): while a request is pending, the comps and Analyze with AI windows show when Muse last checked in, and after 15 quiet minutes say its schedule may have stopped (`MuseCheckIn.jsx`). A comps answer the server refused keeps the reason on the request (`refused`), which the comps window shows. Setup for Muse is in `MUSE_SETUP.md`.

Notes and the AI analysis can be read aloud: a speaker icon beside the **Notes** label of every lead and deal window, beside **AI Analysis** on the Details tab and in the Analyze with AI window (`elements/SpeakButton.jsx`). It uses the browser's own voice (Web Speech API `speechSynthesis`), so nothing is sent anywhere and it costs nothing. The text is cleaned for speaking (no markdown marks, table pipes or links) and read a sentence at a time (Chrome also stops a long utterance part way). While reading, a player sits at the bottom of the screen, above any window: pause and play, a slider to drag to any sentence (with the current sentence shown), and the speed from 0.75× to 2× (remembered in `localStorage`, `speakRate`; a change picks the current sentence up again at the new speed). A voice list under the controls picks the voice and accent from the browser's own English voices, grouped by accent (`speakVoice`, also remembered and applied at once); what's offered depends on the browser and computer. Clicking the speaker again, the player's X, opening another reading or closing the window stops it; the icon is hidden in browsers without speech.

```mermaid
sequenceDiagram
  actor U as User
  participant W as Lead, deal or listing window
  participant F as Firestore
  participant H as /api/lead-webhook?muse=
  participant M as Muse
  U->>W: Analyze with AI
  W->>F: analysisRequests: kind, recordId, status pending
  loop every few minutes
    M->>H: GET ?muse=pending (x-muse-secret)
    H->>F: pending requests, and claims over 30 min old
    H->>F: status in-progress, claimedAt
    H-->>M: requests with the lead, deal or listing
  end
  M->>H: POST ?muse=result { id, verdict, summary, result } or { id, error }
  H->>F: status done (or failed), completedAt
  F-->>W: live update: Muse's analysis
```

**Buyer PDF** (`museAnalysis/buyerReport/`) is a report on the same property to send to end buyers. It's a separate request, `kind: "buyer-report"`, sent along with an analysis asked for in the Analyze with AI window, or from the **Buyer PDF** button there and in the **AI Analysis** section. The request carries only the address (`firebase/buyerReportStore.js`), so no notes, seller's price or contract reach Muse with it, and the lead, deal and listing for one address share the report. Muse answers `buyerReport`: ARV, comps, repairs, holding time, hard money terms and `buyRange`, the range a buyer can pay. `api/_lib/museBuyerReport.js` checks it, drops the property itself from the comps, drops sentences about an assignment, contract, seller or asking price, and refuses a range that loses the buyer money. Muse picks the `strategy`: `flip`, or `rental` when landlords are the likely buyers, which prices the range on rent less `operatingCosts` and shows yearly income and return instead of resale profit (refused under a 5% return; reports without a `strategy` are flips). With an AI analysis, the buyer's price is its best number (what the user contracts at with the seller) plus the user's own fee, typed in the window; without one it's Muse's range. There's no PDF until the fee is in, or when that price doesn't pay for the buyer, and the window says the most the fee can be (`priceLimits`). `VERDICT_GUIDE` asks Muse for a best number under what the end buyer can pay, by the same rules, without assuming a fee. The fee is kept per property in the browser, never sent to Muse or put in the PDF. The CRM works out the profit, not Muse (`utils/buyerReportShared.js`: 2% buying and 8% selling costs, the loan's points and interest, holding costs, and stress tests). The window previews the pages and lets the user change the range and the contact line; the PDF (`buyerReportPdf.js`) is made in the browser, a Letter page at a time, with clickable comp addresses.

**View report** in the **Analyze** window makes a property report that can go to the listing agent (`quickAnalysis/LeadReportPdf.jsx`). Besides the comps it has the condition, itemized repairs, things the price takes into account and the area, all from Muse's buyer report for the address and never from the AI analysis's write-up; sentences about an assignment, buyers or profit are dropped (`quickAnalysis/agentReport.js`). Its numbers are the window's own: **Our best price** is the wholesale max offer (MAO) worked out there, with the ARV and repairs entered. The window's ARV starts from the AI analysis's, else the property's. Muse's list of repairs shows only when it adds up to the amount entered, and the comps' own ARV is left out.

```mermaid
sequenceDiagram
  actor U as User
  participant W as Window
  participant F as Firestore
  participant H as /api/lead-webhook?muse=
  participant M as Muse
  U->>W: Analyze with AI, or Buyer PDF
  W->>F: analysisRequests: kind buyer-report, address only
  M->>H: GET ?muse=pending
  H-->>M: address, task, respondWith
  M->>H: POST ?muse=result { id, buyerReport }
  H->>H: check it, drop internal sentences, refuse a losing range
  H->>F: status done, buyerReport
  F-->>W: live update
  U->>W: adjust the range, Download PDF
```

## 6. Server API

| Function | Method and body | Does |
|---|---|---|
| `api/voice.js` | `GET ?action=status`; `POST ?action=dialer-token`, `dialer-check`, `dialer-twiml` | Power dialer: setup status, Twilio token, call checks, TwiML for Twilio |
| `api/run-comps.js` | `POST { address }`, `{ address, redfinLink }`, `{ draftClause, agreement, sectionNumber }` | Comps and ARV, Redfin link, contract clause drafting |
| `api/market-listings.js` | `POST { city, state, keyword }`, `{ redfin }`, `{ detailsUrl, redfinUrl? }`, `{ redfinUrl, detailsAddress }`, `{ historyAddress }`; `/api/public-records` (`GET`/`POST` `action`: `pull-state`, `pull-all`, `skip-trace`, `sources`; all but `sources` need the `userId` of an active, non-PPC account, `GET ?cron=1` needs `CRON_SECRET`) | On Market Deals, property history, and Public Records weekly pulls & skip tracing |
| `api/lead-webhook.js` | `POST` lead fields, header `x-webhook-secret`; `GET ?muse=pending`, `POST ?muse=result`, header `x-muse-secret` | Saves a website lead and emails a notification; Muse's poll and write-back for **Analyze with AI** and **Buyer PDF** (§5.9) and **Run comps** (§5.5) |
| `api/wp-leads.js` | `GET` list, `POST` delete | WordPress leads (also at `/api/fetch-wp-leads` and `/api/delete-wp-lead`) |
| `api/send-email.js` | `POST { toEmail, subject, textContent }` | Buyer emails, LOIs, activation and password reset, through Gmail |
| `api/send-invoice.js` | `POST { toEmail, subject, htmlContent, pdfBase64, invoiceNum }` | One invoice through Resend |
| `api/send-scheduled-invoices.js` | `GET` (cron) | Sends due scheduled payments |
| `api/send-scheduled-lead-emails.js` | `GET` (cron) | Sends due follow-up emails and pulls Public Records for each state not refreshed for 7 days |
| `api/exchange-code.js` | `POST { code, redirectUri }` | Google OAuth code exchange (follow-up calendar, not in the app right now) |
| `api/fetch-events.js` | `POST { accessToken, timeMin, timeMax }` | Google Calendar events (not in the app right now) |
| `api/refresh-token.js` | `POST { refreshToken }` | Google token refresh (not in the app right now) |

Server functions that write to Firestore on their own use Firebase Admin with a service account (`FIREBASE_SERVICE_ACCOUNT_BASE64`, `FIREBASE_SERVICE_ACCOUNT`, or the three `FIREBASE_*` fields). Every environment variable is listed in the README.

## 7. Security model

| Concern | How it's handled |
|---|---|
| Login | Custom: SHA-256 hash compared in the browser; session in `sessionStorage`; 30-minute idle logout |
| Roles | `ppc` users see only the Dashboard and Deal Analyzer (enforced in the UI); the dialer's server refuses `ppc` and inactive users |
| Server trust | Functions don't rely on the browser's login. Each checks what it needs: the dialer re-reads user, lead and Do Not Call; the webhook checks `WEBHOOK_SECRET`; Muse's endpoint checks `MUSE_ANALYSIS_SECRET`; cron jobs check `CRON_SECRET`; Twilio requests are signature-checked |
| Calls | Only a lead's own numbers, never Do Not Call numbers, only within calling hours, US only (Twilio geo permissions); tokens last 1 hour and can only place calls |
| Secrets | Server secrets have no `VITE_` prefix; `VITE_` values are built into the app and visible to anyone |
| Firestore rules | Not kept in this repo. The browser reads and writes Firestore directly, so access control depends on the rules set in the Firebase console |

## 8. Build, test and release

```mermaid
flowchart LR
  dev["Change code"] --> hook["git commit: Husky pre-commit"]
  hook --> fmt["lint-staged: Prettier on src/"]
  fmt --> test["npm test (Vitest, whole suite)"]
  test -- "fails" --> dev
  test -- "passes" --> push["git push to main"]
  push --> build["Vercel: npm run build"]
  build --> live["Live site + functions + crons"]
```

- Tests sit next to their code and run in jsdom. `src/components/about/technicalDocs.test.js` checks that this document names every function in `api/`, every page and Leads tab, and every Firestore collection, so a new endpoint or page can't ship undocumented.
- Pushing to `main` deploys to Vercel. Environment variables are set in Vercel → Settings → Environment Variables, and need a redeploy after a change.

## Keeping this document current

This file is the source of the About window and of the PDF download, which is built in the browser from the copy in each deploy. So:

1. **Update this file in the same change** as any new feature, page, endpoint, collection, field that matters, cron job or environment variable. Update the diagrams too, and the **Last updated** date at the top.
2. Add a line to the history below.
3. Run `npm test`: the docs test fails if a new `api/` function, page, Leads tab or Firestore collection isn't mentioned here, or if the **Last updated** date has no history entry.

### Document history

| Date | Change |
|---|---|
| 2027-01-02 | Comps in a lead's or deal's notes show its current ARV (the AI analysis's, once there is one) instead of the one from when the comps were run (`CompsNoteView`; the saved note is unchanged). |
| 2027-01-02 | The property report (**Analyze**, **View report**) has the condition, repairs, area and our best price, and nothing about an assignment (§5.9). |
| 2027-01-02 | **Analyze with AI** first asks for optional notes Muse should consider; they go with the request as `userNotes` (§5.9). |
| 2027-01-01 | Leads, deals, public records and listed homes show how many text replies are unread on their row or card (`sms/UnreadSmsProvider.jsx`, `smsReads`, one per user). Opening the chat or replying marks them read. A listed home gets the agent's reply by the address last texted about. A deal's Messages tab and the new-SMS popup use the seller's or agent's number saved on the deal. Leads, deals and listed homes show an **Analyzing…** pill while Muse works on them or their buyer report and **Analyzed** after; **Ask Muse again** in the Buyer PDF window redoes both, and **Analyze with AI** says **Analyzing…** meanwhile (`museAnalysis/AnalysisStatusProvider.jsx`, live from `analysisRequests`). |
| 2027-01-01 | Leads, deals, public records and listed homes show a **Texted** pill once a text was sent from the app by anyone (`sms/SmsPills.jsx`, live from `smsMessages`): by phone number, or for a listed home by the address the agent was texted about. Texts sent from a phone's own app aren't known. |
| 2027-01-01 | Every On Market home links to Zillow and Redfin (`onMarketDeals/ListingLinks.jsx`): its own pages when the listing has them, else found by address as on leads (§5.6). |
| 2027-01-01 | On Market homes with the same listing agent's name are kept together under it, in every list (`clubByAgent` in `onMarketDeals/agentContact.js`). The name is known once a home has been opened, or when a user typed it (§5.6). |
| 2027-01-01 | The **Call result** menu on On Market homes groups did not connect, left voicemail and no answer under **Called** (§5.6). |
| 2027-01-01 | When an On Market home's page doesn't give the agent's phone or email, a user can add them, with more than one number (`onMarketDeals/AgentContactForm.jsx`). They are kept in `listingNotes` (`agent`) and used for calls, texts, the letter of intent, search and the deal (§5.6). |
| 2027-01-01 | On Market Deals' search boxes find a home by anything known of it, the agent's name and phone number included. A home's contacts are kept in `listingNotes` (`contacts`) when its details load (§5.6). |
| 2027-01-01 | The Single Family and Multi Family tables no longer have columns for sq ft, lot size, year built, $/sq ft, HOA and location; the home's window shows them (§5.6). |
| 2027-01-01 | The Single Family and Multi Family tabs of On Market Deals have a **County** filter and column, worked out from each home's coordinates (§5.6). An On Market home's window has **Notes** and a **Call result** menu with follow-up dates, kept in `listingNotes` (§5.6). **Copy comps** copies the comps in an AI analysis as plain text (§5.9). **Buyer PDF** prices landlord deals on rent and shows the best number plus the user's fee as the buyer's price (§5.9). Spelling correction also fixes the last word when a field is left (§3.2). |
| 2026-12-31 | On Market Deals imports Redfin CSV files (**Import CSV**) into new **Single Family** and **Multi Family** tabs, saved per user in `importedListings`; listing contacts and photos come from Redfin as well as Zillow (`redfinUrl`, `detailsAddress`; §5.6). The footer stays at the bottom of the window on short pages. **Buyer PDF**: a downloadable report for end buyers, researched by Muse from the address alone (`kind: "buyer-report"`, §5.9). Notes from calls to a listing's agent go on the home's deal (§5.4). Homes and records added to the CRM leave the list they came from, and the imported tabs have a price range (§5.6). Comps in an AI analysis are listed one per row, and On Market listings show the analysis's ARV (§5.9). All on-screen text moved to `src/constants/strings.js` (§3.2). |
| 2026-12-30 | Added real-time two-way SMS chat (`smsMessages` collection, `SmsChatPanel.jsx`) routed through `api/voice.js` (`sms-send`, `sms-incoming`, signature-verified, automatic `STOP` → `doNotCall`) for Leads, Commercial Leads, Dashboard Deals, and On Market Deals using the approved A2P 10DLC number `+12184007188`. PDFs (offers, agreements, reports, invoices, this document) keep their styles in a tab opened before the latest deploy: the capture uses the styles the page already has instead of downloading the old CSS file again (`utils/keepPageStyles.js`). A tab left open on an old version says when a new one is live and offers a refresh (`components/newVersion/`: it compares its script with the live page's on returning to the tab, every 5 minutes, and when a file fails to load); the power dialer says to refresh when its calling files are gone. An AI analysis's ARV is saved on its lead or deal, in place of a different one (§5.9). **Add to Potential** and **Move to Active** move all of a seller's properties on the tab, not just the open one, so the seller's row no longer stays behind. |
| 2026-12-29 | Calling from Hedge Funds works: the page hands the dialer the signed-in user, offers the same outcomes as deals (no **Add to CRM** or **Bad lead**), and calling hours use the fund's state when its address has none (§5.4). Public Records has **Refresh** (the open state) and **Refresh All**: a pull adds only properties not saved yet (`newPublicRecords`: same id, or same street and parcel number) and leaves saved ones as they are. Deleted records, including those skip trace removes for having no number, are remembered in `publicRecordsDeleted` and never added back by a refresh or the weekly pull; a CSV import still can. Records use the property's real city (`realPropertyCity`): Cincinnati's feed sends short codes such as CINC, and Detroit's only the owner's city, so skip traces searched the wrong place. Saved records are corrected as they load (`withRealCity`), and a skip trace that found nothing under a wrong city can be run again. States not refreshed for a week are pulled by the daily cron, by the Monday GitHub job (it failed at `npm ci`, now `npm install`), or when someone opens the page. Long work (searches, refreshes, skip trace, imports, mail merges) goes on when another page is opened (see **Work in the background**). An On Market Deals search shows a live clock (`SearchClock.jsx`), then its total time, kept with each market's results as `tookMs`. Every phone number in the app calls through the power dialer, never the user's own phone (§5.4). To save Firecrawl credits, property history loads only with **Load history**, and whole-state searches read 2 pages per keyword instead of 5 (§5.6). Dashboard reminders can be edited (pencil button: text, date and notes). The Dashboard has a **Potential Deals** tab: **Add to Potential** in an active deal's window moves it there. While Muse works on comps or an analysis, the window shows a stopwatch since it was asked (`MuseStopwatch.jsx`); finished comps say how long they took. |
| 2026-12-28 | The power dialer has a keypad for phone menus and extensions during a call, a **Did not connect** outcome, and no **Do not call** button any more (§5.4). On phones, Public Records rows are collapsible cards like the other lists (`AccordionHeaderCell`), with the address, owner, number of phones and a checkbox on the closed card. On Market Deals listings have **Analyze with AI** (§5.9). Muse runs all comps: On Market Deals and Find Comps no longer use the app's own search (§5.5). On Market Deals comps can be saved to the account and their ARV used, with **Save comps** and **Use ARV** (`listingComps`, §5.5). On Market Deals listings can be added to the Dashboard with **Add to CRM**, AI analysis included (§5.6). Leads added to the CRM keep their AI analysis too. In Public Records, **Skip Trace** on selected leads leaves out those already traced (`isRecordSkipTraced`; **Re-trace** looks one up again), and the closed cards on phones say whether a lead is skip traced. The letter of intent uses the contracts' letterhead, styles and buyer details instead of an uploaded logo. The Public Records search box finds records by every word typed, in any order, across more fields (mailing address, notes, category, status, amounts, pull day), and matches phone and parcel numbers with or without punctuation. Added the **Hedge Funds** (`hedge-funds`) page to the left sidebar with state tabs for Michigan, Georgia, Washington, and Ohio, pre-seeded institutional real estate buyers covering Single Family, Multifamily, Land, Build-to-Rent, Commercial, and Distressed/Debt (`hedgeFunds` collection). The built-in list only adds funds the server says are missing (`seedMissingHedgeFunds`), so saved edits and call notes are never replaced. `/` opens a public home page, with login in a window over it; the dashboard moved to `/dashboard` (§3.1). The prime rate is live, from the New York Fed. Loading pages, lists, maps and windows show the animated YWE spinner for at least a second (§3.2). Signing in shows it (`loader/YweSpinner.jsx`) for 2 seconds while the data loads (`SIGN_IN_SPINNER_MS`). Added Dashboard reminders (`reminders` collection) with an **Add Reminder** button and highlighted top banner for reminders due today or overdue. The Dashboard has reminders (`DashboardReminders.jsx`): due and overdue ones show at the top, later ones in a list. If loading, **Done** or delete fails, it says so and the reminder stays on screen. |
| 2026-12-27 | The power dialer calls every number of a lead, one by one, until someone is reached, and saves the lead once, with a tag beside each number for how its last call went (§5.4). Added the **Public Records** (`public-records`) application to the left sidebar with dedicated state tabs for Michigan, Georgia, Ohio, Oklahoma, and Washington; pulls off-market government data (tax delinquent, probate, vacant, and distressed properties) via Socrata/ArcGIS APIs and weekly cron scheduling (`publicRecords`, `publicRecordsMeta`, `publicRecordsSettings`), plus free skip tracing (TruePeopleSearch, FastPeopleSearch, USPhoneBook, CyberBackgroundChecks, Smart Paste parser) and one-click transfer to Leads/CRM. A pull from the page is saved by the page; only the scheduled job writes from the server, and only with `CRON_SECRET`. Custom feeds must be public https addresses (`api/_lib/publicRecords/access.js`). Skip Trace covers every selected record the current filters show (nothing runs without a selection), three at a time, with a progress count. It keeps checking other people-search sites until it has both a phone number and an owner name, then lists records with phone numbers first. Each record shows the day it was first pulled, with a filter by day and a divider between days in the newest-first order. State tabs can be added (any US state, found through open-data catalog searches) and removed, per user (`enabledStates`); Pull All pulls every tab, one request per state; the weekly job covers only the original five. Skip Trace deletes a record it finds no number for, by the same rule as the button that follows. **Delete leads with no numbers** deletes only records whose lookup finished (`skipTrace.lookupFinished`: no service failed or ran out of credits) with no number, and that have no notes, calls or rating and weren't sent to Leads or CRM. Records whose address is in another state are left out, and records with phone numbers are listed first. Apartments, condos and unit addresses are left out of pulls, CSV imports and the list (`isApartmentRecord`). The Dashboard, lead lists, County Records, Buyers and Title Companies share one table component, `DataTable`: each row is bordered and rounded, with a hover highlight (§3.2). A seller's addresses all fit in their row. |
| 2026-12-23 | Table columns can be moved (drag the header) and removed (× on the header, with a list above the table to add them back) in every data table, through the shared `ResizableTable` and `TableRow` (§3.2). County record headers written with underscores (`FIRST_NAME`) are recognized, so the power dialer and CRM deals show the owner's name. Analyze with AI highlights the best number, best exit strategy and walk-away number (`verdict`, §5.9). **Copy comps** copies a Markdown report (subject, then each comp with its sale, facts, notes and link; `compsCopy.js`). A lead or deal without photos gets its main listing photo by itself (§5.6). Running out of Serper credits is now named as the error instead of "couldn't find this property". A window waiting for Muse shows when Muse last checked in, and why an answer was sent back (§5.9). The value box under the photo always shows: the ARV entered, else the comps', else the AI analysis's (`museArv`), else a prompt to run comps. Vacant lots are valued at 10% of the average sold price of new builds in the area (§5.5). **Run comps** asks Muse, and only Muse; at least one comp must be a sale, with pending or active listings as extras. The app's own search (Find Comps, On Market Deals) compares a unit only with its own complex when it has sales, never with houses (§5.5). Deals are live like leads (`subscribeToDeals`): one added from another page, tab or device shows on the Dashboard without a refresh, first in the list; Dashboard paging no longer jumps back to page 1. Misspelled words are corrected while typing in every notes box and writing field (§3.2). |
| 2026-12-21 | Run comps: Claude no longer picks the final 5 comps; it judges each candidate (remove, or keep as renovated, as-is or unknown) and the code picks them, so re-running comps on the same sales gives the same comps and ARV far more often. |
| 2026-12-20 | Analyze with AI (Muse) on every lead and deal window: requests in `analysisRequests`, Muse's poll and write-back through `api/lead-webhook.js?muse=` with `MUSE_ANALYSIS_SECRET` (§5.9, `MUSE_SETUP.md`); the latest analysis shows on the Details tab, laid out with headings and lists; Analyze with AI stays on after an analysis, to ask again any time; a speaker icon reads the notes or the AI analysis aloud (browser speech), with a player to pause, drag to any sentence, change the speed and pick the voice and accent; run-together analysis paragraphs are broken into headings, A/B/C options on their own lines and labelled paragraphs; one click sends the request, with a spinner until Muse answers; a waiting request can be cancelled and asked again. Power dialer on Leads: a call is counted when an outcome is picked (or on Skip / closing the dialer), not when it's answered, so a lead no longer drops out of a "Not called" list mid-call. Dashboard deals still count on answer. The commercial lead window no longer leaves a tall empty band between its title and the form (the tab bar keeps its own height). Power dialer: Wrong number rates the lead thumbs down (bad) like Bad lead, so it moves to Bad Leads. The rating filter always offers "Bad leads"; on Cold Calling it shows the ones on the Bad Leads tab. |
| 2026-12-19 | Dashboard deals can be called through the power dialer (Call button in the phone cell), from the same Twilio number; the dialer's server checks deals (`properties`) too. The deal window's Address field has Google Places suggestions, which fill City, State and Zip; a full address typed in is split the same way. The power dialer's Call again is disabled while a call is live. Buyers List: the header checkbox selects every buyer in the list (all pages, after filters), or clears the selection. The deal window's Send Cancellation is enabled only when the offer is sent and the seller accepted. PML Deals: a borrower's group row (several deals) opens and closes its deals again on the desktop table. |
| 2026-12-18 | First version: architecture, data model, flows (auth, leads, webhook, power dialer, comps, scheduled jobs), API, security, build. About window and PDF download added. |
