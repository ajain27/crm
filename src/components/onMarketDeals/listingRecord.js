import { leadComps } from "../leads/comps/leadComps";
import { listingRecordId } from "../museAnalysis/museRecordIds";
import { HOME_TYPES, keywordLabel } from "./marketDeals";

const MAX_DESCRIPTION = 5000;

// An On Market listing as Analyze with AI sends it to Muse. Listings are
// kept in the browser, not in Firestore, so the request carries all Muse
// needs: the listing, its Zillow details and its comps, when loaded. Blanks
// are left out (Firestore refuses undefined).
export function listingRecord(l, details, savedComps) {
  const comps = savedComps?.result
    ? leadComps({ address: l.address, compsResult: savedComps.result })
    : null;
  const record = {
    id: listingRecordId(l.id),
    address: l.address,
    askingPrice: l.price,
    arv: savedComps?.arv,
    propertyType: HOME_TYPES[l.homeType] || l.propertyType,
    beds: l.beds,
    baths: l.baths,
    squareFootage: l.sqft,
    lotSqft: l.lotSqft,
    yearBuilt: details?.yearBuilt || l.yearBuilt,
    hoaMonthly: details?.hoa ?? l.hoa,
    daysOnMarket: l.daysOnMarket,
    listedOn: details?.datePosted,
    saleType: details?.saleType || l.saleType,
    zestimate: l.zestimate,
    rentZestimate: l.rentZestimate,
    taxAssessedValue: l.taxAssessedValue,
    mls: details?.mlsId || l.mls,
    matchedKeywords: (l.keywords || []).map(keywordLabel),
    description: details?.description?.slice(0, MAX_DESCRIPTION),
    facts: details?.facts,
    zillowUrl: l.zillowUrl,
    redfinUrl: l.redfinUrl,
    comps: comps && {
      arv: comps.arv,
      rent: comps.rent,
      sales: comps.comps,
    },
  };
  return JSON.parse(
    JSON.stringify(record, (key, value) =>
      value === null || value === "" ? undefined : value,
    ),
  );
}
