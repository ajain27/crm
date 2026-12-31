import { afterEach, describe, expect, it, vi } from "vitest";
import { parseRedfinDetailsHtml } from "../../api/_lib/redfinListing.js";
import { fetchMarketListings } from "../../api/_lib/marketListings.js";

const redfinPage = (
  provider = `<div class="listingBroker">Listing provided courtesy of: Emmanuel Realty LLC (888-412-9243)</div><div class="listingAgent">Listing agent: Emerson Lira (313-258-6303)</div>`,
) => `<a class="phoneNumber" href="tel:1-844-759-7732">1-844-759-7732</a>
<script type="application/ld+json">{"@type":"Organization","name":"Redfin"}</script>
<script type="application/ld+json">${JSON.stringify({
  "@type": ["Product", "RealEstateListing"],
  description: "INVESTOR  &amp;  HANDYMAN&mdash;buyer&rsquo;s agent",
  datePosted: "2026-09-25T16:40:30.514Z",
  mainEntity: {
    yearBuilt: 1911,
    image: [
      { url: "https://ssl.cdn-redfin.com/photo/144/bigphoto/835/1_3.jpg" },
      { url: "https://example.com/x.jpg" },
    ],
  },
})}</script>
<div class="listingProvider">${provider}</div>`;

const zillowPage = (property) =>
  `<script id="__NEXT_DATA__" type="application/json">${JSON.stringify({
    gdpClientCache: JSON.stringify({ q: { property } }),
  })}</script>`;

// Serves each page by its site; a missing one fails to load.
const serve = (pages) => {
  const asked = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url, init) => {
      const { url } = JSON.parse(init.body);
      const site = url.includes("redfin.com") ? "redfin" : "zillow";
      asked.push(site);
      return pages[site]
        ? Response.json({ success: true, data: { rawHtml: pages[site] } })
        : Response.json({ success: false, error: "blocked" }, { status: 400 });
    }),
  );
  return asked;
};
const env = { FIRECRAWL_API_KEY: "fc" };
const redfinUrl =
  "https://www.redfin.com/MI/Detroit/1441-Livernois-Ave-48209/home/98485815";
const detailsAddress = "1441 Livernois Ave, Detroit, MI 48209";
const load = async (body) => (await fetchMarketListings(body, env)).details;

afterEach(() => vi.unstubAllGlobals());

describe("a home's Redfin page", () => {
  it("reads who listed it, with phones, and its photos and description", () => {
    expect(parseRedfinDetailsHtml(redfinPage())).toMatchObject({
      description: "INVESTOR & HANDYMAN—buyer’s agent",
      photos: ["https://ssl.cdn-redfin.com/photo/144/bigphoto/835/1_3.jpg"],
      contacts: [
        { role: "Listing agent", name: "Emerson Lira", phone: "313-258-6303" },
        {
          role: "Brokerage",
          name: "Emmanuel Realty LLC",
          phone: "888-412-9243",
        },
      ],
      yearBuilt: 1911,
      datePosted: "2026-09-25",
    });
  });

  it("never takes Redfin's own number for the agent's", () => {
    expect(parseRedfinDetailsHtml(redfinPage("")).contacts).toEqual([]);
    expect(parseRedfinDetailsHtml("<html></html>")).toBeNull();
  });

  it("is read first for an imported home, and alone when it has the agent", async () => {
    const asked = serve({ redfin: redfinPage() });
    const details = await load({ redfinUrl, detailsAddress });
    expect(details.contacts[0].name).toBe("Emerson Lira");
    expect(asked).toEqual(["redfin"]);
  });

  it("gives way to Zillow when it fails", async () => {
    const asked = serve({
      zillow: zillowPage({
        address: {
          streetAddress: "1441 Livernois Ave",
          city: "Detroit",
          state: "MI",
          zipcode: "48209",
        },
        attributionInfo: { agentName: "Ann", agentPhoneNumber: "313-555-0101" },
      }),
    });
    const details = await load({ redfinUrl, detailsAddress });
    expect(details.contacts[0].name).toBe("Ann");
    expect(asked).toEqual(["redfin", "zillow"]);
  });

  it("adds the agent to a Zillow page without one", async () => {
    const asked = serve({
      zillow: zillowPage({ description: "From Zillow" }),
      redfin: redfinPage(),
    });
    const details = await load({
      detailsUrl: "https://www.zillow.com/homedetails/1_zpid/",
      redfinUrl,
    });
    expect(asked).toEqual(["zillow", "redfin"]);
    expect(details.description).toBe("From Zillow");
    expect(details.contacts[0].phone).toBe("313-258-6303");
    expect(details.photos).toHaveLength(1);
  });

  it("only loads Redfin home pages", async () => {
    serve({});
    await expect(
      load({ redfinUrl: "https://example.com/home/1" }),
    ).rejects.toMatchObject({ status: 400 });
  });
});
