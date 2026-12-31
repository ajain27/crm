// One home's full details from its Redfin page, in the same shape as the
// Zillow ones (parseZillowDetailsHtml in marketListings.js): description,
// photos, and the listing agent and brokerage with their phone numbers.

import { errorWithStatus } from "./comps/rules.js";

const ENTITIES = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  mdash: "—",
  ndash: "–",
  rsquo: "’",
  lsquo: "‘",
  rdquo: "”",
  ldquo: "“",
  hellip: "…",
  bull: "•",
};

function decode(text) {
  return text.replace(/&(#x?[\da-f]+|[a-z]+);/gi, (whole, code) => {
    if (code[0] !== "#") return ENTITIES[code.toLowerCase()] ?? whole;
    const n = /^#x/i.test(code)
      ? parseInt(code.slice(2), 16)
      : parseInt(code.slice(1), 10);
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : whole;
  });
}

const textOf = (html) =>
  decode(html.replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();

const PHONE = /\(?(\d{3})\)?[\s.-]*(\d{3})[\s.-]*(\d{4})(?!\d)/;

// "Listing agent: Emerson Lira (313-258-6303)" → its name and phone.
function contact(role, text) {
  const phone = text.match(PHONE);
  const name = (phone ? text.slice(0, phone.index) : text)
    .replace(/[\s(,•-]+$/, "")
    .trim();
  return {
    role,
    name: name || null,
    phone: phone ? phone.slice(1, 4).join("-") : null,
    email: null,
  };
}

// Who listed the home, from the page's "Listing provided courtesy of"
// lines. The page is full of other agents and phone numbers (Redfin's own
// and its partners', who'd like to represent a buyer): never those.
export function redfinContacts(html) {
  const lines = (kind) =>
    [
      ...html.matchAll(
        new RegExp(`<div class="listing${kind}">([\\s\\S]*?)</div>`, "g"),
      ),
    ].map((m) => textOf(m[1]));
  const agents = lines("Agent").map((line) => {
    const [, label, rest] = line.match(/^([^:(]*agent[^:(]*):\s*(.*)$/i) || [];
    return contact(label || "Listing agent", rest ?? line);
  });
  const brokers = lines("Broker").map((line) =>
    contact("Brokerage", line.replace(/^[^:(]*courtesy of:?\s*/i, "")),
  );
  if (!agents.length) {
    const name = html.match(/Listed by\s*<span>([^<]+)<\/span>/)?.[1];
    if (name) agents.push(contact("Listing agent", textOf(name)));
  }
  return [...agents, ...brokers].filter((c) => c.name || c.phone);
}

// The page's own description of the listing (schema.org).
function listingData(html) {
  const blocks = html.matchAll(
    /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g,
  );
  for (const [, json] of blocks) {
    try {
      const data = JSON.parse(json);
      if ([data["@type"]].flat().includes("RealEstateListing")) return data;
    } catch {
      // Not this one.
    }
  }
  return null;
}

export function parseRedfinDetailsHtml(html) {
  const data = listingData(html || "");
  if (!data) return null;
  const home = data.mainEntity || {};
  return {
    description: data.description ? textOf(data.description) : null,
    photos: [home.image || []]
      .flat()
      .map((image) => image?.url)
      .filter((url) => /^https:\/\/ssl\.cdn-redfin\.com\/photo\//.test(url)),
    contacts: redfinContacts(html),
    saleType: null,
    mlsName: null,
    mlsId: null,
    yearBuilt: typeof home.yearBuilt === "number" ? home.yearBuilt : null,
    hoa: null,
    datePosted: /^\d{4}-\d{2}-\d{2}/.exec(data.datePosted || "")?.[0] || null,
    pageViews: null,
    saves: null,
    facts: [],
  };
}

// `load(url, what)` gets a page's HTML.
export async function fetchRedfinDetails(url, load) {
  let page;
  try {
    page = new URL(url);
  } catch {
    page = null;
  }
  if (
    page?.protocol !== "https:" ||
    !/^(www\.)?redfin\.com$/.test(page.hostname) ||
    !/\/home\/\d+\/?$/.test(page.pathname)
  ) {
    throw errorWithStatus("That isn't a Redfin home page.", 400);
  }
  const details = parseRedfinDetailsHtml(
    await load(page.origin + page.pathname, "the Redfin page"),
  );
  if (!details) {
    throw errorWithStatus(
      "Redfin didn't return this home's details this time. Try again in a minute.",
      502,
    );
  }
  return details;
}
