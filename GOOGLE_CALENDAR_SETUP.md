# Google Calendar sync — setup

> **Not in the app right now.** The follow-up calendar was taken off the Dashboard in July 2026 (commit `3382dc6`). The code is still in the repo. This page explains how it works and what it needs if you bring it back.

The follow-up calendar shows lead follow-ups, closed deals and events from one or more Google Calendars in a month view. The component is in [src/components/calendar/](src/components/calendar/README.md). It only reads calendars (`calendar.readonly`); it never changes them.

```
Browser ──sign in──→ Google ──code──→ /callback.html
        ──code──→  exchange-code  ──→ access + refresh token (kept in localStorage)
        ──token──→ fetch-events   ──→ the month's events
        (refresh-token can swap the refresh token for a new access token,
         but the app doesn't call it yet)
```

## Where the calls go

| Step                                                 | Live site (Vercel)   | Local (`npm run dev`)                            |
| ---------------------------------------------------- | -------------------- | ------------------------------------------------ |
| Exchange the sign-in code                            | `/api/exchange-code` | `http://localhost:5000/api/exchange-code`        |
| Fetch the month's events                             | `/api/fetch-events`  | `http://localhost:5000/api/google/fetch-events`  |
| Refresh an expired token (not called by the app yet) | `/api/refresh-token` | `http://localhost:5000/api/google/refresh-token` |

On the live site these are three of the 12 Vercel functions in [api/](api/). Locally the app calls a small Express server in [server/](server/) instead, on port 5000.

Locally, the code exchange calls `/api/exchange-code` but `server/server.js` serves it at `/api/google/exchange-code`. Fix one or the other before signing in locally.

## 1. Google Cloud

1. In Google Cloud console, create a project (or pick one) and enable the **Google Calendar API**.
2. **OAuth consent screen**: add the scopes `calendar.readonly`, `userinfo.email` and `userinfo.profile`. While the app is in testing, add each Google account that will connect as a test user.
3. **Credentials → Create credentials → OAuth client ID**, type **Web application**:
   - Authorized JavaScript origins: `https://<your-app>.vercel.app` and `http://localhost:5173`
   - Authorized redirect URIs: the page's address followed by `/callback.html`, e.g. `https://<your-app>.vercel.app/callback.html` and `http://localhost:5173/callback.html`. The app builds the redirect from the address of the page you sign in from, so add one for each page the calendar opens on.
4. Copy the client ID and the client secret.

## 2. Environment variables

| Variable                | Where                               | Value                                            |
| ----------------------- | ----------------------------------- | ------------------------------------------------ |
| `VITE_GOOGLE_CLIENT_ID` | Vercel and `.env.local`             | The OAuth client ID (public, built into the app) |
| `GOOGLE_CLIENT_ID`      | Vercel, and `server/.env` for local | The same client ID                               |
| `GOOGLE_CLIENT_SECRET`  | Vercel, and `server/.env` for local | The client secret. Never give it a `VITE_` name. |

Redeploy after adding them in Vercel.

## 3. Running it locally

```bash
cd server
npm install
node server.js        # Google Calendar server running on port 5000
```

Check it with `curl http://localhost:5000/health` (it answers `{"status":"ok"}`), then run `npm run dev` in the project folder as usual.

## 4. Bringing it back into the app

Render `FollowUpCalendar` again (it was on the Dashboard, opened from the header; see `git show 3382dc6` for what was removed):

```jsx
import FollowUpCalendar from "../../calendar/FollowUpCalendar";

<FollowUpCalendar
  isOpen={isCalendarOpen}
  onClose={() => setIsCalendarOpen(false)}
  deals={deals}
  leads={leads}
  currentUser={currentUser}
/>;
```

## Troubleshooting

- **`redirect_uri_mismatch` from Google:** the redirect URI isn't listed in the OAuth client. Add the exact address shown in the error.
- **Sign-in works locally but events don't load:** make sure `server/` is running on port 5000 and `server/.env` has both `GOOGLE_*` values.
- **Events stop loading after about an hour:** the access token expired, and the app doesn't refresh it on its own yet. Disconnect the account and connect it again.
- **"Access blocked" for an account:** while the consent screen is in testing, only test users can connect.
