# Analyze with AI and Run comps (Muse): setup

Every lead window, deal window and On Market Deals listing window in the CRM has an **Analyze with AI** button. Clicking it leaves a request for Muse right away. Muse checks for requests every few minutes, analyzes the lead, deal or listing, and writes its analysis back. The window shows the analysis as soon as it arrives, even if it was closed and opened again.

**Run comps** (and **Find Comps** in the Deal Analyzer) works the same way: it leaves Muse a comps request, and the comps window shows Muse's comps when they arrive.

**Buyer PDF** asks Muse for a report the CRM turns into a PDF for end buyers. It's asked for along with an analysis.

Muse never gets the Firebase service account. It reaches the CRM only through one endpoint, protected by a shared secret.

## 1. Set the secret in Vercel

1. Make up a long random string, for example with `openssl rand -hex 32`.
2. In Vercel, go to **Project → Settings → Environment Variables** and add `MUSE_ANALYSIS_SECRET` with that value.
3. Redeploy.

## 2. Give Muse the secret and these instructions

Enter the secret through Muse's secure API-key entry. Don't paste it into a chat. Muse sends it in the `x-muse-secret` header on every request.

The base URL is your CRM's address, for example `https://www.youwinestates.com`.

### Get the requests to work on

```
GET /api/lead-webhook?muse=pending
x-muse-secret: <secret>
```

```json
{
  "respondWith": { "id": "…", "verdict": { "arv": "…", "bestNumber": "…", "bestExit": "…", "walkAway": "…" }, "summary": "…", "result": "…" },
  "requests": [
    {
      "id": "abc123",
      "kind": "deal",
      "recordId": "d1",
      "requestedAt": "2026-12-20T10:00:00.000Z",
      "record": { "id": "d1", "address": "…", "arv": "…", "notes": "…" }
    }
  ]
}
```

- `respondWith` describes the answer to send back for each request (see below).
- `kind` is `lead`, `deal`, `listing`, `comps` or `buyer-report`. For `lead` and `deal`, `record` is the lead or deal itself, with every field the CRM stores.
- A `listing` request is a home for sale from On Market Deals. `record` holds the listing (`askingPrice`, facts, description, links, and `comps` when they've been run), and `task` says what to cover. Answer it exactly like a lead or deal: `verdict`, `summary` and `result`.
- A `lead`, `deal` or `listing` request may have `userNotes`: what the user typed for Muse to consider in this analysis. Take them into account in every number they affect, go by them where they differ from `record`, and say in `result` how they changed the analysis. `task` repeats this. Without `userNotes`, analyze as usual.
- A `comps` request is different: it has its own `task` and `respondWith`, which replace the ones at the top. See "Answer a comps request" below.
- A `buyer-report` request also has its own `task` and `respondWith`. See "Answer a buyer report request" below.
- The endpoint returns at most 10 requests, oldest first.
- Every request returned is marked as being worked on. If Muse doesn't answer one within 30 minutes, it's offered again.
- Muse should poll every few minutes. An empty list means there's nothing to do.

### Write the analysis back

```
POST /api/lead-webhook?muse=result
x-muse-secret: <secret>
Content-Type: application/json

{
  "id": "abc123",
  "verdict": {
    "arv": "$32K",
    "bestNumber": "$18K-$22K",
    "bestExit": "Cash assignment",
    "walkAway": "$22K"
  },
  "summary": "One-line verdict",
  "result": "The full analysis, plain text with line breaks"
}
```

- **Always send `verdict`.** The window highlights the last three answers at the top. Each is short text, up to 160 characters:
  - `arv`: the after-repair value (for a vacant lot, the lot's value). One number, not a range: the CRM saves it as the lead's or deal's ARV, in place of a different one (of a range, it saves the low end).
  - `bestNumber`: the price to put the property under contract at. The contract is assigned to an end buyer, who must pay **more** than this and still make money. Work out the most that buyer can pay (a flipper: at least 10% of the ARV left after repairs, closing, hard money, holding and 8% selling costs; a landlord: at least a 7% yearly return on everything put in, after expenses), then stay below it. Don't assume how big the assignment fee is: the user sets their own on each deal. Say in `result` the most the end buyer can pay. If the seller wants more, say the deal doesn't work at that price.
  - `bestExit`: the one best exit strategy, in a few words.
  - `walkAway`: the most to pay the seller, still under what the end buyer can pay. One number; above it, walk away.

- `result` is required and can be up to 20,000 characters.
- `summary` is optional and can be up to 500 characters. The window shows it in bold above the analysis.

### Answer a comps request

A request with `"kind": "comps"` asks for comparable sales, not an analysis. `record` holds the `address` and whatever else the CRM knows about the property. Post to the same endpoint, but send `comps` instead of `verdict` and `result`:

```
{
  "id": "abc123",
  "comps": {
    "arv": 385000,
    "rent": 2400,
    "summary": "Based on sales in the same complex in the last 24 months.",
    "property": { "propertyType": "Townhouse", "beds": 3, "baths": 2, "sqft": 1272, "yearBuilt": 2008, "zestimate": 385400,
      "photoUrl": "https://photos.zillowstatic.com/fp/...jpg",
      "priceHistory": [{ "date": "2020-03-01", "event": "Sold", "price": 300000 }],
      "taxHistory": [{ "year": 2025, "tax": 5200, "assessedValue": 340000 }]
    },
    "comps": [
      {
        "address": "100 Main St Unit 303, Port Aransas, TX 78373",
        "status": "sold",
        "price": 368000,
        "date": "2026-09-10",
        "beds": 3, "baths": 3, "sqft": 1263, "yearBuilt": 2008,
        "distanceMiles": 0,
        "condition": "unknown",
        "reason": "Same complex, same size",
        "url": "https://www.zillow.com/homedetails/..."
      }
    ]
  }
}
```

- `arv` is required (except for a vacant lot), and is one number, not a range.
- Send 1 to 15 comps, best first. Each needs `address`, `price` and `status` (`sold`, `pending` or `active`). `price` is the sold price, or the list price for a pending or active listing. `date` is `YYYY-MM-DD`: when it sold, went pending or was listed.
- **Always send sold comps.** Send 3 to 5 homes that actually sold, and work the ARV out from them. An answer with no sold comp is refused with a 400. Each sold comp needs its sold `date` and a `url` to a page showing the sale.
- For a condo, townhome or any unit, use sales in the same building or complex, going back up to 24 months. If there are fewer than 3, add sales of the same kind of home in similar complexes nearby, and say so in `summary`. Never use detached houses for a unit.
- For a house, use the same type of home within 0.5 miles, sold in the last 6 months. If there are fewer than 3, go back 12 months, then look further out.
- Where sold prices aren't public (Texas, for example), still use homes that sold. If only the sold date is shown, send the last list price before the sale and say so in `reason`.
- Pending and active listings are optional extras, listed after the sold ones. They never replace sold comps.
- If you can't find even one sale, send `{ "id", "error" }` saying where you looked. Never pass a listing off as sold or make up a sale.
- **Vacant lots are different.** When the property is a vacant lot, send `"vacantLot": true` in `comps`, and as comps send only new-construction homes that sold in the area: built within 2 years of the sale, each with its `yearBuilt`. Look within 1 mile and the last 12 months; with fewer than 3, go out to 3 miles and back 24 months. Send every one you find, up to 15. Don't send lot sales or older homes. Leave `arv` out: the CRM averages the sold prices and values the lot at 10% of that.
- In `property`, send the property's own `priceHistory`, `taxHistory` and `photoUrl` when you can find them. They fill the Price History and Property History tabs and the main photo. `photoUrl` must be a direct image link on `photos.zillowstatic.com`, `ssl.cdn-redfin.com` or `ap.rdcpix.com`.
- Only send homes found on a real page, with the link. Leave out facts you don't know; never guess.
- If something is missing, the endpoint answers 400 and says what to fix. Fix it and post again.

### Answer a buyer report request

A request with `"kind": "buyer-report"` asks for a report an **end buyer** will read: an investor who would buy the property, renovate it and resell it, or keep it as a rental. `record` holds only the `address`. Research it from public sources alone. Don't use the CRM's notes, a seller's price, or your answer to any other request about the property.

```
{
  "id": "abc123",
  "buyerReport": {
    "headline": "Brick two-family with strong renovated sales on the same street",
    "strategy": "flip",
    "overview": "Three to five sentences: the property, the area, why it works.",
    "arv": 185000,
    "rent": 2250,
    "summary": "How the comps lead to the ARV.",
    "property": { "propertyType": "Multi-Family", "beds": 3, "baths": 2, "sqft": 1524, "yearBuilt": 1926, "photoUrl": "https://ssl.cdn-redfin.com/..." },
    "comps": [ { "address": "…", "status": "sold", "price": 189000, "date": "2026-11-03", "url": "https://…" } ],
    "condition": "What public photos show, and what isn't known.",
    "repairs": { "total": 58000, "items": [{ "item": "Roof", "cost": 9500 }, { "item": "Everything else", "cost": 48500 }] },
    "buyRange": { "low": 55000, "high": 72000 },
    "holdMonths": 6,
    "monthlyCosts": 420,
    "hardMoney": { "ratePercent": 12, "points": 2, "ltcPercent": 90 },
    "exit": "Renovate and resell",
    "highlights": ["Up to 6 reasons it's a good deal"],
    "risks": ["Up to 6 things to verify before buying"],
    "area": "Two to four sentences about the local market."
  }
}
```

- `arv`, `comps`, `property`, `rent` and `summary` follow the comps request's rules above, vacant lots included.
- `overview`, `repairs.total`, `buyRange`, `holdMonths` and `monthlyCosts` are required, each figure one number. `repairs.items` must add up to `repairs.total`.
- `strategy` is `rental` when landlords are the likely buyers (2 or more units, already rented, or an area where investors buy for rent), else `flip`. Price the whole report for that buyer.
- For a `rental`, `rent` (the whole property, all units) and `operatingCosts` are required. `operatingCosts` is the landlord's monthly taxes, insurance, vacancy, upkeep, management and owner-paid utilities, without loan payments, and at least 25% of the rent. `holdMonths` is the months until it's repaired and rented. `buyRange` is what a landlord can pay: aim for a yearly return of at least 7% at `high`, which is the rent less `operatingCosts`, over the price, repairs, closing, hard money and holding costs. The CRM refuses a range under 5%, or where the price plus repairs is more than the ARV.
- For a `flip`, `buyRange` is what the end buyer can pay and still make a good profit after repairs, closing, hard money, holding and selling costs. Aim for at least 10-15% of the ARV at `high`. The CRM works the profit out itself (2% to buy, 8% to sell) and refuses a range that loses money.
- **Never mention** an assignment, a wholesaler, a fee, a contract price, the seller, or the asking or list price. The CRM drops sentences that do. Don't write `buyRange` or any price to buy it at in the text fields either: the CRM shows the price itself, and it can be a different one.
- If no price makes the buyer money, send `{ "id", "error" }` saying why.

If Muse can't answer a request of any kind:

```json
{ "id": "abc123", "error": "No comps found for this address" }
```

The window shows that message, and the user can ask again.

### How to format `result`

Plain text. The CRM lays it out:

- A line in capitals on its own (`NUMBERS`, `RISKS / UNVERIFIED`, `BUYER FIT`, `NEXT STEP`) becomes a section heading.
- Lines starting with `- ` become bullet points, and lines starting with `1. ` become a numbered list.
- In a list item, a short label before a colon (`Asking:`, `ARV:`) is shown in bold. `**text**` is bold anywhere.
- A blank line starts a new paragraph.
- Put each option or point on its own line (`- A) Cash assignment: …`), not run together in one paragraph. Long run-together paragraphs are broken up as well as the CRM can, but separate lines read best.

### What to analyze

For a vacant lot, value the lot at 10% of the average sold price of new-construction homes in the area, and run every number from that lot value, with no repairs.

Cover the comps and ARV, the spread against the asking price, buyer fit, the best exit strategy, the best number to contract at, the walk-away number, and the recommended next step.

## Responses

| Code | Meaning |
|---|---|
| 200 | Done |
| 400 | Missing `id`, `result` is empty or too long, or a comps answer needs fixing (the error says what) |
| 401 | The secret is wrong or missing, or `MUSE_ANALYSIS_SECRET` isn't set in Vercel |
| 404 | No request with that `id` |
| 409 | The user cancelled that request in the CRM; drop it |

## Notes

- Requests are kept in the `analysisRequests` collection in Firestore. Each one holds `kind`, `recordId`, `status` (`pending`, `in-progress`, `done`, `failed` or `cancelled`), `verdict`, `summary`, `result` and `error`; a comps request holds `address`, `property` and `comps` instead of the analysis, a buyer report request holds `address` and `buyerReport`, and a listing request also holds the listing as `record`.
- The browser writes requests straight to Firestore, like the rest of the app. If your Firestore rules only allow certain collections, allow `analysisRequests` as well.
- If the secret leaks, change it in both Vercel and Muse.
