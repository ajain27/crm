import { medianPricePerSqft } from "./leadComps";
import { LEADS_TEXT } from "../../../constants/strings.js";

// Formatting shared by the comps panel and its "Copy comps" text.
export const money = (n) =>
  typeof n === "number" && Number.isFinite(n) && n > 0
    ? `$${Math.round(n).toLocaleString("en-US")}`
    : "—";

export const num = (n) =>
  typeof n === "number" && Number.isFinite(n) ? n.toLocaleString("en-US") : "—";

export const parseMoney = (text) => {
  const n = Number(String(text || "").replace(/[$,\s]/g, ""));
  return Number.isFinite(n) && n > 0 ? n : null;
};

// "2026-09-30" → "9/30/26"
export function shortDate(date) {
  const m = String(date || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${Number(m[2])}/${Number(m[3])}/${m[1].slice(2)}` : date || "";
}

const CONDITION_LABELS = { renovated: "Renovated", "as-is": "As-Is" };

const cleanAddress = (address) =>
  String(address || "").replace(/, USA$/, "") || "Unknown address";

// A comp that hasn't sold: a pending or active listing.
export const isListing = (home) =>
  home.status === "pending" || home.status === "active";

const has = (n) => typeof n === "number" && Number.isFinite(n);

// "2026-09-30" → "09/30/2026"
function fullDate(date) {
  const m = String(date || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[2]}/${m[3]}/${m[1]}` : date || "";
}

// "12/23/2026" → "December 23, 2026"
function longDate(date) {
  const m = String(date || "").match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  return m
    ? new Date(m[3], m[1] - 1, m[2]).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : date || "";
}

// "- Label: value" lines, leaving out the ones with no value.
const bullets = (pairs) =>
  pairs
    .filter(([, value]) => value)
    .map(([label, value]) => `- ${label}: ${value}`);

const bedBath = (home) =>
  [
    has(home.beds) ? `${num(home.beds)} BD` : "",
    has(home.baths) ? `${num(home.baths)} BA` : "",
  ]
    .filter(Boolean)
    .join(" / ");

const homeFacts = (home) => [
  [LEADS_TEXT.bedroomsBathrooms, bedBath(home)],
  [LEADS_TEXT.livingArea, has(home.sqft) && `${num(home.sqft)} sq ft`],
  [LEADS_TEXT.lotSize, has(home.lotSqft) && `${num(home.lotSqft)} sq ft`],
  [LEADS_TEXT.yearBuilt, home.yearBuilt],
];

const positiveMoney = (n) => n > 0 && money(n);

// The comp rules' short labels (ruleMisses in api/_lib/comps/rank.js) in
// words; any other label is kept as it is.
const NOTE_WORDS = [
  [/^([\d.]+) mi away$/, "$1 miles away"],
  [/^sold ([\d–-]+ months? ago)$/, "sold approximately $1"],
  [/^built (\d{4})$/, "built in $1"],
  [/^(\d+% (?:smaller|larger))$/, "living area is $1"],
  [/^lot (\d+% (?:smaller|larger))$/, "lot is $1"],
];

function noteWords(label) {
  const count = label.match(/^([+−-])([\d.]+) (bed|bath)$/);
  if (count) {
    const [, sign, n, room] = count;
    return `${n} ${sign === "+" ? "more" : "fewer"} ${room}room${n === "1" ? "" : "s"}`;
  }
  const rule = NOTE_WORDS.find(([pattern]) => pattern.test(label));
  return rule ? label.replace(...rule) : label;
}

// "0.64 mi away · lot 56% smaller" → "Outside comp criteria — 0.64 miles
// away and lot is 56% smaller."
function compNotes(differs) {
  const notes = String(differs || "")
    .split(" · ")
    .map((label) => label.trim())
    .filter(Boolean)
    .map(noteWords);
  if (!notes.length) return "";
  const last = notes.pop();
  const list = notes.length
    ? `${notes.join(", ")}${notes.length > 1 ? "," : ""} and ${last}`
    : last;
  return LEADS_TEXT.outsideCompCriteria(list);
}

function linkLabel(url) {
  const site = [
    ["redfin.com", LEADS_TEXT.redfin],
    ["zillow.com", LEADS_TEXT.zillow],
    ["realtor.com", LEADS_TEXT.realtorCom],
  ].find(([host]) => url.includes(host));
  return site ? site[1] : "Listing";
}

function compBlock(home, i, byMuse) {
  const place = [
    has(home.distance) ? `Distance: ${home.distance} miles` : "",
    CONDITION_LABELS[home.condition] || "",
  ]
    .filter(Boolean)
    .join(" | ");
  const ppsf = home.price > 0 && home.sqft > 0 ? home.price / home.sqft : null;
  const title = `**${i + 1}. ${cleanAddress(home.address)}**`;
  return [
    "",
    // Two spaces at the end keep the next line on its own in Markdown.
    ...(place ? [`${title}  `, place] : [title]),
    "",
    ...bullets([
      ...(isListing(home)
        ? [
            [
              LEADS_TEXT.status,
              home.status === "pending" ? "Pending" : "Active listing",
            ],
            [LEADS_TEXT.listPrice, positiveMoney(home.price)],
            [
              home.status === "pending" ? "Pending Since" : "Listed Date",
              fullDate(home.statusDate),
            ],
          ]
        : [
            [LEADS_TEXT.soldPrice, positiveMoney(home.price)],
            [LEADS_TEXT.soldDate, fullDate(home.soldDate)],
          ]),
      [LEADS_TEXT.pricePerSqFt, positiveMoney(ppsf)],
      ...homeFacts(home),
      [
        LEADS_TEXT.compNotes,
        compNotes(home.differs) || (byMuse && home.reason),
      ],
    ]),
    ...(home.url ? ["", `${linkLabel(home.url)}: ${home.url}`] : []),
  ];
}

// The comps as a report in Markdown that also reads well as plain text:
// the subject and headline figures, then one numbered block per comp.
// Anything a home doesn't have is left out.
export function compsToText(comps, lead) {
  const subject = comps.subject || {};
  const homes = comps.comps || [];
  return [
    `# Comparable Sales (Comps) – ${cleanAddress(subject.address)}`,
    "",
    "**Subject Property**",
    ...bullets([
      ...homeFacts(subject),
      ...(comps.lot
        ? [
            [
              LEADS_TEXT.averageNewBuildSoldPrice,
              positiveMoney(comps.lot.newBuildAverage),
            ],
            [
              LEADS_TEXT.lotValue2(Math.round(comps.lot.share * 100)),
              positiveMoney(comps.arv),
            ],
          ]
        : [
            [
              LEADS_TEXT.estimatedArv,
              positiveMoney(parseMoney(lead?.arv) ?? comps.arv),
            ],
          ]),
      [LEADS_TEXT.zestimate, positiveMoney(comps.estimates?.zestimate)],
      [
        LEADS_TEXT.redfinEstimate,
        positiveMoney(comps.estimates?.redfinEstimate),
      ],
      [LEADS_TEXT.medianPricePerSqFt, positiveMoney(medianPricePerSqft(homes))],
      [LEADS_TEXT.rentEstimate2, comps.rent > 0 && `${money(comps.rent)}/mo`],
    ]),
    "",
    "---",
    "",
    "## Comparable Properties",
    ...(homes.length
      ? homes.flatMap((h, i) => compBlock(h, i, comps.method === "muse"))
      : ["", LEADS_TEXT.noHomesSoldNearby]),
    ...(comps.date
      ? ["", "---", "", `**Comps Report Date:** ${longDate(comps.date)}`]
      : []),
  ].join("\n");
}

// Copies the report as plain text, so it pastes the same everywhere (text,
// email, notes, AI chats) instead of as a table in apps that take rich text.
export async function copyComps(comps, lead) {
  await navigator.clipboard.writeText(compsToText(comps, lead));
}
