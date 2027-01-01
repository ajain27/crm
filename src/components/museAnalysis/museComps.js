// Comps written into a sentence of Muse's analysis ("2398 Stair St, updated
// 3-unit, 3,024 sqft, sold $304,500 on 2026-02-06; 8451 Navy St, …"), read
// into rows so they can be shown as a list.

const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");

const STREET = String.raw`\d+[\w-]*\s+(?:[A-Z]|\d+(?:st|nd|rd|th)\b)`;
const STATUS = String.raw`\b(sold|closed|pending|active|listed)\b`;
// Not a price per square foot.
const PRICE = String.raw`(\$[\d,]+(?:\.\d+)?\s?[KM]?)(?![\d\w]|\s*(?:\/|per\b|a\s+(?:sq|foot)))`;
const DATE = String.raw`(\d{4}-\d{2}(?:-\d{2})?|\d{1,2}\/\d{1,2}\/\d{2,4}|(?:${MONTHS.join("|")})[a-z]*\.?\s+(?:\d{1,2},?\s+)?\d{4})`;

// How a sale is written; the groups are named by `fields`.
const SALES = [
  {
    re: new RegExp(
      `${STATUS}\\s*(?:for|at)?:?\\s*${PRICE}(?:,?\\s*\\(?(?:on|in)?\\s*${DATE}\\)?)?`,
      "i",
    ),
    fields: ["status", "price", "date"],
  },
  {
    re: new RegExp(
      `${STATUS}\\s*(?:on|in)?\\s*${DATE},?\\s*(?:for|at)?\\s*${PRICE}`,
      "i",
    ),
    fields: ["status", "date", "price"],
  },
  {
    re: new RegExp(
      `${PRICE},?\\s*\\(?${STATUS}(?:\\s*(?:on|in)?\\s*${DATE})?\\)?`,
      "i",
    ),
    fields: ["price", "status", "date"],
  },
];

const ADDRESS = new RegExp(
  `^(?:and\\s+)?(${STREET}[^,:;($]*?)\\s*(?:[,:(]|\\s[-–—]\\s|(?=${STATUS}))`,
);

// "2026-02-06" or "2/6/2026" as "Feb 6, 2026"; anything else as written.
function showDate(text) {
  const iso = text.match(/^(\d{4})-(\d{2})(?:-(\d{2}))?$/);
  const us = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  const [year, month, day] = iso
    ? [iso[1], iso[2], iso[3]]
    : us
      ? [us[3], us[1], us[2]]
      : [];
  const name = MONTHS[Number(month) - 1];
  if (!name) return text;
  return day ? `${name} ${Number(day)}, ${year}` : `${name} ${year}`;
}

function dollars(price) {
  const unit = { K: 1e3, M: 1e6 }[price.slice(-1).toUpperCase()] || 1;
  return Number(price.replace(/[^\d.]/g, "")) * unit;
}

const tidy = (text) =>
  text.replace(/^[\s,()–—-]+|[\s,(–—-]+$/g, "").replace(/,\s+/g, " · ");

// One comp, or null: { address, details, price, status, date, perSqft, rest }
// with `rest` the sentences after it.
function parseComp(segment) {
  const text = segment.replaceAll("**", "").trim();
  const address = text.match(ADDRESS);
  if (!address) return null;
  const body = text.slice(address[0].length);
  for (const { re, fields } of SALES) {
    const m = body.match(re);
    if (!m) continue;
    const sale = Object.fromEntries(
      fields.map((f, i) => [f, (m[i + 1] || "").trim()]),
    );
    const [, after, rest] = body
      .slice(m.index + m[0].length)
      .match(/^(.*?)(?:\.(?:\s+(.*))?)?$/s);
    const details = [body.slice(0, m.index), after].map(tidy).filter(Boolean);
    const sqft = body.match(
      /(\d[\d,]*)\s*(?:sq\.?\s?ft\.?|sf)\b(?!\.?\s*lot)/i,
    );
    const size = sqft ? Number(sqft[1].replaceAll(",", "")) : 0;
    const status = sale.status.toLowerCase();
    return {
      address: address[1].trim(),
      details: details.join(" · "),
      price: sale.price,
      status: status === "closed" ? "sold" : status,
      date: sale.date && showDate(sale.date),
      perSqft: size > 0 ? Math.round(dollars(sale.price) / size) : null,
      rest: (rest || "").trim(),
    };
  }
  return null;
}

// The comps in a list item or paragraph: { intro, comps, rest }, or null when
// it isn't a list of them (two at least, or one that is the whole text).
// Whatever isn't a comp stays, in `intro` or `rest`.
export function compsInText(text) {
  const lead = text.match(
    new RegExp(`^(.*?:\\s+)(?=(?:\\*\\*)?${STREET})`, "s"),
  );
  const intro = lead ? [lead[1]] : [];
  const comps = [];
  const rest = [];
  const body = lead ? text.slice(lead[1].length) : text;
  for (const segment of body.split(
    new RegExp(`;\\s*|(?<=\\.)\\s+(?=(?:\\*\\*)?${STREET})`),
  )) {
    if (!segment.trim()) continue;
    const comp = parseComp(segment);
    if (comp) {
      comps.push(comp);
      if (comp.rest) rest.push(comp.rest);
    } else (comps.length ? rest : intro).push(segment.trim());
  }
  if (!comps.length || (comps.length === 1 && (intro.length || rest.length)))
    return null;
  return { intro: intro.join(" "), comps, rest: rest.join("; ") };
}
