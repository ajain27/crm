# Power dialer — setup

The power dialer calls your leads one after another from the Leads page. **You** do the talking, through your computer's microphone and speakers (a headset works best). After each call you pick how it went, and it's logged on the lead. A call nobody answers is logged as "No answer" on its own, and the next number is dialed. A lead with several numbers has them called one by one until you talk to someone; then the next lead is dialed.

```
Browser (Twilio Voice SDK) ──token──  /api/voice?action=dialer-token
        │                  ──check──  /api/voice?action=dialer-check
        └─ call ─→ Twilio ──asks──→  /api/voice?action=dialer-twiml ──→ dials the seller
```

The server dials a number only if it belongs to one of your leads, isn't marked Do Not Call, and it's inside calling hours where the seller lives. It checks this twice: when the page asks, and again when Twilio places the call.

## 1. Twilio

1. Create a Twilio account and **upgrade it** (a trial account can only call numbers you've verified, and plays a trial message first).
2. **The number sellers see.** Use one of these:
   - **Your own cell**: Console → Phone Numbers → Manage → **Verified Caller IDs** → Add. Twilio calls you with a code. Sellers see your cell, and their callbacks ring your phone.
   - **A Twilio number** (about $1.15 a month): Phone Numbers → Buy a number. Callbacks go to Twilio, so set up forwarding to your phone if you want them.
3. **API key**: Console → Account → API keys & tokens → **Create API key** (Standard). Copy the SID (`SK…`) and the secret; the secret is shown only once.
4. **TwiML App**: Console → Voice → Manage → **TwiML Apps** → Create:
   - Friendly name: `CRM power dialer`
   - Voice Request URL: `https://<your-app>.vercel.app/api/voice?action=dialer-twiml`, method **HTTP POST**. It must match `VOICE_PUBLIC_BASE_URL` exactly, because Twilio signs its requests with this address.
   - Copy the App SID (`AP…`).
5. **Geo permissions**: Voice → Settings → **Geo permissions**: allow only the United States. This blocks costly international calls if anything goes wrong.

## 2. Environment variables (Vercel + `.env.local`)

| Variable                  | Value                                                                                                                        |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `TWILIO_ACCOUNT_SID`      | `AC…`, from the Console dashboard                                                                                            |
| `TWILIO_AUTH_TOKEN`       | From the Console dashboard. Checks that requests really come from Twilio.                                                    |
| `TWILIO_API_KEY_SID`      | `SK…`, from step 1.3                                                                                                         |
| `TWILIO_API_KEY_SECRET`   | The API key's secret                                                                                                         |
| `TWILIO_TWIML_APP_SID`    | `AP…`, from step 1.4                                                                                                         |
| `DIALER_CALLER_ID`        | Your verified cell or Twilio number, e.g. `+14255550100`                                                                     |
| `VOICE_PUBLIC_BASE_URL`   | `https://<your-app>.vercel.app`                                                                                              |
| `VOICE_BUSINESS_TIMEZONE` | Optional, default `America/Los_Angeles`: used for calling hours when the seller's time zone can't be told from their address |
| `DIALER_CALL_START_HOUR`  | Optional, default `9`: earliest hour, in the seller's local time                                                             |
| `DIALER_CALL_END_HOUR`    | Optional, default `20`: calls stop at this hour (the federal limit is 9pm)                                                   |

Redeploy after adding them. Twilio can't reach `localhost`, so test on the deployed app.

## 3. Using it

On any list under **Leads** (Residential, Commercial, PPC, PPL, Cold Calling or County Records), click **Power dial (N)**. N is the leads in the list, as filtered, that haven't been called yet. Tick leads first to dial just those instead. To call only the good leads, set the list's rating filter to **Good leads** first. The browser asks for the microphone the first time.

- The window shows the seller, their address and earlier notes, and the call's status.
- While the call is live: **Hang up** and **Mute**. **Call again** is greyed out during a call, so a stray click can't drop it; hang up first.
- After a call ends, **Call again** redials the same lead, keeping your notes. If the call failed, it reconnects to Twilio first.
- The lead stays where it is in the list during the call, even under a **Not called** filter. It's counted (**Called 1×**) when you pick an outcome, or when you Skip or close the dialer after a call. A call that didn't go through isn't counted, and calling the same lead again in one go counts once.
- Pick an outcome: **No answer**, **Left voicemail**, **Talked**, **Call back**, **Wrong number** or **Bad lead** (either one rates the lead thumbs down and moves it to Bad Leads), or **Do not call** (marks every property of that seller). The call is counted, and "Call 2 (12/16/2026): …" is added to the lead's notes with whatever you typed.
- **Talked**, **Call back** and **Add to CRM** wait for your notes if you haven't typed any yet; the call stays up until you save.
- **Add to CRM** moves a good lead, with all of that seller's properties, to the CRM with the call's notes on it, then dials the next lead. The next lead's window says whether it was added (it's on the Dashboard now) or not (the call was saved as Talked instead).

To call a seller who's already a deal, press **Call** beside the phone number on the Dashboard. The same dialer opens for that deal, calling from the same number. There's no Add to CRM or Bad lead there; the call and your notes go in the deal's notes, and Do not call marks the deal and adds its numbers to the list.
- **Talked**, **Call back**, **Add to CRM** and **Do not call** finish the lead. Anything else tries its next number, and the lead is saved once at the end, with how each number went. It goes to Bad Leads only if none of its numbers was a voicemail or no answer.
- The next number or lead is dialed as soon as you pick. If nobody answers, "No answer" is logged after a few seconds; typing a note stops that.
- **Bad lead** sets a PPC lead's PPC rating; on other lists it gives the lead a thumbs down. **Do not call** also puts the numbers on the Do Not Call list, which the server checks before every call.
- **County Records**: "uncalled" means records with nothing in their **Call Log** column that aren't in the CRM yet. Each call is added to that column (it's created the first time), every number in the record's phone columns can be dialed, and **Add to CRM** makes a deal of the record, call log included. The record stays in the list, marked In CRM.
- **Pause after this call** stops it from dialing the next lead. **Skip** moves on. If the lead was already called, the call is still logged with your notes (as Talked if it was answered, otherwise No answer); closing the dialer does the same. Skip also leaves the lead's other numbers. You can also call any of its numbers with the buttons.

## Costs (approximate, US)

About $0.014 a minute for the call to the seller, plus about $0.004 a minute for the browser's side of the call. 1,000 two-minute calls cost roughly $36.

## Compliance

This is general information, not legal advice.

- The dialer only skips leads marked Do Not Call in this CRM. It **doesn't check the National Do Not Call Registry**. Scrub your lists before importing them; most skip-tracing and list providers offer this.
- Calls aren't recorded. Some states require everyone on the call to agree before a call is recorded.
- Some states have stricter rules than federal law on calling hours and on how often you can call, for example Florida and Oklahoma. Adjust `DIALER_CALL_START_HOUR` and `DIALER_CALL_END_HOUR` if needed.
