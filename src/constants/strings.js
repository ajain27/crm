// Every piece of text the app shows: labels, buttons, messages, emails' and
// reports' wording. One object per part of the app, grouped by the file that
// first uses the text. Change wording here, not in the components.
//
// Text with a value in it is a function: homes(3) => "3 homes".
//
// Not here: values the app saves or compares (statuses, field names, ids),
// which would stop matching saved records if they were reworded.

export const ABOUT_TEXT = {
  // about/AboutModal.jsx
  youWinEstatesCrmTechnicalDocumentation:
    "You Win Estates CRM — Technical Documentation",
  thePdfCouldntBeMade: (message) => `The PDF couldn't be made: ${message}`,
  makingPdf: (done, total) => `Making PDF… ${done}/${total}`,
  makingPdf2: "Making PDF…",
  downloadPdf: "Download PDF",
  aboutTechnicalDocumentation: "About — Technical Documentation",
  versionOf: "Version of",
  updatedWithEveryNewOrChanged:
    ". Updated with every new or changed feature; the PDF is made from what's shown here.",
  loadingTheDocumentation: "Loading the documentation…",
  // about/renderTechDoc.js
  diagramCouldntBeDrawn: (message) => `Diagram couldn't be drawn: ${message}`,
};

export const API_TEXT = {
  // api/_lib/clause.js
  youAreAnExperiencedRealEstate: (
    section,
    sectionNumber,
  ) => `You are an experienced real estate attorney drafting an additional section of a Purchase and Sale Agreement on behalf of the Buyer, You Win Estates, a real estate investor that usually assigns its contracts to an end buyer. The full agreement is given below. The user describes, in their own words, a term they want added. Draft it as ${section} of the agreement, to be placed after the last existing section.

Draft a fully elaborated section with all the details a careful attorney would include, not a one-line summary of the term:
- Do exactly what the user asks. Never contradict, weaken or leave out any part of it.
- Make it complete and workable, covering each of these that applies: definitions of every new term (broad enough to catch related notices, fines, liens, proceedings and the like); who the obligations fall on, including the Assignee/New Buyer if the Agreement is assigned and Buyer if it isn't; disclosure and acknowledgment; how, when and at whose cost each step happens, with the documents each party shall sign and a time to sign them; what happens if the main mechanism isn't possible (for example, a court or agency that won't allow a substitution) and the fallback that achieves the same result; allocation of costs, fines, penalties and attorneys' fees; the releases, indemnities and defense obligations the user's intent calls for; and whether it survives closing or termination.
- Fit it to the agreement. Use its defined terms (Agreement, Buyer, Seller, Property, Purchase Price, Earnest Money Deposit, Effective Date, Inspection Period, Closing Date, Assignee/New Buyer and others it defines) rather than new ones for the same thing. Where the term conflicts with an existing section, say expressly which controls and refer to that section by its number (e.g. "Notwithstanding Section 8, ..."). Don't repeat what the agreement already provides.
- Don't add anything unrelated to the user's term, and don't change the price, deposit or deadlines unless the term requires it.
- Use formal contract language ("shall", third person). Write numbers as words followed by digits, e.g. "five (5) business days", and money as "$5,000.00".
- Plain prose only: no markdown, bullets, quotation marks around the user's words, or notes to the user.

Return:
- title: a short heading in capital letters (2–5 words), without the section number.
- subsections: when the section has more than one distinct part, split it into subsections in a logical order (definitions first, if any), each with a short heading in title case (e.g. "Definitions", "Transfer of Cases", "Release of Seller") and its text. They are lettered (a), (b), ... when printed, so don't letter or number them yourself; refer to them as "Section ${sectionNumber}(a)" and so on. For a simple term, return one subsection with an empty heading.`,
  claudeDeclinedToWriteThisClause: "Claude declined to write this clause.",
  claudeReturnedNoClause: "Claude returned no clause.",
  // api/_lib/comps/arv.js
  doesntPublishSalePricesSoComps: (stateName) =>
    `${stateName} doesn't publish sale prices, so comps can be off — and neither Zillow nor Redfin had an estimate to check against.`,
  thereWereNoCompsSoThe: (estimateName, average) =>
    `There were no comps, so the ARV is the ${estimateName} (${average}).`,
  theCompsCameToUnderThe: (compsArv, estimateName, average, average2) =>
    `The comps came to ${compsArv}, under the ${estimateName} (${average}) — what the house is worth as it stands. The value after repairs isn't lower than that, so the ARV is ${average2}.`,
  doesntPublishSalePricesSoThe: (stateName, compsArv, estimateName, average) =>
    `${stateName} doesn't publish sale prices, so the comps can be off: the ARV is the average of the comps (${compsArv}) and the ${estimateName} (${average}).`,
  theCompsArvIsOverThe: (gap, estimateName, average) =>
    `The comps ARV is ${gap}% over the ${estimateName} (${average}).`,
  // api/_lib/comps/geocode.js
  censusGeocodingFailed: (status) => `Census geocoding failed (${status})`,
  openstreetmapGeocodingFailed: (status) =>
    `OpenStreetMap geocoding failed (${status})`,
  // api/_lib/comps/highways.js
  overpassFailed: (status) => `Overpass failed (${status})`,
  overpassGaveNoResults: "Overpass gave no results",
  // api/_lib/comps/review.js
  claudeDeclinedToReviewTheseComps: "Claude declined to review these comps.",
  claudeReturnedNoResult: "Claude returned no result.",
  // api/_lib/comps/runComps.js
  noPageFound: "No page found",
  thePageTookTooLongTo:
    "The page took too long to load; left out so comps finish in time",
  claudesReviewWasSkippedSoComps:
    "Claude's review was skipped so comps finish in time (the listing pages were slow).",
  claudesReviewTookTooLong: "Claude's review took too long",
  lessAlikeThanTheCompsPicked: "Less alike than the comps picked",
  // api/_lib/comps/sales.js
  couldntLoadRecentSalesFromRedfin: (status) =>
    `Couldn't load recent sales from Redfin (${status}). Try again in a minute.`,
  // api/_lib/comps/subject.js
  eGSingleFamilyCondoTownhouse:
    "e.g. Single Family, Condo, Townhouse, Multi-Family (a duplex or two-family flat is Multi-Family)",
  thePropertyTypeOrLandUse:
    "The property type or land use from the page's public records / public facts / county records section (e.g. Duplex, Two Family, Single Family), not the listing's own type. Leave empty if the page has no public records.",
  totalBathroomsEG25: "Total bathrooms, e.g. 2.5",
  lotSizeInSquareFeetConvert:
    "Lot size in square feet (convert acres: 1 acre = 43,560 sq ft)",
  thisHomesMapLatitude: "This home's map latitude",
  thisHomesMapLongitude: "This home's map longitude",
  theSitesOwnEstimatedValueOf:
    "The site's own estimated value of this home: the Zestimate on Zillow, the Redfin Estimate on Redfin, the estimate on Realtor.com. Not a list or sold price.",
  estimatedMonthlyRent: "Estimated monthly rent",
  mostRecentAnnualPropertyTax: "Most recent annual property tax",
  everyRowOfThisHomesPrice:
    "Every row of this home's price / sale / property history table",
  asShownEG429: "As shown, e.g. 4/29/2025",
  eGSoldListedForSale:
    "e.g. Sold, Listed for sale, Price change, Pending, Listing removed, Listed for rent",
  everyRowOfThisHomesTax: "Every row of this home's tax history table",
  propertyTaxPaid: "Property tax paid",
  // api/_lib/listingPhoto.js
  thePageTookTooLongTo2: "The page took too long to load.",
  // api/_lib/marketListings.js
  forSaleByOwner: "For sale by owner",
  forSaleByAgent: "For sale by agent",
  // api/_lib/publicRecords/fetcher.js
  http: (status) => `HTTP ${status}`,
  unsupportedState: (stateCode) => `Unsupported state: ${stateCode}`,
  requestFailed: "Request failed",
  // api/_lib/publicRecords/handler.js
  unauthorized: "Unauthorized",
  weeklyPublicRecordsSyncFailed: "Weekly public records sync failed.",
  methodNotAllowed: "Method not allowed",
  logInToTheCrmTo: "Log in to the CRM to use Public Records.",
  couldntCheckYourAccount: "Couldn't check your account.",
  provideAValid2LetterUs: "Provide a valid 2-letter US state code.",
  failedToPullPublicRecordsFor: (state) =>
    `Failed to pull public records for ${state}.`,
  failedToPullPublicRecordsFor2:
    "Failed to pull public records for all states.",
  skipTraceLookupFailed: "Skip trace lookup failed.",
  batchSkipTraceFailed: "Batch skip trace failed.",
  provideARecordOrRecordsArray:
    "Provide a record or records array to skip trace.",
  unknownPublicRecordsAction: (action) =>
    `Unknown public records action: "${action}".`,
  // api/_lib/publicRecords/skipTrace.js
  noPubliclyIndexedPhoneNumberWas:
    "No publicly indexed phone number was found automatically for this address yet. You can check the links below or add a number manually.",
  via: (value) => ` via ${value}`,
  foundPhoneAndEmailAndSaved: (length, value, length2, value2, srcText) =>
    `Found ${length} phone${value} and ${length2} email${value2}${srcText} and saved to lead.`,
  foundOwnerAutomaticallyAndSavedNo: (foundOwnerName) =>
    `Found owner "${foundOwnerName}" automatically and saved. No public phone was indexed yet.`,
  theLookupDidntFinishASearch:
    " The lookup didn't finish: a search service failed or is out of credits, so try again later.",
  // api/_lib/publicRecords/weeklySync.js
  pullFailed: "Pull failed",
  // api/_lib/scraper.js
  isOutOfCredits: (value) => `${value} is out of credits.`,
  firecrawlFailed: (status) => `Firecrawl failed (${status})`,
  crawl4aiFailed: (reason) => `Crawl4AI failed (${reason})`,
  jinaFailed: (message) => `Jina failed (${message})`,
  // api/_lib/voice/sms.js
  notAValidUsPhoneNumber: "Not a valid US phone number.",
  messageCannotBeEmpty: "Message cannot be empty.",
  messageIsTooLongMax1: "Message is too long (max 1,600 characters).",
  thisNumberIsOnTheDo: "This number is on the Do Not Call / STOP opt-out list.",
  smsStopOptOut: "SMS STOP opt-out",
  // api/_lib/wpLeads/deleteLead.js
  emailOrWpleadidRequired: "email or wpLeadId required",
  wordpressSiteUrlNotConfigured: "WORDPRESS_SITE_URL not configured",
  noEmailFallback: "no email fallback",
  failedToDeleteFromWordpress: "Failed to delete from WordPress",
  // api/_lib/wpLeads/fetchLeads.js
  wordpressFetchFailed: "WordPress fetch failed",
  noWordpressLeadListRouteReturned: (value) =>
    `No WordPress lead list route returned leads. Tried: ${value}`,
  failedToFetchWordpressLeads: "Failed to fetch WordPress leads",
  // api/exchange-code.js
  missingCodeOrRedirecturi: "Missing code or redirectUri",
  serverNotConfigured: "Server not configured",
  failedToExchangeCodeForToken: "Failed to exchange code for token",
  // api/fetch-events.js
  missingAccessToken: "Missing access token",
  failedToFetchCalendarEvents: "Failed to fetch calendar events",
  // api/lead-webhook.js
  newPpcLeadSubmitted: "New PPC lead submitted",
  newPpcLeadSubject: (sellerName) =>
    `New PPC lead${sellerName ? `: ${sellerName}` : ""}`,
  leadEmailLabels: {
    sellerName: "Name",
    email: "Email",
    phone: "Phone",
    address: "Address",
    source: "Source",
    dealType: "Deal Type",
    agentName: "Agent",
    agentPhone: "Agent Phone",
    url: "Listing URL",
    notes: "Notes",
  },
  leadCondition: (condition) => `Condition: ${condition}`,
  leadTimeline: (timeline) => `Timeline: ${timeline}`,
  name: (sellerName) => `Name: ${sellerName}`,
  email: (email) => `Email: ${email}`,
  phone: (phone) => `Phone: ${phone}`,
  address: (address) => `Address: ${address}`,
  source: (source) => `Source: ${source}`,
  dealType: (dealType) => `Deal Type: ${dealType}`,
  listingUrl: (url) => `Listing URL: ${url}`,
  notes: (notes) => `Notes: ${notes}`,
  internalError: "Internal error",
  webhookUserIdNotConfigured: "WEBHOOK_USER_ID not configured",
  leadMustHaveAtLeastAn:
    "Lead must have at least an address, name, email, or phone",
  failedToSaveLead: "Failed to save lead",
  // api/market-listings.js
  enterThePropertysFullAddress: "Enter the property's full address.",
  loadingThePropertyHistoryFailed: "Loading the property history failed.",
  loadingTheListingPhotoFailed: "Loading the listing photo failed.",
  loadingTheHomesDetailsFailed: "Loading the home's details failed.",
  chooseACityOrStateAnd: "Choose a city or state, and a keyword to search for.",
  loadingListingsFailed: "Loading listings failed.",
  // api/refresh-token.js
  missingRefreshToken: "Missing refresh token",
  failedToRefreshToken: "Failed to refresh token",
  // api/run-comps.js
  typeTheClauseUpToCharacters: (value) =>
    `Type the clause (up to ${value} characters).`,
  missingAnthropicApiKey: "Missing ANTHROPIC_API_KEY.",
  writingTheClauseFailed: "Writing the clause failed.",
  missingSerperApiKey: "Missing SERPER_API_KEY.",
  runningCompsFailed: "Running comps failed.",
  // api/send-email.js
  emailIsNotConfiguredSetGmail: (user) =>
    `Email is not configured. Set GMAIL_APP_PASSWORD (an app password for ${user}).`,
  toemailSubjectAndTextcontentAreRequired:
    "toEmail, subject, and textContent are required.",
  gmailCouldNotSendTheEmail: (message) =>
    `Gmail could not send the email: ${message}`,
  // api/send-invoice.js
  resendApiKeyNotConfigured: "Resend API key not configured.",
  missingRequiredFields: "Missing required fields.",
  sendFailed: "Send failed.",
  // api/send-scheduled-invoices.js
  firebaseAdminNotConfiguredSetFirebase:
    "Firebase Admin not configured. Set FIREBASE_SERVICE_ACCOUNT.",
  noPaymentsDueToday: "No payments due today",
  // api/send-scheduled-lead-emails.js
  emailIsNotConfiguredMissingGmail:
    "Email is not configured. Missing GMAIL_APP_PASSWORD.",
  firebaseAdminNotConfiguredSetFirebase2:
    "Firebase Admin not configured. Set FIREBASE_SERVICE_ACCOUNT (or the individual FIREBASE_* vars).",
  weeklySyncFailed: "Weekly sync failed",
  noAutomationEmailsDue: "No automation emails due",
  missingEmailOrInvalidStep: "Missing email or invalid step",
  // api/voice.js
  thePowerDialerIsntSetUp: (value) =>
    `The power dialer isn't set up yet (missing ${value}).`,
  thisAccountCantPlaceCalls: "This account can't place calls.",
  smsIsNotConfiguredYetCheck:
    "SMS is not configured yet (check TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_MESSAGING_SERVICE_SID or TWILIO_SMS_FROM).",
  thisAccountCantSendMessages: "This account can't send messages.",
  unknownAction: (action) => `Unknown action "${action}"`,
  firebaseAdminIsNotConfigured: "Firebase Admin is not configured.",
  invalidJson: "Invalid JSON",
  aValidDialerCallerId: "a valid DIALER_CALLER_ID",
};

export const APP_TEXT = {
  // firebase/doNotCallStore.js
  addedFromTheCrm: "Added from the CRM",
  noValidPhoneNumber: "No valid phone number.",
  // firebase/firestoreService.js
  partOfIsMissing: (name) => `Part of "${name}" is missing.`,
  localEmailApiIsNotRunning:
    "Local email API is not running. Stop the server and run npm run dev so localhost:3001 starts.",
  emailApiRouteWasNotFound:
    "Email API route was not found. For local testing, stop the server and run npm run dev so the API server starts.",
  failedToSendEmailHttp: (status) => `Failed to send email (HTTP ${status})`,
  activateYourYouWinEstatesCrm: "Activate your You Win Estates CRM account",
  welcomeToYouWinEstatesCrm: (link) =>
    `Welcome to You Win Estates CRM.\n\nActivate your account here:\n${link}\n\nThis link expires in 7 days.`,
  anAccountWithThisEmailAlready: "An account with this email already exists.",
  anAccountWithThisUsernameAlready:
    "An account with this username already exists.",
  activationLinkIsInvalidOrHas:
    "Activation link is invalid or has already been used.",
  activationLinkHasAlreadyBeenUsed: "Activation link has already been used.",
  activationLinkExpiredPleaseSignUp:
    "Activation link expired. Please sign up again.",
  connectionTimedOutCheckFirebaseConfiguration:
    "Connection timed out. Check Firebase configuration.",
  incorrectUsernameOrPassword: "Incorrect username or password.",
  pleaseActivateYourAccountFromThe:
    "Please activate your account from the email we sent you.",
  yourPasswordResetCode: "Your password reset code",
  yourOneTimeResetCodeIs: (otp) =>
    `Your one-time reset code is: ${otp}\n\nThis code expires in 15 minutes. If you did not request this, ignore this email.`,
  noResetRequestFoundPleaseRequest:
    "No reset request found. Please request a new code.",
  thisCodeHasAlreadyBeenUsed:
    "This code has already been used. Please request a new one.",
  codeExpiredPleaseRequestANew: "Code expired. Please request a new one.",
  incorrectCodePleaseTryAgain: "Incorrect code. Please try again.",
  accountNotFound: "Account not found.",
  thisRecordIsTooLargeTo: "This record is too large to save.",
  couldntFindThisRecordInThe: "Couldn't find this record in the list.",
  // firebase/importedListingsStore.js
  signInToImportHomes: "Sign in to import homes.",
  // firebase/listingCompsStore.js
  signInToSaveComps: "Sign in to save comps.",
  signInToSaveNotes: "Sign in to save notes.",
  // hooks/useColumnResize.js
  dragToResizeDoubleClickTo: "Drag to resize · double-click to reset",
  // services/clauseService.js
  theClauseServiceIsntReachableRunning:
    "The clause service isn't reachable. Running locally? Start the app with `npm run dev` so the API server runs too.",
  writingTheClauseFailed: (status) => `Writing the clause failed (${status})`,
  // services/dialerService.js
  requestFailed: (status) => `Request failed (${status})`,
  // services/listingPhotoService.js
  loadingTheListingPhotoFailed: (status) =>
    `Loading the listing photo failed (${status}).`,
  // services/marketListingsService.js
  theListingsServiceWasntFoundRunning:
    "The listings service wasn't found. Running locally? Restart `npm run dev` so the API server picks it up.",
  theListingsServiceIsntReachableRunning:
    "The listings service isn't reachable. Running locally? Start the app with `npm run dev` so the API server runs too.",
  loadingListingsFailed: (status) => `Loading listings failed (${status})`,
  // services/primeRateService.js
  http: (status) => `HTTP ${status}`,
  unexpectedAnswerFromTheNewYork: "Unexpected answer from the New York Fed",
  // services/propertyHistoryService.js
  thePropertyHistoryServiceIsntReachable:
    "The property history service isn't reachable. Running locally? Start the app with `npm run dev` so the API server runs too.",
  thePropertyHistoryServiceWasntFound:
    "The property history service wasn't found. Running locally? Restart `npm run dev` so the API server picks it up.",
  loadingThePropertyHistoryFailed: (status) =>
    `Loading the property history failed (${status})`,
  // services/publicRecordsService.js
  thePublicRecordsApiWasntFound:
    "The Public Records API wasn't found. Running locally? Restart `npm run dev` so the API server picks up the route.",
  thePublicRecordsServiceIsntReachable:
    "The Public Records service isn't reachable. Running locally? Start the app with `npm run dev`.",
  publicRecordsRequestFailed: (status) =>
    `Public Records request failed (${status})`,
  // services/smsService.js
  failedToSendSmsHttp: (status) => `Failed to send SMS (HTTP ${status}).`,
  // utils/attachments.js
  isLargerThanChooseASmaller: (name, value) =>
    `"${name}" is larger than ${value}. Choose a smaller file.`,
  // utils/buyerReportShared.js
  asPlanned: "As planned",
  resellsFor5Less: "Resells for 5% less",
  rentsFor10Less: "Rents for 10% less",
  expensesRun20Over: "Expenses run 20% over",
  thinReturn: "Modest return",
  repairsRun20Over: "Repairs run 20% over",
  takes3MonthsLonger: "Takes 3 months longer",
  strongDeal: "Strong deal",
  goodDeal: "Good deal",
  thinMargin: "Thin margin",
  noProfitAtTheTopPrice: "No profit at the top price",
  // utils/compressImage.js
  couldntBeReadAsAnImage: (name) => `"${name}" couldn't be read as an image.`,
  couldntBeConvertedFromHeic: (name) =>
    `"${name}" couldn't be converted from HEIC.`,
  isTooLargeToSaveEven: (name) =>
    `"${name}" is too large to save, even compressed.`,
  // utils/googleMapsLoader.js
  viteGooglePlacesApiKeyIs: "VITE_GOOGLE_PLACES_API_KEY is not set",
  failedToLoadGoogleMapsScript: "Failed to load Google Maps script",
  // utils/publicRecordsShared.js
  taxDelinquent: "Tax Delinquent",
  taxDelinq: "Tax Delinq.",
  delinquentPropertyTaxesTaxLiensOr:
    "Delinquent property taxes, tax liens, or tax foreclosure parcels",
  probate: "Probate",
  estateFilingsInheritedHomesAndProbate:
    "Estate filings, inherited homes, and probate property transfers",
  vacant: "Vacant",
  registeredVacantBuildingsAbandonedHomesAnd:
    "Registered vacant buildings, abandoned homes, and unoccupied properties",
  distressed: "Distressed",
  blightViolationsCondemnationsDemolitionPipelineA:
    "Blight violations, condemnations, demolition pipeline, and severe code enforcement",
  // utils/smsShared.js
  hiImReachingOutAboutIs: (subject) =>
    `Hi, I'm reaching out about ${subject}. Is it still available? This is my text-only number — if you'd like to call me, please call 347-450-3572.`,
  // utils/sniperShared.js
  cashOnly: "cash only",
  fixerTlc: "fixer / TLC",
  needsWork: "needs work",
  motivatedSeller: "motivated seller",
  bringAllOffers: "bring all offers",
  estateProbate: "estate / probate",
  rehabInvestor: "rehab / investor",
  pricedToSell: "priced to sell",
  tenantOccupied: "tenant occupied",
  newlyRenovated: "newly renovated",
  moveInReady: "move-in ready",
  newConstruction: "new construction",
  highestAndBest: "highest and best",
  firmOnPrice: "firm on price",
  noLowballers: "no lowballers",
  noWholesalers: "no wholesalers",
  noInvestors: "no investors",
  doNotContact: "do not contact",
  brandNewKitchen: "brand new kitchen",
  yourListing: "your listing",
  hasBeenOnTheMarketFor: (daysOnMarket) =>
    ` has been on the market for ${daysOnMarket} days`,
  isStillOnTheMarket: " is still on the market",
  // utils/utils.js
  newLeadNeedsCompReview: "New lead. Needs comp review.",
};

export const AUTH_TEXT = {
  // auth/AuthGate.jsx
  accountActivatedYouCanNowSign: "Account activated. You can now sign in.",
  couldNotActivateAccount: "Could not activate account.",
  passwordsDoNotMatch: "Passwords do not match.",
  passwordMustBeAtLeast4: "Password must be at least 4 characters.",
  accountCreatedButWeCouldntSend: (submittedEmail) =>
    `Account created, but we couldn't send the activation email to ${submittedEmail}. Sign up again with the same email to resend it.`,
  activationEmailSentToActivateYour: (submittedEmail) =>
    `Activation email sent to ${submittedEmail}. Activate your account before signing in.`,
  unableToCreateAccount: "Unable to create account.",
  unableToSignIn: "Unable to sign in.",
  ifIsRegisteredA6Digit: (resetEmail) =>
    `If ${resetEmail} is registered, a 6-digit code was sent. Check your inbox.`,
  couldNotSendResetCode: "Could not send reset code.",
  passwordUpdatedYouCanNowSign: "Password updated. You can now sign in.",
  couldNotResetPassword: "Could not reset password.",
  signInToYouWinEstates: "Sign in to You Win Estates",
  closeLoginModal: "Close login modal",
  backToHome: "Back to Home",
  signInToYourCrm: "Sign in to your CRM",
  accessYourDealsBuyersAndNotes: "Access your deals, buyers, and notes.",
  username: "Username",
  password: "Password",
  hidePassword: "Hide password",
  showPassword: "Show password",
  pleaseWait: "Please wait...",
  signIn: "Sign In",
  createAccount: "Create account",
  forgotPassword: "Forgot password?",
  createYourAccount: "Create your account",
  activateByEmailThenSignIn:
    "Activate by email. An admin will review and approve your access.",
  firstName: "First Name",
  firstName2: "First name",
  lastName: "Last Name",
  lastName2: "Last name",
  email: "Email",
  youExampleCom: "you@example.com",
  confirmPassword: "Confirm Password",
  repeatPassword: "Repeat password",
  creating: "Creating...",
  createAccount2: "Create Account",
  backToSignIn: "← Back to sign in",
  resetPassword: "Reset password",
  enterYourAccountEmailAndWell:
    "Enter your account email and we'll send you a reset code.",
  sending: "Sending...",
  sendCode: "Send Code",
  enterNewPassword: "Enter new password",
  n6DigitCode: "6-digit code",
  newPassword: "New password",
  confirmPassword2: "Confirm password",
  repeatNewPassword: "Repeat new password",
  updating: "Updating...",
  setNewPassword: "Set New Password",
  resendCode: "← Resend code",
};

export const BUYERS_TEXT = {
  // buyers/components/BuyerData.jsx
  clearSelection: "Clear selection",
  selectAllBuyers: (length) => `Select all ${length} buyers`,
  selectAllBuyers2: "Select all buyers",
  name: "Name",
  email: "Email",
  state: "State",
  city: "City",
  buys: "Buys",
  phoneNumber: "Phone Number",
  notes: "Notes",
  noBuyersFound: "No buyers found.",
  selectBuyer: "Select buyer",
  save: "Save",
  editEmail: "Edit Email",
  editTypes: "Edit Types",
  editPhone: "Edit Phone",
  editNotes: "Edit Notes",
  showing: "Showing",
  to: "to",
  of: "of",
  resultsTotalBuyers: "results (Total Buyers:",
  // buyers/components/BuyerDetailModal.jsx
  buyerDetails: "Buyer Details",
  cancel: "Cancel",
  saving: "Saving…",
  saveChanges: "Save Changes",
  fullName: "Full Name",
  johnSmith: "John Smith",
  johnExampleCom: "john@example.com",
  cityTheyBuyIn: "City (They buy in)",
  austin: "Austin",
  propertyTypesTheyBuy: "Property Types They Buy",
  addAnyNotesAboutThisBuyer: "Add any notes about this buyer...",
  // buyers/components/BuyerFilters.jsx
  findBuyer: "Find Buyer",
  searchBuyersByNameEmailPhone: "Search buyers by name, email, phone, city...",
  filterByState: "Filter by State",
  filterByType: "Filter by Type",
  composeEmail: "Compose Email (",
  delete: "Delete (",
  // buyers/components/BuyerForm.jsx
  addBuyer: "Add Buyer",
  maintainYourListOfCashBuyers:
    "Maintain your list of cash buyers and investors.",
  saveBuyer: "Save Buyer",
  // buyers/components/Buyers.jsx
  aBuyerWithThisAlreadyExists: (field, field2) =>
    `A buyer with this ${field} already exists. Please choose a different ${field2}.`,
  unableToUpdateBuyerCheckYour:
    "Unable to update buyer. Check your database connection.",
  aBuyerWithThisNameAlready: "A buyer with this name already exists.",
  aBuyerWithThisEmailAlready: "A buyer with this email already exists.",
  aBuyerWithThisPhoneNumber: "A buyer with this phone number already exists.",
  pleaseFillOutFullNameEmail: "Please fill out Full Name, Email, and State.",
  unableToSaveBuyerCheckYour:
    "Unable to save buyer. Check your database connection.",
  all: "All",
  deleteBuyerThisCannotBeUndone: (size, value) =>
    `Delete ${size} buyer${value}? This cannot be undone.`,
  someBuyersCouldNotBeDeleted:
    "Some buyers could not be deleted. Check your database connection.",
  totalBuyers: "Total Buyers",
  buyersIn: (state) => `Buyers in ${state}`,
  withEmail: "With Email",
  mailMergeReady: "mail merge ready",
  addedThisMonth: "Added This Month",
  statesCovered: "States Covered",
  // buyers/components/MailMergeModal.jsx
  youWinEstates: "You Win Estates",
  http: (status) => `HTTP ${status}`,
  ankitJainOwnerYouWinEstates:
    "Ankit Jain\nOWNER | YOU WIN ESTATES LLC\nM: 206-822-8019",
  propertyAvailableInInterested: (stateLabel) =>
    `Property available in ${stateLabel} — interested?`,
  propertyAvailableInterested: "Property available — interested?",
  bedsBaths: (beds, baths) => `${beds} Beds / ${baths} Baths`,
  iWantedToReachOutAbout:
    "I wanted to reach out about a property that may be a good fit for you.",
  estRepairs: (repairs) => `Est. Repairs: ${repairs}`,
  photosAndDetails: (photosLink) => `Photos and details: ${photosLink}`,
  replyIfYoudLikeMoreInfo:
    "Reply if you'd like more info or to schedule a walkthrough.",
  attachmentsCanTotalUpToThese: (value, total) =>
    `Attachments can total up to ${value} — these come to ${total}. Share bigger files as a link (e.g. Google Drive).`,
  couldntReadThatFileTryAgain: "Couldn't read that file. Try again.",
  composeEmailBuyerSelected: (length, value) =>
    `Compose Email — ${length} buyer${value} selected`,
  close: "Close",
  sending: "Sending",
  sendToBuyer: (length, value) => `Send to ${length} Buyer${value}`,
  successfullySentTo: "Successfully sent to",
  buyer: "buyer",
  sentTo: "Sent to",
  failed: ". Failed:",
  dealEmail: "Deal Email",
  regularEmail: "Regular Email",
  sHave: "s have",
  has: " has",
  noEmailAddressAndWillBe: "no email address and will be skipped.",
  recipients: "Recipients (",
  noSelectedBuyersHaveAnEmail: "No selected buyers have an email address.",
  emailExampleCom: "email@example.com",
  editEmail2: "Edit email",
  removeFromThisSend: "Remove from this send",
  propertyDetails: "Property Details",
  propertyAddress: "Property Address *",
  eG123MainStAtlanta: "e.g. 123 Main St, Atlanta, GA 30301",
  price: "Price",
  eG85000: "e.g. $85,000",
  arv: "ARV",
  eG160000: "e.g. $160,000",
  repairs: "Repairs",
  eG25000: "e.g. $25,000",
  beds: "Beds",
  eG3: "e.g. 3",
  baths: "Baths",
  eG2: "e.g. 2",
  photosDetailsLink: "Photos / Details Link",
  eGHttpsDriveGoogleCom: "e.g. https://drive.google.com/...",
  subject: "Subject",
  emailPreview: "Email Preview",
  editedSentToEveryRecipientGreeted:
    "(edited — sent to every recipient, greeted by their own first name)",
  personalizedFor: (fullName) => `(personalized for ${fullName})`,
  subject2: "Subject:",
  subject3: "Subject *",
  eGQuickQuestionForYou: "e.g. Quick question for you",
  message: "Message *",
  typeYourMessageHere: "Type your message here…",
  preview: "Preview",
  attachments: "Attachments",
  remove: (filename) => `Remove ${filename}`,
  attachFiles: "Attach files",
};

export const CALENDAR_TEXT = {
  // calendar/FollowUpCalendar.jsx
  untitledEvent: "Untitled Event",
  followUpCalendar: "Follow-Up Calendar",
  close: "Close",
  closeCalendar: "Close calendar",
  // calendar/GoogleCalendarAuth.jsx
  failedToAuthorizeWithGoogleCalendar:
    "Failed to authorize with Google Calendar",
  failedToConnectToGoogleCalendar:
    "Failed to connect to Google Calendar. Try again.",
  failedToInitiateSignInCheck:
    "Failed to initiate sign-in. Check your configuration.",
  connectGoogleCalendar: "Connect Google Calendar",
  signInWithYourGoogleAccount:
    "Sign in with your Google account to sync calendar events",
  signingIn: "Signing in...",
  connectedAccounts: "Connected Accounts",
  disconnect: "Disconnect",
  // calendar/components/AddAccountModal.jsx
  addAccountToCalendar: "Add Account to Calendar",
  accountNameOrEmail: "Account Name or Email",
  enterAccountNameOrEmail: "Enter account name or email",
  cancel: "Cancel",
  addAccount: "Add Account",
  // calendar/components/CalendarControls.jsx
  previousMonth: "Previous month",
  nextMonth: "Next month",
  // calendar/components/CalendarDay.jsx
  clickToSeeAllEventsFor: "Click to see all events for this day",
  // calendar/components/CalendarGrid.jsx
  sun: "Sun",
  mon: "Mon",
  tue: "Tue",
  wed: "Wed",
  thu: "Thu",
  fri: "Fri",
  sat: "Sat",
  // calendar/components/CalendarSidebar.jsx
  accounts: "Accounts",
  myAccount: "My Account",
  primary: "Primary",
  removeAccount: "Remove account",
  upcomingFollowUps: "Upcoming Follow-Ups",
  // calendar/components/DayEventsModal.jsx
  eventsFor: "Events for",
  // calendar/components/EventDetailsModal.jsx
  type: "Type:",
  leadFollowUp: "Lead Follow-up",
  date: "Date:",
  source: "Source:",
  dealClosed: "Deal Closed",
  googleCalendar: "Google Calendar",
  time: "Time:",
  description: "Description:",
};

export const CRM_TEXT = {
  // crm/components/Crm.jsx
  theDealStaysInTheCrm: (address) => `${address} The deal stays in the CRM.`,
  moveToItWillBeRemoved: (address, tab) =>
    `Move ${address} to ${tab}? It will be removed from the CRM, with its contracts and photos.`,
  noDealsShareAnAddress: "No deals share an address.",
  removeDuplicate: (count, count2) =>
    `Remove ${count} duplicate ${count2}?\n\n`,
  moreThanOneDeal: (length, value) => `${length} ${value} more than one deal. `,
  theDealWithTheMostDetails:
    "The deal with the most details is kept for each, and any details only the others had are copied to it. ",
  theOthersAreDeletedWithTheir:
    "The others are deleted, with their contracts and photos.",
  removedDuplicate: (size, size2) => `Removed ${size} duplicate ${size2}.`,
  copiedMissingDetailsTo: (size, size2) =>
    `Copied missing details to ${size} ${size2}.`,
  couldntBeRemovedTryAgain: (failed) =>
    `${failed} couldn't be removed — try again.`,
  youHaveBeenLoggedOutAfter:
    "You have been logged out after 30 minutes of inactivity.",
  signingYouIn: "Signing you in…",
  addPropertyLead: "Add Property Lead",
  youWinEstates: "You Win Estates",
  n2026YouWinEstates: "© 2026 You Win Estates",
  proprietaryCrm: "Proprietary CRM",
  thisDeal: "this deal",
  addressHas: "address has",
  addressesHave: "addresses have",
  // crm/components/CrmHeader.jsx
  dashboard: "Dashboard",
  leads: "Leads",
  dealAnalyzer: "Deal Analyzer",
  onMarketDeals: "On Market Deals",
  publicRecords: "Public Records",
  hedgeFunds: "Hedge Funds",
  pmlDeals: "PML Deals",
  titleCompanies: "Title Companies",
  rentalManagement: "Rental Management",
  mortgageCalculator: "Mortgage Calculator",
  buyersList: "Buyers List",
  invoiceGenerator: "Invoice Generator",
  primeRate: (value) => `Prime rate ${value}%`,
  usPrimeRateAsOf: (asOf, value) => `US prime rate as of ${asOf}${value}`,
  usPrimeRate: "US prime rate",
  openNavigation: "Open navigation",
  prime: "Prime",
  closeNavigation: "Close navigation",
  collapseSidebar: "Collapse sidebar",
  expandSidebar: "Expand sidebar",
  mainNavigation: "Main navigation",
  about: "About",
  editProfile: "Edit Profile",
  signOut: "Sign Out",
  openProfileMenu: "Open profile menu",
  profile: "Profile",
  switchToLightTheme: "Switch to light theme",
  switchToDarkTheme: "Switch to dark theme",
  lightMode: "Light Mode",
  darkMode: "Dark Mode",
  couldntLoadTodaysRate: " (couldn't load today's rate)",
  // crm/components/DashboardReminders.jsx
  today: "Today",
  tomorrow: "Tomorrow",
  nextWeek: "Next Week",
  previousMonth: "Previous month",
  nextMonth: "Next month",
  couldntLoadYourRemindersCheckYour:
    "Couldn't load your reminders. Check your connection and refresh the page.",
  pleaseEnterWhatYouWantTo: "Please enter what you want to be reminded about.",
  pleaseChooseADate: "Please choose a date.",
  couldNotSaveReminder: "Could not save reminder.",
  couldntMarkAsDoneTryAgain: (text) =>
    `Couldn't mark "${text}" as done. Try again.`,
  couldntDeleteTryAgain: (text) => `Couldn't delete "${text}". Try again.`,
  dueReminders: "Due reminders",
  overdueReminder: "Overdue Reminder",
  reminderToday: "Reminder Today",
  done: "Done",
  editReminder: (text) => `Edit reminder ${text}`,
  editReminder2: "Edit reminder",
  deleteReminder: (text) => `Delete reminder ${text}`,
  deleteReminder2: "Delete reminder",
  reminders: "Reminders",
  dueToday: (length, value) => `${length} due today${value}`,
  upcomingScheduled: (length) => `${length} upcoming scheduled`,
  stayOnTopOfFollowUps: "Stay on top of follow-ups and deadlines",
  upcomingReminders: "Upcoming Reminders (",
  addReminder: "Add Reminder",
  editReminder3: "Edit Reminder",
  cancel: "Cancel",
  saving: "Saving…",
  saveChanges: "Save Changes",
  saveReminder: "Save Reminder",
  reminder: "Reminder *",
  eGCallJohnSmithAbout: "e.g. Call John Smith about 123 Main St offer",
  date: "Date *",
  pickReminderDate: "Pick reminder date",
  notesOptional: "Notes (optional)",
  extraDetailsPhoneNumberOrProperty:
    "Extra details, phone number, or property address…",
  upcoming: (length) => ` · ${length} upcoming`,
  // crm/components/ProfileModal.jsx
  saveProfile: "Save Profile",
  profilePhoto: "Profile Photo",
  profilePreview: "Profile preview",
  removePhoto: "Remove Photo",
  firstName: "First Name",
  firstName2: "First name",
  lastName: "Last Name",
  lastName2: "Last name",
  // crm/components/data/DealRow.jsx
  address: "Address",
  arv: "ARV",
  mao: "MAO",
  rehab: "Rehab",
  offerSent: "Offer Sent",
  seller: "Seller",
  // crm/components/data/comps/CompsNoteView.jsx
  arvEstimate: "ARV estimate",
  zestimateRedfinAverage: "Zestimate · Redfin · average",
  rentEstimate: "Rent estimate",
  mo: "/mo",
  property: "Property",
  noComps: "No comps",
  topComp: (length, value) => `Top ${length} comp${value}`,
  run: "· run",
  rules: "Rules:",
  sqFt: (ppsf) => ` · ${ppsf}/sq ft`,
  viewOn: "View on",
  // crm/components/data/comps/RunCompsModal.jsx
  savedToTheDealsNotes: "Saved to the deal's notes",
  useArvSqFt: "Use ARV & Sq Ft",
  compsRanButTheNoteCouldnt: "Comps ran, but the note couldn't be saved.",
  couldntSaveTheCompsTryAgain: "Couldn't save the comps. Try again.",
  couldntSendTheRequestToMuse: "Couldn't send the request to Muse.",
  couldntCancelTheRequestTryAgain: "Couldn't cancel the request. Try again.",
  museCouldntFindComps: "Muse couldn't find comps.",
  theRequestWasCancelled: "The request was cancelled.",
  couldntLoadTheCompsRequest: "Couldn't load the comps request.",
  comps: (address) => `Comps — ${address}`,
  cancelRequest: "Cancel request",
  askMuseAgain: "Ask Muse again",
  saved: "Saved",
  saveComps: "Save comps",
  inUse: "In use",
  useLotValue: "Use lot value",
  useArv: "Use ARV",
  savesTheCompsAndFillsThis: "Saves the comps and fills this value in Analyze",
  filledInSaveChangesToKeep: "Filled in — Save Changes to keep",
  close: "Close",
  museIsFindingCompsYouCan:
    "Muse is finding comps… You can close this window; click Run comps again later to see them.",
  waitingForMuseToPickThis:
    "Waiting for Muse to pick this up. Muse checks every few minutes. You can close this window; click Run comps again later to see the comps.",
  askingMuseForComps: "Asking Muse for comps…",
  museAnswered: "Muse answered",
  butTheAnswerWasSentBack: ", but the answer was sent back to fix:",
  lotValueOfNewBuilds: (value) => `Lot value (${value}% of new builds)`,
  newBuildsAverageOf: "New builds, average of",
  sold: "sold",
  zestimateRedfinEstimate: "Zestimate · Redfin Estimate",
  bd: "bd ·",
  ba: "ba ·",
  sqFt2: "sq ft",
  lotSqFt: (lotSqft) => ` · lot ${lotSqft} sq ft`,
  builtAnnualTax: "Built · Annual tax",
  foundByMuse: " · found by Muse",
  in: (took) => ` in ${took}`,
  museFoundNoComps: "Muse found no comps.",
  theListingSite: "the listing site",
  // crm/components/data/crm_table.jsx
  thisSellerIsMarkedDoNot: "This seller is marked Do Not Call.",
  thisDealHasNoPhoneNumber: "This deal has no phone number that can be dialed.",
  thisDealIsNoLongerOn: "This deal is no longer on the Dashboard.",
  active: "Active",
  potentialDeals: "Potential Deals",
  inProgress: "In Progress",
  inactive: "Inactive",
  closed: "Closed",
  closedIn: "Closed In",
  phone: "Phone",
  called: "Called",
  showing: "Showing",
  of: "of",
  results: "results",
  // crm/components/data/hooks/useContractManager.js
  pleaseChoosePdfOdfOdtOr:
    "Please choose PDF, ODF/ODT, or image files for the contract.",
  isLargerThanChooseSmallerFiles: (name, value) =>
    `"${name}" is larger than ${value}. Choose smaller files.`,
  unableToUploadContractCheckYour: (detail) =>
    `Unable to upload contract. Check your database connection.${detail}`,
  deleteContractFor: (value, address) =>
    `Delete contract${value} for ${address}?`,
  // crm/components/data/hooks/useDealUpdater.js
  unableToSaveContractCheckYour: (detail) =>
    `Unable to save contract. Check your database connection.${detail}`,
  cannotCloseOfferMustBeAccepted:
    "Cannot Close: Offer must be 'Accepted', and 'Assigned' must be 'Yes'.",
  enterTheCloseDateMmDd: "Enter the close date (MM/DD/YYYY).",
  pleaseEnterAValidCloseDate:
    "Please enter a valid close date in MM/DD/YYYY format.",
  unableToUpdatePropertyCheckYour:
    "Unable to update property. Check your database connection.",
  // crm/components/data/modals/AssignmentOptionsModal.jsx
  enterTheClosingDate: "Enter the closing date",
  enterTheEmdAmount: "Enter the EMD amount",
  enterTheInspectionDays: "Enter the inspection days",
  createAssignment: "Create Assignment",
  generate: "Generate",
  closingDate: "Closing Date",
  earnestMoneyDepositEmd: "Earnest Money Deposit (EMD)",
  earnestMoneyDeposit: "Earnest Money Deposit",
  assigneesAuthorizedRepresentativeOptional:
    "Assignee's Authorized Representative (optional)",
  nameOfThePersonSigningFor: "Name of the person signing for the buyer",
  assigneesAuthorizedRepresentative: "Assignee's Authorized Representative",
  inspectionPeriodDays0ForNone: "Inspection Period (days, 0 for none)",
  inspectionPeriod: "Inspection Period",
  // crm/components/data/modals/AssignmentPdfTemplate.jsx
  youWinEstates2: "YOU WIN ESTATES",
  realEstateInvestmentAcquisitions: "REAL ESTATE INVESTMENT & ACQUISITIONS",
  youWinEstatesLlc: "You Win Estates LLC",
  web: "Web:",
  email: "Email:",
  phone2: "Phone:",
  assignmentOfContract: "ASSIGNMENT OF CONTRACT",
  thisAssignmentOfContract: "This Assignment of Contract (",
  assignment: '"Assignment"',
  isEnteredIntoAndMadeEffective:
    ") is entered into and made effective as of the date of final mutual acceptance execution below (",
  effectiveDate: '"Effective Date"',
  byAndBetweenThePartiesSpecified:
    "), by and between the parties specified below:",
  assignorName: "Assignor Name:",
  assigneeNameS: "Assignee Name(s):",
  sellerNameS: "Seller Name(s):",
  propertyAddress: "Property Address:",
  recitalsOriginalAgreement: "RECITALS & ORIGINAL AGREEMENT",
  assignorAsBuyerEnteredIntoThat:
    "Assignor, as Buyer, entered into that certain Purchase and Sale Agreement (the",
  originalAgreement: '"Original Agreement"',
  withSellerDated: ") with Seller, dated",
  forThePurchaseOfTheProperty:
    ", for the purchase of the Property identified above. Pursuant to Section 6 (Successors, Assignment & Novation) of the Original Agreement, Assignor reserved the unrestricted right to assign the Original Agreement, and Seller consented in advance to such assignment. Assignor now desires to assign, and Assignee desires to accept, all of Assignor's rights, title, and interest in and to the Original Agreement upon the terms set forth herein.",
  assignmentPriceFinancialTerms: "ASSIGNMENT PRICE & FINANCIAL TERMS",
  assignmentPrice: "Assignment Price:",
  assigneeDeposit: "Assignee Deposit:",
  theAssignmentPriceIsTheTotal:
    "The Assignment Price is the total purchase price at which the Original Agreement is assigned to Assignee, and shall be paid by Assignee at closing in immediately available funds through the escrow or title agent. The Assignee Deposit shall be delivered to the escrow or title agent upon execution of this Assignment and shall be credited toward the Assignment Price at closing.",
  inspectionPeriodEarnestMoney: "Inspection Period & Earnest Money.",
  assigneeShallHave: "Assignee shall have",
  day: "day",
  days: "days",
  followingTheEffectiveDateToInspect:
    "following the Effective Date to inspect the Property (the",
  inspectionPeriod2: '"Inspection Period"',
  regardlessOfSection7TheAssignee:
    '). Regardless of Section 7, the Assignee Deposit shall remain fully refundable during the Inspection Period, and if Assignee delivers written notice of termination to Assignor on or before its expiration, this Assignment shall terminate and the Assignee Deposit shall be returned to Assignee in full. The Assignee Deposit shall become non-refundable ("go hard") only upon expiration of the Inspection Period, except in the event of Assignor\'s default.',
  assignmentOfRightsAssumptionOfObligations:
    "ASSIGNMENT OF RIGHTS & ASSUMPTION OF OBLIGATIONS",
  assignorHerebyAssignsTransfersAndConveys:
    "Assignor hereby assigns, transfers, and conveys to Assignee all of Assignor's rights, title, and interest in and to the Original Agreement, including the right to purchase the Property and any earnest money credits thereunder. Assignee hereby accepts such assignment and assumes and agrees to perform all of the covenants, duties, and obligations of the Buyer under the Original Agreement, including payment of all sums due and completion of closing within the timeline set forth in the Original Agreement.",
  releaseOfAssignor: "RELEASE OF ASSIGNOR",
  uponExecutionOfThisAssignmentAnd:
    "Upon execution of this Assignment and delivery of written notice to Seller, Assignor shall be fully and unconditionally released and discharged from all further liability, covenants, and performance under the Original Agreement, and Assignee shall stand in the place of Assignor as the Buyer for all purposes thereunder, in accordance with Section 6 of the Original Agreement.",
  closing: "CLOSING",
  closingShallOccurThroughTheEscrow:
    "Closing shall occur through the escrow or title agent designated under the Original Agreement, on or before",
  the: "(the",
  closingDate2: '"Closing Date"',
  unlessExtendedOrModifiedByThe:
    "), unless extended or modified by the parties in writing. Assignee shall execute all documents and deposit all funds required to complete the transaction.",
  representationsConditionOfProperty: "REPRESENTATIONS & CONDITION OF PROPERTY",
  assigneeAcknowledgesThatItHasReceived:
    'Assignee acknowledges that it has received a complete copy of the Original Agreement, has had the opportunity to inspect the Property, and accepts the Property in its present "AS-IS, WHERE-IS" condition, subject to the terms of the Original Agreement. Assignor makes no representations or warranties regarding the Property except as expressly stated in the Original Agreement.',
  defaultRemedies: "DEFAULT & REMEDIES",
  ifAssigneeDefaultsUnderThisAssignment:
    "If Assignee defaults under this Assignment, Assignor's sole and exclusive remedy shall be to retain the Assignee Deposit as liquidated damages and this Assignment shall terminate, with all rights under the Original Agreement reverting to Assignor. If Assignor defaults, Assignee may pursue all remedies allowed by law.",
  entireAgreement: "ENTIRE AGREEMENT",
  thisAssignmentTogetherWithTheOriginal:
    "This Assignment, together with the Original Agreement, constitutes the final and entire agreement between the parties regarding the subject matter hereof and supersedes all prior discussions, negotiations, representations, or oral agreements. No modification shall be binding unless made in writing and signed by both parties.",
  thisIsIntendedToBeA:
    "THIS IS INTENDED TO BE A LEGALLY BINDING CONTRACT. IF YOU DO NOT UNDERSTAND THE LEGAL EFFECT OF ANY PART OF THIS AGREEMENT, SEEK INDEPENDENT LEGAL COUNSEL BEFORE SIGNING.",
  assignor: "ASSIGNOR",
  company: "Company",
  authorizedRepresentative: "Authorized Representative",
  signature: "Signature",
  date2: "Date",
  assignee: "ASSIGNEE",
  printedNameCompany: "Printed Name / Company",
  youWinEstatesAssignmentOfContract: "YOU WIN ESTATES — ASSIGNMENT OF CONTRACT",
  // crm/components/data/modals/CancelDealOptionsModal.jsx
  enterTheEmdAmountToRefund: "Enter the EMD amount to refund.",
  sayHowTheEmdIsHandled: "Say how the EMD is handled.",
  cancelDeal: "Cancel Deal",
  back: "Back",
  generateRelease: "Generate Release",
  generatesTheMutualReleaseCancellationAgreement:
    "Generates the Mutual Release & Cancellation Agreement for the seller to sign.",
  sellerNameS2: "Seller Name(s)",
  sellersFirstAndLastName: "Seller's first and last name",
  sellerName: "Seller Name",
  agreementDate: "Agreement Date",
  escrowFileNoOptional: "Escrow / File No. (optional)",
  leftBlankToFillInBy: "Left blank to fill in by hand",
  escrowFileNo: "Escrow / File No.",
  refundInFullToBuyer: "Refund in full to Buyer",
  theEmdHeldByEscrowTitle: "The EMD held by escrow/title comes back to us.",
  noEmdWasDeposited: "No EMD was deposited",
  other: "Other",
  writeInHowItsHandled: "Write in how it's handled.",
  emdAmount: "EMD Amount",
  howTheEmdIsHandled: "How the EMD is handled",
  eG50ReleasedToSeller: "e.g. $50 released to Seller, $50 refunded to Buyer",
  // crm/components/data/modals/CommercialOfferPdfTemplate.jsx
  youWinEstatesAndOrAssigns: "You Win Estates, and/or assigns",
  mutualAcceptanceSellerBuyerSigned:
    "Mutual acceptance (Seller & Buyer signed)",
  keyTerms: "KEY TERMS",
  thePeriodsBelowControlWhereverThis:
    "The periods below control wherever this Agreement refers to them. Each period is editable: change the entry here and it applies throughout this Agreement. All periods are calendar days unless stated otherwise.",
  term: "TERM",
  period: "PERIOD",
  countedFrom: "COUNTED FROM",
  onOrBefore: (value) => `On or before ${value}`,
  removalDeadline: "Removal Deadline",
  earnestMoneyDelivery: "Earnest Money Delivery",
  twentyFour24Hours: "Twenty-four (24) hours",
  deliveryOfOfferToSeller: "Delivery of offer to Seller",
  httpsWwwUvinestatesCom: "https://www.uvinestates.com/",
  youwinestatesGmailCom: "youwinestates@gmail.com",
  commercialPurchaseAndSaleAgreement: "COMMERCIAL PURCHASE AND SALE AGREEMENT",
  thisCommercialPurchaseAndSaleAgreement:
    "This Commercial Purchase and Sale Agreement (",
  agreement: '"Agreement"',
  isEnteredIntoAndMadeEffective2:
    ") is entered into and made effective as of the date of final mutual acceptance and execution below (",
  buyerName: "Buyer Name:",
  purchasePriceFinancialTerms: "PURCHASE PRICE & FINANCIAL TERMS",
  purchasePrice: "Purchase Price:",
  earnestMoneyDepositEmd2: "\u00a0\u00a0 Earnest Money Deposit (EMD):",
  thePurchasePriceIsPaidFor:
    "The Purchase Price is paid for the lot and building only, as defined in Section 2, and no part of it is allocated to any equipment, inventory or other personal property. The Purchase Price shall be paid at closing in immediately available funds. The Earnest Money Deposit (EMD) shall be held by a mutually acceptable escrow or title agent and is fully refundable to Buyer during the Inspection Period.",
  propertyIncludedExcluded: "PROPERTY INCLUDED & EXCLUDED",
  aLotAndBuildingOnly: "(a) Lot and Building Only.",
  thisSaleCoversOnlyTheLand:
    "This sale covers only the land (lot) at the Property Address and the building and permanent improvements on it, including building systems permanently attached to the building such as HVAC, electrical, plumbing and lighting (together, the",
  property2: '"Property"',
  nothingElseIsSoldUnderThis: "). Nothing else is sold under this Agreement.",
  bExcludedItems: "(b) Excluded Items.",
  theFollowingAreExcludedFromThe:
    "The following are excluded from the sale and remain Seller's property: all equipment, machinery, tools, trade fixtures, furniture, complete inventory, supplies, vehicles, business signage, and any other personal property, together with Seller's business, goodwill, trade names, licenses, accounts and contracts (the",
  excludedItems: '"Excluded Items"',
  buyerDoesNotAssumeAnyOf:
    "). Buyer does not assume any of Seller's business operations, contracts, employees or liabilities. Seller shall deliver possession of the Property at closing vacant and free of all tenants and occupants, unless Buyer agrees otherwise in writing.",
  cRemovalOfEquipmentToolsAnd: "(c) Removal of Equipment, Tools and Inventory.",
  sellerShallAtSellersSoleExpense:
    "Seller shall, at Seller's sole expense, remove all equipment, tools and complete inventory, and all other Excluded Items, from the Property by the Removal Deadline stated in the Key Terms, and in all cases before closing. Seller shall leave the Property broom-clean and free of trash, debris, and any chemicals, fluids or waste from Seller's business. Seller shall not remove or damage any part of the building or its permanently attached systems while removing Excluded Items, and Seller is responsible for any damage caused by the removal. Any Excluded Items remaining on the Property after the Removal Deadline or closing, whichever is earlier, shall be deemed abandoned; Buyer may keep or dispose of them, and Buyer's reasonable disposal costs may be deducted from Seller's proceeds at closing or charged to Seller.",
  inspectionDueDiligence: "INSPECTION & DUE DILIGENCE",
  buyerShallHaveAFeasibilityAnd:
    "Buyer shall have a feasibility and inspection period following the Effective Date for the period stated in the Key Terms (",
  toEvaluateThePropertyThisMay:
    ") to evaluate the Property. This may include physical inspections, environmental site assessments, surveys, and zoning, permit and title review. Buyer, its consultants, and invited prospective partners or representatives shall have reasonable access to inspect and show the Property. Buyer may cancel this Agreement for any reason or no reason during the Inspection Period by providing notice to Seller, upon which this Agreement will terminate and the Earnest Money Deposit shall be immediately refunded to Buyer in full.",
  closingTargetedTimeline: "CLOSING & TARGETED TIMELINE",
  aClosingDate: "(a) Closing Date.",
  closingShallOccurWithinThePeriod:
    "Closing shall occur within the period after the Effective Date stated for the Closing Date in the Key Terms (the",
  ifTheClosingDateFallsOn:
    "). If the Closing Date falls on a Saturday, Sunday, legal holiday, or a day the escrow/title agent or county recording office is closed, it shall be the next business day.",
  bEarnestMoney: "(b) Earnest Money.",
  buyerShallDeliverTheEmdTo:
    "Buyer shall deliver the EMD to the escrow/title agent within the Earnest Money delivery period stated in the Key Terms. If Buyer does not terminate this Agreement in writing before the Inspection Period expires, the EMD becomes non-refundable to Buyer, except that it shall be refunded to Buyer in full under Section 4(c), Section 4(d), Section 5(c), or Section 9.",
  cDelaysNotCausedByEither: "(c) Delays Not Caused by Either Party.",
  ifClosingCannotOccurByThe:
    "If closing cannot occur by the Closing Date because of (i) a title defect, lien, or encumbrance, or (ii) a delay by the escrow/title agent, the recording office, or a government agency that is not caused by Buyer or Seller, the Closing Date shall not be extended automatically. Seller shall diligently work to cure any title matter before the Closing Date, and Buyer shall remain ready to close. If closing cannot occur by the Closing Date for one of these reasons, either party may terminate this Agreement by written notice; the EMD shall then be refunded to Buyer in full, and both parties shall be released from further obligations. Buyer may instead elect in writing to accept title as-is, subject to Section 9, and close. The Closing Date may be extended only by a written agreement signed by both parties.",
  dSellersFailureToClose: "(d) Seller's Failure to Close.",
  ifClosingDoesNotOccurBecause:
    "If closing does not occur because Seller fails to sign or deliver the deed or other closing documents, deliver possession, satisfy its obligations under Section 9, or otherwise perform, this Agreement shall not terminate automatically and Seller shall not benefit from Section 4(c). Seller shall be in default. Buyer shall be entitled to a full refund of the EMD and may pursue the remedies in Section 6, including specific performance.",
  eBuyersFailureToClose: "(e) Buyer's Failure to Close.",
  ifTheInspectionPeriodHasExpired:
    "If the Inspection Period has expired without Buyer terminating this Agreement and Buyer fails to close by the Closing Date (as extended by written agreement of the parties, if any) for any reason not described in Sections 4(c), 4(d) or 5(c), Seller shall give Buyer written notice, and Buyer shall have three (3) business days to close. If Buyer does not close within that time, Buyer shall be in default, and the EMD shall be released to Seller as liquidated damages, which shall be Seller's sole and exclusive remedy under Section 6.",
  fAssignmentAndReleaseOfEmd: "(f) Assignment and Release of EMD.",
  anyAssignmentOrNovationUnderSection:
    "Any assignment or novation under Section 7 shall not extend the Closing Date or change Seller's rights under this Section 4. The EMD shall remain in escrow, and this Section 4 shall control how it is released, whether or not this Agreement has been assigned or novated. Buyer and Seller shall each sign, within three (3) business days after a written request, any instructions the escrow/title agent requires to release the EMD as this Section 4 provides.",
  conditionAsIsSaleInsurance: "CONDITION, AS-IS SALE & INSURANCE",
  aAsIsSaleNoRepairs: "(a) As-Is Sale; No Repairs or Modifications.",
  theBuildingAndPropertyAreSold: "The building and Property are sold",
  asIsWhereIs: '"AS IS, WHERE IS,"',
  withAllFaultsSellerWillNot:
    "with all faults. Seller will not perform any repairs, improvements, or modifications to the building or Property before closing, and Buyer will not require any as a condition of closing. Buyer relies solely on its own inspections during the Inspection Period. Seller shall not alter, demolish, or remove any part of the building or its permanently attached systems before closing, except for removing Excluded Items under Section 2(c). This Section does not limit Seller's obligations under Section 2(c), Section 5(b) and (c), or Section 9.",
  bInsuranceLotAndBuildingOnly: "(b) Insurance — Lot and Building Only.",
  untilTheDayOfClosingSeller:
    "Until the day of closing, Seller shall keep the lot and building insured against fire, casualty, and liability at no less than its current coverage. For purposes of this Agreement, insurance covers the lot and building only. Seller's equipment, tools, inventory, and other Excluded Items are not covered for Buyer's benefit and remain entirely at Seller's risk and expense. Risk of loss to the lot and building remains with Seller until closing. Buyer is responsible for its own insurance from the day of closing.",
  cDamageBeforeClosing: "(c) Damage Before Closing.",
  ifTheLotOrBuildingIs:
    "If the lot or building is damaged before closing, Buyer may elect either to (i) proceed with the transaction and receive all insurance proceeds payable for the damage to the lot and building, plus a credit for any deductible, or (ii) terminate this Agreement by written notice, in which case the EMD shall be refunded to Buyer in full.",
  ifBuyerDefaultsUnderThisAgreement:
    "If Buyer defaults under this Agreement, Seller's sole and exclusive remedy shall be to retain the Earnest Money Deposit as liquidated damages. If Seller defaults, Buyer may pursue all remedies allowed by law, including specific performance.",
  successorsAssignmentNovation: "SUCCESSORS, ASSIGNMENT & NOVATION",
  thisAgreementShallBindAndBenefit:
    "This Agreement shall bind and benefit the parties hereto and their respective heirs, successors, representatives, and designees. Buyer reserves the unrestricted right to assign this Agreement or novate its rights and obligations to any affiliate, nominee, partner, or third-party purchaser (",
  assigneeNewBuyer: '"Assignee/New Buyer"',
  uponExecutionOfANovationAgreement:
    "). Upon execution of a novation agreement or written notice of assignment and assumption, the original Buyer shall be fully and unconditionally released and discharged from all further liability, covenants, and performance under this Agreement, and the Assignee/New Buyer shall assume all rights and obligations hereunder. Seller consents in advance to such assignment or novation and agrees to execute all closing and transfer documents necessary to complete the transaction with such final designee.",
  thisContractConstitutesTheFinalAnd:
    "This contract constitutes the final and entire agreement between the parties and supersedes all prior discussions, negotiations, representations, or oral agreements. No modification shall be binding unless made in writing and signed by both parties.",
  liensTaxesEncumbrances: "LIENS, TAXES & ENCUMBRANCES",
  sellerShallConveyTitleToThe:
    "Seller shall convey title to the Property free and clear of all liens, encumbrances, and monetary obligations. Any and all mortgages, deeds of trust, tax liens, unpaid or delinquent property taxes, special assessments, association or owners' dues, utility charges, judgments, mechanic's liens, code violation fines, or any other amounts owed by Seller or recorded against the Property as of the closing date shall be paid in full at closing from Seller's proceeds and deducted from the total amount payable to Seller. Buyer shall not be responsible for paying, assuming, or satisfying any such liens, back taxes, or other obligations against the Property. If the total of such amounts exceeds Seller's proceeds, Seller shall pay the shortfall at or before closing; otherwise Buyer may terminate this Agreement and the Earnest Money Deposit shall be refunded to Buyer in full.",
  offerExpirationAcceptance: "OFFER EXPIRATION & ACCEPTANCE",
  thisOfferIsStrictlyConditionedUpon:
    "This offer is strictly conditioned upon acceptance and is valid only for the Offer Expiration period stated in the Key Terms after being transmitted and delivered to Seller. If this Agreement is not fully executed by Seller and returned within that period, this offer shall automatically terminate, become null and void, and be of no further legal effect without requirement of written notice.",
  closingCosts: "CLOSING COSTS",
  allClosingCostsAssociatedWithThis:
    "All closing costs associated with this transaction shall be paid by Buyer or, if this Agreement is assigned or novated, by the End Buyer (Assignee/New Buyer) at the time of closing, including title insurance, escrow and settlement fees, recording fees, State and County transfer taxes, and document preparation fees. Seller shall not pay any closing costs, and Seller's proceeds shall not be reduced by them. Seller's obligations under Section 2(c) and Section 9 are unchanged.",
  seller2: "SELLER",
  printedName: "Printed Name",
  buyer: "BUYER",
  youWinEstatesCommercialPurchaseAnd:
    "YOU WIN ESTATES — COMMERCIAL PURCHASE AND SALE AGREEMENT",
  offerExpiration: "Offer Expiration",
  // crm/components/data/modals/ContractPreviewModal.jsx
  contractFor: (address) => `Contract for ${address}`,
  contractPreview: "Contract Preview",
  uploadedContract: "Uploaded contract",
  delete: (name) => `Delete ${name}`,
  loadingContract: "Loading contract…",
  contractPreview2: "Contract preview",
  previewIsLimitedForThisFile: "Preview is limited for this file type.",
  contractDataCouldNotBeLoaded:
    "Contract data could not be loaded. Delete this version and re-upload the file.",
  noContractFileHasBeenUploaded:
    "No contract file has been uploaded for this deal.",
  // crm/components/data/modals/DealDetailModal.jsx
  generating: "Generating…",
  discardTheChangesYouHaventSaved:
    "Discard the changes you haven't saved to this property?",
  pleaseEnterTheNewPropertysAddress: "Please enter the new property's address.",
  cannotCloseSellerMustHaveAccepted:
    "Cannot close: Seller must have Accepted and deal must be Assigned first.",
  pleaseSelectAClosedDateBefore: "Please select a Closed Date before saving.",
  enterTheCloseDateYyyyMm: "Enter the close date (YYYY-MM-DD).",
  pleaseEnterAValidCloseDate2:
    "Please enter a valid close date in YYYY-MM-DD format.",
  dealDetails: "Deal Details",
  delete2: "Delete",
  moveToLeads: "Move to Leads",
  takeThisDealOffTheCrm: "Take this deal off the CRM and put it in a Leads tab",
  cameFrom: "Came from",
  addProperty: "Add Property",
  addAnotherPropertyThisSellerOwns:
    "Add another property this seller owns, with their details filled in",
  analyze: "Analyze",
  wholesaleAndNovationNumbersFromThe:
    "Wholesale and novation numbers from the ARV",
  runComps: "Run comps",
  museFindsComparableSalesAndThe: "Muse finds comparable sales and the ARV",
  generateOffer: "Generate Offer",
  sendCancellation: "Send Cancellation",
  generateTheMutualReleaseCancellationAgreement:
    "Generate the Mutual Release & Cancellation Agreement for the seller to sign",
  availableOnceTheOfferIsSent:
    "Available once the offer is sent and the seller has accepted",
  moveToActive: "Move to Active",
  addToPotential: "Add to Potential",
  saveYourChangesFirst: "Save your changes first",
  movesThisSellersPotentialDealsBack:
    "Moves this seller's potential deals back to the Active tab",
  movesThisSellersActiveDealsTo:
    "Moves this seller's active deals to the Potential Deals tab",
  makeInactive: "Make Inactive",
  makeActive: "Make Active",
  thisSellersProperties: "This seller's properties",
  newProperty: "New property",
  messages: "Messages",
  offerSentButSellerHasNot:
    'Offer sent but seller has not accepted yet. Update "Seller Accepted" to unlock fields.',
  dealType: "Deal Type",
  streetAddress: "Street address",
  city: "City",
  state: "State",
  zipCode: "Zip Code",
  zipCode2: "Zip code",
  propertyType: "Property Type",
  sqFt3: "Sq Ft",
  lotSize: "Lot Size",
  sqFtOrAcresEG: "Sq ft, or acres e.g. 0.25 ac",
  source: "Source",
  sellerFirstName: "Seller First Name",
  sellerLastName: "Seller Last Name",
  sellerPhone: "Seller Phone",
  copy: (sellerPhone) => `Copy ${sellerPhone}`,
  addPhone: "Add phone",
  sellerPhone2: (value) => `Seller Phone ${value}`,
  remove: "Remove",
  sellerEmail: "Seller Email",
  addEmail: "Add email",
  sellerEmailCom: "seller@email.com",
  sellerEmail2: (value) => `Seller Email ${value}`,
  onMarket: "On Market",
  listing: "Listing",
  listedPrice: "Listed Price",
  agentName: "Agent Name",
  agentName2: "Agent name",
  agentPhone: "Agent Phone",
  listingUrl: "Listing URL",
  https: "https://…",
  rentalDetails: "Rental Details",
  rent: "Rent",
  occupied: "Occupied",
  sellerDetails: "Seller Details",
  followUpDate: "Follow-Up Date",
  dealNumbers: "Deal Numbers",
  rehabCost: "Rehab Cost",
  additionalRehab: "Additional Rehab",
  buyersProfit: "Buyer's Profit (%)",
  desiredProfit: "Desired Profit",
  maoAuto: "MAO (auto)",
  offerContract: "Offer & Contract",
  offerStatus: "Offer Status",
  offerDate: "Offer Date",
  accepted: "Accepted",
  sellerAccepted: "Seller Accepted",
  offerPrice: "Offer Price",
  contractPrice: "Contract Price",
  contractFile: "Contract File",
  uploading: "Uploading…",
  thisDealIsClosedReopenIt:
    "This deal is closed — reopen it to upload or replace the contract",
  replaceUploadedContract: "Replace uploaded contract",
  uploadContract: "Upload contract",
  uploadingContract: "Uploading contract…",
  replaceContractFor: (address) => `Replace contract for ${address}`,
  uploadContractFor: (address) => `Upload contract for ${address}`,
  thisDealIsClosedReopenIt2:
    "This deal is closed. Reopen it to upload or replace the contract.",
  documents: "Documents",
  noDocumentsUploadedYet: "No documents uploaded yet.",
  photos: "Photos",
  closing2: "Closing",
  closedDate: "Closed Date",
  assignmentClosing: "Assignment & Closing",
  assigned: "Assigned",
  createAssignment2: "Create assignment",
  jvDeal: "JV Deal?",
  createJvAgreement: "Create JV agreement",
  assignedPrice: "Assigned Price",
  buyerName2: "Buyer Name",
  buyerName3: "Buyer name",
  buyerEmail: "Buyer Email",
  buyerEmailCom: "buyer@email.com",
  partnerName: "Partner Name",
  partnerName2: "Partner name",
  partnerEmail: "Partner Email",
  partnerEmailCom: "partner@email.com",
  jvSplit: "JV Split ($)",
  notes: "Notes",
  readTheNotesAloud: "Read the notes aloud",
  showFormatted: "Show formatted",
  editNotes: "Edit notes",
  addNotesAboutThisDeal: "Add notes about this deal…",
  jvAgreement: "JV Agreement",
  assignmentOfContract2: "Assignment of Contract",
  mutualReleaseCancellationAgreement: "Mutual Release & Cancellation Agreement",
  // crm/components/data/modals/JvAgreementPdfTemplate.jsx
  jointVentureAgreement: "JOINT VENTURE AGREEMENT",
  thisJointVentureAgreement: "This Joint Venture Agreement (",
  isEnteredIntoAndMadeEffective3:
    ") is entered into and made effective as of the date of final mutual execution below (",
  byAndBetweenThePartiesSpecified2:
    "), by and between the parties specified below (each a",
  party: '"Party"',
  andTogetherThe: "and together the",
  parties: '"Parties"',
  forTheLimitedPurposeOfThe:
    "), for the limited purpose of the real estate transaction described herein:",
  partyAName: "Party A Name:",
  partyBNameS: "Party B Name(s):",
  titleEscrowCompany: "Title / Escrow Company:",
  effectiveDate2: "Effective Date:",
  purposeScopeOfJointVenture: "PURPOSE & SCOPE OF JOINT VENTURE",
  thePartiesHerebyFormALimited:
    "The Parties hereby form a limited joint venture (the",
  jointVenture: '"Joint Venture"',
  solelyForThePurposeOfAcquiring:
    ") solely for the purpose of acquiring, assigning, marketing, and/or closing the sale of the Property identified above (the",
  transaction: '"Transaction"',
  thisJointVentureIsLimitedTo:
    "). This Joint Venture is limited to this single Transaction and shall not be construed to create a general partnership, corporation, or any continuing business relationship between the Parties beyond the Transaction.",
  rolesContributions: "ROLES & CONTRIBUTIONS",
  unlessOtherwiseAgreedInWritingParty:
    "Unless otherwise agreed in writing, Party A shall control the purchase and sale agreement with the seller of the Property (the",
  purchaseAgreement: '"Purchase Agreement"',
  andShallCoordinateTheTransactionWith:
    ") and shall coordinate the Transaction with the Title / Escrow Company. Party B shall market the Property and/or source a qualified end buyer, and shall provide such other services or resources as the Parties mutually agree. Each Party shall act in good faith and cooperate to complete the Transaction by the closing date set forth in the Purchase Agreement.",
  compensationDisbursementAtClosing: "COMPENSATION & DISBURSEMENT AT CLOSING",
  inConsiderationOfTheirRespectiveContributions:
    "In consideration of their respective contributions, the Parties agree that the proceeds of the Transaction payable to the Joint Venture (including any assignment fee or resale profit) shall be divided and disbursed at closing as follows:",
  payee: "Payee",
  payeeName: "Payee Name",
  amountToBeDisbursed: "Amount to be Disbursed",
  partyA: "Party A",
  partyB: "Party B",
  totalJvProceeds: "Total JV Proceeds",
  thePartiesHerebyJointlyAuthorizeAnd:
    "The Parties hereby jointly authorize and irrevocably instruct the Title / Escrow Company named above to disburse the amounts set forth in this Section directly to each Party at closing, as separate line items on the final settlement statement, from the proceeds of the Transaction. A fully executed copy of this Agreement shall serve as the Parties' written disbursement instruction, and each Party shall sign any additional escrow instructions and provide a completed IRS Form W-9 and wiring instructions as reasonably required by the Title / Escrow Company. Each Party shall be solely responsible for its own taxes arising from amounts disbursed to it.",
  expenses: "EXPENSES",
  unlessOtherwiseAgreedInWritingEach:
    "Unless otherwise agreed in writing, each Party shall bear its own costs and expenses incurred in connection with the Transaction. Any shared expense approved in writing by both Parties shall be reimbursed to the Party that advanced it at closing, before the disbursement of the amounts set forth in Section 3.",
  noClosingNoCompensation: "NO CLOSING, NO COMPENSATION",
  compensationUnderThisAgreementIsEarned:
    "Compensation under this Agreement is earned and payable only upon the successful closing of the Transaction and the funding of proceeds through the Title / Escrow Company. If the Transaction does not close for any reason, neither Party shall owe any compensation to the other, and any earnest money shall be returned to the Party that deposited it, subject to the terms of the Purchase Agreement.",
  nonCircumventionConfidentiality: "NON-CIRCUMVENTION & CONFIDENTIALITY",
  neitherPartyShallDirectlyOrIndirectly:
    "Neither Party shall, directly or indirectly, circumvent the other Party by contacting or contracting with the seller, end buyer, or any other party introduced through this Joint Venture in connection with the Property without the prior written consent of the other Party. The Parties shall keep the terms of this Agreement and the Transaction confidential, except as required to close the Transaction or as required by law.",
  independentPartiesAuthority: "INDEPENDENT PARTIES & AUTHORITY",
  eachPartyIsAnIndependentContractor:
    "Each Party is an independent contractor, and nothing in this Agreement makes either Party the employee, agent, or legal representative of the other. Neither Party may bind the other to any obligation without its prior written consent. Each Party shall indemnify and hold the other harmless from claims arising out of its own negligence, misrepresentation, or breach of this Agreement.",
  termTermination: "TERM & TERMINATION",
  thisAgreementShallTerminateAutomaticallyUpon:
    "This Agreement shall terminate automatically upon the closing of the Transaction and the full disbursement of the amounts set forth in Section 3, or upon the cancellation or expiration of the Purchase Agreement, whichever occurs first. Sections 6 and 7 shall survive termination.",
  governingLawDisputes: "GOVERNING LAW & DISPUTES",
  thisAgreementShallBeGovernedBy:
    "This Agreement shall be governed by the laws of the State in which the Property is located. The Parties shall first attempt to resolve any dispute in good faith; if unresolved within fifteen (15) days, either Party may pursue any remedy available at law or in equity. The prevailing Party shall be entitled to recover reasonable attorneys' fees.",
  thisAgreementConstitutesTheFinalAnd:
    "This Agreement constitutes the final and entire agreement between the Parties regarding the subject matter hereof and supersedes all prior discussions, negotiations, representations, or oral agreements. No modification shall be binding unless made in writing and signed by both Parties. This Agreement may be executed in counterparts and by electronic signature, each of which shall be deemed an original.",
  partyA2: "PARTY A",
  partyB2: "PARTY B",
  youWinEstatesJointVentureAgreement:
    "YOU WIN ESTATES — JOINT VENTURE AGREEMENT",
  // crm/components/data/modals/MultifamilyOfferPdfTemplate.jsx
  five5BusinessDays: "Five (5) business days",
  multifamilyPurchaseAndSaleAgreement:
    "MULTIFAMILY PURCHASE AND SALE AGREEMENT",
  thisMultifamilyPurchaseAndSaleAgreement:
    "This Multifamily Purchase and Sale Agreement (",
  thePurchasePriceIsPaidFor2:
    "The Purchase Price is paid for the Property as defined in Section 2, including the Leases and the Seller-owned personal property used in operating the Property. The Purchase Price shall be paid at closing in immediately available funds, subject to the credits and prorations in Section 6. The Earnest Money Deposit (EMD) shall be held by a mutually acceptable escrow or title agent and is fully refundable to Buyer during the Inspection Period.",
  aProperty: "(a) Property.",
  thisSaleCoversTheLandAt:
    "This sale covers the land at the Property Address; all residential buildings, units, parking areas, common areas and other permanent improvements on it, including building systems such as HVAC, electrical, plumbing, water heaters and lighting; all appliances, fixtures and equipment owned by Seller and located in the units or common areas, such as ranges, refrigerators, dishwashers, window coverings, Seller-owned laundry machines, and maintenance and landscaping equipment; and all of Seller's rights in the Leases, tenant security deposits, transferable warranties and guaranties, permits, plans, and the Property's name, if any (together, the",
  theFollowingAreExcludedFromThe2:
    "The following are excluded from the sale and remain Seller's property: Seller's cash, bank accounts and reserves; rent and other income for periods before closing, except as provided in Section 6; Seller's insurance policies; Seller's personal belongings that are not used in operating the Property; and any equipment owned by tenants or by third-party vendors, such as leased laundry machines or rented water heaters (the",
  buyerDoesNotAssumeSellersEmployees:
    "). Buyer does not assume Seller's employees, management agreement, or service contracts, except any contract Buyer elects in writing to assume under Section 7(c).",
  cSaleSubjectToLeases: "(c) Sale Subject to Leases.",
  thePropertyIsSoldSubjectTo:
    "The Property is sold subject to the rights of tenants in possession under the written leases listed on the Rent Roll (the",
  leases: '"Leases"',
  anyUnitThatIsVacantOn:
    "). Any unit that is vacant on the Effective Date or becomes vacant before closing shall be delivered at closing vacant, broom-clean, and free of the prior occupant's belongings and debris.",
  sellerDocumentDelivery: "SELLER DOCUMENT DELIVERY",
  withinTheDocumentDeliveryPeriodStated:
    "Within the Document Delivery period stated in the Key Terms, Seller shall deliver to Buyer copies of the following, to the extent in Seller's possession or control: (i) a current rent roll, certified by Seller, showing for each unit the tenant name, lease start and end dates, monthly rent, security deposit, any concessions, and any delinquency (the",
  rentRoll: '"Rent Roll"',
  iiAllLeasesAmendmentsAndTenant:
    "); (ii) all Leases, amendments, and tenant applications; (iii) operating statements for the trailing twelve (12) months and the current year to date; (iv) utility bills for the past twelve (12) months; (v) all management, service, laundry, and other contracts affecting the Property; (vi) property tax bills, insurance policies, and insurance claims history for the past three (3) years; (vii) a security deposit ledger; (viii) a list of the Seller-owned personal property included in the sale; and (ix) any notices of code violations, pending evictions, litigation, or government orders affecting the Property. Seller represents that the Rent Roll and other documents it delivers are true, correct, and complete to Seller's knowledge, and shall certify at closing that the Rent Roll remains accurate as of the closing date. If Seller does not deliver these documents within the Document Delivery period, Buyer may terminate this Agreement by written notice at any time before they are delivered, and the EMD shall be refunded to Buyer in full.",
  toEvaluateThePropertyThisMay2:
    ") to evaluate the Property. This may include inspection of the units, common areas and building systems, review of the Leases, Rent Roll and operating records, environmental site assessments, surveys, and zoning, permit and title review. Buyer, its consultants, and invited prospective partners or representatives shall have reasonable access to inspect and show the Property, including occupied units. Seller shall give tenants any notice of entry required by law or the Leases, and Buyer shall coordinate entry into occupied units with Seller. Buyer may cancel this Agreement for any reason or no reason during the Inspection Period by providing notice to Seller, upon which this Agreement will terminate and the Earnest Money Deposit shall be immediately refunded to Buyer in full.",
  buyerShallDeliverTheEmdTo2:
    "Buyer shall deliver the EMD to the escrow/title agent within the Earnest Money delivery period stated in the Key Terms. If Buyer does not terminate this Agreement in writing before the Inspection Period expires, the EMD becomes non-refundable to Buyer, except that it shall be refunded to Buyer in full under Section 5(c), Section 5(d), Section 8(c), or Section 12.",
  ifClosingCannotOccurByThe2:
    "If closing cannot occur by the Closing Date because of (i) a title defect, lien, or encumbrance, or (ii) a delay by the escrow/title agent, the recording office, or a government agency that is not caused by Buyer or Seller, the Closing Date shall not be extended automatically. Seller shall diligently work to cure any title matter before the Closing Date, and Buyer shall remain ready to close. If closing cannot occur by the Closing Date for one of these reasons, either party may terminate this Agreement by written notice; the EMD shall then be refunded to Buyer in full, and both parties shall be released from further obligations. Buyer may instead elect in writing to accept title as-is, subject to Section 12, and close. The Closing Date may be extended only by a written agreement signed by both parties.",
  ifClosingDoesNotOccurBecause2:
    "If closing does not occur because Seller fails to sign or deliver the deed or other closing documents, deliver possession, satisfy its obligations under Section 12, or otherwise perform, this Agreement shall not terminate automatically and Seller shall not benefit from Section 5(c). Seller shall be in default. Buyer shall be entitled to a full refund of the EMD and may pursue the remedies in Section 9, including specific performance.",
  ifTheInspectionPeriodHasExpired2:
    "If the Inspection Period has expired without Buyer terminating this Agreement and Buyer fails to close by the Closing Date (as extended by written agreement of the parties, if any) for any reason not described in Sections 5(c), 5(d) or 8(c), Seller shall give Buyer written notice, and Buyer shall have three (3) business days to close. If Buyer does not close within that time, Buyer shall be in default, and the EMD shall be released to Seller as liquidated damages, which shall be Seller's sole and exclusive remedy under Section 9.",
  anyAssignmentOrNovationUnderSection2:
    "Any assignment or novation under Section 10 shall not extend the Closing Date or change Seller's rights under this Section 5. The EMD shall remain in escrow, and this Section 5 shall control how it is released, whether or not this Agreement has been assigned or novated. Buyer and Seller shall each sign, within three (3) business days after a written request, any instructions the escrow/title agent requires to release the EMD as this Section 5 provides.",
  rentsDepositsProrations: "RENTS, DEPOSITS & PRORATIONS",
  aRents: "(a) Rents.",
  rentActuallyCollectedForTheMonth:
    "Rent actually collected for the month in which closing occurs shall be prorated as of the closing date, with Buyer entitled to rent for the closing date and after. Delinquent rent is not prorated, and Buyer has no obligation to collect it. Any rent Buyer collects after closing from a tenant who owed rent at closing shall be applied first to rent owed to Buyer and then remitted to Seller for periods before closing.",
  bSecurityDepositsAndPrepaidRent: "(b) Security Deposits and Prepaid Rent.",
  atClosingBuyerShallReceiveA:
    "At closing, Buyer shall receive a credit for all tenant security deposits, any interest on them required by law, and all rent paid in advance for periods after the closing date. Buyer shall hold and return security deposits as the law and the Leases require.",
  cExpenses: "(c) Expenses.",
  currentPeriodPropertyTaxesUtilitiesPaid:
    "Current-period property taxes, utilities paid by Seller, and charges under any service contract Buyer elects to assume shall be prorated as of the closing date. Seller remains responsible for all amounts described in Section 12.",
  dNotClosingCosts: "(d) Not Closing Costs.",
  theCreditsAndProrationsInThis:
    "The credits and prorations in this Section 6 are not closing costs under Section 14 and shall be shown on the settlement statement.",
  operationOfPropertyBeforeClosing: "OPERATION OF PROPERTY BEFORE CLOSING",
  aOrdinaryCourse: "(a) Ordinary Course.",
  fromTheEffectiveDateUntilClosing:
    "From the Effective Date until closing, Seller shall operate, manage, and maintain the Property in the ordinary course, consistent with past practice; shall not apply any security deposit except against a tenant who has vacated, as the law allows; and shall promptly notify Buyer in writing of any notice of violation, eviction, litigation, casualty, or tenant dispute affecting the Property.",
  bLeasing: "(b) Leasing.",
  sellerShallNotEnterIntoRenew:
    "Seller shall not enter into, renew, amend, or terminate any Lease, or grant any rent concession, without Buyer's written consent, except that Seller may lease a vacant unit at market rent on Seller's standard lease form for a term of no more than twelve (12) months, with written notice to Buyer and a copy of the new Lease.",
  cServiceContracts: "(c) Service Contracts.",
  sellerShallNotEnterIntoAny:
    "Seller shall not enter into any service contract that cannot be terminated on thirty (30) days' notice without penalty. Before the Inspection Period expires, Buyer may elect in writing which service contracts it will assume. At closing, Seller shall terminate, at Seller's cost, any management agreement and every service contract Buyer has not elected to assume.",
  dClosingDeliveries: "(d) Closing Deliveries.",
  atClosingSellerShallDeliverAn:
    "At closing, Seller shall deliver an assignment of the Leases and security deposits, the certified Rent Roll, the original Leases and tenant files, all keys, codes, and remotes, and a signed notice to each tenant directing that future rent be paid to Buyer.",
  theBuildingsAndPropertyAreSold: "The buildings and Property are sold",
  withAllFaultsSellerWillNot2:
    "with all faults. Seller will not perform any repairs, improvements, or modifications to the Property before closing, other than ordinary maintenance and repairs needed to keep units habitable, and Buyer will not require any as a condition of closing. Buyer relies solely on its own inspections during the Inspection Period. Seller shall not alter, demolish, or remove any part of the buildings, their systems, or the Seller-owned personal property included in the sale before closing. This Section does not limit Seller's obligations under Sections 3, 6, 7, 8(b) and (c), or 12.",
  bInsurance: "(b) Insurance.",
  untilTheDayOfClosingSeller2:
    "Until the day of closing, Seller shall keep the land and buildings insured against fire, casualty, and liability at no less than its current coverage. Tenants' belongings are not covered for Buyer's benefit. Risk of loss to the Property remains with Seller until closing. Buyer is responsible for its own insurance from the day of closing.",
  ifThePropertyIsDamagedBefore:
    "If the Property is damaged before closing, Buyer may elect either to (i) proceed with the transaction and receive all insurance proceeds payable for the damage, including any loss-of-rent proceeds for periods after closing, plus a credit for any deductible, or (ii) terminate this Agreement by written notice, in which case the EMD shall be refunded to Buyer in full.",
  allClosingCostsAssociatedWithThis2:
    "All closing costs associated with this transaction shall be paid by Buyer or, if this Agreement is assigned or novated, by the End Buyer (Assignee/New Buyer) at the time of closing, including title insurance, escrow and settlement fees, recording fees, State and County transfer taxes, and document preparation fees. Seller shall not pay any closing costs, and Seller's proceeds shall not be reduced by them. The credits and prorations under Section 6 and Seller's obligations under Section 12 are unchanged.",
  youWinEstatesMultifamilyPurchaseAnd:
    "YOU WIN ESTATES — MULTIFAMILY PURCHASE AND SALE AGREEMENT",
  documentDelivery: "Document Delivery",
  // crm/components/data/modals/MutualReleasePdfTemplate.jsx
  mutualReleaseCancellationAgreement2:
    "MUTUAL RELEASE & CANCELLATION AGREEMENT",
  thisMutualReleaseAndCancellationAgreement:
    "This Mutual Release and Cancellation Agreement (",
  release: '"Release"',
  isEnteredIntoAndMadeEffective4:
    ") is entered into and made effective as of the date of the last signature below (",
  releaseDate: '"Release Date"',
  byAndBetweenThePartiesSpecified3:
    ") by and between the parties specified below, who are parties to the Purchase and Sale Agreement for the Property described below, together with any addenda, amendments, assignments, or novations (collectively, the",
  agreementDate2: "Agreement Date:",
  escrowFileNo2: "Escrow / File No.:",
  cancellationOfAgreement: "CANCELLATION OF AGREEMENT",
  buyerAndSellerMutuallyAgreeThat:
    "Buyer and Seller mutually agree that the Agreement is cancelled and terminated in its entirety as of the Release Date. From the Release Date, the Agreement is null and void and of no further force or effect, and neither party shall have any further rights, duties, or obligations under it, except as expressly stated in this Release. This cancellation is by mutual consent and is not a default by either party.",
  earnestMoneyDepositEmd3: "EARNEST MONEY DEPOSIT (EMD)",
  thePartiesAgreeTheEmdShall:
    "The parties agree the EMD shall be handled as follows (check one):",
  noEmdWasDepositedWithAny:
    "No EMD was deposited with any escrow/title agent under the Agreement.",
  theEmdOf: "The EMD of",
  shallBeRefunded: "shall be refunded",
  inFullToBuyer: "in full to Buyer",
  other2: "Other:",
  eachPartyShallSignWithinThree:
    "Each party shall sign, within three (3) business days after a written request, any cancellation or release instructions the escrow/title agent requires to carry out this Section. Any escrow or title cancellation fees shall be paid by Buyer, consistent with Section 10 of the Agreement, and shall not be charged to Seller. Neither party shall make any other claim to the EMD.",
  mutualRelease: "MUTUAL RELEASE",
  eachPartyForItselfAndIts:
    "Each party, for itself and its heirs, successors, assigns, affiliates, members, managers, officers, agents, and representatives, fully and forever releases and discharges the other party and all of the same persons from any and all claims, demands, causes of action, damages, liabilities, costs, and obligations of every kind, whether known or unknown, suspected or unsuspected, arising out of or relating to the Agreement, the Property, or the proposed sale, including any claim for specific performance, breach, default, liquidated damages, or the EMD (except as provided in Section 2). Each party waives the benefit of any law that would otherwise limit this release to claims known or suspected at the time of signing.",
  sellerFreeToMarketSellThe: "SELLER FREE TO MARKET & SELL THE PROPERTY",
  sellerIsFreeToMarketList:
    "Seller is free to market, list, show, sell, lease, finance, or otherwise transfer the Property to any other buyer, investor, or third party, at any price and on any terms, without notice to, consent of, or payment of any fee or compensation to Buyer. Buyer waives and releases any right, title, interest, or claim in or to the Property, including any equitable interest, option, right of first refusal, right to purchase, or assignment fee arising under the Agreement.",
  assigneesPartnersThirdParties: "ASSIGNEES, PARTNERS & THIRD PARTIES",
  buyerRepresentsThatItHasNot:
    "Buyer represents that it has not assigned or novated the Agreement to any party, or, if it has, that every assignment, novation, or agreement with any Assignee/New Buyer, end buyer, partner, or investor relating to the Property is terminated by this Release. Buyer shall be solely responsible for, and shall hold Seller harmless from, any claim by any person claiming rights in the Property through Buyer, including any claim to purchase the Property or for any assignment fee, deposit, or marketing cost.",
  recordedDocumentsMarketingAccess: "RECORDED DOCUMENTS, MARKETING & ACCESS",
  buyerRepresentsThatItHasNot2:
    "Buyer represents that it has not recorded any memorandum, affidavit, lis pendens, or other document against the Property. If any such document was recorded by or for Buyer, Buyer shall record a release of it within five (5) business days after the Release Date at Buyer's sole cost. Within two (2) business days after the Release Date, Buyer shall remove all advertising, listings, and online or social media marketing of the Property made by or for Buyer, shall have no further right of access to the Property, and shall return any keys, codes, or access devices. Seller shall have no obligation to Buyer for any inspection, report, or due diligence cost, and Buyer shall have no obligation to Seller for the Property's condition.",
  mutualIndemnificationHoldHarmless: "MUTUAL INDEMNIFICATION & HOLD HARMLESS",
  eachPartyThe: "Each party (the",
  indemnifyingParty: '"Indemnifying Party"',
  shallIndemnifyDefendAndHoldHarmless:
    ") shall indemnify, defend, and hold harmless the other party from and against any claim, demand, loss, liability, or expense, including reasonable attorney fees, brought by any third party that arises from the Indemnifying Party's own acts, omissions, representations, or agreements relating to the Property or the Agreement. For Buyer, this includes claims of any assignee, end buyer, partner, investor, contractor, or broker engaged by Buyer. For Seller, this includes claims of any lender, tenant, occupant, other buyer, or broker engaged by Seller. This Section survives the Release.",
  noBrokerFeesOrCommissions: "NO BROKER FEES OR COMMISSIONS",
  eachPartyRepresentsThatNoReal:
    "Each party represents that no real estate commission, finder's fee, or other compensation is owed to any broker, agent, or finder through that party as a result of the Agreement or this Release, and shall hold the other party harmless from any such claim made through it.",
  noAdmissionOfLiability: "NO ADMISSION OF LIABILITY",
  thisReleaseIsACompromiseAnd:
    "This Release is a compromise and mutual accommodation. Nothing in it is an admission by either party of any breach, default, fault, or liability.",
  authorityVoluntaryAgreement: "AUTHORITY & VOLUNTARY AGREEMENT",
  eachPersonSigningThisReleaseRepresents:
    "Each person signing this Release represents that he or she is authorized to sign it on behalf of the party for whom he or she signs; that all owners of the Property and all parties to the Agreement have signed or consented; and that he or she has read and understands this Release, has had the opportunity to consult independent legal counsel, and signs it voluntarily.",
  generalProvisions: "GENERAL PROVISIONS",
  thisReleaseIsTheEntireAgreement:
    "This Release is the entire agreement of the parties regarding the cancellation of the Agreement and supersedes all prior discussions on that subject. It may be changed only in a writing signed by both parties. It shall bind and benefit the parties and their respective heirs, successors, and assigns, and shall be governed by the laws of the state in which the Property is located. If any provision is held unenforceable, the remaining provisions shall remain in full effect. This Release may be signed in counterparts and by electronic signature, and copies, scans, and electronic signatures shall be treated as originals.",
  thisIsIntendedToBeA2:
    "THIS IS INTENDED TO BE A LEGALLY BINDING CONTRACT. IF YOU DO NOT UNDERSTAND THE LEGAL EFFECT OF ANY PART OF THIS RELEASE, SEEK INDEPENDENT LEGAL COUNSEL BEFORE SIGNING.",
  youWinEstatesMutualReleaseCancellation:
    "YOU WIN ESTATES — MUTUAL RELEASE & CANCELLATION",
  sellerInitials: "Seller Initials:",
  buyerInitials: "Buyer Initials:",
  // crm/components/data/modals/NotesModal.jsx
  notesFor: (address) => `Notes for ${address}`,
  saveNotes: "Save Notes",
  addYourNotesHere: "Add your notes here...",
  // crm/components/data/modals/OfferOptionsModal.jsx
  enterAnEmdAmount: "Enter an EMD amount.",
  enterBetween1And30Business: "Enter between 1 and 30 business days.",
  enterBetween1AndDays: (value) => `Enter between 1 and ${value} days.`,
  closingCantBeBeforeTheInspection:
    "Closing can't be before the inspection period ends.",
  typeTheClauseOrChooseNo: "Type the clause, or choose No.",
  keepTheClauseUnderCharacters: (value) =>
    `Keep the clause under ${value} characters.`,
  writingTheClauseFailed: "Writing the clause failed.",
  additionalTerms: "ADDITIONAL TERMS",
  writingClauseAbout30s: "Writing clause (about 30s)…",
  isThisACommercialDeal: "Is this a commercial deal?",
  noResidential: "No, residential",
  thePurchaseAndSaleAgreement: "The Purchase and Sale Agreement.",
  yesCommercial: "Yes, commercial",
  aBusinessOrAMultifamilyProperty: "A business or a multifamily property.",
  whatKindOfCommercialProperty: "What kind of commercial property?",
  business: "Business",
  theCommercialPurchaseAndSaleAgreement:
    "The Commercial Purchase and Sale Agreement: lot and building only, seller removes equipment and inventory.",
  multifamily: "Multifamily",
  theMultifamilyPurchaseAndSaleAgreement:
    "The Multifamily Purchase and Sale Agreement: sold with the leases, rent roll and records, rent and deposit prorations.",
  assignment2: "Assignment",
  withAssignment: "With assignment",
  buyerIsYouWinEstatesAnd:
    'Buyer is "You Win Estates, and/or assigns", with the assignment & novation clause.',
  noAssignment: "No assignment",
  buyerIsYouWinEstatesOnly:
    'Buyer is "You Win Estates" only; the assignment clause is removed.',
  emdDueBusinessDaysAfterAcceptance: "EMD Due (business days after acceptance)",
  emdDue: "EMD Due",
  inspectionPeriodDays: "Inspection Period (days)",
  closingTimelineDaysAfterAcceptance:
    "Closing Timeline (days after acceptance)",
  closingTimeline: "Closing Timeline",
  addAClause: "Add a clause?",
  no: "No",
  yesAddAClause: "Yes, add a clause",
  typeItInYourOwnWords:
    "Type it in your own words; it's written up as a contract clause and added at the end of the agreement.",
  clause: "Clause",
  eGSellerCanStayIn:
    "e.g. Seller can stay in the house for 2 weeks after closing for free",
  couldntWriteUpTheClause: "Couldn't write up the clause:",
  addItAsTyped: "Add it as typed",
  // crm/components/data/modals/WholesaleOfferPdfTemplate.jsx
  youwinEstatesAndOrAssigns: "YouWin Estates, and/or assigns",
  youwinEstates: "YouWin Estates",
  closingShallOccurOnOrBefore: "Closing shall occur on or before",
  calendar: ") calendar",
  afterTheEffectiveDateThe: "after the Effective Date (the",
  buyerShallDeliverTheEmdTo3:
    "Buyer shall deliver the EMD to the escrow/title agent within",
  afterTheEffectiveDateIfBuyer:
    "after the Effective Date. If Buyer does not terminate this Agreement in writing before the Inspection Period expires, the EMD becomes non-refundable to Buyer, except that it shall be refunded to Buyer in full under Section 3(c), Section 3(d), or",
  ifClosingCannotOccurByThe3:
    "If closing cannot occur by the Closing Date because of (i) a title defect, lien, or encumbrance, or (ii) a delay by the escrow/title agent, the recording office, or a government agency that is not caused by Buyer or Seller, the Closing Date shall automatically be extended by up to fifteen (15) calendar days (the",
  extensionPeriod: '"Extension Period"',
  duringTheExtensionPeriodSellerShall:
    "). During the Extension Period, Seller shall diligently work to cure any title matter and Buyer shall remain ready to close. If closing still cannot occur by the end of the Extension Period for one of these reasons, either party may terminate this Agreement by written notice; the EMD shall then be refunded to Buyer in full, and both parties shall be released from further obligations. Buyer may instead elect in writing to accept title as-is, subject to",
  andCloseThePartiesMayAgree:
    ", and close. The parties may agree in writing to any further extension.",
  ifClosingDoesNotOccurBecause3:
    "If closing does not occur because Seller fails to sign or deliver the deed or other closing documents, deliver possession, satisfy its obligations under",
  orOtherwisePerformThisAgreementShall:
    ", or otherwise perform, this Agreement shall not terminate automatically and Seller shall not benefit from Section 3(c). Seller shall be in default. Buyer shall be entitled to a full refund of the EMD and may pursue the remedies in Section 5, including specific performance.",
  ifTheInspectionPeriodHasExpired3:
    "If the Inspection Period has expired without Buyer terminating this Agreement and Buyer fails to close by the Closing Date (as extended under Section 3(c), if applicable) for any reason not described in Sections 3(c) or 3(d), Seller shall give Buyer written notice, and Buyer shall have three (3) business days to close. If Buyer does not close within that time, Buyer shall be in default, and the EMD shall be released to Seller as liquidated damages, which shall be Seller's sole and exclusive remedy under Section 5.",
  anyAssignmentOrNovationUnderSection3:
    "Any assignment or novation under Section 6 shall not extend the Closing Date or change Seller's rights under this Section 3. The EMD shall remain in escrow, and this Section 3 shall control how it is released, whether or not this Agreement has been assigned or novated. Buyer and Seller shall each sign, within three (3) business days after a written request, any instructions the escrow/title agent requires to release the EMD as this Section 3 provides.",
  purchaseAndSaleAgreement: "PURCHASE AND SALE AGREEMENT",
  thisPurchaseAndSaleAgreement: "This Purchase and Sale Agreement (",
  thePurchasePriceShallBePaid:
    "The Purchase Price shall be paid at closing in immediately available funds. The Earnest Money Deposit (EMD) shall be held by a mutually acceptable escrow or title agent and is fully refundable to Buyer during the Inspection Period defined below.",
  buyerShallDeliverTheEmdTo4: (emdDays) =>
    ` Buyer shall deliver the EMD to the escrow/title agent within ${emdDays} after the Effective Date.`,
  buyerShallHaveAFeasibilityAnd2:
    "Buyer shall have a feasibility and inspection period of",
  followingTheEffectiveDate: "following the Effective Date (",
  toEvaluateThePropertyBuyerIts:
    ") to evaluate the Property. Buyer, its consultants, and invited prospective partners or representatives shall have reasonable access to inspect and show the Property. Buyer may cancel this Agreement for any reason or no reason during the Inspection Period by providing notice to Seller, upon which this Agreement will terminate and the Earnest Money Deposit shall be immediately refunded to Buyer in full.",
  targetedClosingDate: "Targeted Closing Date:",
  afterMutualAcceptance: "after mutual acceptance.",
  ifClosingCannotBeCompletedWithin:
    "If closing cannot be completed within the specified timeframe due to closing administrative delays or title defects not caused by Buyer, this Agreement shall automatically become null and void, the parties shall be released from all further obligations, and the Earnest Money Deposit shall be promptly returned to Buyer, unless extended or modified by the parties in writing. However, if Buyer is unable to close within the",
  dayTimeframeAndTheInspectionPeriod:
    ') day timeframe and the Inspection Period has expired without Buyer terminating this Agreement, the Earnest Money Deposit shall be non-refundable ("hard"), Buyer shall not be entitled to any refund, and the Earnest Money Deposit shall be released to Seller.',
  conditionRiskOfLoss: "CONDITION & RISK OF LOSS",
  sellerShallMaintainThePropertyIn:
    "Seller shall maintain the Property in its current condition and keep it fully insured against all loss, damage, or waste until the closing date. In the event of damage to the Property prior to closing, Buyer may elect to proceed with the transaction and collect all applicable insurance proceeds.",
  sellerShallConveyTitleToThe2:
    "Seller shall convey title to the Property free and clear of all liens, encumbrances, and monetary obligations. Any and all mortgages, deeds of trust, tax liens, unpaid or delinquent property taxes, special assessments, HOA dues, utility charges, judgments, mechanic's liens, code violation fines, or any other amounts owed by Seller or recorded against the Property as of the closing date shall be paid in full at closing from Seller's proceeds and deducted from the total amount payable to Seller. Buyer shall not be responsible for paying, assuming, or satisfying any such liens, back taxes, or other obligations against the Property. If the total of such amounts exceeds Seller's proceeds, Seller shall pay the shortfall at or before closing; otherwise Buyer may terminate this Agreement and the Earnest Money Deposit shall be refunded to Buyer in full.",
  thisOfferIsStrictlyConditionedUpon2:
    "This offer is strictly conditioned upon acceptance and is valid only for twenty-four (24) hours after being transmitted and delivered to Seller. If this Agreement is not fully executed by Seller and returned within said twenty-four (24) hour period, this offer shall automatically terminate, become null and void, and be of no further legal effect without requirement of written notice.",
  allClosingCostsAssociatedWithThis3:
    "All closing costs associated with this transaction shall be paid by Buyer",
  orIfThisAgreementIsAssigned:
    " or, if this Agreement is assigned or novated, by the End Buyer (Assignee/New Buyer)",
  atTheTimeOfClosingIncluding:
    "at the time of closing, including title insurance, escrow and settlement fees, recording fees, State and County transfer taxes, and document preparation fees. Seller shall not pay any closing costs, and Seller's proceeds shall not be reduced by them. Seller's obligations under Section",
  areUnchanged: "are unchanged.",
  effectiveDate3: "Effective Date",
  youWinEstatesPurchaseAndSale: "YOU WIN ESTATES — PURCHASE AND SALE AGREEMENT",
  // crm/components/data/modals/offerAgreementText.js
  multifamilyPurchaseAndSaleAgreement2:
    "Multifamily Purchase and Sale Agreement",
  commercialPurchaseAndSaleAgreement2: "Commercial Purchase and Sale Agreement",
  purchaseAndSaleAgreement2: "Purchase and Sale Agreement",
  // crm/components/filters/crm_filters.jsx
  filterLead: "Filter Lead",
  searchDeals: "Search Deals...",
  findLead: "Find Lead",
  offerSentIn: "Offer Sent In",
  year: "Year",
  offerAccepted: "Offer Accepted",
  // crm/components/forms/crm_form.jsx
  drivingForDollars: "Driving for Dollars",
  mlsZillow: "MLS / Zillow",
  facebookInstagram: "Facebook / Instagram",
  suggestedMao: (value, value2) => `Suggested MAO: ${value}$${value2}`,
  seller3: "Seller:",
  propertyAddress2: "Property Address",
  eGJaneSmith: "e.g. Jane Smith",
  eG5125550100: "e.g. 512-555-0100",
  listingUrlZillowMls: "Listing URL (Zillow / MLS)",
  eGHttpsWwwZillowCom: "e.g. https://www.zillow.com/homedetails/...",
  selectSource: "Select source…",
  eG1500: "e.g. $1,500",
  squareFootage: "Square Footage",
  eG1800: "e.g. 1,800",
  rehabType: "Rehab Type",
  estAvgSqft: "est. avg sqft",
  auto: "auto",
  rehabCostManualSqFt3: "Rehab Cost (manual — sq ft > 3,500)",
  additionalRehabCost: "Additional Rehab Cost",
  eG5000: "e.g. $5,000",
  contractUpload: "Contract Upload",
  removeContract: "Remove contract",
  chooseContract: "Choose Contract",
  buyerNameLlc: "Buyer Name / LLC",
  jvPartnerName: "JV Partner Name",
  jvPartnerEmail: "JV Partner Email",
  eGJaneExampleCom: "e.g. jane@example.com",
  closedOn: "Closed On",
  save: "Save",
  // crm/components/hooks/useDealForm.js
  pleaseChooseAPdfOdfOdt:
    "Please choose a PDF, ODF/ODT, or image file for the contract.",
  couldntReadThatFile: "Couldn't read that file.",
  cannotCloseOfferMustBeAccepted2:
    "Cannot close: Offer must be 'Accepted', and 'Assigned' must be 'Yes'.",
  rehabCostCannotBeMoreThan: "Rehab cost cannot be more than ARV.",
  maoCannotBeMoreThanArv: "MAO cannot be more than ARV.",
  contractPriceCannotBeMoreThan: "Contract price cannot be more than ARV.",
  pleaseFillOutTheRequiredAddress:
    "Please fill out the required address fields.",
  pleaseFillOutContractPriceWhen:
    "Please fill out Contract Price when the offer is sent.",
  pleaseSelectTheCloseDateFor:
    "Please select the close date for a closed deal.",
  unableToSavePropertyCheckYour:
    "Unable to save property. Check your database connection.",
  // crm/components/hooks/useDealsData.js
  unableToLoadDealsCheckYour:
    "Unable to load deals. Check your Firebase connection and Firestore rules.",
  delete3: (address) => `Delete ${address}?`,
  unableToDeletePropertyCheckYour:
    "Unable to delete property. Check your database connection.",
  // crm/components/hooks/useDealsFilter.js
  all: "All",
  // crm/components/hooks/useProfileManager.js
  unableToUpdateProfileCheckYour:
    "Unable to update profile. Check your database connection.",
  pleaseChooseAnImageFileFor:
    "Please choose an image file for your profile photo.",
  profilePhotoMustBeSmallerThan: "Profile photo must be smaller than 600 KB.",
  // crm/components/pageHeroes.js
  trackEveryDealFromOfferTo:
    "Track every deal from offer to close — revenue, your pipeline and what needs attention next.",
  turnLeadsInto: "Turn leads into ",
  residentialCommercialPpcPplAndCold:
    "Residential, commercial, PPC, PPL and cold calling leads in one place — follow up, run comps and move the best ones into your pipeline.",
  runTheNumbers: "Run the numbers ",
  compsAndArvWholesaleMaoRentals:
    "Comps and ARV, wholesale MAO, rentals, flips, Sub-To, seller finance and more — every way to buy, side by side.",
  homesForSaleWhoseListingReads:
    'Homes for sale whose listing reads like an investor deal — "as is", "TLC", "motivated seller" and more. Pick your markets, then find deals.',
  taxDelinquentProbateVacantAndDistressed:
    "Tax delinquent, probate, vacant, and distressed properties across Michigan, Georgia, Ohio, Oklahoma, and Washington — refreshed weekly with free skip tracing.",
  singleFamilyMultifamilyLandAndCommercial:
    "Single-family, multifamily, land, and commercial real estate hedge funds and institutional buyers across Michigan, Georgia, Washington, and Ohio.",
  trackBorrowerDetailsAndLoanTerms:
    "Track borrower details and loan terms. Late interest accrues automatically, day by day, after the due date.",
  yourClosingTeam: "Your closing team, ",
  manageYourTitleAndClosingContacts:
    "Manage your title and closing contacts by state, ready for every contract.",
  keepYourRentals: "Keep your rentals ",
  tenantsLeasesRentAndMortgageFor:
    "Tenants, leases, rent and mortgage for every property you hold.",
  knowYourPayment: "Know your payment ",
  workOutMonthlyPaymentsCarryingCosts:
    "Work out monthly payments, carrying costs and financing for any purchase.",
  theRightBuyer: "The right buyer ",
  yourCashBuyersWhereTheyBuy:
    "Your cash buyers — where they buy, what they buy and how to reach them.",
  createSendAndScheduleInvoicesIn:
    "Create, send and schedule invoices in a few clicks.",
};

export const DEAL_ANALYZER_TEXT = {
  // dealAnalyzer/components/DealAnalyzer.jsx
  findComps: "Find Comps",
  findPropertyComps: "Find property comps",
  searchForComparableSoldPropertiesAnd:
    "Search for comparable sold properties and After Repair Value estimates to validate your deal numbers before making an offer.",
  useSoldCompsWithin05: "Use sold comps within 0.5 miles and last 6 months",
  matchBedBathCountAndSimilar:
    "Match bed/bath count and similar square footage",
  adjustForConditionLotSizeAnd:
    "Adjust for condition, lot size, and location differences",
  wholesale: "Wholesale",
  maoCalculator: "MAO calculator",
  calculateTheMaximumAllowableOfferBased:
    "Calculate the Maximum Allowable Offer based on ARV, rehab costs, your wholesale fee, and the buyer's target profit.",
  confirmArvWithRecentSoldComps: "Confirm ARV with recent sold comps",
  verifyRehabScopeAndCostEstimates: "Verify rehab scope and cost estimates",
  alignWholesaleFeeWithYourBuyers:
    "Align wholesale fee with your buyers list expectations",
  rental: "Rental",
  cashFlowReturns: "Cash flow & returns",
  evaluateARentalPropertysMonthlyCash:
    "Evaluate a rental property's monthly cash flow, DSCR, cap rate, and cash-on-cash return using DSCR financing.",
  verifyRentEstimateWithLocalMarket:
    "Verify rent estimate with local market comps",
  confirmDscrRateAndConfirmThe:
    "Confirm DSCR rate and confirm the lender's qualifying ratio",
  accountForVacancyMaintenanceAndManagement:
    "Account for vacancy, maintenance, and management costs",
  fixNFlip: "Fix N Flip",
  renovationProfitCheck: "Renovation profit check",
  pressureTestYourAcquisitionConstructionAnd:
    "Pressure-test your acquisition, construction, and resale assumptions before committing to the project.",
  arvSupportFromNearbySoldComps: "ARV support from nearby sold comps",
  rehabScopeTimelineAndContingencyBudget:
    "Rehab scope, timeline, and contingency budget",
  holdingCostsClosingCostsAndTarget:
    "Holding costs, closing costs, and target margin",
  subTo: "Sub-To",
  subjectToDealReview: "Subject-to deal review",
  breakDownTakeoverTermsSellerPain:
    "Break down takeover terms, seller pain points, and the financing structure you need to validate before moving forward.",
  existingLoanBalanceInterestRateAnd:
    "Existing loan balance, interest rate, and monthly payment",
  sellerCashNeededAtClosingAnd:
    "Seller cash needed at closing and arrears to cure",
  exitPathHoldWrapOrNovation: "Exit path: hold, wrap, or novation strategy",
  multiFamily: "Multi-Family",
  rentalIncomeReturns: "Rental income & returns",
  analyzeNoiCapRateCashFlow:
    "Analyze NOI, cap rate, cash flow, and cash-on-cash return to evaluate a multi-family acquisition.",
  confirmRentsWithLocalCompsAnd:
    "Confirm rents with local comps and current leases",
  accountForVacancyManagementAndMaintenance:
    "Account for vacancy, management, and maintenance costs",
  stressTestCashFlowAtHigher: "Stress-test cash flow at higher vacancy rates",
  novation: "Novation",
  listPriceProfitCheck: "List price profit check",
  analyzeTheSpreadBetweenYourContract:
    "Analyze the spread between your contract price and the list price after accounting for selling costs and holding expenses.",
  confirmListPriceWithRecentSold: "Confirm list price with recent sold comps",
  verifyAgentCommissionAndClosingCost:
    "Verify agent commission and closing cost estimates",
  accountForHoldingPeriodAndMonthly:
    "Account for holding period and monthly carrying costs",
  sellerFinance: "Seller Finance",
  sellerFinancedNoteReview: "Seller-financed note review",
  combineAnyAdditionalLendersWithA:
    "Combine any additional lenders with a seller-financed note to calculate the note's monthly payment and balloon due.",
  confirmThePercentageOfPurchasePrice:
    "Confirm the percentage of purchase price the seller is carrying",
  verifyTheNotesInterestRateAnd:
    "Verify the note's interest rate and term with the seller",
  planAheadForTheBalloonPayment:
    "Plan ahead for the balloon payment payoff or refinance",
  dealTypes: "Deal types",
  // dealAnalyzer/components/additionalLenders/AdditionalLenders.jsx
  additionalLenders: "Additional Lenders",
  lenderAmount: (value) => `Lender ${value} Amount`,
  eG25000: "e.g. $25,000",
  lenderRate: (value) => `Lender ${value} Rate (%)`,
  eG10: "e.g. 10",
  lenderTermYears: (value) => `Lender ${value} Term (Years)`,
  eG5: "e.g. 5",
  removeLender: (value) => `Remove lender ${value}`,
  monthlyPayment: (undefined) => `Monthly payment: $${undefined}`,
  addATermToCalculateThe:
    "Add a term to calculate the amortized monthly payment",
  addLender: "Add Lender",
  // dealAnalyzer/components/downPaymentPct/DownPaymentPctField.jsx
  downPayment: "Down Payment %",
  // dealAnalyzer/components/findComps/FindCompsTab.jsx
  zillow: "Zillow",
  redfin: "Redfin",
  realtorCom: "Realtor.com",
  comparableSalesReport: "Comparable Sales Report",
  lotValue: "Lot value",
  estimatedArv: "Estimated ARV",
  property: "Property",
  address: "Address",
  facts: "Facts",
  rentEstimate: "Rent Estimate",
  onlineValueEstimate: "Online Value Estimate",
  comparableSales: (length) => `Comparable Sales (${length})`,
  rules: (result) => `Rules: ${result}`,
  theUserCorrectedTheseFactsUse:
    "The user corrected these facts: use them over what the sites say.",
  reviewFocus: "Review Focus",
  findComparableProperties: "Find Comparable Properties",
  enterTheFullPropertyAddressAnd:
    "Enter the full property address and Muse finds the best comparable sales and the ARV. It takes a few minutes; you can close the window and come back.",
  propertyAddress: "Property Address",
  eG5500GrandLakeDr: "e.g. 5500 Grand Lake Dr, San Antonio, TX 78244",
  delete: (address) => `Delete ${address}`,
  viewProperty: "View property:",
  openThisPropertyInZillow: "Open this property in Zillow",
  resultsFor: "Results for",
  newSearch: "← New search",
  mo: (rentEstimate) => `${rentEstimate}/mo`,
  compsFoundByMuse: "(Comps found by Muse.)",
  rules2: "Rules:",
  comparableSales2: "Comparable Sales (",
  status: "Status",
  price: "Price",
  beds: "Beds",
  baths: "Baths",
  sqFt: "Sq Ft",
  lot: "Lot",
  built: "Built",
  distance: "Distance",
  viewOn: (source) => `View on ${source}`,
  mi: (distance) => `${distance} mi`,
  comparable: "comparable",
  museFoundNoPriceHistoryFor: "Muse found no price history for this property.",
  // dealAnalyzer/components/findComps/SubjectAdjuster.jsx
  lotSqFt: "Lot (sq ft)",
  yearBuilt: "Year Built",
  subjectProperty: "Subject Property",
  zillowRedfinAndRealtorComDont:
    "Zillow, Redfin and Realtor.com don't agree on everything below. ",
  checkTheBedsBathsSizeLot:
    "Check the beds, baths, size, lot size and type, correct anything that's wrong, and re-run the comps.",
  type: "Type",
  propertyType: "Property type",
  any: "Any",
  publicRecords: "Public records:",
  annualTax: "Annual Tax",
  reRunCompsWithTheseValues: "Re-run comps with these values",
  undoChanges: "Undo changes",
  // dealAnalyzer/components/fixAndFlip/FixAndFlipPieChart.jsx
  purchasePrice: "Purchase Price",
  totalRehab: "Total Rehab",
  pointsCost: "Points Cost",
  totalInterest: "Total Interest",
  miscFees: "Misc Fees",
  netProfit: "Net Profit",
  arv: "ARV",
  totalCosts: "Total Costs",
  costBreakdown: "Cost Breakdown",
  // dealAnalyzer/components/fixAndFlip/FixAndFlipTab.jsx
  durationOfMonthsExceeds6Months: (duration) =>
    `Duration of ${duration} months exceeds 6 months with a net profit below $40,000 — holding costs outweigh the return.`,
  fixNFlipInputs: "Fix N Flip Inputs",
  enterAcquisitionRehabDurationAndHard:
    "Enter acquisition, rehab, duration, and hard money financing assumptions.",
  propertyDeal: "Property & Deal",
  state: "State",
  eG250000: "e.g. $250,000",
  eG150000: "e.g. $150,000",
  closingCosts: "Closing Costs",
  ofArv: "% of ARV",
  agentCommission: "Agent Commission",
  squareFootage: "Square Footage",
  eG1800: "e.g. 1,800",
  rehabType: "Rehab Type",
  minRehabCost: "Min Rehab Cost",
  estAvgSqft: "est. avg sqft",
  auto: "auto",
  minRehabCostManualSqFt: "Min Rehab Cost (manual — sq ft > 3,500)",
  eG30000: "e.g. $30,000",
  additionalRehabCost: "Additional Rehab Cost",
  eG5000: "e.g. $5,000",
  totalRehabCost: "Total Rehab Cost",
  durationMonths: "Duration (Months)",
  eG6: "e.g. 6",
  totalCapitalNeeded: "Total Capital Needed",
  hardMoneyFinancing: "Hard Money Financing",
  points: "Points (%)",
  eG2: "e.g. 2",
  interestRateYear: "Interest Rate (% / year)",
  eG12: "e.g. 12",
  originationFees: "Origination Fees",
  eG1500: "e.g. $1,500",
  docFees: "Doc Fees",
  eG1000: "e.g. $1,000",
  appraisalFees: "Appraisal Fees",
  eG500: "e.g. $500",
  totalMiscFees: "Total Misc Fees",
  lenderFunds90Ltc: "Lender Funds (90% LTC)",
  calculate: "Calculate",
  ltvPurchasePriceArv: "LTV — Purchase Price ÷ ARV",
  qualifiesForLoan: "Qualifies for Loan",
  doesNotQualifyLtv70: "Does Not Qualify (LTV > 70%)",
  pointsCost2: "Points Cost (",
  monthlyInterestLoan: "Monthly Interest (Loan ×",
  totalInterest2: "Total Interest (",
  moMonthly: "mo × monthly)",
  totalFinancingCost: "Total Financing Cost",
  closingCosts2: "Closing Costs (",
  agentCommission2: "Agent Commission (",
  totalOutOfPocket: "Total Out of Pocket",
  roi: "ROI",
  netProfitArvPurchasePriceTotal:
    "Net Profit = ARV − Purchase Price − Total Rehab Cost − Total Financing Cost − Closing Costs − Agent Commission",
  finalVerdict: "Final Verdict",
  deal: "Deal",
  noDeal: "No Deal",
  ltvPurchasePriceArv2: "LTV (Purchase Price ÷ ARV)",
  financing: "Financing",
  pointsCost3: (pointsPct) => `Points Cost (${pointsPct}%)`,
  monthlyInterestLoan12: (interestRatePct) =>
    `Monthly Interest (Loan × ${interestRatePct}% ÷ 12)`,
  totalInterestMoMonthly: (duration) =>
    `Total Interest (${duration} mo × monthly)`,
  sellingReturn: "Selling & Return",
  closingCosts3: (value) => `Closing Costs (${value}%)`,
  agentCommission3: (value) => `Agent Commission (${value}%)`,
  // dealAnalyzer/components/fixAndFlip/fixAndFlipConfig.js
  selectOne: "Select One...",
  noRehabNeeded: "No Rehab Needed",
  lightRehabCarpetAndPaint: "Light Rehab (carpet and paint)",
  averageRehabCarpetPaintKitchenBaths:
    "Average Rehab (carpet/paint/kitchen/baths)",
  heavyRehabGutJobCarpetPaint:
    "Heavy Rehab (gut job - carpet/paint/roof/siding/windows, etc)",
  // dealAnalyzer/components/multiFamily/MultiFamilyPdfTemplate.jsx
  monthlyCashFlow: "Monthly Cash Flow",
  monthly: "Monthly",
  grossRentUnits: (numUnits) => `Gross Rent (${numUnits} units)`,
  otherIncome: "Other Income",
  grossIncome: "Gross Income",
  vacancyLoss: (vacancyPct) => `Vacancy Loss (${vacancyPct}%)`,
  effectiveGrossIncome: "Effective Gross Income",
  operatingExpensesOfEgi: (expenseRatioPct) =>
    `Operating Expenses (${expenseRatioPct}% of EGI)`,
  noi: "NOI",
  mortgagePI: "Mortgage (P&I)",
  cashFlow: "Cash Flow",
  annual: "Annual",
  acquisitionReturns: "Acquisition & Returns",
  pricePerUnit: "Price Per Unit",
  downPayment2: (downPaymentPct) => `Down Payment (${downPaymentPct}%)`,
  closingCostsOfPrice: (value) => `Closing Costs (${value}% of price)`,
  agentCommissionOfPrice: (value) => `Agent Commission (${value}% of price)`,
  loanAmount: "Loan Amount",
  totalCashInvested: "Total Cash Invested",
  capRate: "Cap Rate",
  cashOnCashReturn: "Cash on Cash Return",
  grossRentMultiplier: "Gross Rent Multiplier",
  cashOnCashReturnAnnualCash:
    "Cash on Cash Return = Annual Cash Flow ÷ Total Cash Invested",
  // dealAnalyzer/components/multiFamily/MultiFamilyTab.jsx
  multiFamilyInputs: "Multi-Family Inputs",
  enterAcquisitionIncomeExpenseAndFinancing:
    "Enter acquisition, income, expense, and financing details to analyze cash flow and returns.",
  propertyAcquisition: "Property & Acquisition",
  eG500000: "e.g. $500,000",
  numberOfUnits: "Number of Units",
  eG4: "e.g. 4",
  rehabCost: "Rehab Cost",
  eG20000: "e.g. $20,000",
  ofPrice: "% of price",
  rentalIncome: "Rental Income",
  monthlyRentPerUnit: "Monthly Rent Per Unit",
  eG1200: "e.g. $1,200",
  otherMonthlyIncome: "Other Monthly Income",
  eG200ParkingLaundry: "e.g. $200 (parking, laundry)",
  vacancyRate: "Vacancy Rate (%)",
  expenses: "Expenses",
  expenseRatio: "Expense Ratio (%)",
  additionalExpensesMonthly: "Additional Expenses (monthly)",
  eG300: "e.g. $300",
  eG7: "e.g. 7",
  loanTermYears: "Loan Term (Years)",
  eG30: "e.g. 30",
  meetsThreshold5: "Meets Threshold (≥ 5%)",
  belowThreshold5: "Below Threshold (< 5%)",
  positiveCashFlow: "Positive Cash Flow",
  negativeCashFlow: "Negative Cash Flow",
  grossRent: "Gross Rent (",
  units: "units)",
  vacancyLoss2: "Vacancy Loss (",
  operatingExpenses: "Operating Expenses (",
  ofEgi: "% of EGI)",
  downPayment3: "Down Payment (",
  ofPrice2: "% of price)",
  // dealAnalyzer/components/novation/NovationTab.jsx
  novationInputs: "Novation Inputs",
  enterTheArvRepairCostsAnd:
    "Enter the ARV, repair costs, and assignment fee to calculate the offer price.",
  repairs: "Repairs",
  assignmentFee: "Assignment Fee",
  eG10000: "e.g. $10,000",
  calculateOfferPrice: "Calculate Offer Price",
  offerPrice: "Offer Price",
  offerAvailable: "Offer Available",
  noOfferPossible: "No Offer Possible",
  n90OfArv: "90% of ARV",
  offerPriceArv90RepairsAssignment:
    "Offer Price = (ARV × 90%) − Repairs − Assignment Fee",
  n10ArvReserveBreakdown: "10% ARV Reserve Breakdown",
  agentCommissions6: "Agent Commissions (6%)",
  buffer3: "Buffer (3%)",
  closingCosts1: "Closing Costs (1%)",
  breakdown: "Breakdown",
  // dealAnalyzer/components/pdfExport/DealPdfLayout.jsx
  youWinEstates: "You Win Estates",
  generated: "Generated",
  youWinEstatesThisSummaryIs:
    "You Win Estates — This summary is an estimate for planning purposes only and does not constitute financial or legal advice.",
  // dealAnalyzer/components/pdfExport/GenerateReportButton.jsx
  generateReport: "Generate Report",
  generating: "Generating…",
  // dealAnalyzer/components/pdfExport/PdfReportPreviewModal.jsx
  report: "Report",
  downloadReport: "Download report",
  close: "Close",
  downloadPdf: "Download PDF",
  reportPreview: "Report preview",
  // dealAnalyzer/components/quickAnalysis/DealAnalysisModal.jsx
  none: "None",
  moveInReady: "Move-in ready",
  light: "Light",
  carpetAndPaint: "Carpet and paint",
  average: "Average",
  plusKitchenAndBaths: "Plus kitchen and baths",
  heavy: "Heavy",
  gutJobRoofSidingWindows: "Gut job: roof, siding, windows",
  sellerAsks: "Seller asks",
  ofRoomUnderThisOffer: (gap) => `${gap} of room under this offer.`,
  moreThanThisOffer: (value) => `${value} more than this offer.`,
  theNumbersDontWorkAtThis: "The numbers don't work at this value.",
  nothingToCapture: "Nothing to capture",
  couldntMakeTheReportTryAgain: "Couldn't make the report. Try again.",
  analyzeDeal: "Analyze Deal",
  makingReport: "Making report…",
  viewReport: "View report",
  priceInTheReport: "Price to show in the report",
  noPriceInTheReport: "Empty: the report won't show a price.",
  priceNotCheckedAgainstABuyer:
    "From Muse's best number. Not checked against what a buyer can pay.",
  priceLeavesTooLittle: (leaves, buyerTop, most) =>
    `Leaves you ${leaves}: a buyer can pay about ${buyerTop}. Stay at ${most} or less to make $5,000.`,
  priceLeavesYou: (leaves, buyerTop, most) =>
    `Leaves you about ${leaves}: a buyer can pay about ${buyerTop}. You can go up to ${most} and still make $5,000. The report shows only the price.`,
  analyzeWithAiForDetails:
    "For the condition, repairs and area in the report, run Analyze with AI first.",
  ourBestPrice: "Our best price",
  ourBestPriceBasis:
    "Based on the nearby sales, condition and repairs in this report",
  conditionAndRepairs: "Condition and repairs",
  estimatedRepairs: "Estimated repairs",
  whatThePriceTakesIntoAccount: "What the price takes into account",
  theArea: "The area",
  aPdfReportOfTheProperty:
    "A PDF report of the property with its photo and comps (no seller details, fees or assignment)",
  vacantLotNewBuildsNearbySold: (newBuildAverage, newBuildCount, value) =>
    `Vacant lot: new builds nearby sold for ${newBuildAverage} on average (${newBuildCount} sold), and the lot is valued at ${value}% of that.`,
  vacantLotClickRunCompsTo:
    "Vacant lot: click Run comps to value it at 10% of what new builds nearby sell for, or enter its value.",
  howMuchWorkDoesTheProperty: "How much work does the property need?",
  workNeeded: "Work needed",
  whatWillTheWorkCost: "What will the work cost?",
  repairCost: "Repair cost",
  estimateUsedWhenThisIsEmpty: (estimate, value) =>
    `Estimate ${estimate}${value}; used when this is empty.`,
  noEstimateForThisPropertyEnter:
    "No estimate for this property; enter the cost.",
  cashOfferFee: "Cash offer fee",
  novationFee: "Novation fee",
  buyersProfit: "Buyer's profit",
  buyersProfit2: "Buyer's profit %",
  enterThe: "Enter the",
  lotValue2: "lot value",
  toSeeTheNumbers: "to see the numbers.",
  pickTheWorkNeededAndIts:
    "Pick the work needed (and its cost) to see the wholesale and novation numbers.",
  maxOfferToTheSellerMao: "Max offer to the seller (MAO)",
  seller: "Seller",
  yourFee: "Your fee",
  buyersProfit3: (buyersProfitPct) => `Buyer's profit (${buyersProfitPct}%)`,
  yourWholesaleFee: "Your wholesale fee",
  maxOfferMao: "Max offer (MAO)",
  assignToYourBuyerAt: "Assign to your buyer at",
  offerToTheSeller: "Offer to the seller",
  sellingCosts: "Selling costs",
  arvSoldOnTheMarket: "ARV (sold on the market)",
  offerToSeller: "Offer to seller",
  yourProfitAtClosing: "Your profit at closing",
  sellingCosts2: " / selling costs",
  propertyReport: "Property Report",
  forSqFt: (value) => ` for ${value} sq ft`,
  // dealAnalyzer/components/quickAnalysis/LeadReportPdf.jsx
  frontOfTheProperty: "Front of the property",
  noPhoto: "No photo",
  medianSqFt: "Median $ / sq ft",
  rentEstimate2: "Rent estimate",
  compsUsed: "Comps used",
  value: "Value",
  lotValueFromComps: "Lot value from comps",
  arvFromComps: "ARV from comps",
  averageNewBuildSoldPrice: "Average new-build sold price",
  zestimate: "Zestimate",
  redfinEstimate: "Redfin Estimate",
  compsRun: "Comps run",
  newBuildsUsedForTheLot: "New builds used for the lot value",
  compsUsedForTheArv: "Comps used for the ARV",
  renovated: "Renovated",
  asIs: "As-is",
  conditionUnknown: "Condition unknown",
  sold: "Sold",
  bdBa: "Bd / Ba",
  sqFt2: "Sq ft",
  sqFt3: "$ / sq ft",
  condition: "Condition",
  pending: "Pending",
  forSale: "For sale",
  noCompsRunOnThisProperty: "No comps run on this property yet.",
  otherNearbySalesLookedAt: "Other nearby sales looked at (",
  whyNotUsed: "Why not used",
  // dealAnalyzer/components/quickAnalysis/quickAnalysis.js
  agentCommissions: "Agent commissions",
  buffer: "Buffer",
  closingCosts4: "Closing costs",
  // dealAnalyzer/components/rental/Hoa.jsx
  hoa: "HOA?",
  monthlyHoaDues: "Monthly HOA Dues",
  eG250: "e.g. $250",
  hoaDues: "HOA Dues",
  // dealAnalyzer/components/rental/RentalCashTab.jsx
  rentalInputs: "Rental Inputs",
  enterPurchaseDetailsAndMonthlyIncome:
    "Enter purchase details and monthly income and expenses to calculate cash flow.",
  purchaseAcquisition: "Purchase & Acquisition",
  eG200000: "e.g. $200,000",
  agentCommission4: "Agent Commission (%)",
  eG3: "e.g. 3",
  agentCommissionAmount: "Agent Commission Amount",
  eG4000: "e.g. $4,000",
  incomeExpenses: "Income & Expenses",
  estimatedMonthlyRent: "Estimated Monthly Rent",
  eG18002: "e.g. $1,800",
  propertyManagement: "Property Management",
  rent: "% (RENT)",
  yearlyHomeInsurance: "Yearly Home Insurance",
  yearlyPropertyTaxes: "Yearly Property Taxes",
  eG3000: "e.g. $3,000",
  annualMiscellaneousExpense: "Annual Miscellaneous Expense",
  miscExpenseMonth: "Misc. Expense / Month",
  monthlyHomeWarranty: "Monthly Home Warranty",
  eG50: "e.g. $50",
  getRentEstimate: "Get Rent Estimate ↗",
  income: "Income",
  monthlyRent: "Monthly Rent",
  monthlyExpenses: "Monthly Expenses",
  propertyManagement2: "Property Management (",
  miscExpensesAnnual: "Misc. Expenses (Annual",
  homeWarranty: "Home Warranty",
  homeInsurance12Monthly: "Home Insurance (÷ 12 monthly)",
  propertyTaxes12Monthly: "Property Taxes (÷ 12 monthly)",
  totalMonthlyExpenses: "Total Monthly Expenses",
  oneTimeCosts: "One-Time Costs",
  inspectionCost: "Inspection Cost",
  totalFundsNeeded: "Total Funds Needed",
  returns: "Returns",
  annualCashFlow: "Annual Cash Flow",
  cashOnCashReturn2: "Cash-on-Cash Return",
  monthlyCashFlowRentPropMgmt: "Monthly Cash Flow = Rent − Prop. Mgmt",
  misc: " − Misc.",
  annualCashFlowMonthlyCashFlow: "Annual Cash Flow = Monthly Cash Flow × 12",
  // dealAnalyzer/components/rental/RentalDSCRPdfTemplate.jsx
  monthlyMortgageDscrYr: (interestRatePct, loanTermYears, value) =>
    `Monthly Mortgage (DSCR ${interestRatePct}%, ${loanTermYears} yr${value})`,
  additionalLenderPaymentLender: (length, value) =>
    `Additional Lender Payment (${length} lender${value})`,
  cashToBuyHelocPaymentInterest: (cashHelocRatePct) =>
    `Cash-to-Buy HELOC Payment (Interest-Only, ${cashHelocRatePct}%)`,
  propertyManagement3: (value) => `Property Management (${value}%)`,
  miscExpensesAnnual12: (annualMiscExpense) =>
    `Misc. Expenses (Annual ${annualMiscExpense} ÷ 12)`,
  totalCashNeededToBuy: "Total Cash Needed to Buy",
  downPaymentOfPurchase: (downPct) => `Down Payment (${downPct}% of purchase)`,
  extraDownPayment: "Extra Down Payment",
  originationFees2: (originationFeesPct) =>
    `Origination Fees (${originationFeesPct}%)`,
  underwritingFees: "Underwriting Fees",
  rateBuyDownOfLoan: (rateBuyDownPct) =>
    `Rate Buy Down (${rateBuyDownPct}% of loan)`,
  subtotalBeforeLenderContributions: "Subtotal Before Lender Contributions",
  additionalLenderContributionsLender: (length, value) =>
    `Additional Lender Contributions (${length} lender${value})`,
  dscr: "DSCR",
  monthlyCashFlowRentPropMgmt2:
    "Monthly Cash Flow = Rent − Prop. Mgmt − Monthly Mortgage",
  cashHeloc: " − Cash HELOC",
  loan: (effectiveLoanAmount) => `, ${effectiveLoanAmount} loan`,
  // dealAnalyzer/components/rental/RentalDSCRSummary.jsx
  monthlyMortgageDscr: "Monthly Mortgage (DSCR",
  yr: "yr",
  additionalLenderPayment: "Additional Lender Payment (",
  lender: "lender",
  cashToBuyHelocPaymentInterest2: "Cash-to-Buy HELOC Payment (Interest-Only,",
  ofPurchase: "% of purchase)",
  base: "base",
  originationFees3: "Origination Fees (",
  rateBuyDown: "Rate Buy Down (",
  ofLoan: "% of loan)",
  additionalLenderContributions: "Additional Lender Contributions (",
  // dealAnalyzer/components/rental/RentalDSCRTab.jsx
  enterPurchaseDetailsDscrLoanTerms:
    "Enter purchase details, DSCR loan terms, and monthly income and expenses to calculate cash flow.",
  dscrLoan: "DSCR Loan",
  downPayment4: "Down Payment",
  effectiveLoanAmount: "Effective Loan Amount",
  originationFees4: "Origination Fees %",
  eG15: "e.g. 1.5",
  rateBuyDown2: "Rate Buy Down (%)",
  eG1: "e.g. 1",
  rateBuyDownAmount: "Rate Buy Down Amount",
  totalLenderCost: "Total Lender Cost",
  monthlyMortgage: "Monthly Mortgage",
  usingHeloc: "Using HELOC?",
  no: "No",
  yes: "Yes",
  helocInterestRateYear: "HELOC Interest Rate (% / year)",
  eG8: "e.g. 8",
  monthlyHelocPaymentInterestOnly: "Monthly HELOC Payment (Interest-Only)",
  // dealAnalyzer/components/rental/RentalHELOCTab.jsx
  enterPurchaseDetailsHelocTermsAnd:
    "Enter purchase details, HELOC terms, and monthly income and expenses to calculate cash flow.",
  heloc: "HELOC",
  termYears: "Term (Years)",
  monthlyHelocPayment: "Monthly HELOC Payment",
  monthlyHelocPayment2: "Monthly HELOC Payment (",
  yr2: "yr)",
  insuranceAnnual: "Insurance (Annual",
  taxesAnnual: "Taxes (Annual",
  cashNeededToClose: "Cash Needed to Close",
  totalCashNeededToClose: "Total Cash Needed to Close",
  monthlyCashFlowRentHelocPayment:
    "Monthly Cash Flow = Rent − HELOC Payment − Prop. Mgmt",
  insurance: " − Insurance",
  taxes: " − Taxes",
  warranty: " − Warranty",
  hoa2: " − HOA",
  // dealAnalyzer/components/rental/RentalPieChart.jsx
  mortgage: "Mortgage",
  helocPayment: "HELOC Payment",
  addLender2: "Add. Lender",
  propertyMgmt: "Property Mgmt",
  insurance2: "Insurance",
  propertyTaxes: "Property Taxes",
  miscExpense: "Misc Expense",
  hoa3: "HOA",
  monthlyExpensesBreakdown: "Monthly Expenses Breakdown",
  // dealAnalyzer/components/rental/RentalTab.jsx
  purchaseType: "Purchase Type",
  cash: "Cash",
  // dealAnalyzer/components/rental/SellerCreditCarryback.jsx
  sellerCreditCarryback: "Seller Credit / Carryback (%)",
  sellerCreditCarrybackAmount: "Seller Credit / Carryback Amount",
  sellerCreditCarryback2: "Seller Credit / Carryback (",
  // dealAnalyzer/components/rental/rentalReport.js
  rentalSummaryHeloc: "Rental Summary — HELOC",
  rentalSummaryCashPurchase: "Rental Summary — Cash Purchase",
  helocPaymentYr: (helocInterestRatePct, helocTermYears) =>
    `HELOC Payment (${helocInterestRatePct}%, ${helocTermYears} yr)`,
  sellerCreditCarryback3: (sellerCarrybackPct) =>
    `Seller Credit / Carryback (${sellerCarrybackPct}%)`,
  monthlyCashFlowRentTotalMonthly:
    "Monthly Cash Flow = Rent − Total Monthly Expenses; Annual Cash Flow = Monthly Cash Flow × 12",
  // dealAnalyzer/components/sellerFinance/OfferAgreementPdfTemplate.jsx
  youWinEstates2: "YOU WIN ESTATES",
  realEstateInvestmentAcquisitions: "REAL ESTATE INVESTMENT & ACQUISITIONS",
  youWinEstatesLlc: "You Win Estates LLC",
  web: "Web:",
  email: "Email:",
  phone: "Phone:",
  purchaseAndSaleAgreement: "PURCHASE AND SALE AGREEMENT",
  thisPurchaseAndSaleAgreement: "This Purchase and Sale Agreement (",
  agreement: '"Agreement"',
  isEnteredIntoAndMadeEffective:
    ") is entered into and made effective as of the date of final mutual acceptance execution below (",
  effectiveDate: '"Effective Date"',
  byAndBetweenThePartiesSpecified:
    "), by and between the parties specified below:",
  effectiveDate2: "Effective Date:",
  sellerNameS: "Seller Name(s):",
  buyerName: "Buyer Name:",
  propertyAddress2: "Property Address:",
  purchasePriceFinancialTerms: "PURCHASE PRICE & FINANCIAL TERMS",
  purchasePrice2: "Purchase Price:",
  earnestMoneyDepositEmd: "\u00a0\u00a0 Earnest Money Deposit (EMD):",
  thePurchasePriceShallBePaid:
    "The Purchase Price shall be paid at closing in immediately available funds. The Earnest Money Deposit (EMD) shall be held by a mutually acceptable escrow or title agent and is fully refundable to Buyer during the Inspection Period defined below.",
  sellerFinancing: "SELLER FINANCING",
  downPayment5: "Down Payment:",
  buyerShallPayADownPayment: "Buyer shall pay a down payment of",
  atTheTimeOfClosingIn:
    "at the time of Closing, in immediately available funds.",
  buyerShallPayNoDownPayment:
    "Buyer shall pay no down payment at the time of Closing — Seller shall finance the full Purchase Price.",
  buyerShallPayADownPayment2:
    "Buyer shall pay a down payment equal to seventy percent (70%) of the Purchase Price at the time of Closing, in immediately available funds.",
  sellerFinancedAmount: "Seller-Financed Amount:",
  theRemainingBalanceOfThePurchase:
    "The remaining balance of the Purchase Price, in the amount of",
  the: "(the",
  sellerFinancing2: '"Seller Financing"',
  shallBeFinancedBySeller: "), shall be financed by Seller.",
  paymentStructure: "Payment Structure:",
  theSellerFinancingShallBeStructured:
    "The Seller Financing shall be structured on an interest-only basis for the first",
  monthsFollowingClosingAfterWhichPayments:
    "months following Closing, after which payments shall convert to a fully amortized principal-and-interest schedule for the remainder of the note term. Exact payment amounts will be set forth in the Promissory Note at Closing.",
  lienPosition: "Lien Position:",
  theSellerFinancingShallBeSecured:
    "The Seller Financing shall be secured by a promissory note and a deed of trust/mortgage against the Property in a second lien position, subordinate to any purchase-money financing obtained by Buyer to fund the down payment. The interest rate, monthly payment, and term of the Seller Financing shall be set forth in a separate Promissory Note and Deed of Trust/Mortgage executed by the parties at Closing.",
  inspectionDueDiligence: "INSPECTION & DUE DILIGENCE",
  buyerShallHaveAFeasibilityAnd:
    "Buyer shall have a feasibility and inspection period of fourteen (14) calendar days following the Effective Date (",
  inspectionPeriod: '"Inspection Period"',
  toEvaluateThePropertyBuyerIts:
    ") to evaluate the Property. Buyer, its consultants, and invited prospective partners or representatives shall have reasonable access to inspect and show the Property. Buyer may cancel this Agreement for any reason or no reason during the Inspection Period by providing notice to Seller, upon which this Agreement will terminate and the Earnest Money Deposit shall be immediately refunded to Buyer in full.",
  closingTargetedTimeline: "CLOSING & TARGETED TIMELINE",
  targetedClosingDate21DaysAfter:
    "Targeted Closing Date: 21 days after mutual acceptance.",
  ifClosingCannotBeCompletedWithin:
    "If closing cannot be completed within the specified timeframe due to closing administrative delays, title defects, or if the Buyer is unable to close, this Agreement shall automatically become null and void, the parties shall be released from all further obligations, and the Earnest Money Deposit shall be promptly returned to Buyer, unless extended or modified by the parties in writing.",
  conditionRiskOfLoss: "CONDITION & RISK OF LOSS",
  sellerShallMaintainThePropertyIn:
    "Seller shall maintain the Property in its current condition and keep it fully insured against all loss, damage, or waste until the closing date. In the event of damage to the Property prior to closing, Buyer may elect to proceed with the transaction and collect all applicable insurance proceeds.",
  defaultRemedies: "DEFAULT & REMEDIES",
  ifBuyerDefaultsUnderThisAgreement:
    "If Buyer defaults under this Agreement, Seller's sole and exclusive remedy shall be to retain the Earnest Money Deposit as liquidated damages. If Seller defaults, Buyer may pursue all remedies allowed by law, including specific performance.",
  entireAgreement: "ENTIRE AGREEMENT",
  thisContractConstitutesTheFinalAnd:
    "This contract constitutes the final and entire agreement between the parties and supersedes all prior discussions, negotiations, representations, or oral agreements. No modification shall be binding unless made in writing and signed by both parties.",
  offerExpirationAcceptance: "OFFER EXPIRATION & ACCEPTANCE",
  thisOfferIsStrictlyConditionedUpon:
    "This offer is strictly conditioned upon acceptance and is valid only for twenty-four (24) hours after being transmitted and delivered to Seller. If this Agreement is not fully executed by Seller and returned within said twenty-four (24) hour period, this offer shall automatically terminate, become null and void, and be of no further legal effect without requirement of written notice.",
  thisIsIntendedToBeA:
    "THIS IS INTENDED TO BE A LEGALLY BINDING CONTRACT. IF YOU DO NOT UNDERSTAND THE LEGAL EFFECT OF ANY PART OF THIS AGREEMENT, SEEK INDEPENDENT LEGAL COUNSEL BEFORE SIGNING.",
  seller2: "SELLER",
  signature: "Signature",
  printedName: "Printed Name",
  date: "Date",
  buyer: "BUYER",
  company: "Company",
  authorizedRepresentative: "Authorized Representative",
  youWinEstatesPurchaseAndSale: "YOU WIN ESTATES — PURCHASE AND SALE AGREEMENT",
  // dealAnalyzer/components/sellerFinance/SellerFinancePdfTemplate.jsx
  monthlyCashFlowMonths1: (sellerFinanceHybridIoMonths) =>
    `Monthly Cash Flow (Months 1–${sellerFinanceHybridIoMonths})`,
  capitalStack: "Capital Stack",
  sellerFinancing3: (sellerFinanceDisplayPct) =>
    `Seller Financing (${sellerFinanceDisplayPct}%)`,
  downPaymentCashAtClosing: "Down Payment (Cash at Closing)",
  lenderTotalLender: (lenderCount, value) =>
    `Lender Total (${lenderCount} lender${value})`,
  buyerCashToClose: "Buyer Cash to Close",
  cashBackToBuyer: "Cash Back to Buyer",
  sellerNotePromissoryNote: "Seller Note — Promissory Note",
  noteRate: "Note Rate",
  paymentType: "Payment Type",
  noteTerm: "Note Term",
  sellerNoteMonthlyPayment: (value) => `Seller Note Monthly Payment${value}`,
  sellerNoteMonthlyPaymentMonthAmortized: (value) =>
    `Seller Note Monthly Payment (Month ${value}+, Amortized)`,
  principalDue: "Principal Due",
  balloonDue: "Balloon Due",
  lenderPayments: "Lender Payments",
  lender2: (index, amount, value, value2) =>
    `Lender ${index} (${amount}${value}${value2})`,
  totalLenderPayment: "Total Lender Payment",
  months1InterestOnly: (sellerFinanceHybridIoMonths) =>
    ` — Months 1–${sellerFinanceHybridIoMonths} (Interest Only)`,
  totalMonthlyDebtService: "Total Monthly Debt Service",
  propertyTax12Monthly: "Property Tax (÷ 12 monthly)",
  insurance12Monthly: "Insurance (÷ 12 monthly)",
  applianceInsurance: "Appliance Insurance",
  cashFlowMonths1: (sellerFinanceHybridIoMonths) =>
    `Cash Flow (Months 1–${sellerFinanceHybridIoMonths})`,
  monthlyCashFlowMonthlyRentSeller:
    "Monthly Cash Flow = Monthly Rent − (Seller Note Payment + Lender Payments + Property Tax + Insurance + Appliance Insurance + Property Management)",
  cashFlowMonth: "Cash Flow — Month",
  amortized: "+ (Amortized)",
  cashFlowMonth2: (value) => `Cash Flow (Month ${value}+)`,
  onceTheInterestOnlyPeriodEnds:
    "Once the interest-only period ends, the seller note payment steps up from",
  moTo: "/mo to",
  moWhichLowersCashFlowAccordingly: "/mo, which lowers cash flow accordingly.",
  interestOnly: " (Interest Only)",
  months1InterestOnly2: (sellerFinanceHybridIoMonths) =>
    ` (Months 1–${sellerFinanceHybridIoMonths}, Interest Only)`,
  yr3: (term) => `, ${term} yr`,
  // dealAnalyzer/components/sellerFinance/SellerFinancePieChart.jsx
  sellerNotePayment: "Seller Note Payment",
  lenderPayment: "Lender Payment",
  cashFlowRentTotalExpenses: "Cash Flow (Rent − Total Expenses)",
  // dealAnalyzer/components/sellerFinance/SellerFinanceSellerReportPdfTemplate.jsx
  monthlyPaymentYouReceive: "Monthly Payment You Receive",
  saleBreakdown: "Sale Breakdown",
  amountYoureFinancing: (sellerFinanceDisplayPct) =>
    `Amount You're Financing (${sellerFinanceDisplayPct}%)`,
  promissoryNoteTerms: "Promissory Note Terms",
  monthlyPaymentInterestOnly: "Monthly Payment (Interest Only)",
  monthlyPaymentMonths1InterestOnly: (sellerFinanceHybridIoMonths) =>
    `Monthly Payment (Months 1–${sellerFinanceHybridIoMonths}, Interest Only)`,
  monthlyPayment2: "Monthly Payment",
  monthlyPaymentMonthAmortized: (value) =>
    `Monthly Payment (Month ${value}+, Amortized)`,
  yourReturn: "Your Return",
  totalPaymentsCollectedOverNote: "Total Payments Collected Over Note",
  extraIncomeFromNoteInterest: "Extra Income From Note Interest",
  extraIncomeFromInterestInterestOnly:
    "Extra Income From Interest = (Interest-Only Payment × IO Months) + (Amortized Payment × Months After) +",
  principalRepaid: "Principal Repaid",
  balloon: "Balloon",
  amountFinanced: "− Amount Financed",
  extraIncomeFromInterestMonthlyPayment:
    "Extra Income From Interest = (Monthly Payment × Months Collected) +",
  // dealAnalyzer/components/sellerFinance/SellerFinanceTab.jsx
  sellerFinanceInputs: "Seller Finance Inputs",
  enterThePurchasePriceAndThe:
    "Enter the purchase price and the seller-financed note first, then add any additional lenders — the lender amount will auto-fill with the selected lender LTV share of the purchase price.",
  eG123MainStAustin: "e.g. 123 Main St, Austin, TX",
  sellerFinancingPromissoryNote: "Seller Financing — Promissory Note",
  sellerFinancing4: "Seller Financing (%)",
  eG20: "e.g. 20",
  downPaymentOptional: "Down Payment (Optional)",
  sellerFinancingAmount: "Seller Financing Amount",
  afterDownPayment: " (After Down Payment)",
  amortizedPrincipalInterest: "Amortized (principal + interest)",
  interestOnly2: "Interest only",
  hybridInterestOnlyThenAmortized: "Hybrid (interest only, then amortized)",
  noteTermYears: "Note Term (Years)",
  interestOnlyPeriodMonths: "Interest-Only Period (Months)",
  principalDueAtYears: "Principal Due at (Years)",
  balloonPaymentAtYears: "Balloon Payment at (Years)",
  defaultsToNoteTermOptional: "Defaults to note term (optional)",
  eG5Optional: "e.g. 5 (optional)",
  monthlyPayment3: (value) => `Monthly Payment${value}`,
  monthlyPaymentMonth: "Monthly Payment (Month",
  amortized2: "+, Amortized)",
  balloonPayment: "Balloon Payment",
  atYear: "at Year",
  lenderLtv: "Lender LTV (%)",
  lenderFeesClosingCosts: "Lender Fees & Closing Costs",
  eG2500: "e.g. $2,500",
  totalLenderFees: "Total Lender Fees",
  totalCashToCloseCosts: "Total Cash to Close Costs",
  rentCashFlow: "Rent & Cash Flow",
  eG2200: "e.g. $2,200",
  yearlyPropertyTax: "Yearly Property Tax",
  monthlyPropertyTax: "Monthly Property Tax",
  yearlyInsurance: "Yearly Insurance",
  monthlyInsurance: "Monthly Insurance",
  applianceInsuranceMonthly: "Appliance Insurance (Monthly)",
  months1: (sellerFinanceHybridIoMonths) =>
    ` (Months 1–${sellerFinanceHybridIoMonths})`,
  cashFlowMonth3: "Cash Flow (Month",
  dropsTo: "Drops to",
  moFromMonth: "/mo from month",
  onOnceTheNoteAmortizes: "on, once the note amortizes.",
  sellerFinancing5: "Seller Financing (",
  lenderTotal: "Lender Total (",
  years: "years",
  sellerNoteMonthlyPayment2: "Seller Note Monthly Payment",
  sellerNoteMonthlyPaymentMonth: "Seller Note Monthly Payment (Month",
  atYear2: (sellerFinanceBalloon, sellerFinanceBalloonYears) =>
    `${sellerFinanceBalloon} at year ${sellerFinanceBalloonYears}`,
  lender3: "Lender",
  addATermToAmortize: "Add a term to amortize",
  rentSensitivityIfAchievedRentIs:
    "Rent Sensitivity — If Achieved Rent Is Higher",
  currentRent: "Current Rent",
  rent2: (increment) => `Rent +$${increment}`,
  afterMonth: "after month",
  monthlyExpensesBreakdown2: (value) => `Monthly Expenses Breakdown${value}`,
  monthlyExpensesBreakdownMonthAmortized: (value) =>
    `Monthly Expenses Breakdown (Month ${value}+, Amortized)`,
  buyerCashAtClosingPurchasePrice:
    "Buyer Cash at Closing = Purchase Price − Seller Financing − Lender Total (",
  ofPriceLenderFeesClosingCosts:
    "% of price) + Lender Fees + Closing Costs (any financing above the purchase price pays the fees and closing costs first; if it's more than enough, the rest goes back to the buyer as cash back)",
  cashBackToBuyer2: (cashBackToBuyer) =>
    `${cashBackToBuyer} cash back to buyer`,
  cashToClose: (buyerCashToClose) => `${buyerCashToClose} cash to close`,
  negativeCashFlowIsFlaggedRed:
    "Negative cash flow is flagged red; positive cash flow is flagged green.",
  theSellerNoteIsInterestOnly:
    "The seller note is interest only (M = P x annual rate / 12), with the full principal due as a balloon. ",
  theSellerNoteIsInterestOnly2: (sellerFinanceHybridIoMonths) =>
    `The seller note is interest only for the first ${sellerFinanceHybridIoMonths} months, then amortizes the full principal over the remaining term (fully paying off by term end unless a balloon cuts it short). `,
  theSellerNoteIsFullyAmortized: "The seller note is fully amortized. ",
  amortizedPaymentsUseMPX:
    "Amortized payments use `M = P x [r(1 + r)^n / ((1 + r)^n - 1)]`, where `r = annual interest / 12` and `n = term x 12`. A lender without a term contributes $0 until one is entered.",
  rentSensitivityHoldsDebtServiceTaxes:
    "Rent Sensitivity holds debt service, taxes, insurance and appliance insurance fixed and re-runs cash flow at $50 increments of achieved rent — property management (10%) moves with rent since it's a percentage of it.",
  generateFullReport: "Generate Full Report",
  generateSellerCopy: "Generate Seller Copy",
  generateOffer: "Generate Offer",
  interestOnly3: " (interest only)",
  // dealAnalyzer/components/subTo/SubToTab.jsx
  subToInputs: "Sub-To Inputs",
  enterTheCoreLoanAndCarry:
    "Enter the core loan and carry assumptions to evaluate a subject-to deal structure.",
  propertyValue: "Property Value",
  entryFee: "Entry Fee",
  mortgageBalance: "Mortgage Balance",
  anyArrears: "Any Arrears",
  arrearsAmount: "Arrears Amount",
  interest: "Interest",
  termInYears: "Term in Years",
  totalMonths: "Total months",
  taxYr: "Tax (/yr)",
  insuranceYr: "Insurance (/yr)",
  cashFlowMonthlyRentMonthlyPrincipal:
    "Cash Flow = Monthly Rent - (Monthly Principal + Interest Payment + Monthly Tax + Monthly Insurance)",
  cashOnCashReturn3: "Cash on Cash Return = (",
  monthlyPrincipalInterestIsCalculatedFrom:
    "Monthly principal + interest is calculated from Mortgage Balance using `M = P x [r(1 + r)^n / ((1 + r)^n - 1)]`, where `r = annual interest / 12` and `n = term x 12`.",
  term: "Term",
  years2: "years (",
  months: "months)",
  principalInterest: "Principal + Interest",
  principalInterestSplit: "Principal / Interest Split",
  totalPitiMo: "Total PITI (/mo)",
  totalEntry: "Total Entry",
  entry: "Entry",
  arrears: "Arrears",
  existingLoan: "Existing Loan",
  principalInterestMo: "Principal + Interest (/mo)",
  return: "Return",
  rentEstimateMo: "Rent Estimate (/mo)",
  cashFlowMo: "Cash Flow (/mo)",
  cashFlowMonthlyRentPrincipalInterest:
    "Cash Flow = Monthly Rent − (Principal + Interest + Monthly Tax + Monthly Insurance); Cash on Cash = (Cash Flow × 12) ÷ Total Entry. A deal needs positive cash flow and at least 8% cash on cash.",
  // dealAnalyzer/components/wholesale/WholesalePdfTemplate.jsx
  maximumAllowableOfferMao: "Maximum Allowable Offer (MAO)",
  additionalRehab: "Additional Rehab",
  buyersProfit4: "Buyer's Profit",
  assignDealMaoAssignmentFee: "Assign Deal (MAO + Assignment Fee)",
  arvAllocation: "ARV Allocation",
  maoArv1BuyersProfitTotal:
    "MAO = ARV × (1 − Buyer's Profit %) − Total Rehab − Assignment Fee",
  // dealAnalyzer/components/wholesale/WholesaleTab.jsx
  wholesaleInputs: "Wholesale Inputs",
  enterTheDealValuesToCalculate:
    "Enter the deal values to calculate your Maximum Allowable Offer.",
  rehabCostManualSqFt3: "Rehab Cost (manual — sq ft > 3,500)",
  additionalRehabNeeded: "Additional Rehab Needed",
  buyersProfit5: "Buyer's Profit (%)",
  calculateMao: "Calculate MAO",
  viableDeal: "Viable Deal",
  noRoom: "No Room",
  // dealAnalyzer/components/wholesale/pieChartGeometry.js
  maximumAllowableOffer: "Maximum Allowable Offer",
  buyersMargin: "Buyer's Margin",
};

export const ELEMENTS_TEXT = {
  // elements/CopyCompsButton.jsx
  copyComps: "Copy comps",
  copied: "Copied",
  couldntCopy: "Couldn't copy",
  // elements/ArvHighlight.jsx
  ofTheNewBuildAverage: (value, newBuildAverage, run) =>
    `${value}% of the ${newBuildAverage} new-build average${run}`,
  compsEstimate: (run) => `Comps estimate${run}`,
  compsEstimate2: (estimate, run) => `Comps estimate ${estimate}${run}`,
  matchesComps: (run) => `Matches comps${run}`,
  fromTheAiAnalysisRunComps: "From the AI analysis; run comps to confirm",
  runCompsToGetOne: "Run comps to get one",
  lotValue: "Lot value",
  afterRepairValue: "After repair value",
  // elements/ClearFiltersButton.jsx
  clearFilters: "Clear Filters",
  clearAllFilters: "Clear all filters",
  noFiltersApplied: "No filters applied",
  // elements/CompRows.jsx
  comps: "Comps",
  sqFt: "/sq ft",
  // elements/ResizableTable.jsx
  removedColumns: "Removed columns:",
  addBackColumn: (label) => `Add back ${label} column`,
  addThisColumnBack: "Add this column back",
  showEveryColumnInTheOriginal: "Show every column, in the original order",
  resetColumns: "Reset columns",
  // elements/SearchBox.jsx
  clearSearch: "Clear search",
  // elements/SpeakButton.jsx
  pause: "Pause",
  play: "Play",
  whereToListenFrom: "Where to listen from",
  speed: "Speed",
  stopReading: "Stop reading",
  voiceAndAccent: "Voice and accent",
  defaultVoice: "Default voice",
  readAloud: "Read aloud",
  // elements/Spinner.jsx
  loading: "Loading",
  // elements/StreetView.jsx
  couldntFindThisAddressOnGoogle: "Couldn't find this address on Google Maps.",
  streetViewIsntAvailableForThis:
    "Street View isn't available for this address.",
  couldntLoadStreetView: "Couldn't load Street View.",
  loadingStreetView: "Loading Street View…",
  streetView: (address) => `Street View — ${address}`,
  streetViewOf: (address) => `Street View of ${address}`,
  streetView2: "Street View",
  // elements/TableRow.jsx
  dragToMoveThisColumn: "Drag to move this column",
  removeColumn: (label) => `Remove ${label} column`,
  removeThisColumnAltMovesIt: "Remove this column (Alt + ← → moves it)",
  // elements/photos/MainPhoto.jsx
  lookingForTheListingPhoto: "Looking for the listing photo…",
  noListingPhotoFound: "No listing photo found",
  noPhotoYet: "No photo yet",
  findPhoto: "Find photo",
  dragToAdjustWhichPartOf: "Drag to adjust which part of the photo shows",
  mainPhoto: "Main photo",
  dragToAdjust: "Drag to adjust",
  // elements/photos/PhotoGallery.jsx
  pleaseChooseImageFiles: "Please choose image files.",
  youCanHaveUpToPhotos: (value, remaining) =>
    `You can have up to ${value} photos. You can add ${remaining} more.`,
  unableToUploadThePhoto: "Unable to upload the photo.",
  deleteThisPhoto: "Delete this photo?",
  dragToReorderTheFirstIs: "Drag to reorder; the first is the main photo",
  viewPhoto: (value) => `View photo ${value}`,
  photo: (value) => `Photo ${value}`,
  main: "Main",
  makePhotoTheMainPhoto: (value) => `Make photo ${value} the main photo`,
  makeMainPhoto: "Make main photo",
  deletePhoto: (value) => `Delete photo ${value}`,
  deletePhoto2: "Delete photo",
  addPhotosOfUsed: (length, value) => `Add photos (${length} of ${value} used)`,
  uploading: "Uploading…",
  addPhotos: "Add photos",
  addPhoto: "Add photo",
  of: "of",
  photos: "photos",
  dragToReorderTheFirstIs2: "· drag to reorder; the first is the main photo",
  photoOf: (value, length) => `Photo ${value} of ${length}`,
  previousPhoto: "Previous photo",
  nextPhoto: "Next photo",
  // elements/photos/useListingPhoto.js
  couldntLoadThePhoto: "Couldn't load the photo.",
};

export const HEDGE_FUNDS_TEXT = {
  // hedgeFunds/HedgeFunds.jsx
  couldntLoadTheHedgeFundsCheck:
    "Couldn't load the hedge funds. Check your connection and refresh the page.",
  fundOrCompanyNameIsRequired: "Fund or company name is required.",
  selectAtLeastOneState: "Select at least one state.",
  saved: (name) => `Saved ${name}.`,
  couldNotSaveHedgeFund: "Could not save hedge fund.",
  removeFromHedgeFunds: (name) => `Remove ${name} from Hedge Funds?`,
  allDefaultMiGaWaAnd:
    "All default MI, GA, WA, and OH hedge funds are already loaded.",
  addedHedgeFundFromTheDefault: (length, value) =>
    `Added ${length} hedge fund${value} from the default directory.`,
  allStatesMiGaWaOh: "All States (MI, GA, WA, OH)",
  totalFunds: "Total Funds",
  singleFamily: "Single Family",
  multifamily: "Multifamily",
  landBuyers: "Land Buyers",
  commercialDebtBtr: "Commercial / Debt / BTR",
  allStates: "All States",
  hedgeFunds: (activeStateLabel) => `Hedge Funds · ${activeStateLabel}`,
  loadingHedgeFunds: "Loading hedge funds…",
  noHedgeFundsYetAddOne:
    "No hedge funds yet — add one or load the default directory",
  noHedgeFundsSavedYetClick:
    "No hedge funds saved yet. Click Load Defaults to import MI, GA, WA, and OH real estate hedge funds.",
  noHedgeFundsMatchTheCurrent:
    "No hedge funds match the current search or filters.",
  loading: "Loading…",
  loadDefaults: "Load Defaults",
  exportCsv: "Export CSV",
  addFund: "Add Fund",
  searchNameContactPhoneEmailMarket:
    "Search name, contact, phone, email, market…",
  filterByAssetType: "Filter by asset type",
  allAssetTypes: "All asset types",
  fundBuyer: "Fund / Buyer",
  states: "States",
  assetTypes: "Asset Types",
  contact: "Contact",
  phone: "Phone",
  email: "Email",
  website: "Website",
  notesStrategy: "Notes / Strategy",
  call: (name) => `Call ${name}`,
  callThroughThePowerDialerFrom: (name) =>
    `Call ${name} through the power dialer, from the business number`,
  call2: "Call",
  addHedgeFund: "Add Hedge Fund",
  edit: (name) => `Edit ${name}`,
  cancel: "Cancel",
  saving: "Saving…",
  saveFund: "Save Fund",
  fundBuyerName: "Fund / Buyer Name *",
  eGInvitationHomes: "e.g. Invitation Homes",
  contactNameDesk: "Contact Name / Desk",
  eGPortfolioAcquisitions: "e.g. Portfolio Acquisitions",
  acquisitionsFundCom: "acquisitions@fund.com",
  httpsExampleCom: "https://example.com",
  targetMarkets: "Target Markets",
  detroitMiAtlantaGa: "Detroit, MI; Atlanta, GA",
  states2: "States *",
  address: "Address",
  officeOrMailingAddress: "Office or mailing address",
  strategy: "Strategy",
  eGBulkSfrValueAdd: "e.g. Bulk SFR, value-add multifamily, raw land",
  notes: "Notes",
  buyBoxMinUnitsDealSubmission: "Buy box, min units, deal submission notes…",
};

export const HOME_TEXT = {
  // home/HomePage.jsx
  termsOfService: "Terms of Service",
  n1AcceptanceOfTerms: "1. Acceptance of Terms",
  byAccessingOrUsingYouWin:
    "By accessing or using You Win Estates (youwinestates.com), you agree to be bound by these Terms of Service and all applicable local, state, and federal laws.",
  n2PlatformUseAccounts: "2. Platform Use & Accounts",
  accessToCrmWorkspacesRequiresAn:
    "Access to CRM workspaces requires an authorized account. You are responsible for maintaining the confidentiality of your credentials and all activity under your account.",
  n3RealEstateFinancialDisclaimer: "3. Real Estate & Financial Disclaimer",
  youWinEstatesProvidesSoftwareTools:
    "You Win Estates provides software tools for organizing leads, analyzing potential real estate transactions, and managing workflows. Nothing on this platform constitutes legal, tax, financial, or licensed real estate brokerage advice. Always perform independent due diligence and consult qualified professionals.",
  n4PreviewData: "4. Preview Data",
  figuresAddressesPhoneNumbersAndAnalytics:
    "Figures, addresses, phone numbers, and analytics shown on the public homepage are randomly generated demo data for illustration only.",
  privacyPolicy: "Privacy Policy",
  n1InformationWeCollect: "1. Information We Collect",
  weCollectAccountInformationYouProvide:
    "We collect account information you provide (such as name, email, and username) along with CRM data you choose to save within your authorized workspace.",
  n2HowWeUseInformation: "2. How We Use Information",
  informationIsUsedStrictlyToOperate:
    "Information is used strictly to operate, secure, and improve the You Win Estates platform, authenticate users, and deliver requested features such as scheduled syncs or email notifications.",
  n3DataProtectionAccess: "3. Data Protection & Access",
  workspacesAreProtectedWithAuthenticationControls:
    "Workspaces are protected with authentication controls, idle session timeouts, and encrypted HTTPS transport. We do not sell your private CRM account data to third parties.",
  n4Contact: "4. Contact",
  forPrivacyInquiriesOrDataRemoval:
    "For privacy inquiries or data removal requests, contact support@youwinestates.com.",
  tcpaDncCompliance: "TCPA & DNC Compliance",
  n1CallingHoursConsent: "1. Calling Hours & Consent",
  usersOfTheIntegratedPowerDialer:
    "Users of the integrated Power Dialer are solely responsible for complying with the Telephone Consumer Protection Act (TCPA), federal and state Do Not Call (DNC) registries, and applicable calling-hour restrictions.",
  n2BuiltInSafeguards: "2. Built-In Safeguards",
  thePlatformEnforcesAutomatedCallingWindow:
    "The platform enforces automated calling-window checks and maintains a Do Not Call suppression list to help teams manage outreach responsibly.",
  n3PublicRecordsData: "3. Public Records Data",
  offMarketPropertyRecordsAreSourced:
    "Off-market property records are sourced from publicly available government datasets. Availability, accuracy, and update cadence vary by municipality and county.",
  cookieStorageNotice: "Cookie & Storage Notice",
  essentialStorageOnly: "Essential Storage Only",
  youWinEstatesUsesEssentialBrowser:
    "You Win Estates uses essential browser storage to remember your light/dark theme preference, table layout settings, and active sign-in session. We do not use third-party advertising trackers.",
  ywe: "YWE",
  dashboard: "Dashboard",
  publicRecords: "Public Records",
  powerDialer: "Power Dialer",
  smsChat: "SMS Chat",
  dealAnalyzer: "Deal Analyzer",
  hedgeFunds: "Hedge Funds",
  marcusTHolloway: "Marcus T. Holloway",
  sandraKBenson: "Sandra K. Benson",
  davidRWhitaker: "David R. Whitaker",
  summitResidentialFund: "Summit Residential Fund",
  peachtreeCapitalPartners: "Peachtree Capital Partners",
  pacificCrestLandEquity: "Pacific Crest Land Equity",
  heartlandIncomeReit: "Heartland Income REIT",
  multiChannelLeadsHub: "Multi-Channel Leads Hub",
  manageResidentialCommercialPpcPplCold:
    "Manage Residential, Commercial, PPC, PPL, Cold Calling, and County Records with shared filters, ratings, and live updates.",
  automatedPublicRecords: "Automated Public Records",
  weeklyPullsForTaxDelinquentProbate:
    "Weekly pulls for tax delinquent, probate, vacant, and distressed properties across MI, GA, OH, OK, WA — plus any state you add.",
  powerDialerTwoWaySms: "Power Dialer & Two-Way SMS",
  callQueuesOrChatLiveWith:
    "Call queues or chat live with sellers and agents via Twilio directly inside every lead, deal, and listing — with inline reply toasts and STOP → DNC protection.",
  dealAnalyzerAiComps: "Deal Analyzer & AI Comps",
  runWholesaleMaoFlipRentalSub:
    "Run wholesale MAO, flip, rental, Sub-To, and seller-finance numbers side by side with AI-assisted ARV & comps breakdowns.",
  hedgeFundsBuyersList: "Hedge Funds & Buyers List",
  pitchSingleFamilyMultifamilyAndLand:
    "Pitch single-family, multifamily, and land deals directly to institutional buyers and cash buyers with one-click calling.",
  onMarketDealsFinder: "On Market Deals Finder",
  spotInvestorFriendlyListingsMentioningAs:
    'Spot investor-friendly listings mentioning "as is", "TLC", or "motivated seller" and generate LOIs in seconds.',
  pmlDealsTracking: "PML Deals Tracking",
  trackPrivateMoneyLendersLoanTerms:
    "Track private money lenders, loan terms, documents, and automatic daily late-interest calculations.",
  titleCompaniesDirectory: "Title Companies Directory",
  keepInvestorFriendlyTitleClosingContacts:
    "Keep investor-friendly title & closing contacts organized state by state for smooth, fast closings.",
  rentalManagement: "Rental Management",
  monitorTenantsLeasesMonthlyRentMortgages:
    "Monitor tenants, leases, monthly rent, mortgages, and cash flow across every property you hold.",
  invoiceContractTools: "Invoice & Contract Tools",
  generateBrandedInvoicesLoisJvAgreements:
    "Generate branded invoices, LOIs, JV agreements, and closing documents right inside the platform.",
  mortgageCalculator: "Mortgage Calculator",
  quicklyEstimatePrincipalInterestTaxesInsurance:
    "Quickly estimate principal, interest, taxes, insurance, and carrying costs before locking up a deal.",
  teamAccessControl: "Team & Access Control",
  builtInAccountRolesIdleAuto:
    "Built-in account roles, idle auto-logout, Do Not Call protection, and synced dark/light workspace preferences.",
  pullOffMarketData: "Pull Off-Market Data",
  automaticallyPullWeeklyTaxDelinquentProbate:
    "Automatically pull weekly tax delinquent, probate, vacant, and distressed government records by state.",
  autoSkipTrace: "Auto Skip Trace",
  lookUpOwnerNamesAndUp:
    "Look up owner names and up to 5 verified phone numbers per property while filtering out apartments and dead leads.",
  powerDialAnalyze: "Power Dial & Analyze",
  callQueuesStraightFromYourBrowser:
    "Call queues straight from your browser, log outcomes automatically, and run ARV / MAO numbers with AI comps.",
  assignCloseFast: "Assign & Close Fast",
  sendContractsToVettedCashBuyers:
    "Send contracts to vetted cash buyers and institutional hedge funds across MI, GA, WA, OH, and beyond.",
  demoRevenueYtd: "Demo Revenue (YTD)",
  n248VsLastQuarter: "+24.8% vs last quarter",
  activeDeals: "Active Deals",
  n6UnderContract: "6 under contract",
  avgAssignmentFee: "Avg. Assignment Fee",
  demoAverage: "Demo average",
  closeRate: "Close Rate",
  simulatedMetric: "Simulated metric",
  recentDealsPipeline: "Recent Deals Pipeline",
  sampleData: "Sample Data",
  property: "Property",
  type: "Type",
  offer: "Offer",
  estFee: "Est. Fee",
  status: "Status",
  monthlyFeeVolume: "Monthly Fee Volume",
  michigan142: "Michigan (142)",
  georgia98: "Georgia (98)",
  ohio116: "Ohio (116)",
  oklahoma64: "Oklahoma (64)",
  washington131: "Washington (131)",
  autoSkipTraceActive: "Auto Skip Trace Active",
  owner: "Owner",
  distress: "Distress",
  due: "Due",
  skipTrace: "Skip Trace",
  phonesFound: (phones) => `${phones} Phones Found`,
  pending: "Pending",
  demoBatchSkipTrace: "Demo Batch Skip Trace",
  n1824Traced75: "18 / 24 Traced (75%)",
  liveDemoCall: "Live Demo Call",
  n914BirchwoodAveDetroitMi48219: "914 Birchwood Ave, Detroit, MI 48219",
  n5550148821Calling: "(555) 014-8821 · Calling",
  n5550148822Next: "(555) 014-8822 · Next",
  n5550148823Queued: "(555) 014-8823 · Queued",
  interested: "Interested",
  voicemail: "Voicemail",
  followUp: "Follow Up",
  wrong: "Wrong #",
  upNextInQueue: "Up Next in Queue",
  n27Leads: "27 Leads",
  aliciaMTorres: "Alicia M. Torres",
  kevinPBrooks: "Kevin P. Brooks",
  twoWaySmsDemoThread: "Two-Way SMS · Demo Thread",
  hiMarcusReachingOutAbout914:
    "Hi Marcus, reaching out about 914 Birchwood Ave — are you open to a cash offer this week?",
  n942AmSent: "9:42 AM · sent",
  heyYesTheOwnerIsFlexible:
    "Hey! Yes, the owner is flexible around $108k if you can close in 14 days.",
  n945Am: "9:45 AM",
  greatIWillReviewCompsAnd:
    "Great, I will review comps and send our written offer today.",
  n946AmSent: "9:46 AM · sent",
  typeAMessageEnterToSend: "Type a message… (Enter to send)",
  send: "Send",
  liveReplyNotification: "Live Reply Notification",
  whenASellerOrAgentTexts:
    "When a seller or agent texts back, a popup appears in the corner so you can reply immediately without leaving your current screen.",
  newSmsSandraKBenson: "New SMS · Sandra K. Benson",
  canWeMoveOurCallTo: "Can we move our call to 3:00 PM today?",
  soundsGoodTalkAt3Pm: "Sounds good, talk at 3 PM!",
  takeMeToTheLead: "↗ Take me to the lead",
  sendReply: "Send Reply",
  estimatedArvAiComps: "Estimated ARV (AI Comps)",
  estimatedRehabBudget: "Estimated Rehab Budget",
  maxAllowableOfferMao: "Max Allowable Offer (MAO)",
  targetWholesaleFee: "Target Wholesale Fee",
  n4812MapleRidgeDrAustinTx: "4812 Maple Ridge Dr, Austin, TX",
  strongDeal: "Strong Deal",
  aiVerdictDemo: "AI Verdict (Demo)",
  basedOn5SimulatedComparableSales:
    "Based on 5 simulated comparable sales within 0.6 miles, the property supports an ARV near",
  lockingUpUnder: ". Locking up under",
  leavesComfortableRoomForRepairsAnd:
    "leaves comfortable room for repairs and a",
  assignmentFee: "assignment fee.",
  cashBuyerFriendly: "Cash Buyer Friendly",
  wholesaleFlip: "Wholesale / Flip",
  est90DayRehab: "Est. 90-Day Rehab",
  buyBox: "Buy Box:",
  youWinEstates: "You Win Estates",
  youwinestatesCom: "youwinestates.com",
  homepageSections: "Homepage sections",
  platformPreview: "Platform Preview",
  features: "Features",
  howItWorks: "How It Works",
  switchToMode: (value) => `Switch to ${value} mode`,
  goToDashboard: "Go to Dashboard",
  logIn: "Log In",
  allInOneWholesaleRealEstate: "All-in-One Wholesale Real Estate CRM",
  findSkipTraceDialClose: "Find, Skip Trace, Dial & Close",
  offMarketDeals: "Off-Market Deals",
  faster: "Faster.",
  fromAutomatedWeeklyPublicRecordsAnd:
    "From automated weekly public records and skip tracing to an integrated Power Dialer, AI Deal Analyzer, and institutional Hedge Fund buyers — everything your wholesaling team needs in one command center.",
  logInToDashboard: "Log In to Dashboard",
  exploreLivePreview: "Explore Live Preview",
  demoLeadsMo: "Demo Leads / mo",
  sampleVolume: "Sample Volume",
  autoPullStates: "Auto-Pull States",
  builtInTools: "Built-in Tools",
  allScreenshotsMetricsAndContactsShown:
    "All screenshots, metrics, and contacts shown on this page use random demo data for preview purposes only.",
  assignmentClosed: "Assignment Closed",
  n28500DemoDeal: "+$28,500 · Demo Deal",
  youwinestatesComDashboard: "youwinestates.com/dashboard",
  skipTraceComplete: "Skip Trace Complete",
  n3VerifiedNumbersAdded: "3 Verified Numbers Added",
  interactiveDashboardTour: "Interactive Dashboard Tour",
  seeEveryWorkspaceInAction: "See Every Workspace in Action",
  clickThroughTheModulesBelowTo:
    "Click through the modules below to preview how You Win Estates brings leads, data, calling, underwriting, and buyers together. All numbers shown are fictional demo values.",
  platformViews: "Platform views",
  youwinestatesCom2: "youwinestates.com/",
  everythingIncluded: "Everything Included",
  builtForModernRealEstateWholesalers:
    "Built for Modern Real Estate Wholesalers",
  replaceScatteredSpreadsheetsDialersAndFolders:
    "Replace scattered spreadsheets, dialers, and folders with one fast, dark-and-light-ready operating system.",
  streamlinedPipeline: "Streamlined Pipeline",
  fromRawCountyDataToClosed: "From Raw County Data to Closed Assignment",
  readyToOpenYourCommandCenter: "Ready to open your command center?",
  signInToAccessYourLive:
    "Sign in to access your live deals, leads, skip-traced public records, power dialer, and buyers list.",
  logInNow: "Log In Now",
  theModernWholesaleRealEstateOperating:
    "The modern wholesale real estate operating system for sourcing off-market records, skip tracing, power dialing, underwriting, and connecting with institutional buyers.",
  allSystemsOperational: "All systems operational",
  platform: "Platform",
  product: "Product",
  signInToCrm: "Sign In to CRM",
  supportYouwinestatesCom: "support@youwinestates.com",
  legalCompliance: "Legal & Compliance",
  cookieNotice: "Cookie Notice",
  youWinEstatesLlcAllRights: "You Win Estates LLC. All rights reserved.",
  youWinEstatesAndTheYwe:
    "You Win Estates™ and the YWE logo are trademarks of You Win Estates LLC.",
  equalHousingOpportunityRealEstateSoftware:
    "Equal Housing Opportunity · Real estate software platform — not a licensed brokerage, law firm, or tax advisor. Preview screenshots, contacts, and metrics on this page use simulated demo data.",
  lastUpdated: "Last updated:",
  closeLegalNotice: "Close legal notice",
};

export const INVOICE_GENERATOR_TEXT = {
  // invoiceGenerator/InvoiceGenerator.jsx
  youWinConcepts: "You Win Concepts",
  professionalAiDigitalSolutions: "PROFESSIONAL AI & DIGITAL SOLUTIONS",
  sheridanWyoming82801: "Sheridan, Wyoming 82801",
  http: (status) => `HTTP ${status}`,
  dueUponReceipt: "Due Upon Receipt",
  setupFee: "Setup Fee",
  pleaseEnterAValidEmailAddress: "Please enter a valid email address.",
  setupFeeOf: (pNum, numPayments) => `Setup Fee (${pNum} of ${numPayments})`,
  totalSetup: (setupFeeAmt) => `Total setup: ${setupFeeAmt}`,
  invoiceOfFrom: (pInvoiceNum, pNum, tInvoices, name) =>
    `Invoice ${pInvoiceNum} (${pNum} of ${tInvoices}) from ${name}`,
  printPdf: "Print / PDF",
  enterClientNameDateAndAt:
    "Enter client name, date, and at least one line item with an amount",
  sendInvoice: "Send Invoice",
  paymentsScheduled: "Payments Scheduled!",
  invoiceSent: "Invoice Sent!",
  sentTo: "Sent to",
  from: "from",
  payment: "payment",
  sentImmediately: "sent immediately.",
  scheduledForTheirDueDates: "scheduled for their due dates.",
  done: "Done",
  theInvoiceWillBeEmailedAs:
    "The invoice will be emailed as a styled HTML document from",
  clientEmailAddress: "Client Email Address",
  clientExampleCom: "client@example.com",
  cancel: "Cancel",
  sending: "Sending…",
  send: "Send",
  invoiceDetails: "Invoice Details",
  invoice: "Invoice #",
  generateNewNumber: "Generate new number",
  date: "Date",
  dueDate: "Due Date",
  clientCompanyName: "Client / Company Name *",
  eGCloudMedSpas: "e.g. Cloud Med Spas",
  clientAddress: "Client Address",
  n123MainStCityState: "123 Main St, City, State",
  clientWebsite: "Client Website",
  https: "https://...",
  lineItems: "Line Items",
  addLine: "Add Line",
  description: "Description",
  amountRate: "Amount / Rate",
  months: "Months",
  lineTotal: "Line Total",
  eGSetupFeeMonthlyMaintenance: "e.g. Setup Fee  /  Monthly Maintenance",
  additionalDescriptionOptional: "Additional description (optional)",
  mo: "mo",
  numberOfPayments: "Number of Payments",
  paymentSchedule: "Payment Schedule —",
  invoices: "invoices",
  setupInstallments: "setup installments +",
  monthlyOnly: "monthly-only",
  perInvoice: "per invoice",
  mo2: "/mo)",
  invoice2: "Invoice",
  preview: "Preview",
  printSavePdf: "Print / Save PDF",
  invoice3: "INVOICE",
  invoice4: "Invoice #:",
  date2: "Date:",
  dueDate2: "Due Date:",
  billedFrom: "BILLED FROM",
  website: "Website:",
  email: "Email:",
  phone: "Phone:",
  billedTo: "BILLED TO",
  clientName: "Client Name",
  description2: "DESCRIPTION",
  amountRate2: "AMOUNT / RATE",
  months2: "MONTHS",
  total: "TOTAL",
  directWireAchPaymentDetails: "DIRECT WIRE / ACH PAYMENT DETAILS",
  accountNumber: "Account Number:",
  routingNumber: "Routing Number:",
  beneficiary: "Beneficiary:",
  totalDue: "Total Due:",
  notesTerms: "NOTES & TERMS",
  paymentIsDueUponReceiptPlease:
    "• Payment is due upon receipt. Please reference Invoice #",
  onAllWireAchRemittanceTransfers: "on all wire/ACH remittance transfers.",
  forBillingQuestionsContact: "• For billing questions, contact",
  orCall: "or call",
  page1Of1: "Page 1 of 1",
  scheduledPayments: "Scheduled Payments",
  pending: "pending",
  invoice5: "invoice",
  payment2: "Payment",
  amount: "Amount",
  status: "Status",
  of: "of",
  cancelScheduledPayment: "Cancel scheduled payment",
  sentInvoices: "Sent Invoices",
  client: "Client",
  sentTo2: "Sent To",
  total2: "Total",
  sentAt: "Sent At",
  removeFromHistory: "Remove from history",
  sent: "sent",
};

export const LEADS_TEXT = {
  // leads/CommercialLeadDetailModal.jsx
  unableToSaveLeadCheckYour: (value) =>
    `Unable to save lead. Check your database connection.${value}`,
  commercialLead: "Commercial Lead",
  delete: "Delete",
  analyze: "Analyze",
  wholesaleAndNovationNumbersFromThe:
    "Wholesale and novation numbers from the ARV",
  cancel: "Cancel",
  saving: "Saving…",
  saveChanges: "Save Changes",
  details: "Details",
  messages: "Messages",
  property: "Property",
  name: "Name",
  eGOfficeBuildingRetailStrip: "e.g. Office Building, Retail Strip…",
  address: "Address",
  eG500CommerceStDallas: "e.g. 500 Commerce St, Dallas, TX 75201",
  propertyType: "Property Type",
  selectType: "Select type…",
  state: "State",
  selectState: "Select state…",
  source: "Source",
  selectSource: "Select source…",
  seller: "Seller",
  firstName: "First Name",
  lastName: "Last Name",
  firstName2: "First name",
  lastName2: "Last name",
  sellerEmail: "Seller Email",
  sellerEmailCom: "seller@email.com",
  contact: "Contact",
  phone: "Phone",
  phone2: "Phone 2",
  website: "Website",
  httpsLoopnetCom: "https://loopnet.com/…",
  notes: "Notes",
  readTheNotesAloud: "Read the notes aloud",
  addNotesAboutThisLead: "Add notes about this lead…",
  location: "Location",
  openInGoogleMaps: "Open in Google Maps",
  addAnAddressToSeeThe: "Add an address to see the property on the map.",
  // leads/LeadDetailModal.jsx
  discardTheChangesYouHaventSaved:
    "Discard the changes you haven't saved to this property?",
  leadDetails: "Lead Details",
  addProperty: "Add Property",
  addAnotherPropertyThisSellerOwns:
    "Add another property this seller owns, with their details filled in",
  runComps: "Run comps",
  museFindsComparableSalesAndThe: "Muse finds comparable sales and the ARV",
  thisSellersProperties: "This seller's properties",
  newProperty: "New property",
  dealType: "Deal Type",
  eG123MainStDallas: "e.g. 123 Main St, Dallas, TX 75201",
  onMarket: "On Market",
  no: "No",
  yes: "Yes",
  agentName: "Agent Name",
  agentName2: "Agent name",
  agentPhone: "Agent Phone",
  listedPrice: "Listed Price",
  sellerFirstName: "Seller First Name",
  sellerLastName: "Seller Last Name",
  email: "Email",
  rentalDetails: "Rental Details",
  rent: "Rent",
  occupied: "Occupied",
  offerStatus: "Offer Status",
  notSent: "Not Sent",
  offerSent: "Offer Sent",
  offerPrice: "Offer Price",
  accepted: "Accepted",
  waiting: "Waiting",
  arv: "ARV",
  lotSize: "Lot Size",
  sqFtOrAcresEG: "Sq ft, or acres e.g. 0.25 ac",
  followUp: "Follow-Up",
  followUpDate: "Follow-Up Date",
  showFormatted: "Show formatted",
  editNotes: "Edit notes",
  // leads/PotentialLeads.jsx
  addResidentialLead: "Add Residential Lead",
  addCommercialLead: "Add Commercial Lead",
  addPpcLead: "Add PPC Lead",
  addPplLead: "Add PPL Lead",
  addColdCallingLead: "Add Cold Calling Lead",
  deleteSelected: (count, count2) => `Delete ${count} selected ${count2}?`,
  deleteThisLead: "Delete this lead?",
  noDuplicatesFound: "No duplicates found.",
  noOtherDuplicatesInThisList: "No other duplicates in this list.",
  imported: (length, length2) => `Imported ${length} ${length2}.`,
  filledInMissingDetailsOnAlready: (length, length2) =>
    `Filled in missing details on ${length} ${length2} already in your list.`,
  skippedAlreadyInYourLeadsOr: (skippedDuplicates) =>
    `Skipped ${skippedDuplicates} already in your leads or the CRM (same phone, email or address).`,
  skippedWithNoNameEmailPhone: (skippedEmpty, value) =>
    `Skipped ${skippedEmpty} ${value} with no name, email, phone or address.`,
  couldntBeSavedTryImportingAgain: (failed) =>
    `${failed} couldn't be saved — try importing again.`,
  noLeadsShareAnAddressIn: "No leads share an address in this list.",
  removeDuplicate: (count, count2) =>
    `Remove ${count} duplicate ${count2}?\n\n`,
  moreThanOneLead: (length, value) => `${length} ${value} more than one lead. `,
  theLeadWithTheMostDetails:
    "The lead with the most details is kept for each, and any details only the others had are copied to it.",
  removedDuplicate: (length, length2) =>
    `Removed ${length} duplicate ${length2}.`,
  copiedMissingDetailsTo: (length, length2) =>
    `Copied missing details to ${length} ${length2}.`,
  couldntBeRemovedTryAgain: (failed) =>
    `${failed} couldn't be removed — try again.`,
  enterThePropertysAddress: "Enter the property's address.",
  couldntSaveThatChangePleaseTry:
    "Couldn't save that change. Please try again.",
  theCallWasntSaved: "The call wasn't saved",
  wrongNumberPowerDialer: "Wrong number (power dialer)",
  markedInThePowerDialer: "Marked in the power dialer",
  addThisLeadAndAllOf: (length) =>
    `Add this lead and all ${length} of its properties to the CRM pipeline? They will be removed from Leads.`,
  addThisLeadToTheCrm:
    "Add this lead to the CRM pipeline? It will be removed from Leads.",
  theseWerentAdded: "These weren't added",
  nothingWasAdded: "Nothing was added",
  itWasntAddedToCrm: (value) => `${value} It wasn't added to CRM.`,
  deleteThisCommercialLead: "Delete this commercial lead?",
  residential: "Residential",
  commercial: "Commercial",
  ppcLeads: "PPC Leads",
  pplLeads: "PPL Leads",
  coldCalling: "Cold Calling",
  badLeads: "Bad Leads",
  countyRecords: "County Records",
  noPpcLeadsYet: "No PPC leads yet.",
  leadsSubmittedThroughTheWebsiteForm:
    "Leads submitted through the website form will appear here.",
  noPplLeadsYet: "No PPL leads yet.",
  pplLeadsWillAppearHere: "PPL leads will appear here.",
  noColdCallingLeadsYet: "No cold calling leads yet.",
  importACsvOfYourCall: "Import a CSV of your call list, or add a lead.",
  noBadLeads: "No bad leads.",
  coldCallingLeadsYouGiveA:
    "Cold calling leads you give a thumbs down move here. Clear the rating to send one back.",
  addressHas: "address has",
  addressesHave: "addresses have",
  // leads/campaign/CampaignLeadList.jsx
  searchAnythingNameAddressCityZip:
    "Search anything: name, address, city, zip, phone, notes…",
  sellerName: "Seller Name",
  added: "Added",
  called: "Called",
  quality: "Quality",
  // leads/commercial/CommercialLeadForm.jsx
  sellersName: "Seller's name",
  addLead: "Add Lead",
  logACommercialPropertyYouWant: "Log a commercial property you want to track.",
  // leads/commercial/CommercialLeadList.jsx
  commercialLeads: "Commercial Leads",
  commercialLeadList: "Commercial Lead List",
  noCommercialLeadsYet: "No commercial leads yet.",
  addYourFirstCommercialLeadAbove:
    "Add your first commercial lead above to get started.",
  site: "Site",
  // leads/components/AddLeadButton.jsx
  addALead: "Add a lead",
  // leads/components/CallNotesModal.jsx
  callNotes: "Call notes",
  call: "Call",
  thisLead: "This lead",
  howDidTheCallGo: "How did the call go?",
  addedToTheNotes: "(added to the notes)",
  eGSpokeWithTheOwner:
    "e.g. Spoke with the owner, wants $120k, call back next week…",
  saveCall: "Save call",
  // leads/components/DoNotCallSection.jsx
  addToDoNotCallThis: (phone) =>
    `Add ${phone} to Do Not Call? This can't be undone from the CRM.`,
  onTheDoNotCallList: "On the Do Not Call list",
  addToDoNotCall: "Add to Do Not Call",
  // leads/components/GlobalLeadSearch.jsx
  searchAllLeadsByAnythingName:
    "Search all leads by anything: name, address, city, zip, phone, notes…",
  searchAllLeads: "Search all leads",
  searching: "Searching…",
  noLeadsMatch: (deferredQuery) => `No leads match "${deferredQuery}".`,
  unnamedLead: "Unnamed lead",
  moreKeepTypingToNarrowIt: "more — keep typing to narrow it down.",
  searchingCountyRecords: "Searching County Records…",
  couldntSearchCountyRecordsCheckYour:
    "Couldn't search County Records. Check your connection.",
  // leads/components/LeadBulkDeleteButton.jsx
  delete2: "Delete (",
  // leads/components/LeadDedupeButton.jsx
  removeWithTheSameAddressKeeping: (noun) =>
    `Remove ${noun} with the same address, keeping one for each`,
  removing: "Removing…",
  removeDuplicates: (count) => `Remove duplicates (${count})`,
  // leads/components/LeadExportButton.jsx
  exportCsv: "Export CSV (",
  // leads/components/LeadFormFields.jsx
  propertyAddress: "Property Address",
  // leads/components/LeadImportButton.jsx
  importing: "Importing…",
  importCsv: "Import CSV",
  // leads/components/LeadListPanel.jsx
  filterByCalled: "Filter by called",
  calledOrNot: "Called or not",
  notCalled: "Not called",
  filterByRating: "Filter by rating",
  anyRating: "Any rating",
  goodLeads: "Good leads",
  badLeads2: "Bad leads",
  notRated: "Not rated",
  filterByState: "Filter by state",
  allStates: "All states",
  noLeadsMatchTheCurrentSearch: "No leads match the current search.",
  of: (matchCount, totalCount, totalCount2) =>
    `${matchCount} of ${totalCount} ${totalCount2}`,
  selectThisPage: "Select this page (",
  selectAll: "Select all",
  matching: " matching",
  selected: "selected",
  // leads/components/LeadPhotos.jsx
  photos: "Photos",
  // leads/components/LeadTableCells.jsx
  viewOnZillow: (address) => `View ${address} on Zillow`,
  zillow: "Zillow",
  viewOnRedfin: (address) => `View ${address} on Redfin`,
  redfin: "Redfin",
  copied: "Copied",
  copy: (email) => `Copy ${email}`,
  textTheMessageIsCopiedToo: (phone) =>
    `Text ${phone} (the message is copied too)`,
  text: (phone) => `Text ${phone}`,
  messageCopied: "Message copied",
  callThroughThePowerDialerFrom:
    "Call through the power dialer, from the business number",
  openLiveSmsChatWithThis: "Open live SMS chat with this lead",
  chat: "Chat",
  moreDetails: "More details",
  properties: "properties",
  deleteLead: "Delete lead",
  markLeadAsGoodBeforeAdding: "Mark lead as good before adding to CRM",
  addToCrmPipeline: "Add to CRM pipeline",
  crm: "CRM",
  stopEmailAutomation: "Stop email automation",
  stopAutomation: "Stop Automation",
  markLeadAsGoodBeforeRestarting:
    "Mark lead as good before restarting automation",
  startTheEmailFollowUpSequence: "Start the email follow-up sequence",
  addAnEmailAddressToEnable: "Add an email address to enable automation",
  runAutomation: "Run Automation",
  clearGoodRating: "Clear good rating",
  markAsGoodLead: "Mark as good lead",
  clearBadRating: "Clear bad rating",
  markAsBadLead: "Mark as bad lead",
  markAsCalled: "Mark as called",
  calls: "Calls",
  oneCallFewer: "One call fewer",
  oneMoreCall: "One more call",
  selectLead: "Select lead",
  selectAllLeads: "Select all leads",
  // leads/components/LeadsStatsRow.jsx
  ppcCampaign: "PPC Campaign",
  active: (ppcActiveCount) => `${ppcActiveCount} active`,
  pplCampaign: "PPL Campaign",
  // leads/components/MarkBadLeadModal.jsx
  markLeadAsBad: "Mark Lead as Bad",
  whyIsThisLeadBad: "Why is this lead bad?",
  optional: "(optional)",
  eGNotMotivatedWrongPrice:
    "e.g. Not motivated, wrong price range, unreachable…",
  confirmBadLead: "Confirm Bad Lead",
  // leads/components/PhoneResult.jsx
  lastCallToThisNumber: (label) => `Last call to this number: ${label}`,
  // leads/components/SellerDetailsFields.jsx
  select: "Select…",
  askingPrice: "Asking Price",
  whosLivingInTheProperty: "Who's Living in the Property",
  sellingUrgency: "Selling Urgency",
  sellerMotivation: "Seller Motivation",
  // leads/comps/CompsMap.jsx
  subjectProperty: (address) => `Subject property: ${address}`,
  loadingMap: "Loading map…",
  couldntFindThisAddressOnThe: "Couldn't find this address on the map.",
  couldntLoadTheMapForThese: "Couldn't load the map for these addresses.",
  address2: "address",
  addresses: "addresses",
  couldntBeFoundOnTheMap: "couldn't be found on the map.",
  // leads/comps/LeadCompsPanel.jsx
  subject: "Subject",
  viewListing: "View listing",
  viewListingFor: (street) => `View listing for ${street}`,
  lotValue: "Lot value",
  afterRepairValue: "After repair value",
  ofTheNewBuildAverage: (value, newBuildAverage) =>
    `${value}% of the ${newBuildAverage} new-build average`,
  medianPriceSqFt: "Median price / sq ft",
  rentEstimate: "Rent estimate",
  dist: "Dist.",
  bd: "Bd",
  ba: "Ba",
  sqFt: "Sq ft",
  lot: "Lot",
  built: "Built",
  sqFt2: "$/sq ft",
  price: "Price",
  lastSale: "Last sale",
  mi: (distance) => `${distance} mi`,
  pending: "Pending",
  forSale: "For sale",
  since: (statusDate) => ` since ${statusDate}`,
  soldOn: "Sold on",
  outsideTheCompRules: (differs) => `Outside the comp rules: ${differs}`,
  noHomesSoldNearby: "No homes sold nearby.",
  compsRun: (date) => `Comps run ${date}`,
  // leads/comps/LeadCompsTabs.jsx
  lead: "Lead",
  priceHistory: "Price History",
  propertyHistory: "Property History",
  comps: "Comps",
  askMuseForCompsAndAn: "Ask Muse for comps and an ARV",
  noCompsForThisLeadYet: "No comps for this lead yet.",
  addedToTheLeadsNotesSave: "Added to the lead's notes — Save Changes to keep",
  useArv: "Use ARV",
  // leads/comps/compsCopy.js
  bedroomsBathrooms: "Bedrooms/Bathrooms",
  livingArea: "Living Area",
  yearBuilt: "Year Built",
  outsideCompCriteria: (list) => `Outside comp criteria — ${list}.`,
  realtorCom: "Realtor.com",
  status: "Status",
  listPrice: "List Price",
  soldPrice: "Sold Price",
  soldDate: "Sold Date",
  pricePerSqFt: "Price per Sq Ft",
  compNotes: "Comp Notes",
  averageNewBuildSoldPrice: "Average New-Build Sold Price",
  lotValue2: (value) => `Lot Value (${value}%)`,
  estimatedArv: "Estimated ARV",
  zestimate: "Zestimate",
  redfinEstimate: "Redfin Estimate",
  medianPricePerSqFt: "Median Price per Sq Ft",
  rentEstimate2: "Rent Estimate",
  // leads/countyRecords/CountyRecordModal.jsx
  saveYourChangesFirstThenCall: "Save your changes first, then call.",
  couldntSaveThisRecord: "Couldn't save this record.",
  couldntAddThisRecordToThe: "Couldn't add this record to the CRM.",
  countyRecord: "County Record",
  deleteRecord: "Delete record",
  noPropertyAddressColumnFoundSo:
    "No property address column found, so this can't be added.",
  addedToCrm: "Added to CRM",
  alreadyInCrm: "Already in CRM",
  adding: "Adding…",
  addToCrm: "Add to CRM",
  close: "Close",
  saveChanges2: "Save changes",
  addPhoneNumber: "Add phone number",
  savedToThisRecord: "Saved to this record",
  // leads/countyRecords/CountyRecords.jsx
  allCounties: "All counties",
  filterByCounty: "Filter by county",
  allCities: "All cities",
  filterByCity: "Filter by city",
  couldntLoadYourCountyRecordImports:
    "Couldn't load your county record imports.",
  couldntLoadTheseRecords: "Couldn't load these records.",
  thatFileIsOverMbSplit: (value) =>
    `That file is over ${value}MB. Split it and import the parts.`,
  noRecordsFoundTheFirstRow:
    "No records found. The first row should be the column headers.",
  couldntReadThatFile: "Couldn't read that file.",
  importFailedCheckYourConnectionAnd:
    "Import failed. Check your connection and try again.",
  couldntThisListCheckYourConnection: (value) =>
    `Couldn't ${value} this list. Check your connection.`,
  couldntRenameThisListCheckYour:
    "Couldn't rename this list. Check your connection.",
  deleteTheListAndItsRecords: (current, value) =>
    `Delete the "${current}" list and its ${value} records?`,
  couldntDeleteThisListCheckYour:
    "Couldn't delete this list. Check your connection.",
  deleteThisRecord: (value) => `Delete this record${value}?`,
  couldntDeleteCheckYourConnection: (value) =>
    `Couldn't delete ${value}. Check your connection.`,
  thisRecordHasNoPropertyAddress: "This record has no property address.",
  thisPropertyIsAlreadyInThe: "This property is already in the CRM.",
  thisRecordIsNoLongerIn: "This record is no longer in the list.",
  theCallIsLoggedOnThe: (message) =>
    `${message} The call is logged on the record.`,
  recordColumn: (fileName, value, value2, length, value3) =>
    `${fileName} · ${value} record${value2} · ${length} column${value3}`,
  importACountysCsvExportAs:
    "Import a county's CSV export as a list to browse it here.",
  loading: "Loading…",
  searchAllColumns: "Search all columns…",
  clear: "Clear",
  csvFile: "CSV file",
  readingFile: "Reading file…",
  addList: "Add list",
  deleteList: "Delete list",
  lists: "Lists",
  rename: (list) => `Rename ${list}`,
  renameList: "Rename list",
  hide: (list) => `Hide ${list}`,
  hideThisTabTheListStays: "Hide this tab (the list stays saved)",
  showAHiddenList: "Show a hidden list",
  hiddenLists: "Hidden lists (",
  loadingCountyRecords: "Loading county records…",
  allYourListsAreHidden: "All your lists are hidden.",
  chooseOneFromHiddenListsTo:
    "Choose one from Hidden lists to show it again, or add a new list.",
  noCountyRecordsYet: "No county records yet.",
  clickAddListAndChooseA:
    "Click Add list and choose a CSV exported from the county. The first row should hold the column names.",
  noRecordsMatchYourFilters: "No records match your filters.",
  selectAllOnThisPage: "Select all on this page",
  actions: "Actions",
  sortBy: (column) => `Sort by ${column}`,
  selectRecord: "Select record",
  record: "Record",
  showing: "Showing",
  of2: "of",
  nameThisList: "Name this list",
  saveList: "Save list",
  rename2: "Rename",
  thisRecord: "this record",
  theseRecords: "these records",
  // leads/countyRecords/ListNameModal.jsx
  enterANameForThisList: "Enter a name for this list.",
  youAlreadyHaveAListWith: "You already have a list with this name.",
  listName: "List name",
  eG2026Delinquent: "e.g. 2026 Delinquent",
  // leads/dialer/DialLink.jsx
  callThroughThePowerDialer: (phone) =>
    `Call ${phone} through the power dialer`,
  // leads/dialer/DialProvider.jsx
  isntAUsPhoneNumberThat: (phone) =>
    `${phone} isn't a US phone number that can be dialed.`,
  couldntOpenThePowerDialerCheck:
    "Couldn't open the power dialer. Check your connection.",
  // leads/dialer/DialerKeypad.jsx
  keypad: "Keypad",
  keysPressed: "Keys pressed",
  clickOrTypeTheKeys: "Click or type the keys",
  // leads/dialer/PowerDialButton.jsx
  noneOfTheSelectedLeadsHas:
    "None of the selected leads has a phone number that can be dialed.",
  everyLeadInThisListHas:
    "Every lead in this list has been called (or has no number to dial).",
  callLeadOneAfterAnotherYou: (length, value, value2) =>
    `Call ${length} ${value} lead${value2}, one after another. You talk through this computer's microphone (a headset works best).`,
  afterEachCallPickHowIt:
    "After each call, pick how it went; it's added to the lead's notes. A lead's numbers are called one by one until you talk to someone, then the next lead is dialed. Unanswered calls are logged as \"No answer\".",
  leftOut: (value) => `Left out: ${value}.`,
  startDialing: (value) => `${value}\n\nStart dialing?`,
  callTheseLeadsOneAfterAnother:
    "Call these leads one after another, through this computer",
  powerDialSelected: (length) => `Power dial selected (${length})`,
  powerDial: (length) => `Power dial (${length})`,
  // leads/dialer/PowerDialer.jsx
  twilioRejectedTheCrmsLoginIn:
    "Twilio rejected the CRM's login. In Vercel, check that TWILIO_ACCOUNT_SID, TWILIO_API_KEY_SID and TWILIO_API_KEY_SECRET are right and from the same account, then redeploy.",
  twilioRejectedTheCrmsLoginCheck:
    "Twilio rejected the CRM's login. Check the Twilio settings in Vercel, then redeploy.",
  theBrowserBlockedTheMicrophoneAllow:
    "The browser blocked the microphone. Allow it for this site, then call again.",
  theCallFailed: "The call failed.",
  couldntConnectToTwilioCheckYour:
    "Couldn't connect to Twilio. Check your internet connection and try again.",
  wasAddedToTheCrmIts: (name) =>
    `${name} was added to the CRM. It's on the Dashboard now.`,
  wasntAddedToTheCrmSo: (name) =>
    `${name} wasn't added to the CRM, so the call was saved as Talked.`,
  couldntSaveThisCallYourNotes:
    "Couldn't save this call. Your notes are still here: try again.",
  aCallIsInProgressLeave: "A call is in progress. Leave anyway?",
  couldntLoadTheCallingToolsMost:
    "Couldn't load the calling tools, most likely because a new version of the CRM is out. Refresh the page, then call again.",
  couldntStartTheDialer: "Couldn't start the dialer.",
  yourNotesForThisCallArent:
    "Your notes for this call aren't saved. Leave them?",
  hangUpAndCloseTheDialer: "Hang up and close the dialer?",
  powerDialerFinished: "Power Dialer: finished",
  powerDialerOf: (value, total) => `Power Dialer: ${value} of ${total}`,
  refreshPage: "Refresh page",
  tryAgain: "Try again",
  unknownSeller: "Unknown seller",
  thisLeadsNumbers: "This lead's numbers",
  hangUp: "Hang up",
  unmute: "Unmute",
  mute: "Mute",
  hideKeypad: "Hide keypad",
  pressNumbersForAPhoneMenu: "Press numbers for a phone menu or an extension",
  opensOnceTheCallIsAnswered: "Opens once the call is answered",
  callAgain: "Call again",
  hangUpFirstToCallAgain: "Hang up first to call again",
  callAgain2: (phone) => `Call ${phone} again`,
  call2: (n) => `Call ${n}`,
  notesForThisCall: "Notes for this call",
  eGOwnerWants150kCall: "e.g. Owner, wants $150k, call back next week",
  typeWhatWasSaidAboveThen:
    "Type what was said above, then save. It goes in the",
  deals: "deal's",
  leads: "lead's",
  notes2: "notes.",
  saveAndAddToCrm: "Save and add to CRM",
  saveAs: (pendingOutcome) => `Save as ${pendingOutcome}`,
  resume: "Resume",
  pauseAfterThisCall: "Pause after this call",
  skip: "Skip",
  goToTheNextLeadLeaving:
    "Go to the next lead, leaving this one's other numbers",
  callingTheNextNumberInS: (nextPhone, countdown) =>
    ` Calling the next number, ${nextPhone}, in ${countdown}s.`,
  loggingNoAnswerAndDialingThe: (countdown) =>
    ` Logging "No answer" and dialing the next lead in ${countdown}s.`,
  startingTheDialer: "Starting the dialer…",
  checking: "Checking",
  ringing: "Ringing",
  onTheCallWith: "On the call with",
  theCallTo: "The call to",
  didntGoThrough: "didn't go through.",
  callEnded: "Call ended",
  after: (seconds) => ` after ${seconds}`,
  noAnswer: ": no answer",
  pickHowItWent: " Pick how it went.",
  notDialed: "Not dialed:",
  skippingInS: (countdown) => ` Skipping in ${countdown}s.`,
  pausedPressResumeToDialThis: "Paused. Press Resume to dial this lead.",
  logged: "Logged",
  lead2: "lead",
  // leads/dialer/dialerQueue.js
  noAnswer2: "No answer",
  didNotConnect: "Did not connect",
  leftVoicemail: "Left voicemail",
  talked: "Talked",
  callBack: "Call back",
  wrongNumber: "Wrong number",
  badLead: "Bad lead",
  doNotCall: "Do not call",
  thisLeadIsMarkedDoNot: "This lead is marked Do Not Call.",
  cantBeDialedCheckThatIts: (phone) =>
    `${phone} can't be dialed. Check that it's a US number saved on this lead.`,
  goodLead: "Good lead",
  thisLeadsNumber: "This lead's number",
  // leads/globalSearch.js
  ppc: "PPC",
  ppl: "PPL",
  inCrm: "In CRM",
  // leads/hooks/useLeadForm.js
  failedToSaveLeadPleaseTry: "Failed to save lead. Please try again.",
  // leads/hooks/useWordPressLeadSync.js
  syncingWordpressLeads: "Syncing WordPress leads...",
  showingWordpressLead: (length, value) =>
    `Showing ${length} WordPress lead${value}.`,
  imported2: (shown, length) => `${shown} Imported ${length}.`,
  localCrmIsUpToDate: (shown) => `${shown} Local CRM is up to date.`,
  failedToSyncWordpressLeads: "Failed to sync WordPress leads.",
  // leads/leadDuplicates.js
  isAlreadyIn: (value, where) => `"${value}" is already in ${where}.`,
  // leads/leadImport.js
  couldntFindAnyLeadColumnsThe:
    "Couldn't find any lead columns. The first row should be headers like Name, Email, Phone and Address.",
  // leads/leadUtils.js
  mlsZillow: "MLS / Zillow",
  hiImReachingOutRegarding: (value) =>
    `Hi, I'm reaching out regarding ${value}.`,
  iWantedToSeeIfYou: "I wanted to see if you would be open to selling it.",
  ifSoIdBeInterestedIn:
    "If so, I'd be interested in making a competitive cash offer.",
  lookingForwardToHearingFromYou: "Looking forward to hearing from you!",
  askingPrice2: (askingPrice) => `Asking Price: ${askingPrice}`,
  sellingUrgency2: (sellingUrgency) => `Selling Urgency: ${sellingUrgency}`,
  sellerMotivation2: (sellerMotivation) =>
    `Seller Motivation: ${sellerMotivation}`,
  // leads/residential/ResidentialLeadForm.jsx
  listingAgentsName: "Listing agent's name",
  listingUrl: "Listing URL",
  httpsZillowCom: "https://zillow.com/…",
  sellersFirstName: "Seller's first name",
  sellersLastName: "Seller's last name",
  anyInitialNotesAboutThisLead: "Any initial notes about this lead…",
  logAPropertyYouWantTo: "Log a property you want to follow up on.",
  // leads/residential/ResidentialLeadList.jsx
  allSources: "All sources",
  residentialLeads: "Residential Leads",
  residentialLeadList: "Residential Lead List",
  noLeadsYet: "No leads yet.",
  addYourFirstLeadAboveTo: "Add your first lead above to get started.",
  noLeadsMatchTheCurrentFilters: "No leads match the current filters.",
  // leads/wordpressLeadsApi.js
  wordpressSyncFailed: (status) => `WordPress sync failed (${status})`,
  wordpressSyncFailed2: (status, error) =>
    `WordPress sync failed (${status}): ${error}`,
  wordpressSyncNetworkError: (message) =>
    `WordPress sync network error: ${message}`,
};

export const LOADER_TEXT = {
  // loader/LoadingScreen.jsx
  loadingData: "Loading data...",
  // loader/YweSpinner.jsx
  loading: "Loading…",
};

export const MORTGAGE_CALCULATOR_TEXT = {
  // mortgageCalculator/MortgageCalculator.jsx
  enterAHomePriceGreaterThan: "Enter a home price greater than 0.",
  downPaymentMustBeBetween0: "Down payment must be between 0 and 100.",
  enterAValidInterestRate: "Enter a valid interest rate.",
  enterALoanTermGreaterThan: "Enter a loan term greater than 0 years.",
  propertyTaxCannotBeNegative: "Property tax cannot be negative.",
  homeInsuranceCannotBeNegative: "Home insurance cannot be negative.",
  hoaCannotBeNegative: "HOA cannot be negative.",
  loanDetails: "Loan Details",
  enterYourPurchasePriceFinancingTerms:
    "Enter your purchase price, financing terms, and carrying costs.",
  purchaseFinancing: "Purchase & Financing",
  homePrice: "Home Price",
  eG350000: "e.g. $350,000",
  downPayment: "Down Payment (%)",
  eG20: "e.g. 20",
  interestRateYear: "Interest Rate (% / year)",
  eG65: "e.g. 6.5",
  loanTermYears: "Loan Term (Years)",
  eG30: "e.g. 30",
  annualPropertyTax: "Annual Property Tax",
  eG4200: "e.g. $4,200",
  annualHomeInsurance: "Annual Home Insurance",
  eG1800: "e.g. $1,800",
  monthlyHoa: "Monthly HOA",
  eG200: "e.g. $200",
  calculateMortgage: "Calculate Mortgage",
  estimatedMonthlyPayment: "Estimated Monthly Payment",
  loan: "loan",
  yr: "yr @",
  monthlyBreakdown: "Monthly Breakdown",
  principalInterest: "Principal + Interest",
  propertyTaxMo: "Property Tax / mo",
  homeInsuranceMo: "Home Insurance / mo",
  hoaMo: "HOA / mo",
  downPayment2: "Down Payment",
  loanAmount: "Loan Amount",
  lifetimeTotals: "Lifetime Totals",
  totalInterestPaid: "Total Interest Paid",
  totalPrincipalInterest: "Total Principal + Interest",
  totalCarryingCosts: "Total Carrying Costs",
  totalMortgagePaid: "Total Mortgage Paid",
  numberOfPayments: "Number of Payments",
  monthlyCostBreakdown: "Monthly Cost Breakdown",
  amount: "Amount",
  propertyTax: "Property Tax",
  homeInsurance: "Home Insurance",
  hoa: "HOA",
  totalMonthlyPayment: "Total Monthly Payment",
};

export const MUSE_ANALYSIS_TEXT = {
  // museAnalysis/AnalysisPill.jsx
  analyzingPill: "Analyzing…",
  analyzedPill: "Analyzed",
  analyzedSomePill: (done, all) => `Analyzed ${done} of ${all}`,
  // museAnalysis/museComps.js
  comparableSalesFor: (address) => `Comparable sales for ${address}`,
  comparableSales: "Comparable sales",
  compNote: (note) => `Note: ${note}`,
  // museAnalysis/AnalyzeWithAiButton.jsx
  analyzing: "Analyzing…",
  analyzeWithAi: "Analyze with AI",
  museIsOnItClickTo: "Muse is on it: click to see how it's going, or to cancel",
  museAlreadyAnalyzedTheAsIt: (kind, value) =>
    `Muse already analyzed the ${kind} as it is now (see ${value}). Click to analyze it again.`,
  museMetasAiAgentAnalyzesThe: (kind) =>
    `Muse (Meta's AI agent) analyzes the ${kind}: comps, spread, buyer fit, next step`,
  aiAnalysisInThisWindow: "AI Analysis in this window",
  theDetailsTab: "the Details tab",
  // museAnalysis/MuseAnalysisModal.jsx
  startAnalysis: "Start analysis",
  backToAnalysis: "Back to analysis",
  notesForMuse: "Anything Muse should consider? (optional)",
  notesForMusePlaceholder:
    "Example: needs a new roof, tenant pays $1,200 a month, seller wants to close in 2 weeks",
  notesForMuseHint:
    "Leave it blank for the usual analysis. These notes don't go in the Buyer PDF.",
  notesConsidered: (notes) => `Notes Muse was given: ${notes}`,
  waitingForMuseToPickThis:
    "Waiting for Muse to pick this up. Muse checks every few minutes; you can close this window and come back.",
  museIsAnalyzingIt: "Muse is analyzing it…",
  couldntLoadThisAnalysisTryAgain: "Couldn't load this analysis. Try again.",
  couldntCancelTheRequestTryAgain: "Couldn't cancel the request. Try again.",
  couldntSendTheRequestToMuse: "Couldn't send the request to Muse. Try again.",
  close: "Close",
  cancelRequest: "Cancel request",
  stopWaitingForMuseSoYou: "Stop waiting for Muse, so you can start over",
  analyzeAgain: "Analyze again",
  tryAgain: "Try again",
  sendingThisToMuse: (kind) => `Sending this ${kind} to Muse…`,
  museCouldntAnalyzeThis: (kind) => `Muse couldn't analyze this ${kind}.`,
  requestCancelled: "Request cancelled.",
  analyzed: "Analyzed",
  readTheAnalysisAloud: "Read the analysis aloud",
  // museAnalysis/MuseAnalysisSection.jsx
  museIsGettingANewAnalysis:
    "Muse is getting a new analysis: waiting for Muse to pick it up…",
  museIsWorkingOnANew: "Muse is working on a new analysis…",
  museCouldntAnalyzeThis2: "Muse couldn't analyze this.",
  aiAnalysis: "AI Analysis",
  showLess: "Show less",
  showFullAnalysis: "Show full analysis",
  muse: "Muse,",
  // museAnalysis/MuseCheckIn.jsx
  museLastCheckedIn: (lastPollAt) => `Muse last checked in ${lastPollAt}.`,
  museHasntCheckedInYet: "Muse hasn't checked in yet.",
  itsScheduleMayHaveStoppedAsk:
    " Its schedule may have stopped: ask Muse to check the CRM for waiting requests.",
  // museAnalysis/MuseStopwatch.jsx
  timeSinceAsked: "Time since asked",
  // museAnalysis/MuseVerdict.jsx
  notInThisAnalysis: "Not in this analysis",
  // museAnalysis/buyerReport/BuyerReportButton.jsx
  buyerPdf: "Buyer PDF",
  buyerPdfAfterAnalysis: "Ready once Muse finishes the analysis",
  makingBuyerPdf: "Making buyer PDF…",
  retryBuyerPdf: "Retry buyer PDF",
  makeBuyerPdf: "Make buyer PDF",
  theReportToSendToEnd:
    "The report to send to end buyers: look it over and download it",
  museIsResearchingItFromThe:
    "Muse is researching it from the address. It takes a few minutes; you can close this window and come back.",
  haveMuseWriteAReportOn:
    "Have Muse write a report on this deal to send to end buyers",
  buyerPdf2: (failed) => `Buyer PDF: ${failed}`,
  // museAnalysis/buyerReport/BuyerReportModal.jsx
  youWinEstatesYouwinestatesGmailCom:
    "You Win Estates · youwinestates@gmail.com",
  enterBothPrices: "Enter both prices.",
  theLowestPriceIsAboveThe: "The lowest price is above the highest.",
  atTheHighestPriceTheBuyer:
    "At the highest price the buyer wouldn't make a profit. Lower it.",
  atTheHighestPriceTheLandlord:
    "At the highest price a landlord would make under 5% a year, or pay more than the property is worth. Lower it.",
  mostABuyerCanPay: (good, limit) =>
    `Only you see this: a buyer who fixes and resells keeps a 10% margin up to ${good} and breaks even at ${limit}.`,
  mostALandlordCanPay: (good, limit) =>
    `Only you see this: a landlord gets a good return up to ${good}, and ${limit} is the most this report allows.`,
  yourFee: "Your fee (not in the PDF)",
  enterYourFee: (bestNumber) =>
    `Enter your fee. The buyer's price is your best number (${bestNumber}) plus your fee.`,
  feeIsTooHigh: (price, bestNumber, maxFee) =>
    `At ${price} this doesn't pay for the buyer. With a best number of ${bestNumber}, your fee can be at most ${maxFee}.`,
  noFeeWorks: (bestNumber, limit) =>
    `No fee works with a best number of ${bestNumber}: the most a buyer can pay is ${limit}. You'd need to contract for less.`,
  goodFeeForAFlipper: (bestNumber, fee) =>
    `Only you see this: the buyer pays your best number (${bestNumber}) plus your fee. A fee up to ${fee} still leaves them a 10% margin.`,
  goodFeeForALandlord: (bestNumber, fee) =>
    `Only you see this: the buyer pays your best number (${bestNumber}) plus your fee. A fee up to ${fee} still leaves a landlord a good return.`,
  anyFeeIsThin: (bestNumber) =>
    `Only you see this: the buyer pays your best number (${bestNumber}) plus your fee. At this best number any fee leaves the buyer a thin deal.`,
  belowBestNumberAndFee: (price) =>
    `Only you see this: the buyer's highest price is under your best number plus your fee (${price}).`,
  projectedYearlyIncome: "Projected yearly income",
  aYearlyReturnOf: (range, months) =>
    `A yearly return of ${range} on everything you put in, after rental expenses. It counts repairs, closing costs, hard money and ${months} ${months === 1 ? "month" : "months"} of holding costs. Before any long-term mortgage.`,
  buyToRented: "buy to rented",
  yearlyReturn: "Yearly return",
  ofAllYouPutIn: "of all you put in",
  buyAndRentOut: "Buy with hard money, repair and rent out",
  totalPutIn: "Total put in",
  rentAYear: (rent) => `Rent for a year (${rent}/mo)`,
  expensesAYear: (costs) => `Rental expenses for a year (${costs}/mo)`,
  yearlyIncome: "Yearly income",
  yearlyReturnOnTotal: "Yearly return on total put in",
  valueLessTotalPutIn: "Property value less total put in",
  yearlyReturnWhen: "Yearly return when",
  rentalAssumptions: (ltc) =>
    `Assumes a hard money loan for ${ltc}% of the price and all of the repairs, with interest on the full loan from day one, and no rent until the work is done. Rental expenses are taxes, insurance, vacancy, upkeep and management. Income is before a long-term mortgage and income taxes.`,
  investmentPropertyReport: (address) =>
    `Investment Property Report: ${address}`,
  couldntMakeThePdfTryAgain: "Couldn't make the PDF. Try again.",
  askMuseAgain: "Ask Muse again",
  haveMuseResearchThePropertyAgain:
    "Have Muse research the property again for a new report",
  loadingPhoto: "Loading photo…",
  downloadPdf: "Download PDF",
  buyerPaysFrom: "Buyer pays from",
  upTo: "up to",
  yourContactLine: "Your contact line",
  researchedByMuseFromTheAddress: "Researched by Muse from the address alone",
  on: (value) => ` on ${value}`,
  nothingFromYourNotesTheSeller:
    ". Nothing from your notes, the seller or your contract is in it.",
  // museAnalysis/buyerReport/BuyerReportPages.jsx
  youWinEstates: "You Win Estates",
  investmentPropertyReport2: "Investment Property Report",
  page: "· Page",
  of: "of",
  type: "Type",
  beds: "Beds",
  baths: "Baths",
  livingArea: "Living area",
  lot: "Lot",
  yearBuilt: "Year built",
  theProperty: "The property",
  buyItBetween: "Buy it between",
  projectedNetProfit: "Projected net profit",
  afterRepairsClosingCostsHardMoney:
    "After repairs, closing costs, hard money,",
  month: "month",
  months: "months",
  ofHoldingCostsAndTheCosts: "of holding costs and the costs of reselling.",
  lotValue: "Lot value",
  afterRepairValue: "After repair value",
  estimatedRepairs: "Estimated repairs",
  holdingTime: "Holding time",
  buyToResale: "buy to resale",
  profitMargin: "Profit margin",
  ofResaleValue: "of resale value",
  whyThisDealWorks: "Why this deal works",
  priceYouPay: "Price you pay",
  repairs: "Repairs",
  buyingClosingCosts: (buyingCosts) => `Buying closing costs (${buyingCosts})`,
  hardMoneyPoints: (points) => `Hard money points (${points})`,
  hardMoneyInterestMo: (ratePercent, holdMonths) =>
    `Hard money interest (${ratePercent}%, ${holdMonths} mo)`,
  taxesInsuranceUtilitiesMo: (monthlyCosts) =>
    `Taxes, insurance, utilities (${monthlyCosts}/mo)`,
  resellingCosts: (sellingCosts) => `Reselling costs (${sellingCosts})`,
  theNumbers: "The numbers",
  renovateAndResellWithHardMoney: "Renovate and resell with hard money",
  buyAt: "Buy at",
  resaleValueArv: "Resale value (ARV)",
  netProfit: "Net profit",
  cashNeeded: "Cash needed",
  returnOnThatCash: "Return on that cash",
  assumesAHardMoneyLoanFor: "Assumes a hard money loan for",
  ofThePriceAndAllOf: "% of the price and all of the repairs at",
  interestAnd: "% interest and",
  pointsWithInterestOnTheFull:
    "points, with interest on the full loan from day one. Cash needed is the rest of the price plus closing, points, interest and holding costs. Paying cash saves the points and interest. Before income taxes.",
  ifThingsDontGoToPlan: "If things don't go to plan",
  netProfitWhen: "Net profit when…",
  orKeepItAsARental: "Or keep it as a rental",
  marketRent: "Market rent",
  allInCost: "All-in cost",
  pricePlusRepairs: "price plus repairs",
  grossYearlyYield: "Gross yearly yield",
  rentBeforeExpenses: "rent before expenses",
  address: "Address",
  price: "Price",
  sold: "Sold",
  bdBa: "Bd / Ba",
  sqFt: "Sq ft",
  sqFt2: "$ / sq ft",
  built: "Built",
  distance: "Distance",
  pending: "Pending",
  forSale: "For sale",
  mi: (value) => `${value} mi`,
  comparableSales: "Comparable sales",
  comparableSalesContinued: "Comparable sales, continued",
  homesSold: "Homes sold",
  soldBetween: "Sold between",
  clickAnAddressToSeeIts: "Click an address to see its listing page.",
  pendingAndForSaleHomesShow:
    " Pending and for-sale homes show their list price.",
  beforeYouBuy: "Before you buy",
  condition: "Condition",
  repairEstimate: "Repair estimate",
  total: "Total",
  theArea: "The area",
  bestExit: "Best exit",
  risksAndThingsToVerify: "Risks and things to verify",
  thisReportWasPreparedWithAi:
    "This report was prepared with AI research of public sources. Every figure is an estimate, not an appraisal, a guarantee of profit, or financial, legal or tax advice. Repair costs, resale value, rent, loan terms and timing can all change. Inspect the property and verify the title, the numbers and the comparable sales yourself before buying.",
  // museAnalysis/verdictAnswers.js
  bestNumber: "Best number",
  bestExitStrategy: "Best exit strategy",
  walkAwayNumber: "Walk-away number",
};

export const NEW_VERSION_TEXT = {
  // newVersion/NewVersionNotice.jsx
  aNewVersionOfTheCrm:
    "A new version of the CRM is ready. Save your work, then refresh.",
  later: "Later",
  refresh: "Refresh",
};

export const ON_MARKET_DEALS_TEXT = {
  // onMarketDeals/FavoriteButton.jsx
  removeFromFavorites: "Remove from favorites",
  addToFavorites: "Add to favorites",
  favorite: "Favorite",
  // onMarketDeals/ImportedListings.jsx
  price: "Price",
  type: "Type",
  beds: "Beds",
  baths: "Baths",
  yearBuilt: "Year Built",
  daysOnMarket: "Days on Market",
  location: "Location",
  status: "Status",
  openHouse: "Open House",
  mls: "MLS #",
  source: "Source",
  address: "Address",
  sortBy: (label) => `Sort by ${label}`,
  removeFromOnMarketDeals: (what) => `Remove ${what} from On Market Deals?`,
  loadingImportedHomes: "Loading imported homes…",
  allYourHomesAreInThe: (value) => `All your ${value} homes are in the CRM`,
  noHomesYet: (value) => `No ${value} homes yet`,
  onRedfinSearchACityOr: "On Redfin, search a city or ZIP.",
  scrollToTheEndOfThe:
    "Scroll to the end of the results and click Download All.",
  clickImportCsvAndChooseThe:
    "Click Import CSV and choose the downloaded file.",
  searchAddressCityZipMls: "Search address, agent, phone, notes…",
  searchHomes: (value) => `Search ${value} homes`,
  priceRange: "Price range",
  min: "Min",
  lowestPrice: "Lowest price",
  to: "to",
  max: "Max",
  highestPrice: "Highest price",
  county: "County",
  filterByCounty: "Filter by county",
  // onMarketDeals/ListingNotes.jsx, listingCalls.js
  notes: "Notes",
  savingNotes: "Saving…",
  notesSaved: "Saved",
  couldntSaveTheNotes: "Couldn't save. Check your connection and try again.",
  notesAreOnTheDeal:
    "This home is on the Dashboard. Open its deal to read and add notes.",
  callResult: "Call result",
  callResultLine: (label, date) => `Call result: ${label} (${date})`,
  notCalledYet: "Not called yet",
  called: "Called",
  notInterested: "Not interested",
  talkResult: "How it went",
  chooseOne: "Choose one",
  goodLead: "Good lead",
  badLead: "Bad lead",
  followUp: "Follow up",
  followUpDate: "Follow up on",
  followUpOn: (day) => `follow up ${day}`,
  followUpBadge: (day) => `Follow up ${day}`,
  followUpToday: "Follow up today",
  followUpWasDue: (day) => `Follow-up was due ${day}`,
  pickTodayOrLater: "Pick today or a later day.",
  followUpsHidden: (n) =>
    `${n} due for follow-up ${n === 1 ? "is" : "are"} hidden by your search or filters`,
  addNotesAboutThisHome: "Add notes about this home...",
  fromThePowerDialer: "From the power dialer",
  allCounties: "All counties",
  countyNotKnown: "County not known",
  clear: "Clear",
  inTheCrmNotShownHere: "in the CRM, not shown here",
  removeThese: (length) => `Remove these ${length}`,
  removeAll: "Remove all",
  of: "of",
  home: "home",
  homes: "homes",
  link: "Link",
  actions: "Actions",
  redfin: "Redfin",
  viewDetails: "View details",
  remove: (street) => `Remove ${street}`,
  removeThisHome: "Remove this home",
  remove2: (address) => `Remove ${address}?`,
  theLowestPriceIsAboveThe: "The lowest price is above the highest.",
  noHomesMatchTheseFilters: "No homes match these filters.",
  hiddenByFilters: (count, value) =>
    `${count} ${count === 1 ? "home matches" : "homes match"} "${value}" but ${count === 1 ? "is" : "are"} hidden by the county or price filter.`,
  showThem: "Show",
  agentsKnownOnceOpened:
    "A home can be found by its agent's name or phone once you've opened it.",
  noHomesMatch: (value) => `No homes match "${value}".`,
  // onMarketDeals/ListingDetailsModal.jsx
  noPhotos: "No photos",
  photo: (alt, value) => `${alt}, photo ${value}`,
  previousPhoto: "Previous photo",
  nextPhoto: "Next photo",
  photo2: (value) => `Photo ${value}`,
  hiIWantedToReachOut: (address) =>
    `Hi, I wanted to reach out in regards to your listing for ${address}. Is it still available?`,
  zillowAndRedfinDontListA: "Zillow and Redfin don't list a contact.",
  // onMarketDeals/AgentContactForm.jsx
  listingAgent: "Listing agent",
  agentsHomes: (count) => `${count} homes`,
  addAgentDetails: "Add phone or email",
  editAgentDetails: "Edit phone or email",
  agentName: "Agent's name",
  agentPhone: (n) => (n > 1 ? `Phone ${n}` : "Phone"),
  agentEmail: "Email address",
  addAnotherNumber: "Add another number",
  removeAgentPhone: (n) => `Remove phone ${n}`,
  saveAgentDetails: "Save contact",
  cancelAgentDetails: "Cancel",
  enterTenDigitPhone: "Enter a 10-digit phone number.",
  enterValidEmail: "Enter a valid email address.",
  couldntSaveAgentDetails: "Couldn't save the contact. Try again.",
  call: "Call",
  callThroughThePowerDialerFrom:
    "Call through the power dialer, from the business number",
  chat: "Chat",
  textInsideTheCrmFrom218: "Text inside the CRM from (218) 400-7188",
  text: "Text",
  email: "Email",
  atOrUnder70OfArv: "At or under 70% of ARV",
  above70OfArvNegotiate: "Above 70% of ARV — negotiate",
  closeToOrOverArv: "Close to or over ARV",
  lotValue: "Lot value",
  afterRepairValue: "After repair value",
  askingPrice: "Asking price",
  askingAsOfArv: "Asking as % of ARV",
  spreadToArv: "Spread to ARV",
  n70OfArv: "70% of ARV",
  beforeRepairs: "before repairs",
  compsMedianSqFt: "Comps median $/sq ft",
  rentEstimate: "Rent estimate",
  mo: (rent) => `${rent}/mo`,
  couldntSaveTheArvTryAgain: "Couldn't save the ARV. Try again.",
  runAgain: "Run again",
  isThe: "is the",
  lotValue2: "lot value",
  arv: "ARV",
  inUseItFillsAnalyze: "in use: it fills Analyze.",
  useLotValue: "Use lot value",
  useArv: "Use ARV",
  analyzeStillUses: (arv) => `Analyze still uses ${arv}.`,
  analyzeStillUsesTheAiAnalysiss: (aiArv) =>
    `Analyze still uses the AI analysis's ${aiArv}.`,
  fillsItInAnalyze: "Fills it in Analyze.",
  noComparableSalesWereFoundNearby: "No comparable sales were found nearby.",
  museFindsTheCompsRunComps:
    "Muse finds the comps. Run comps to see this home's after repair value and the comparable sales nearby.",
  runComps: "Run comps",
  arvComparableSales: "ARV & comparable sales",
  couldntAddItToTheCrm: "Couldn't add it to the CRM. Try again.",
  inCrmOpen: "In CRM: open",
  thisHomeIsOnTheDashboard:
    "This home is on the Dashboard. Click to see it there.",
  in: (where) => `In ${where}`,
  addToCrm: "Add to CRM",
  thisHomeIsAlreadyInAdd: (where) =>
    `This home is already in ${where}. Add it to the CRM from there.`,
  makeADashboardDealFromThis:
    "Make a Dashboard deal from this listing, with its agent, comps and ARV",
  livingArea: "Living area",
  lot: "Lot",
  yearBuilt2: "Year built",
  priceSqFt: "Price / sq ft",
  rentZestimate: "Rent Zestimate",
  taxAssessed: "Tax assessed",
  hoa: "HOA",
  daysOnMarket2: "Days on market",
  listed: "Listed",
  zillowViewsSaves: "Zillow views / saves",
  mlsSource: "MLS source",
  chatAbout: (address) => `Chat about ${address}`,
  backToListing: "Back to Listing",
  closeChatView: "Close chat view",
  propertyDetails: "Property Details",
  description: "Description",
  photosOrStreetView: "Photos or Street View",
  photos: (value) => `Photos${value}`,
  streetView: "Street View",
  zillow: "Zillow",
  matchedKeywords: "Matched keywords",
  analyze: "Analyze",
  wholesaleAndNovationNumbersFromThe:
    "Wholesale and novation numbers from the ARV, with a report",
  sendLoiAgain: "Send LOI again",
  sendLoi: "Send LOI",
  emailTheListingAgentALetter:
    "Email the listing agent a letter of intent to buy this home",
  loiFor: "LOI for",
  thisHome: "this home",
  sentTo: "sent to",
  on: "on",
  zestimate: "Zestimate",
  under: "under",
  over: "over",
  listingContacts: "Listing contacts",
  loadingTheAgentsDetailsFrom: (value) =>
    `Loading the agent's details from ${value}…`,
  couldntLoadTheContacts: "Couldn't load the contacts.",
  tryAgain: "Try again",
  details: "Details",
  // onMarketDeals/OnMarketDeals.jsx
  noPhoto: "No photo",
  daysOnMarket3: "days on market",
  forSaleByOwner: "For sale by owner",
  listedBy: "Listed by",
  couldntLoadYourImportedHomesReload:
    "Couldn't load your imported homes. Reload the page to try again.",
  noHomesToImport: (parsed) => `No homes to import. ${parsed}`,
  couldntImportTheFileTryAgain: "Couldn't import the file. Try again.",
  couldntRemoveTheHomesTryAgain: "Couldn't remove the homes. Try again.",
  couldntLoadThisHomesDetails: "Couldn't load this home's details.",
  couldntLoadListingsTryAgainIn:
    "Couldn't load listings. Try again in a minute.",
  addACityOrStateTo:
    "Add a city or state to start. Each one takes about 1–2 minutes to search.",
  lastSearchedResultsAreKeptFor: (fetchedAt, tookNote) =>
    `Last searched ${fetchedAt}${tookNote} · results are kept for a day`,
  readyToSearchAbout12: (length, value) =>
    `Ready to search ${length} ${value} · about 1–2 minutes each`,
  onMarketDealsView: "On Market Deals view",
  searchDeals: "Search Deals",
  sniperOutreach: "Sniper Outreach",
  redfinFileHomesAreSortedInto:
    "Redfin file: homes are sorted into Single Family and Multi Family",
  markets: "Markets",
  citiesOrWholeStates: "Cities or whole states",
  addAnotherCity: "Add another city",
  addACityEGPontiac: "Add a city, e.g. Pontiac, MI",
  addACity: "Add a city",
  addAWholeState: "Add a whole state",
  orSearchAWholeState: "Or search a whole state…",
  listedLongerThan: "Listed longer than",
  onTheMarketMoreThan: "On the market more than",
  any: "Any",
  days: (days) => `${days}+ days`,
  listingKeywords: "Listing keywords",
  searchesPerMarketQuotesMatchThe:
    "searches per market · quotes match the exact phrase",
  done: "Done",
  edit: "Edit",
  addAKeywordEGSweat: 'Add a keyword, e.g. "sweat equity"',
  addAKeyword: "Add a keyword",
  add: "Add",
  resetToDefaults: "Reset to defaults",
  refresh: "Refresh",
  searching: "Searching…",
  findDeals: "Find deals",
  searchingZillowAndRedfinOfSearches: (done, total) =>
    `Searching Zillow and Redfin… ${done} of ${total} searches`,
  pausingForTheScrapersPerMinute:
    " · pausing for the scraper's per-minute limit, then continuing",
  all: "All",
  favorites: "Favorites",
  searchAddressCityZipMlsBroker: "Search address, agent, phone, MLS#, notes…",
  searchTheseHomes: "Search these homes",
  sort: "Sort",
  someKeywordSearchesDidntLoad: "Some keyword searches didn't load —",
  refreshToTryThemAgain: ". Refresh to try them again.",
  noFavoritesYetTapTheHeart:
    "No favorites yet — tap the heart on a home to save it here.",
  noListingsWithTheseKeywordsHave: (minDays) =>
    `No listings with these keywords have been on the market more than ${minDays} days.`,
  compsSaved: "Comps saved",
  // onMarketDeals/SearchClock.jsx
  timeSpent: "Time spent:",
  // onMarketDeals/listingDeal.js
  fromOnMarketDeals: (value) => `From On Market Deals: ${value}`,
  matchedKeywords2: (value) => `Matched keywords: ${value}`,
  // onMarketDeals/loi/LoiModal.jsx
  http: (status) => `HTTP ${status}`,
  couldntMakeThePdf: (message) => `Couldn't make the PDF: ${message}`,
  pleaseAdd: (value) => `Please add ${value}.`,
  theLetterWasntSent: (message) => `The letter wasn't sent: ${message}`,
  letterOfIntentSent: "Letter of intent sent",
  sentTo2: "Sent to",
  withACopyTo: (value) => `, with a copy to ${value}`,
  theirReplyComesTo: ". Their reply comes to",
  theBusinessInbox: "the business inbox",
  sendLetterOfIntent: "Send letter of intent",
  previewPdf: "Preview PDF",
  cancel: "Cancel",
  sending: "Sending…",
  sendTo: "Send to",
  agentsEmail: "Agent's email",
  agentsName: "Agent's name",
  janeSmith: "Jane Smith",
  propertyAndSeller: "Property and seller",
  propertyAddress: "Property address",
  n3Bed1BathSingleFamily: "3 bed / 1 bath single-family residence",
  sellersName: "Seller's name",
  leaveBlankIfYouDontKnow: "Leave blank if you don't know it",
  seller: "Seller",
  letterDate: "Letter date",
  offerTerms: "Offer terms",
  savedForYourNextLetter: "Saved for your next letter",
  purchasePrice: "Purchase price",
  earnestMoney: "Earnest money",
  earnestMoneyTerms: "Earnest money terms",
  titleCompany: "Title company",
  firstAmericanTitle: "First American Title",
  titleCompanyCity: "Title company city",
  edmondOklahoma: "Edmond, Oklahoma",
  inspectionPeriodDays: "Inspection period (days)",
  closeWithinDays: "Close within (days)",
  closingCosts: "Closing costs",
  commission: "Commission",
  condition: "Condition",
  possession: "Possession",
  termName: "Term name",
  termEGFinancing: "Term (e.g. Financing)",
  termDetails: "Term details",
  detailsEGCashNoFinancing: "Details (e.g. Cash, no financing contingency)",
  removeTerm: "Remove term",
  addATerm: "Add a term",
  letterWording: "Letter wording",
  companyAndTitlecompanyFillInBy:
    "{company} and {titleCompany} fill in by themselves",
  openingParagraph: "Opening paragraph",
  closingParagraph: "Closing paragraph",
  youTheBuyer: "You (the buyer)",
  company: "Company",
  shownAsCompanyAndOrAssigns: 'Shown as "Company, and/or assigns"',
  youWinEstates: "You Win Estates",
  yourName: "Your name",
  yourFullName: "Your full name",
  yourTitle: "Your title",
  owner: "Owner",
  phone: "Phone",
  theAgentsReplyComesHere: "The agent's reply comes here",
  subject: "Subject",
  message: "Message",
  sendMeACopy: "Send me a copy",
  // onMarketDeals/loi/LoiPdfTemplate.jsx
  letterOfIntentToPurchase: "LETTER OF INTENT TO PURCHASE",
  date: "Date:",
  buyerName: "Buyer Name:",
  sellerNameS: "Seller Name(s):",
  propertyAddress2: "Property Address:",
  property: "Property:",
  proposedTerms: "PROPOSED TERMS",
  acceptanceNextSteps: "ACCEPTANCE & NEXT STEPS",
  seller2: "SELLER",
  printedName: "Printed Name",
  titleCapacity: "Title / Capacity",
  signature: "Signature",
  date2: "Date",
  buyer: "BUYER",
  authorizedRepresentative: "Authorized Representative",
  youWinEstatesLetterOfIntent: "YOU WIN ESTATES — LETTER OF INTENT",
  // onMarketDeals/loi/loiLetter.js
  buyerWillPayTheSellersStandard:
    "Buyer will pay the seller's standard closing costs",
  sellerToPayTheRealEstate:
    "Seller to pay the real estate commission for the seller's (listing) side",
  propertyPurchasedAsIsWhereIs: "Property purchased as-is, where-is",
  atClosingAndFunding: "At closing and funding",
  ifTheseTermsAreAcceptablePlease:
    "If these terms are acceptable, please sign below and return one copy. On receipt, we will prepare the purchase contract on these same terms and open escrow with {titleCompany}. This letter states our intent to proceed to a written purchase contract; it is not itself a purchase contract.",
  buyer2: "Buyer",
  inspectionPeriod: "Inspection period",
  closing: "Closing",
  dear: (value) => `Dear ${value}:`,
  letterOfIntent: (address) => `Letter of Intent — ${address}`,
  pleaseFindAttachedOurLetterOf: (value, value2) =>
    `Please find attached our letter of intent to purchase ${value}${value2}.`,
  ifYourSellerWouldLikeTo:
    "If your seller would like to move forward, please have them sign and return it, and we'll send over the purchase contract on the same terms. Happy to answer any questions.",
  couldntReadThePdf: "Couldn't read the PDF.",
  // onMarketDeals/marketDeals.js
  bringAllOffers: '"bring all offers"',
  pricedToSell: '"priced to sell"',
  lotLand: "Lot / land",
  longestOnMarket: "Longest on market",
  priceLowToHigh: "Price: low to high",
  priceHighToLow: "Price: high to low",
  pricePerSqFtLowTo: "Price per sq ft: low to high",
  furthestBelowZestimate: "Furthest below Zestimate",
  mostKeywordsMatched: "Most keywords matched",
  // onMarketDeals/redfinImport.js
  singleFamily: "Single Family",
  multiFamily: "Multi Family",
  thisDoesntLookLikeARedfin:
    "This doesn't look like a Redfin file. On Redfin, search an area, choose Download All under the results, and import that CSV.",
  importedSingleFamilyMultiFamily: (length, value, multi) =>
    `Imported ${length}: ${value} single family, ${multi} multi family.`,
  leftOut: (value) => `Left out: ${value}.`,
  // onMarketDeals/sniper/SniperPanel.jsx
  preparingTargetCities100kPopulation:
    "Preparing target cities (>100k population)…",
  scanning: (city, state, value, length) =>
    `Scanning ${city}, ${state} (${value}/${length})…`,
  firecrawlRateLimitWaitingSBefore: (value, city, state) =>
    `Firecrawl rate limit — waiting ${value}s before continuing ${city}, ${state}…`,
  couldNotLoadListings: "Could not load listings.",
  checkingAgentHardSellFiltersFor: (street) =>
    `Checking agent & hard-sell filters for ${street}…`,
  firecrawlRateLimitWaitingSTo: (value, street) =>
    `Firecrawl rate limit — waiting ${value}s to load ${street}…`,
  couldNotLoadListingDetails: "Could not load listing details.",
  noListingAgentPhone: "No listing agent phone",
  sniperCouldntLoadListingsFailed: (fetchErrorCount, firstFetchError) =>
    `Sniper couldn't load listings (${fetchErrorCount} failed): ${firstFetchError}`,
  sniperFinishedReadyForReviewSkipped: (addedReview, addedSkipped, errNote) =>
    `Sniper finished: ${addedReview} ready for review, ${addedSkipped} skipped (hard sell / not single family / low score)${errNote}.`,
  sniperScanFailed: "Sniper scan failed.",
  sniperScanCancelled: "Sniper scan cancelled.",
  dailyCapReachedTextsDayTry: (dailyCap) =>
    `Daily cap reached (${dailyCap} texts/day). Try again tomorrow.`,
  thisListingHasNoAgentPhone: "This listing has no agent phone number.",
  sentSmsToFor: (agentName, street) =>
    `Sent SMS to ${agentName} for ${street}.`,
  couldNotSendSms: "Could not send SMS.",
  sniperOutreachReviewMode: "Sniper Outreach · Review Mode",
  singleFamilyOnly: "Single-family only · >",
  daysOnMarketCities100000:
    "days on market · Cities >100,000 pop · Skips hard sells automatically",
  dailySmsLimit: "Daily SMS limit",
  sentToday: "Sent today:",
  runSniper: "Run Sniper",
  states: "States",
  waExcluded: "WA excluded",
  minScore: "Min Score",
  dailyCap: "Daily Cap",
  reviewQueue: "Review Queue (",
  sent: "Sent (",
  skipped: "Skipped (",
  noListingsWaitingForReviewYet:
    'No listings waiting for review yet. Click "Run Sniper" to scan MI, GA, and OH major cities (>100k pop) for 90+ DOM single-family deals.',
  noSniperTextsSentYet: "No sniper texts sent yet.",
  noSkippedListingsLoggedYet: "No skipped listings logged yet.",
  openListing: "Open listing",
  dom: "DOM",
  agent: "Agent:",
  smsFor: (address) => `SMS for ${address}`,
  skip: "Skip",
  approveSend: "Approve & Send",
};

export const PAGINATION_TEXT = {
  // pagination/Pagination.jsx
  first: "First",
  prev: "Prev",
  page: "Page",
  of: "of",
  next: "Next",
  last: "Last",
};

export const PM_DEALS_TEXT = {
  // pmDeals/PMDealAddForm.jsx
  addPmlDeal: "Add PML Deal",
  payoutPrincipalFlatInterestLateFee:
    "Payout = principal + flat interest. Late fee is $100/weekday after the due date.",
  propertyAddress: "Property Address",
  n123MainStAustinTx: "123 Main St, Austin, TX",
  borrowerCompany: "Borrower Company",
  acmeLlc: "Acme LLC",
  borrowerName: "Borrower Name",
  johnSmith: "John Smith",
  amountLent: "Amount Lent",
  interestRate: "Interest Rate",
  eG225: "e.g. 22.5%",
  months: "Months",
  eG12: "e.g. 12",
  lendDate: "Lend Date",
  saving: "Saving…",
  addDeal: "Add Deal",
  // pmDeals/PMDealEditModal.jsx
  editPmDeal: "Edit PM Deal",
  deleteDeal: "Delete Deal",
  cancel: "Cancel",
  saveChanges: "Save Changes",
  dealInfo: "Deal Info",
  doneEditing: "Done editing",
  edit: "Edit",
  dueDate: "Due Date",
  daysLate: "Days Late",
  interest: "Interest",
  lateFee: "Late Fee",
  totalPayout: "Total Payout",
  files: "Files",
  fileUploaded: (fileCount, value) => `${fileCount} file${value} uploaded`,
  viewFilesFor: (borrowerName) => `View files for ${borrowerName}`,
  uploading: "Uploading…",
  uploadFile: "Upload file",
  uploadFileFor: (borrowerName) => `Upload file for ${borrowerName}`,
  // pmDeals/PMDealsTab.jsx
  deleteThisPmDeal: "Delete this PM deal?",
  // pmDeals/PMDealsTable.jsx
  deal: "Deal",
  company: "Company",
  rate: "Rate",
  term: "Term",
  details: "Details",
  pmlDeals: "PML Deals",
  noDealsYet: "No deals yet.",
  deal2: (length, value) => `${length} deal${value}`,
  ofDeal: (length, length2, value) => `${length} of ${length2} deal${value}`,
  filterByBorrower: "Filter by borrower…",
  filterByCompany: "Filter by company…",
  clear: "Clear",
  addYourFirstPmDealAbove: "Add your first PM deal above.",
  noDealsMatchYourFilters: "No deals match your filters.",
  totals: "Totals (",
  lateFee2: "· Late Fee",
  payout: "· Payout",
  // pmDeals/hooks/usePMDealAdd.js
  failedToSaveDealCheckYour: "Failed to save deal. Check your connection.",
  // pmDeals/hooks/usePMDealEdit.js
  failedToSaveChangesCheckYour:
    "Failed to save changes. Check your connection.",
  // pmDeals/hooks/usePMDealFiles.js
  couldntReadThatFile: "Couldn't read that file.",
  failedToUploadFile: "Failed to upload file.",
  failedToLoadFile: "Failed to load file.",
  failedToDeleteFile: "Failed to delete file.",
};

export const PROPERTY_HISTORY_TEXT = {
  // propertyHistory/LeadHistoryTab.jsx
  couldntLoadThePropertyHistory: "Couldn't load the property history.",
  readingThePropertysHistoryFromZillow:
    "Reading the property's history from Zillow, Redfin and Realtor.com… this can take up to a minute.",
  noHistoryForThisLeadYet: "No history for this lead yet.",
  addAnAddressToLookUp: "Add an address to look up the property's history.",
  loadHistory: "Load history",
  foundByMuse: "Found by Muse",
  fromZillowRedfinAndRealtorCom: "From Zillow, Redfin and Realtor.com",
  refresh: "Refresh",
  // propertyHistory/PropertyHistoryViews.jsx
  zillowRedfinAndRealtorComShow:
    "Zillow, Redfin and Realtor.com show no price history for this property.",
  priceHistory: "Price History (",
  date: "Date",
  event: "Event",
  price: "Price",
  source: "Source",
  zillowRedfinAndRealtorComShow2:
    "Zillow, Redfin and Realtor.com show no sales or tax history for this property.",
  sales: "Sales (",
  sold: "Sold",
  changeFromPriorSale: "Change From Prior Sale",
  yearsSincePriorSale: "Years Since Prior Sale",
  noRecordedSales: "No recorded sales.",
  taxHistory: "Tax History",
  year: "Year",
  propertyTax: "Property Tax",
  assessedValue: "Assessed Value",
};

export const PUBLIC_RECORDS_TEXT = {
  // publicRecords/PublicRecords.jsx
  removeTheTabYourSavedRecords: (name, code, name2) =>
    `Remove the ${name} (${code}) tab? Your saved records remain in Firestore and will reappear if you add ${name2} back.`,
  checkedLiveGovernmentEndpointsForBut: (stName) =>
    `Checked live government endpoints for ${stName}, but 0 matching records were returned right now. Add custom county endpoints or import county CSVs under Sources & Portals.`,
  failedToRefreshPublicRecordsFor: (stateCode) =>
    `Failed to refresh public records for ${stateCode}.`,
  refreshedNewAddedSkippedAlreadyOn: (count, totalNew, value) =>
    `Refreshed ${count}: ${totalNew} new added, ${value} skipped (already on your lists, or deleted before).`,
  couldntRefresh: (value, message) => `Couldn't refresh ${value}: ${message}`,
  couldntDeleteCheckYourConnectionAnd: (value) =>
    `Couldn't delete ${value}. Check your connection and try again.`,
  noSkipTraceResponseFor: (address) => `No skip trace response for ${address}.`,
  noPhoneNumbersFoundLeadRemoved: (address) =>
    `${address}: No phone numbers found — lead removed automatically.`,
  skipTraceFailedFor: (address) => `Skip trace failed for ${address}.`,
  selectTheLeadsYouWantTo: "Select the leads you want to skip trace first.",
  allSelectedLeadAreAlreadySkip: (length, value) =>
    `All ${length} selected lead${value} are already skip traced. Use Re-trace on a lead to look it up again.`,
  skipTracedLeadSavedWithPhone: (length, value, found, deleted) =>
    `Skip traced ${length} lead${value}: saved ${found} with phone numbers, deleted ${deleted} with no numbers.`,
  skippedAlreadySkipTracedUseRe: (skippedAlreadyTraced) =>
    `Skipped ${skippedAlreadyTraced} already skip traced (use Re-trace to look up again).`,
  keptWithNoNewNumberBecause: (kept) =>
    `Kept ${kept} with no new number, because the lookup didn't finish (check your Serper and Firecrawl credits) or you've worked on them.`,
  couldntBeLookedUpTryAgain: (failed) =>
    `${failed} couldn't be looked up; try again.`,
  batchSkipTraceFailed: "Batch skip trace failed.",
  addedToLeadsColdCalling: (address) =>
    `Added ${address} to Leads (Cold Calling).`,
  addedToDashboardCrmDeals: (address) =>
    `Added ${address} to Dashboard CRM deals.`,
  removeFromPublicRecords: (address, name) =>
    `Remove ${address} from ${name} Public Records?`,
  deleteLeadWhoseSkipTraceFound: (count, name, value, kept) =>
    `Delete ${count} ${name} lead${value} whose skip trace found no phone number? This can't be undone.${kept}`,
  deletedLeadWithNoPhoneNumbers: (count, value) =>
    `Deleted ${count} lead${value} with no phone numbers.`,
  deleteSelectedPublicRecord: (count, value) =>
    `Delete ${count} selected public record${value}?`,
  noValidPropertyAddressesOrParcel: (name) =>
    `No valid property addresses or parcel IDs found in "${name}".`,
  importedRecordsIntoNew: (length, label, name, newCount) =>
    `Imported ${length} ${label} records into ${name} (${newCount} new).`,
  failedToImportCsvFile: "Failed to import CSV file.",
  weeklyAutoPull: "Weekly Auto-Pull ·",
  lastPulled: "last pulled",
  next: (nextSyncDate) => ` · next ${nextSyncDate}`,
  dueNow: " (due now)",
  totalOffMarket: "Total Off-Market",
  newThisWeek: "New This Week",
  taxDelinquent: "Tax Delinquent",
  probates: "Probates",
  vacantHouses: "Vacant Houses",
  distressedCode: "Distressed / Code",
  skipTraced: "Skip Traced",
  removeTab: (label) => `Remove ${label} tab`,
  addState: "Add state",
  publicRecords: (name) => `${name} Public Records`,
  loadingPublicRecords: (name) => `Loading ${name} public records…`,
  noRecordsPulledYetClickRefresh:
    "No records pulled yet — click Refresh or import a county CSV",
  noPublicRecordsYetClickRefresh: (name) =>
    `No ${name} public records yet. Click Refresh to fetch tax delinquent, probate, vacant, and distressed properties from official government sources, or import a county CSV.`,
  noPublicRecordsMatchTheCurrent:
    "No public records match the current search or filters.",
  sources: "Sources",
  importCsv: "Import CSV",
  exportCsv: "Export CSV",
  getTheLatestRecordsAndAdd: (name) =>
    `Get the latest ${name} records and add the new ones`,
  refreshing: "Refreshing…",
  refresh: "Refresh",
  refreshing2: (pullAllProgress) => `Refreshing ${pullAllProgress}…`,
  refreshAll: (length) => `Refresh All ${length}`,
  selectLeadsToSkipTrace: "Select leads to skip trace",
  allSelectedLeadsAreAlreadySkip:
    "All selected leads are already skip traced — use Re-trace to look them up again",
  skipTraceUntracedLeadAlreadySkip: (
    length,
    value,
    alreadyTracedSelectedCount,
  ) =>
    `Skip trace ${length} untraced lead${value} (${alreadyTracedSelectedCount} already skip traced will be skipped)`,
  skipTraceSelectedLead: (length, value) =>
    `Skip trace ${length} selected lead${value}`,
  tracing: (done, total) => `Tracing ${done}/${total}…`,
  skipTrace: (length) => `Skip Trace (${length})`,
  toColdCalling: "To Cold Calling (",
  leadsWhoseSkipTraceFinishedAnd:
    "Leads whose skip trace finished and found no phone number",
  deleteLeadsWithNoNumbers: "Delete leads with no numbers (",
  delete: "Delete (",
  searchAddressOwnerPhone: "Search address, owner, phone…",
  filterByDistressCategory: "Filter by distress category",
  allDistressTypes: "All distress types",
  probate: "Probate",
  needsSkipTrace: "Needs Skip Trace",
  filterByCountyOrCity: "Filter by county or city",
  allCountiesCities: "All counties / cities",
  filterByPulledDate: "Filter by pulled date",
  allPulledDates: "All pulled dates",
  sortRecords: "Sort records",
  newestDiscovered: "Newest discovered",
  amountDueHighLow: "Amount due (high → low)",
  assessedValueHighLow: "Assessed value (high → low)",
  skipTracedFirst: "Skip traced first",
  cityAZ: "City (A → Z)",
  selectRow: "Select row",
  property: "Property",
  distress: "Distress",
  owner: "Owner",
  phone: "Phone",
  email: "Email",
  called: "Called",
  rating: "Rating",
  dueValue: "Due / Value",
  notesDetails: "Notes / Details",
  source: "Source",
  pulled: "Pulled",
  skipTrace2: "Skip Trace",
  crm: "CRM",
  new: "NEW",
  county: "County",
  parcel: "Parcel:",
  skipTraced2: "Skip traced ·",
  phone2: "phone",
  email2: "email",
  skipTracedNoNumbers: "Skip traced · No numbers",
  notSkipTraced: "Not skip traced",
  due: "due",
  val: "Val:",
  viewOrEditSavedContacts: "View or edit saved contacts",
  automaticallySearchSaveOwnerPhoneNumbers:
    "Automatically search & save owner phone numbers",
  tracing2: "Tracing…",
  contacts: "Contacts",
  runSkipTraceAgainAndReplace:
    "Run skip trace again and replace contacts with fresh results",
  reTrace: "Re-trace",
  truepeoplesearch: "TruePeopleSearch",
  tps: "TPS",
  fastpeoplesearch: "FastPeopleSearch",
  fps: "FPS",
  pulled2: (pullKey) => `Pulled ${pullKey}`,
  importCountyCsv: (name) => `Import ${name} County CSV`,
  uploadACountyProbateCourtDocket:
    "Upload a county probate court docket, tax-delinquent roll, vacant list, or code-violation CSV for",
  recordsAreAutomaticallyDeduplicatedAndReady:
    ". Records are automatically deduplicated and ready for free skip tracing and power dialing.",
  distressCategory: "Distress Category",
  importingRecords: "Importing records...",
  addStateTab: "Add State Tab",
  chooseAUsStateToAdd:
    "Choose a US state to add a new tab. Public Records will automatically search public government open-data portals when you click Refresh.",
  state: "State",
  cancel: "Cancel",
  addTab: "Add Tab",
  theRequestFailed: "the request failed",
  allOfTheRecords: "all of the records",
  // publicRecords/SkipTraceModal.jsx
  skipTraceRequestFailed: "Skip trace request failed.",
  noPhoneNumbersOrEmailsDetected:
    "No phone numbers or emails detected in the pasted text. Copy the profile section from TruePeopleSearch or FastPeopleSearch and try again.",
  freeSitePaste: "Free Site Paste",
  extractedPhoneAndEmailFromPasted: (length, value, length2, value2) =>
    `Extracted ${length} phone${value} and ${length2} email${value2} from pasted profile.`,
  skipTracePropertyOwner: "Skip Trace Property Owner",
  county2: "County,",
  due2: "Due:",
  n1FreeSkipTraceLookup: "1. Free Skip-Trace Lookup",
  runAnAutomatedLookupOrOpen:
    "Run an automated lookup or open pre-filled free people-search profiles on TruePeopleSearch & FastPeopleSearch.",
  searching: "Searching...",
  skipTraceAgain: "Skip Trace Again",
  autoSkipTrace: "Auto Skip Trace",
  cyberbackgroundchecksPreferred: "CyberBackgroundChecks (Preferred)",
  truepeoplesearchAddress: "TruePeopleSearch (Address)",
  truepeoplesearchOwnerName: "TruePeopleSearch (Owner Name)",
  fastpeoplesearchAddress: "FastPeopleSearch (Address)",
  fastpeoplesearchOwnerName: "FastPeopleSearch (Owner Name)",
  usphonebook: "USPhoneBook",
  n2SmartPasteFromTruepeoplesearchFastpeoplesearch:
    "2. Smart Paste from TruePeopleSearch / FastPeopleSearch",
  copyTheOwnerProfileTextFrom:
    "Copy the owner profile text from the opened site and paste it here to auto-extract every phone number (wireless/landline), email, and mailing address.",
  pasteCopiedProfileTextHereE:
    "Paste copied profile text here (e.g., John Doe, Age 62 • (313) 555-0192 - Wireless • john@email.com)...",
  parseFill: "Parse & Fill",
  n3VerifiedOwnerContactInfo: "3. Verified Owner & Contact Info",
  ownerName: "Owner Name",
  propertyOwnerFullName: "Property owner full name",
  mailingAddress: "Mailing Address",
  currentMailingAddress: "Current mailing address",
  phoneNumbers: "Phone Numbers (",
  unknown: "Unknown",
  remove: (number) => `Remove ${number}`,
  phoneType: "Phone type",
  wireless: "Wireless",
  landline: "Landline",
  add: "Add",
  emailAddresses: "Email Addresses (",
  ownerExampleCom: "owner@example.com",
  notes: "Notes",
  callNotesMotivationHeirContactInfo:
    "Call notes, motivation, heir contact info...",
  saving: "Saving...",
  saveSkipTrace: "Save Skip Trace",
  saveSendToLeads: "Save & Send to Leads",
  // publicRecords/SourcesModal.jsx
  enterAValidHttpsArcgisFeatureserver:
    "Enter a valid https:// ArcGIS FeatureServer or Socrata JSON URL.",
  openDataFeed: (value) => `${value} Open Data Feed`,
  governmentDataSources: (name, code) =>
    `${name} (${code}) Government Data Sources`,
  automatedWeeklyGovernmentFeeds: "Automated Weekly Government Feeds",
  pulledAutomaticallyEvery7DaysFrom:
    "Pulled automatically every 7 days from official Socrata SODA & Esri ArcGIS open-data endpoints (plus live public catalog discovery).",
  autoDiscovered: "Auto-discovered",
  recordsPulled: "records pulled",
  openOfficialPortal: "Open official portal",
  clickPull: 'Click "Pull',
  nowToQueryLiveGovernmentEndpoints:
    'Now" to query live government endpoints and view source statuses here.',
  addCustomCountyOpenDataEndpoint: "Add Custom County Open-Data Endpoint (",
  pasteAnyCountyOrCityArcgis: "Paste any county or city ArcGIS",
  featureserver0: "FeatureServer/0",
  orSocrata: "or Socrata",
  json: ".json",
  endpointToIncludeItInEvery: "endpoint to include it in every weekly pull.",
  feedNameEGOaklandCounty: "Feed name (e.g. Oakland County Tax Delinquent)",
  distressCategory2: "Distress category",
  httpsFeatureserver0OrHttpsData:
    "https://.../FeatureServer/0  or  https://data.../resource/xxxx.json",
  addFeed: "Add Feed",
  official: "Official",
  countyPortalsProbateTaxRolls: "County Portals (Probate & Tax Rolls)",
  countiesThatPublishProbateDocketsOr:
    'Counties that publish probate dockets or delinquent tax rolls as downloadable files can be exported from these official portals and imported directly via "Import County CSV".',
};

export const RENTAL_MANAGEMENT_TEXT = {
  // rentalManagement/RentChangeForm.jsx
  changeRent: "Change Rent",
  now: "Now",
  month: "/ month",
  newMonthlyRent: "New Monthly Rent",
  newMonthlyRent2: "New monthly rent",
  startingMonth: "Starting Month",
  monthTheNewRentStarts: "Month the new rent starts",
  startingYear: "Starting Year",
  yearTheNewRentStarts: "Year the new rent starts",
  rentSetTo: "Rent set to",
  from: "from",
  andAddedToTheRentLog: "and added to the rent log. Click",
  saveChanges: "Save Changes",
  toKeepIt: "to keep it.",
  // rentalManagement/RentLog.jsx
  rentLog: "Rent Log",
  month2: "month",
  months: "months",
  startingRent: "Starting rent:",
  from2: "From",
  removeThisRentChange: "Remove this rent change",
  removeRentChangeFrom: (from) => `Remove rent change from ${from}`,
  month3: "Month",
  rent: "Rent",
  newRent: "New rent",
  total: "Total",
  theLeaseHasntStartedYet: "The lease hasn't started yet.",
  addALeaseStartDateTo:
    "Add a lease start date to see the rent month by month.",
  // rentalManagement/RentalAddForm.jsx
  addRentalProperty: "Add Rental Property",
  propertyAddressAndStateAreRequired:
    "Property address and state are required.",
  propertyAddress: "Property Address",
  n123MainSt: "123 Main St",
  city: "City",
  autoFilledFromAddress: "Auto-filled from address",
  zipCode: "Zip Code",
  state: "State",
  purchaseDate: "Purchase Date",
  typeOfTenant: "Type of Tenant",
  tenantName: "Tenant Name",
  johnSmith: "John Smith",
  tenantPhone: "Tenant Phone",
  tenantEmail: "Tenant Email",
  johnExampleCom: "john@example.com",
  monthlyRent: "Monthly Rent",
  monthlyMortgage: "Monthly Mortgage",
  rentDepositDate: "Rent Deposit Date",
  rentAccumulatesAutomaticallyEachMonthFrom:
    "Rent accumulates automatically each month from this date.",
  propertyManagementCompany: "Property Management Company",
  acmePropertyManagement: "Acme Property Management",
  pmAgentName: "PM Agent Name",
  janeDoe: "Jane Doe",
  pmContactPhone: "PM Contact Phone",
  pmContactEmail: "PM Contact Email",
  managerAcmepmCom: "manager@acmepm.com",
  applianceInsurance: "Appliance Insurance",
  no: "No",
  yes: "Yes",
  insuranceCompany: "Insurance Company",
  acmeHomeWarranty: "Acme Home Warranty",
  termYears: "Term (years)",
  pricePaid: "Price Paid",
  saving: "Saving…",
  addProperty: "Add Property",
  // rentalManagement/RentalCostFields.jsx
  managementFee: "Management Fee?",
  feeChargedAs: "Fee Charged As",
  managementFeeOfRent: "Management Fee (% of rent)",
  managementFeePerMonth: "Management Fee (per month)",
  paidHowOften: "Paid How Often",
  // rentalManagement/RentalEditModal.jsx
  doneEditing: "Done editing",
  edit: "Edit",
  streetAddress: "Street address",
  zip: "Zip",
  editRentalProperty: "Edit Rental Property",
  editAddress: "Edit address",
  purchasedOn: "Purchased on",
  deleteProperty: "Delete Property",
  cancel: "Cancel",
  financials: "Financials",
  managementFee2: "Management Fee",
  cashflow: "Cashflow",
  accumulatedRent: "Accumulated Rent",
  thisMonthFrom: "This month, from",
  theTenant: "the tenant",
  sRentLog: "’s rent log",
  insurancePrice: "Insurance Price",
  propertyManagement: "Property Management",
  company: "Company",
  agentName: "Agent Name",
  contactPhone: "Contact Phone",
  contactEmail: "Contact Email",
  insured: "Insured",
  // rentalManagement/RentalManagement.jsx
  isAlreadyInYourList: (address) => `"${address}" is already in your list.`,
  failedToSaveCheckYourConnection: "Failed to save. Check your connection.",
  deleteThisRentalProperty: "Delete this rental property?",
  failedToSaveChangesCheckYour:
    "Failed to save changes. Check your connection.",
  all: "All",
  currentFilters: "Current filters",
  allProperties: "All properties",
  properties: "Properties",
  loading: "Loading…",
  noPropertiesYet: "No properties yet.",
  propert: (length, value) => `${length} propert${value}`,
  ofProperties: (length, length2) => `${length} of ${length2} properties`,
  addressTenantEmail: "Address, tenant, email…",
  searchRentals: "Search rentals",
  tenantType: "Tenant Type",
  loadingProperties: "Loading properties…",
  noRentalPropertiesYet: "No rental properties yet.",
  addYourFirstOneAbove: "Add your first one above.",
  noPropertiesMatchYourFilters: "No properties match your filters.",
  address: "Address",
  cityState: "City, State",
  phone: "Phone",
  email: "Email",
  type: "Type",
  mortgage: "Mortgage",
  managementDetails: "Management Details",
  applianceInsured: "Appliance Insured",
  details: "Details",
  regular: "Regular",
  of: "of",
  property: "property",
  properties2: "properties",
  ies: "ies",
  // rentalManagement/RentalStatsGrid.jsx
  netCashflow: "Net Cashflow",
  rentMortgageFees: "Rent − mortgage − fees",
  section8: "Section 8",
  totalRentAll: "Total Rent (All)",
  acrossAllProperties: "Across all properties",
  netRentAccumulated: "Net Rent (Accumulated)",
  totalCollectedMinusMortgagesAndFees:
    "Total collected minus mortgages and fees",
  accumulatedGrossRent: "Accumulated Gross Rent",
  totalCollectedFromAllTenants: "Total collected from all tenants",
  // rentalManagement/TenantFormSection.jsx
  current: "Current",
  editTenant: "Edit tenant",
  removeTenant: "Remove tenant",
  phone2: "Phone:",
  email2: "Email:",
  type2: "Type:",
  rentThisMonth: "Rent This Month:",
  lastRent: "Last Rent:",
  lease: "Lease:",
  to: "to",
  tenants: "Tenants",
  addTenant: "Add Tenant",
  currentTenant: "Current Tenant",
  startingRent2: "Starting Rent",
  leaseStartDate: "Lease Start Date",
  leaseEndDate: "Lease End Date",
  newTenant: "New Tenant",
  saveTenant: "Save tenant",
  discard: "Discard",
  previousTenants: "Previous Tenants",
  // rentalManagement/rentalUtils.js
  everyMonth: "Every month",
  everyYear: "Every year",
  onceForTheWholeTerm: "Once for the whole term",
};

export const SIDEBAR_TEXT = {
  // sidebar/Sidebar.jsx
  dashboard: "Dashboard",
  buyersList: "Buyers List",
  dealAnalyzer: "Deal Analyzer",
  mortgageCalculator: "Mortgage Calculator",
  lightTheme: "Light Theme",
  darkTheme: "Dark Theme",
};

export const SMS_TEXT = {
  // sms/SmsPills.jsx
  texted: "Texted",
  lastTexted: (day) => `Last texted ${day}`,
  // sms/UnreadSmsBadge.jsx
  unread: (count) => `${count} unread`,
  unreadReplies: (count) =>
    `${count} unread ${count === 1 ? "message" : "messages"}`,
  // sms/SmsChatDrawer.jsx
  smsChat: "SMS Chat",
  smsChatWith: (heading) => `SMS chat with ${heading}`,
  sms2184007188: "SMS · (218) 400-7188",
  closeChatDrawer: "Close chat drawer",
  // sms/SmsChatPanel.jsx
  couldNotSendMessage: "Could not send message.",
  addAPhoneNumberToThis: "Add a phone number to this record to start texting.",
  textingFrom: "Texting from",
  recipientPhone: "Recipient phone",
  noMessagesWith: "No messages with",
  yetSendTheFirstTextBelow: "yet. Send the first text below!",
  textEnterToSend: (number) => `Text ${number}… (Enter to send)`,
  sending: "Sending…",
  send: "Send",
  // sms/SmsToastNotifier.jsx
  newSms: (originalTitle) => `💬 New SMS · ${originalTitle}`,
  couldNotSendReply: "Could not send reply.",
  newSms2: "New SMS ·",
  dismissSmsNotification: "Dismiss SMS notification",
  replySent: "Reply sent",
  typeYourReplyEnterToSend: "Type your reply… (Enter to send)",
  sendReply: "Send reply",
  takeMeToTheLead: "Take me to the lead",
  hideReply: "Hide reply",
  reply: "Reply",
};

export const STATS_TEXT = {
  // stats/StatsGrid.jsx
  totalRevenue: "Total Revenue",
  revenue: (value, year) => `${value} ${year} Revenue`,
  revenue2: (value) => `${value} Revenue`,
  totalDeals: "Total Deals",
  allTime: "All time",
  offersMade: "Offers Made",
  currentMonth: "Current month",
  activeDeals: "Active Deals",
  rejectedDeals: "Rejected Deals",
  offerRejected: "Offer rejected",
  accepted: "Accepted",
  assigned: "Assigned",
  closed: "Closed",
  jvDealsClosed: "JV Deals Closed",
  closedJvDeals: "Closed JV deals",
  jvSplitTotal: "JV Split Total",
  grossRevenue: (currentMonthLabel) => `${currentMonthLabel} Gross Revenue`,
  closedDealsThisMonth: "Closed deals this month",
  currentFilters: "Current filters",
  netRevenue: "Net Revenue",
  grossMinusJvSplit: "Gross minus JV split",
};

export const TITLE_COMPANIES_TEXT = {
  // titleCompanies/TitleCompanies.jsx
  isAlreadyInYourList: (name, value) =>
    `"${name}"${value} is already in your list.`,
  failedToSaveCheckYourConnection: "Failed to save. Check your connection.",
  deleteThisTitleCompany: "Delete this title company?",
  failedToSaveChangesCheckYour:
    "Failed to save changes. Check your connection.",
  all: "All",
  addRecommendedTitleCompanToYour: (count, value) =>
    `Add ${count} recommended title compan${value} to your list?`,
  importedOfCheckYourConnectionAnd: (length, count) =>
    `Imported ${length} of ${count}. Check your connection and try again to add the rest.`,
  importing: "Importing…",
  importDirectory: (length) => `Import Directory (${length})`,
  addTitleCompany: "Add Title Company",
  nameAndStateAreRequired: "Name and state are required.",
  companyName: "Company Name",
  firstAmericanTitle: "First American Title",
  pointOfContact: "Point of Contact",
  escrowOfficer: "Escrow officer",
  phone: "Phone",
  state: "State",
  email: "Email",
  closingTitlecoCom: "closing@titleco.com",
  add: "Add",
  remove: (email) => `Remove ${email}`,
  notes: "Notes",
  howWasItWorkingWithThem: "How was it working with them?",
  saving: "Saving…",
  addCompany: "Add Company",
  titleCompanies: "Title Companies",
  loading: "Loading…",
  noCompaniesYet: "No companies yet.",
  compan: (length, value) => `${length} compan${value}`,
  ofCompanies: (length, length2) => `${length} of ${length2} companies`,
  companyContactEmailNotes: "Company, contact, email, notes…",
  searchTitleCompanies: "Search title companies",
  filterByState: "Filter by State",
  clear: "Clear",
  loadingTitleCompanies: "Loading title companies…",
  noTitleCompaniesYet: "No title companies yet.",
  addYourFirstOneAboveOr:
    "Add your first one above, or use Import Directory to load the recommended list.",
  noCompaniesMatchYourFilters: "No companies match your filters.",
  showing: "Showing",
  of: "of",
  emails: "Emails",
  actions: "Actions",
  copy: (email) => `Copy ${email}`,
  deleteCompany: "Delete company",
  delete: "Delete",
  editTitleCompany: "Edit Title Company",
  cancel: "Cancel",
  saveChanges: "Save Changes",
  ies: "ies",
};
