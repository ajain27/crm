// @vitest-environment node
// Tests for api/_lib/listingPhoto.js, with fetch mocked.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchListingPhoto } from "../../api/_lib/listingPhoto.js";
import { resetScraperState } from "../../api/_lib/scraper.js";
import { zillowAddressUrl } from "../../api/_lib/comps/address.js";

const ADDRESS = "2212 TX-361 unit 112, Port Aransas, TX 78373";
const PHOTO = "https://photos.zillowstatic.com/fp/main.jpg";
const REDFIN_PHOTO = "https://ssl.cdn-redfin.com/photo/1/main.jpg";
const STREET = "https://maps.googleapis.com/maps/api/streetview?location=x";
const REDFIN =
  "https://www.redfin.com/TX/Port-Aransas/2212-State-Highway-361-78373/unit-112/home/9";
const ENV = { FIRECRAWL_API_KEY: "f", SERPER_API_KEY: "s" };

function zillowPage(photo, street = "2212 State Highway 361 Unit 112") {
  const property = {
    address: {
      streetAddress: street,
      city: "Port Aransas",
      state: "TX",
      zipcode: "78373",
    },
    responsivePhotos: [{ url: photo }],
    streetViewTileImageUrlMediumAddress: STREET,
  };
  const data = { gdpClientCache: JSON.stringify({ a: { property } }) };
  return `<script id="__NEXT_DATA__" type="application/json">${JSON.stringify(data)}</script>`;
}

const json = (body, status = 200) => ({
  ok: status < 400,
  status,
  json: async () => body,
});

// `pages`: HTML by URL. Returns the photo URLs downloaded.
function mockFetch({ pages, search }) {
  const downloads = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url, init) => {
      if (url.includes("serper")) return search();
      if (url.includes("firecrawl")) {
        const html = pages[JSON.parse(init.body).url];
        return html
          ? json({ success: true, data: { rawHtml: html } })
          : json({ error: "blocked" }, 500);
      }
      downloads.push(url);
      return {
        ok: true,
        headers: new Headers({ "content-type": "image/jpeg" }),
        arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer,
      };
    }),
  );
  return downloads;
}
const noCredits = () => json({ message: "Not enough credits" }, 400);
const found = () => json([{}, { organic: [{ link: REDFIN }] }, {}]);

describe("fetchListingPhoto", () => {
  beforeEach(() => {
    resetScraperState();
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("opens Zillow's page by address, with the unit", () => {
    expect(zillowAddressUrl(ADDRESS)).toBe(
      "https://www.zillow.com/homes/2212-State-Highway-361-UNIT-112-Port-Aransas-TX-78373_rb/",
    );
    expect(zillowAddressUrl("5 Oak St, Austin, TX 78701, USA")).toBe(
      "https://www.zillow.com/homes/5-Oak-St-Austin-TX-78701_rb/",
    );
  });

  it("takes Zillow's photo without searching", async () => {
    const search = vi.fn();
    mockFetch({
      pages: { [zillowAddressUrl(ADDRESS)]: zillowPage(PHOTO) },
      search,
    });
    expect(await fetchListingPhoto(ADDRESS, null, ENV)).toEqual({
      url: PHOTO,
      data: "data:image/jpeg;base64,AQID",
    });
    expect(search).not.toHaveBeenCalled();
  });

  it("goes on to Redfin, and never uses another unit's page", async () => {
    mockFetch({
      pages: {
        [zillowAddressUrl(ADDRESS)]: zillowPage(
          PHOTO,
          "2212 State Highway 361 Unit 303",
        ),
        [REDFIN]: `<meta property="og:image" content="${REDFIN_PHOTO}">`,
      },
      search: found,
    });
    expect((await fetchListingPhoto(ADDRESS, null, ENV)).url).toBe(
      REDFIN_PHOTO,
    );
  });

  it("falls back to Street View, even with no search credits", async () => {
    mockFetch({
      pages: { [zillowAddressUrl(ADDRESS)]: zillowPage(STREET) },
      search: noCredits,
    });
    expect((await fetchListingPhoto(ADDRESS, null, ENV)).url).toBe(STREET);
  });

  it("uses a photo Muse found, only from the sites' photo servers", async () => {
    const downloads = mockFetch({ pages: {}, search: noCredits });
    expect((await fetchListingPhoto(ADDRESS, PHOTO, ENV)).url).toBe(PHOTO);
    await expect(
      fetchListingPhoto(ADDRESS, "http://169.254.169.254/x", ENV),
    ).rejects.toThrow("blocked");
    expect(downloads).toEqual([PHOTO]);
  });
});
