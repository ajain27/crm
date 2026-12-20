# You Win Estates CRM

The CRM for a wholesale real estate business. It tracks leads from first contact to a closed deal, and also covers buyers, private money loans, rentals and invoices.

Built with React 19 + Vite, Tailwind CSS 4 and Firebase (Firestore). Hosted on Vercel, with serverless functions in `api/`.

## What's in it

| Page | What it does |
|---|---|
| **Dashboard** | Every deal from offer to close: revenue, pipeline and what needs attention next. Search deals by address or by the seller's name, phone or email. Deal photos and contracts are stored with the deal. |
| **Leads** | Tabs for Residential, Commercial, PPC, PPL, Cold Calling, Bad Leads and County Records. One search finds a lead on any tab, or a deal already in the CRM, however the name, address or phone is typed. Filter each list by rating (good, bad, not rated), state and whether it's been called. Import and export CSV, find duplicates, run comps, see price and property history, send follow-up emails and move good leads into the CRM. |
| **Power dialer** | Calls leads one after another from the browser through Twilio. Works on every lead list (filter it to Good leads to call just those) and on Dashboard deals (the Call button by a deal's phone), saves notes and outcomes, can add a lead to the CRM, and respects the Do Not Call list and calling hours. See [POWER_DIALER_SETUP.md](POWER_DIALER_SETUP.md). |
| **Deal Analyzer** | Comps and ARV, wholesale MAO, rentals, flips, Sub-To, seller finance and other ways to buy, side by side. |
| **On Market Deals** | Zillow and Redfin listings whose descriptions read like investor deals ("as is", "TLC", "motivated seller"…). |
| **PML Deals** | Private money loans: borrower details, terms, and late interest that adds up daily after the due date. |
| **Title Companies** | Title and closing contacts, by state. |
| **Rental Management** | Properties, tenants (several per property), leases, rent and mortgage. Expired leases show in red. |
| **Buyers** | The buyers list, with emails to buyers. |
| **Mortgage Calculator** | Monthly payments, carrying costs and financing. |
| **Invoice Generator** | Builds invoices, emails them, and sends scheduled invoices automatically every day. |
| **About** | The technical documentation ([docs/TECHNICAL_DOCUMENTATION.md](docs/TECHNICAL_DOCUMENTATION.md)) with its UML diagrams, in a window, with a Download PDF button. |

Each page has its own address (`/leads/ppl`, `/buyers`…), so refreshing the browser keeps you on the same page.

**Follow-up calendar (not in the app right now).** The Google Calendar sync was taken off the Dashboard in July 2026. Its code is still here: the component in [src/components/calendar/](src/components/calendar/README.md), the functions `api/exchange-code.js`, `api/fetch-events.js` and `api/refresh-token.js`, and the local server in `server/`. See [GOOGLE_CALENDAR_SETUP.md](GOOGLE_CALENDAR_SETUP.md) to bring it back.

## Requirements

- Node.js 20 or newer (developed on Node 24)
- A Firebase project with Firestore
- A Vercel account to host it

## Run it locally

```bash
npm install
# create .env.local with the variables listed below
npm run dev
```

`npm run dev` starts two things together:

- **Vite** (the app), at http://localhost:5173
- **The local API** (`dev-api.mjs`) at http://localhost:3001. It runs the same handlers as the Vercel functions in `api/`. Vite forwards every `/api/*` request to it.

Other commands:

| Command | What it does |
|---|---|
| `npm start` | Vite only, without the local API |
| `npm run dev:api` | The local API only |
| `npm test` | Runs every test once (Vitest) |
| `npm run test:watch` | Runs the tests again on every change |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serves the production build locally |
| `npm run format` | Formats `src/` with Prettier |

Some features can't be tried locally:

- **The power dialer:** Twilio can't reach `localhost`. Test it on the deployed site.
- **Google Calendar** (not in the app right now): in local mode it calls a separate server on port 5000 (`server/`). See [GOOGLE_CALENDAR_SETUP.md](GOOGLE_CALENDAR_SETUP.md).
- **Scheduled jobs:** Vercel Cron doesn't run locally. `node scripts/watch-lead-automation.mjs` calls the email job every few seconds instead, and `node scripts/seed-test-lead.mjs` adds a test lead to try it on.

## Environment variables

Put them in `.env.local` for local work, and in **Vercel → Project → Settings → Environment Variables** for the live site. Redeploy after changing them in Vercel. Never commit these files: `.env*` is in `.gitignore`.

Variables starting with `VITE_` are built into the app and visible in the browser, so they must never hold a secret. The rest are only read by the server functions.

### The app (browser)

| Variable | Used for |
|---|---|
| `VITE_FIREBASE_API_KEY` | Firebase config, from Firebase console → Project settings → Your apps |
| `VITE_FIREBASE_AUTH_DOMAIN` | 〃 |
| `VITE_FIREBASE_PROJECT_ID` | 〃 |
| `VITE_FIREBASE_STORAGE_BUCKET` | 〃 |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | 〃 |
| `VITE_FIREBASE_APP_ID` | 〃 |
| `VITE_FIREBASE_MEASUREMENT_ID` | 〃 (optional) |
| `VITE_FIREBASE_DATABASE_URL` | 〃 (optional) |
| `VITE_GOOGLE_CLIENT_ID` | Google sign-in for the calendar sync (only needed if the calendar is brought back) |
| `VITE_GOOGLE_PLACES_API_KEY` | Address autocomplete |

### Firebase Admin (server)

The server functions that write to Firestore on their own (the lead webhook, scheduled emails and invoices, the power dialer) need a service account. Get one from Firebase console → Project settings → Service accounts → **Generate new private key**. Then set **one** of these:

| Variable | Value |
|---|---|
| `FIREBASE_SERVICE_ACCOUNT_BASE64` | The whole key file, base64-encoded (recommended) |
| `FIREBASE_SERVICE_ACCOUNT` | The whole key file as JSON |
| `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` | The three fields separately |

### Email

| Variable | Used for |
|---|---|
| `GMAIL_USER` | The business Gmail address that sends buyer emails, account emails and the seller follow-up sequence |
| `GMAIL_APP_PASSWORD` | A Gmail app password for it (Google account → Security → App passwords) |
| `RESEND_API_KEY` | Sending invoices through Resend (`VITE_RESEND_API_KEY` also works, but isn't recommended because `VITE_` values reach the browser) |
| `LEAD_NOTIFICATION_EMAILS` | Who gets an email when a new lead comes in (comma-separated). `LEAD_NOTIFICATION_EMAIL`, `WEBHOOK_NOTIFICATION_EMAIL(S)` also work. |

### Leads from the website

| Variable | Used for |
|---|---|
| `WEBHOOK_SECRET` | Shared secret between the website and the CRM: checked on `/api/lead-webhook`, and sent to the WordPress leads API |
| `MUSE_ANALYSIS_SECRET` | Shared secret between Muse and the CRM for **Analyze with AI**: Muse sends it as `x-muse-secret` to `/api/lead-webhook?muse=…` (see MUSE_SETUP.md). Without it, Muse is refused and requests stay waiting |
| `WEBHOOK_USER_ID` | The CRM user that new webhook leads belong to |
| `WORDPRESS_SITE_URL` | The WordPress site the PPC leads come from |
| `WORDPRESS_LEADS_PATH`, `WORDPRESS_LEADS_PER_PAGE`, `WORDPRESS_LEADS_MAX_PAGES` | Optional tuning for the WordPress sync |

The WordPress side is the plugin in [wordpress/](wordpress/). Install `ywe-leads-api.zip` on the site.

### Comps, listings and property history

| Variable | Used for |
|---|---|
| `SERPER_API_KEY` | Google search for comps, Redfin links and property history (required for those features) |
| `FIRECRAWL_API_KEY`, `CRAWL4AI_API_KEY`, `JINA_API_KEY` | Reading listing pages. At least one is needed. |
| `ANTHROPIC_API_KEY` | Claude reviews the comps and drafts contract clauses |

### Google Calendar

Only needed if the follow-up calendar is brought back.

| Variable | Used for |
|---|---|
| `GOOGLE_CLIENT_ID` | OAuth client, from Google Cloud console → APIs & Services → Credentials |
| `GOOGLE_CLIENT_SECRET` | 〃 |

### Power dialer (Twilio)

All of these are explained step by step in [POWER_DIALER_SETUP.md](POWER_DIALER_SETUP.md).

| Variable | Used for |
|---|---|
| `TWILIO_ACCOUNT_SID` | `AC…` |
| `TWILIO_AUTH_TOKEN` | Checks that requests really come from Twilio |
| `TWILIO_API_KEY_SID` | `SK…` |
| `TWILIO_API_KEY_SECRET` | The API key's secret |
| `TWILIO_TWIML_APP_SID` | `AP…` |
| `DIALER_CALLER_ID` | The number sellers see, e.g. `+14255550100` |
| `VOICE_PUBLIC_BASE_URL` | The live site's address, e.g. `https://your-app.vercel.app` |
| `VOICE_BUSINESS_TIMEZONE` | Optional, default `America/Los_Angeles` |
| `DIALER_CALL_START_HOUR`, `DIALER_CALL_END_HOUR` | Optional, default `9` and `20`: calling hours in the seller's local time |

### Scheduled jobs

| Variable | Used for |
|---|---|
| `CRON_SECRET` | Vercel sends it with each cron call, so only Vercel can run the scheduled jobs |
| `LOCAL_TEST_INTERVAL_SECONDS` | Local testing only: runs each step of the email sequence N seconds apart instead of days. Never set it on Vercel. |

## Deploying

Pushing to `main` on GitHub deploys to Vercel automatically. [vercel.json](vercel.json) sets:

- the build (`npm run build` → `dist/`);
- the page rewrites, so addresses like `/leads/ppl` open the app;
- longer time limits for the slow functions (comps, listings, invoices);
- two daily cron jobs: scheduled invoices (13:00 UTC) and seller follow-up emails (14:00 UTC).

**Function limit:** Vercel's Hobby plan allows at most **12** functions, and `api/` has 12 now. Don't add a new file to `api/`: add an `action` to an existing function instead (as `api/voice.js` and `api/wp-leads.js` do). Three of the 12 (`exchange-code`, `fetch-events`, `refresh-token`) serve only the follow-up calendar, which isn't in the app right now. Shared server code goes in `api/_lib/`, because Vercel doesn't treat folders starting with `_` as functions.

## Project layout

```
api/              Vercel serverless functions (12, the plan's limit)
  _lib/           Server-only code they share (comps, listings, dialer…)
src/
  components/     The pages and their parts, one folder per area (crm, leads, buyers…)
  firebase/       Firestore reads and writes
  hooks/          Shared React hooks
  utils/          Shared logic, also used by api/ (pure JavaScript, no React)
  constants/      Fixed lists and settings
  styles/         Global CSS
dev-api.mjs       Local stand-in for the Vercel functions (port 3001)
server/           Local Google Calendar server (port 5000; the calendar isn't in the app right now)
scripts/          Local test helpers
wordpress/        The WordPress plugin that sends website leads to the CRM
```

## Things to know before changing code

- **Never import from `api/` in the app.** In local mode Vite forwards every `/api/...` request to the local API, so such an import fails and the app goes blank. Put shared code in `src/utils/`; `api/` can import from there.
- **No Firebase Storage.** The project is on the free Spark plan. Contracts and deal photos are saved in Firestore as base64. Files over about 700 KB are split across several documents, up to 15 MB per file.
- **Login is checked in the browser only.** Server functions can't rely on it, so each one checks what it needs itself (the power dialer, for example, checks the lead, the number, the Do Not Call list and the hour on every call).
- **Text fields are trimmed** when you leave them (`trimFieldOnBlur`), so stray spaces don't end up in saved data.
- **Update the technical documentation** ([docs/TECHNICAL_DOCUMENTATION.md](docs/TECHNICAL_DOCUMENTATION.md)) in the same change as any new or changed feature, with its **Last updated** date and a history line. It's what the About window shows and what its PDF is made from, and a test fails if a new `api/` function, page, Leads tab or Firestore collection isn't in it.
- **Before each commit**, a Husky hook formats the changed files in `src/` with Prettier and runs the whole test suite. The commit stops if a test fails.

## Tests

Tests sit next to the code they test (`*.test.js` / `*.test.jsx`) and use Vitest with Testing Library in jsdom:

```bash
npm test
```
