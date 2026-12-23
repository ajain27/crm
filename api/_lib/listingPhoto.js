// A property's main listing photo, for the lead and deal windows: from its
// Zillow page (opened by address, so no search is needed), else its Redfin
// or Realtor.com page (found with Serper), else its Street View image. The
// photo is downloaded here, as the browser can't. Served from
// api/market-listings.js ({ photoAddress }).
//
// Env: FIRECRAWL_API_KEY, CRAWL4AI_API_KEY or JINA_API_KEY; SERPER_API_KEY
// (optional: Redfin and Realtor.com).

import { missingScraperKey, ogImageFromHtml, scrapeHtml } from "./scraper.js";
import { errorWithStatus } from "./comps/rules.js";
import {
  buildingKey,
  spellStateHighway,
  unitOf,
  zillowAddressUrl,
} from "./comps/address.js";
import { fetchPhotoData } from "./comps/photo.js";
import {
  addressParts,
  listingPhotoUrl,
  listingQueries,
  pickListingUrls,
  serperSearch,
  streetViewUrl,
} from "./comps/subject.js";
import { photoUrl, zillowProperty } from "./marketListings.js";

// The function stops at 60 seconds (vercel.json); no page is waited for
// past this.
const BUDGET_MS = 48_000;

// Whether a page is this very home: same house number, street and unit.
function sameHome(pageAddress, address) {
  if (unitOf(pageAddress) !== unitOf(address)) return false;
  const a = addressParts(spellStateHighway(address));
  const b = addressParts(spellStateHighway(pageAddress));
  return (
    buildingKey(pageAddress) === buildingKey(address) ||
    (Boolean(a.number) && a.number === b.number && a.street === b.street)
  );
}

// { photo, streetView } from the home's Zillow page.
export function zillowPhoto(html, address) {
  const property = zillowProperty(html);
  const { streetAddress, city, state, zipcode } = property?.address || {};
  if (
    !streetAddress ||
    !sameHome(`${streetAddress}, ${city}, ${state} ${zipcode}`, address)
  ) {
    return {};
  }
  const first = photoUrl(
    (property.responsivePhotos || property.originalPhotos || [])[0],
  );
  const ogImage = ogImageFromHtml(html);
  return {
    // A home with no photos lists a map or Street View image instead.
    photo: listingPhotoUrl({ ogImage: first }) || listingPhotoUrl({ ogImage }),
    streetView:
      streetViewUrl({ ogImage }) ||
      property.streetViewTileImageUrlMediumAddress ||
      null,
  };
}

// { url, data } (data: a data URL), or null when there's no photo.
// `knownUrl` is a photo already found for it (Muse's), tried first; only
// the listing sites' own photo servers are ever downloaded from.
export async function fetchListingPhoto(
  address,
  knownUrl = null,
  env = process.env,
) {
  const download = async (url) => {
    const data = await fetchPhotoData(url);
    return data ? { url, data } : null;
  };
  const known = await download(listingPhotoUrl({ ogImage: knownUrl }));
  if (known) return known;

  const missing = missingScraperKey(env, "html");
  if (missing) {
    throw errorWithStatus(
      `Listing photos aren't set up yet: missing ${missing}.`,
      500,
    );
  }
  const deadline = Date.now() + BUDGET_MS;
  // The page's HTML; throws when it can't be had in time.
  const read = (url) => {
    let timer;
    return Promise.race([
      scrapeHtml(url, env).finally(() => clearTimeout(timer)),
      new Promise((_, reject) => {
        timer = setTimeout(
          () => reject(new Error("The page took too long to load.")),
          Math.max(0, deadline - Date.now()),
        );
      }),
    ]);
  };

  let failure = null;
  let zillow = {};
  try {
    zillow = zillowPhoto(await read(zillowAddressUrl(address)), address);
    const photo = await download(zillow.photo);
    if (photo) return photo;
  } catch (err) {
    failure = err;
  }
  if (env.SERPER_API_KEY) {
    try {
      const urls = pickListingUrls(
        await serperSearch(listingQueries(address), env.SERPER_API_KEY),
        address,
      );
      const pages = await Promise.allSettled(
        [urls.redfin, urls.realtor].filter(Boolean).map(read),
      );
      for (const page of pages) {
        const ogImage = ogImageFromHtml(page.value);
        const photo = await download(listingPhotoUrl({ ogImage }));
        if (photo) return photo;
      }
    } catch (err) {
      console.warn("listing photo: search unavailable:", err.message);
    }
  }
  const streetView = await download(zillow.streetView);
  // Not having looked isn't "no photo".
  if (!streetView && failure) throw failure;
  return streetView;
}
