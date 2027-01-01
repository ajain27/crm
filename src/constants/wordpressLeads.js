// Names and values used to read leads from the WordPress site. Server only:
// nobody sees these on screen (that text is in strings.js).

const SHARED_FIELDS = {
  source: ["source", "utm_source", "lead_source", "campaign_source"],
  dealType: ["deal_type", "dealType"],
  agentName: ["agent_name", "agentName"],
  agentPhone: ["agent_phone", "agentPhone"],
  url: ["url", "listing_url", "listingUrl", "mls_url"],
  followUpDate: ["follow_up_date", "followUpDate"],
  notes: ["notes", "message", "comments"],
  rent: ["rent", "monthly_rent"],
  occupied: ["occupied"],
};

// Every name a form may use for each lead field. The first one with a value
// wins, so the order matters.

// Leads the app fetches from WordPress (api/_lib/wpLeads/fetchLeads.js).
export const WP_LEAD_FIELDS = {
  ...SHARED_FIELDS,
  wpLeadId: ["wp_lead_id", "wpLeadId", "id", "ID"],
  address: [
    "address",
    "property_address",
    "propertyAddress",
    "property",
    "Property Address",
  ],
  sellerName: [
    "Name",
    "seller-name",
    "seller_name",
    "sellerName",
    "full_name",
    "fullName",
    "your-name",
    "name",
  ],
  email: ["Email", "email", "seller_email", "sellerEmail"],
  phone: ["Phone", "phone", "seller_phone", "sellerPhone"],
  date: ["Date", "date", "dateAdded", "date_added", "created_at", "createdAt"],
  condition: ["condition", "Condition"],
  timeline: ["timeline", "Timeline"],
  onMarket: ["on_market", "onMarket", "mls_listed", "MLS Listed"],
  listedPrice: [
    "listed_price",
    "listedPrice",
    "asking_price",
    "estimated_value",
    "estimatedValue",
    "Estimated Value",
  ],
};

// Leads the website or Zapier sends to the app (api/lead-webhook.js).
export const WEBHOOK_LEAD_FIELDS = {
  ...SHARED_FIELDS,
  address: ["address", "property_address", "propertyAddress"],
  sellerName: [
    "seller-name",
    "seller_name",
    "sellerName",
    "full_name",
    "fullName",
    "your-name",
    "name",
  ],
  email: ["email", "seller_email", "sellerEmail"],
  phone: ["phone", "seller_phone", "sellerPhone"],
  onMarket: ["on_market", "onMarket"],
  listedPrice: ["listed_price", "listedPrice", "asking_price"],
};

// Saved on each lead and compared across the app: changing one stops it
// matching the leads already saved.
export const YES = "Yes";
export const NO = "No";
export const LEAD_DEFAULTS = {
  leadType: "residential",
  source: "Website",
  dealType: "Wholesale",
  offerStatus: "Not Sent",
  sellerAccepted: NO,
  offerPrice: "",
};

// What a form may send to mean yes.
export const YES_VALUES = ["yes", "true", "1", "listed"];

// A source containing one of these came from paid ads or the website.
export const PPC_SOURCE_TERMS = [
  "website",
  "ppc",
  "google ad",
  "google ads",
  "adwords",
  "paid search",
  "facebook ad",
  "facebook ads",
  "meta ad",
  "meta ads",
];

// Where the list of leads can sit in WordPress's answer.
export const LEAD_LIST_KEYS = ["leads", "data", "items", "rows"];

export const WP_LEAD_ID_PREFIX = "wp-lead-";

const WP_API_ROOT = "/wp-json/ywe/v1";
export const WP_LEAD_PATH = `${WP_API_ROOT}/lead`;
export const WP_LEAD_BY_EMAIL_PATH = `${WP_API_ROOT}/lead-by-email`;
// Tried in this order until one returns leads.
export const WP_LEAD_LIST_PATHS = [
  `${WP_API_ROOT}/leads`,
  WP_LEAD_PATH,
  `${WP_API_ROOT}/leads/all`,
  `${WP_API_ROOT}/all-leads`,
  `${WP_API_ROOT}/get-leads`,
  `${WP_API_ROOT}/list-leads`,
];

// WordPress plugins name their paging options differently, so all are sent.
export const WP_PAGE_PARAMS = ["page", "paged"];
export const WP_OFFSET_PARAMS = ["offset", "start", "skip"];
export const WP_PAGE_SIZE_PARAMS = [
  "per_page",
  "perPage",
  "limit",
  "number",
  "posts_per_page",
];
export const WP_ALL_PARAM = "all";
export const WP_TOTAL_PAGES_HEADER = "x-wp-totalpages";
export const WEBHOOK_SECRET_HEADER = "x-webhook-secret";
