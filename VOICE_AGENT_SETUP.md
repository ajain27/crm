# AI Voice Agent (Alex) — setup

Alex is an ElevenLabs Agents voice agent that answers and places seller calls. It reads and writes the CRM through `api/voice.js`, a single Vercel function.

```
Seller ⇄ Twilio number ⇄ ElevenLabs agent "Alex"
                              │  tools (X-Agent-Secret)       → /api/voice?action=tool&name=…
                              │  inbound caller lookup        → /api/voice?action=inbound
                              └  post-call webhook (HMAC)     → /api/voice?action=webhook
CRM "Call with AI" button ───────────────────────────────────→ /api/voice?action=start-outbound
```

## Where the data lives (Firestore)

| Collection | What |
|---|---|
| `leads` | Seller + property, as before. The agent writes `aiVoice.*` (score, property details, conflicts), `doNotCall`, `phoneE164`, and fills empty CRM fields. |
| `calls` | One per conversation: direction, numbers, status, outcome, summary, transcript, score. |
| `followupTasks` | Callbacks, agreed follow-ups, "review this call". |
| `appointments` | Confirmed appointments and callback requests. |
| `consentEvents` | Consent evidence: source, date, scope, revocation. |
| `doNotCall` | Suppressed numbers. The doc ID is the number without `+`. |
| `aiAuditLog` | Every write the agent made. |
| `callQueues` | "Call with AI" queues: selected leads, position, the result for each lead. |
| `voiceWebhookEvents` | De-duplicates post-call deliveries. |
| `voiceAgentStatus` | "I'm available for live transfers" toggle. |

If your Firestore security rules restrict collections, allow the CRM to read these and to write `consentEvents`, `doNotCall`, `followupTasks`/`appointments` status, and `voiceAgentStatus`.

## 1. Accounts

1. **ElevenLabs**: the free plan includes about 15 agent minutes a month; after that it's about $0.08 per minute. Create an API key with Agents access.
2. **Twilio**: buy a local number (about $1.15 a month). A trial account can only call numbers you've verified and plays a trial message. Upgrade before calling real sellers.
3. In ElevenLabs → Agents → **Phone Numbers**, import the Twilio number (Account SID + Auth Token). Copy the number's ID.

## 2. Environment variables (Vercel + `.env.local`)

| Variable | Value |
|---|---|
| `ELEVENLABS_API_KEY` | Your ElevenLabs API key |
| `VOICE_TOOL_SECRET` | A long random string, e.g. `openssl rand -hex 32` |
| `VOICE_PUBLIC_BASE_URL` | `https://<your-app>.vercel.app` (used by the setup script) |
| `VOICE_OWNER_USER_ID` | Your CRM user ID (inbound callers are matched against your leads). Defaults to `WEBHOOK_USER_ID`. |
| `ELEVENLABS_AGENT_ID` | Printed by the setup script |
| `ELEVENLABS_WEBHOOK_SECRET` | Printed once by the setup script |
| `ELEVENLABS_PHONE_NUMBER_ID` | From step 1.3 |
| `AI_OUTBOUND_ENABLED` | `true` to allow outbound calls. Leave unset until you're ready. |
| `ACQUISITIONS_TRANSFER_NUMBER` | Optional: E.164 number for live transfers |
| `ELEVENLABS_VOICE_ID` | Optional: a voice from your ElevenLabs library |
| `VOICE_NOTIFICATION_EMAILS` | Optional: comma-separated recipients for hot-lead, callback and appointment emails (uses `GMAIL_APP_PASSWORD`) |

Optional tuning (defaults in brackets): `AI_CALL_START_HOUR` [9], `AI_CALL_END_HOUR` [19] (seller's local time), `AI_MAX_ATTEMPTS_30_DAYS` [3], `AI_MIN_HOURS_BETWEEN_ATTEMPTS` [24], `APPT_START_HOUR` [10], `APPT_END_HOUR` [17], `APPT_SLOT_MINUTES` [30], `APPT_MIN_NOTICE_HOURS` [2], `APPT_DAYS_AHEAD` [7], `VOICE_BUSINESS_TIMEZONE` [America/Los_Angeles].

The Firebase Admin credentials you already use for `lead-webhook` are reused.

## 3. Create the agent

Deploy first, because ElevenLabs must be able to reach `VOICE_PUBLIC_BASE_URL`. Then run:

```
node scripts/setup-voice-agent.mjs
```

The script creates the 12 tools, the HMAC post-call webhook and the agent (prompt, data-collection fields, end-call, voicemail detection and, if configured, transfer). Run it again after changing `api/_lib/voice/prompt.js` or `toolDefs.js`; it updates everything in place using the IDs saved in `scripts/voice-agent.ids.json`.

Copy the printed IDs into Vercel, assign the phone number to the agent in ElevenLabs (for inbound calls), and redeploy.

## 4. Using it

- **Lead window → AI Voice Agent**: record consent (with evidence), then use **Call with AI**. The server refuses the call, and says why, unless every check passes:
  - outbound is enabled
  - the lead belongs to you and has a valid phone number
  - the number isn't on Do Not Call
  - active AI-voice consent is on file
  - it's inside calling hours in the seller's time zone
  - the lead is under the attempt limit and the spacing rule is met
- **Call a list**: on the Residential, PPC, PPL or Cold Calling tab, tick leads and click **Call with AI (N)**. Alex calls them one at a time:
  - Voicemail (Twilio answering-machine detection) or no answer after 30 seconds → the next lead is called right away.
  - Someone answers → a normal conversation, and the next call starts when it ends.
  - Leads the permission checks block (no consent, Do Not Call, attempt limits) are skipped with the reason shown.
  - Outside calling hours, or three failed starts in a row → the queue pauses; **Resume** continues from the same lead.
  - **Stop** ends the queue; a call already in progress finishes normally.
  - One call per phone number, up to 200 leads, one queue at a time. The queue runs on the server, so it keeps going if you close the browser.
  - If ElevenLabs never reports a call's end, an open Leads or AI Calls page moves past that call after 20 minutes. Otherwise, use **Resume**.
- **AI Calls page**: stats, AI-qualified sellers, callbacks and follow-ups to do, appointments, recent calls with transcripts, and the live-transfer toggle.

## Rules the backend enforces

- Tools only work for the call they belong to (`call_ref`, valid for 3 hours). They only touch leads tied to that call, and only the number on the call can be looked up.
- The AI fills empty fields and refreshes values it set itself. It never overwrites a value a person entered; a different answer is listed under "seller said something different".
- The lead score is recalculated on the server from the four components.
- Do Not Call can only be turned on, never off. It suppresses the number, cancels pending follow-ups and revokes consent. The post-call analysis enforces it again in case the live tool failed.
- Appointments are checked against open slots again inside a transaction before they're confirmed.
- No human available → a callback request is created instead of a transfer.
- Recording declined → callback request, and the conversation is deleted from ElevenLabs after the call.

## Before going live (test with your own phone)

- [ ] Inbound: seller wants a cash offer → property captured, review requested
- [ ] Existing seller calls → recognised, no duplicate lead
- [ ] Seller wants $100k above expectations → stays professional, no negotiation
- [ ] "Don't call me again" → number suppressed immediately
- [ ] Seller asks for a human → transfer or callback
- [ ] Inherited property → ownership and decision-maker captured
- [ ] Tenants → occupancy and lease captured
- [ ] Not interested → polite end
- [ ] Appointment → only real open slots offered, confirmed only after booking
- [ ] Break a tool (e.g. a wrong `VOICE_TOOL_SECRET`) → agent doesn't claim success
- [ ] Lead with no consent → **Call with AI** is blocked before dialing
- [ ] Seller declines recording → callback created, conversation deleted

Also test accents, background noise, interruptions, silence, wrong addresses, and callers who change their answers.

## Legal

The FCC treats AI-generated voices as "artificial voice" under the TCPA, so outbound AI calls need prior express consent (written consent for telemarketing) unless an exception applies. A number in a seller list is not consent. Washington requires all-party consent to record calls; Alex announces the recording at the start of every call. Have a real estate / telemarketing attorney review your consent language, lead sources and campaign rules before enabling outbound calls.
