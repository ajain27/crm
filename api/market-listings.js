// POST { city, state, keyword } → Zillow homes for sale in the city (no
// city: the whole state) whose description has the keyword; { city, state, redfin: true } → Redfin's
// homes for sale there; { detailsUrl } → one home's full details from its
// Zillow page (description, photos, agent and broker contacts), or the same
// for a home imported from Redfin ({ redfinUrl, detailsAddress }): its Redfin
// page, then Zillow by address. With { detailsUrl, redfinUrl }, Redfin is
// read when Zillow names nobody to call. The page
// combines them. The steps live in api/_lib/marketListings.js.
//
// Also { historyAddress } → a property's sale, listing and tax history (the
// lead windows' Price / Property History; api/_lib/propertyHistory.js), and
// { photoAddress, photoUrl? } → { photo: { url, data } | null }, its main
// listing photo (api/_lib/listingPhoto.js). They
// share this function because Vercel's Hobby plan allows 12 functions.

import { fetchMarketListings } from "./_lib/marketListings.js";
import { fetchListingPhoto } from "./_lib/listingPhoto.js";
import { fetchPropertyHistory } from "./_lib/propertyHistory.js";
import { handlePublicRecordsRequest } from "./_lib/publicRecords/handler.js";
import { API_TEXT } from "../src/constants/strings.js";

export default async function handler(req, res) {
  // Public Records shares this function via vercel.json rewrite to stay
  // within Vercel Hobby's 12-serverless-function cap.
  if (
    /public-records/i.test(req.url || "") ||
    req.body?.publicRecordsAction !== undefined
  ) {
    return handlePublicRecordsRequest(req, res);
  }

  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") {
    return res.status(405).json({ error: API_TEXT.methodNotAllowed });
  }

  if (req.body?.historyAddress !== undefined) {
    const address = String(req.body.historyAddress || "").trim();
    if (address.length < 8 || address.length > 200) {
      return res
        .status(400)
        .json({ error: API_TEXT.enterThePropertysFullAddress });
    }
    try {
      return res.status(200).json(await fetchPropertyHistory(address));
    } catch (err) {
      console.error("property-history error:", err);
      return res.status(err.status || 502).json({
        error: err.message || API_TEXT.loadingThePropertyHistoryFailed,
      });
    }
  }

  if (req.body?.photoAddress !== undefined) {
    const address = String(req.body.photoAddress || "").trim();
    if (address.length < 8 || address.length > 200) {
      return res
        .status(400)
        .json({ error: API_TEXT.enterThePropertysFullAddress });
    }
    try {
      const known = req.body.photoUrl;
      return res.status(200).json({
        photo: await fetchListingPhoto(
          address,
          typeof known === "string" ? known : null,
        ),
      });
    } catch (err) {
      console.error("listing-photo error:", err);
      return res.status(err.status || 502).json({
        error: err.message || API_TEXT.loadingTheListingPhotoFailed,
      });
    }
  }

  const city = String(req.body?.city || "").trim();
  const state = String(req.body?.state || "").trim();
  const keyword = String(req.body?.keyword || "").trim();
  const redfin = req.body?.redfin === true;
  const detailsUrl = String(req.body?.detailsUrl || "").trim();
  const detailsAddress = String(req.body?.detailsAddress || "").trim();
  if (detailsAddress && !/^.{8,200}$/.test(detailsAddress)) {
    return res
      .status(400)
      .json({ error: API_TEXT.enterThePropertysFullAddress });
  }
  const redfinUrl = String(req.body?.redfinUrl || "").trim();
  if (detailsUrl || detailsAddress || redfinUrl) {
    try {
      return res
        .status(200)
        .json(
          await fetchMarketListings({ detailsUrl, detailsAddress, redfinUrl }),
        );
    } catch (err) {
      console.error("market-listings details error:", err);
      return res.status(err.status || 502).json({
        error: err.message || API_TEXT.loadingTheHomesDetailsFailed,
        ...(err.retryAfter ? { retryAfter: err.retryAfter } : {}),
      });
    }
  }
  // No city searches the whole state (Zillow only: Redfin's data covers a
  // small area, so it needs a city).
  if (
    !/^[A-Za-z]{2}$/.test(state) ||
    (redfin && !city) ||
    (!redfin && !keyword)
  ) {
    return res.status(400).json({ error: API_TEXT.chooseACityOrStateAnd });
  }

  try {
    return res
      .status(200)
      .json(await fetchMarketListings({ city, state, keyword, redfin }));
  } catch (err) {
    console.error("market-listings error:", err);
    return res.status(err.status || 502).json({
      error: err.message || API_TEXT.loadingListingsFailed,
      ...(err.retryAfter ? { retryAfter: err.retryAfter } : {}),
    });
  }
}
