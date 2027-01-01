import { createEmptyDealForm } from "../crm/components/crmConfig";
import { formatCompsNote } from "../crm/components/data/comps/compsNote";
import { listingNotesForDeal } from "./listingCalls";
import { HOME_TYPES, keywordLabel, listingArv, money } from "./marketDeals";
import { ON_MARKET_DEALS_TEXT } from "../../constants/strings.js";

// The property types a deal's window offers; the others count as houses,
// with the listing's own type in the notes.
const DEAL_TYPES = { MULTI_FAMILY: "Multi Family", LOT: "Land" };

// "Listing agent: Donna Eller, 248-765-9901, donna@kw.com"
const contactLine = (c) =>
  `${c.role || "Contact"}: ${[c.name, c.phone, c.email].filter(Boolean).join(", ")}`;

// The Dashboard deal for an On Market listing: its facts, the listing agent,
// the ARV chosen with Use ARV (else the AI analysis's, `aiArv`), and its saved comps (`savedComps`, see
// listingCompsStore). Its notes start with what the user wrote on the
// listing (`savedNotes`, see listingNotesStore), then the rest of what the
// listing says.
export function buildDealFromListing(
  l,
  { details, savedComps, savedNotes, aiArv, userId },
) {
  const arv = listingArv(savedComps, aiArv);
  const contacts = details?.contacts || [];
  const agent =
    contacts.find((c) => /agent/i.test(c.role || "") && c.phone) ||
    contacts.find((c) => c.phone) ||
    contacts[0];
  const type = HOME_TYPES[l.homeType] || l.propertyType;
  const yearBuilt = details?.yearBuilt || l.yearBuilt;
  const hoa = details?.hoa ?? l.hoa;
  const mls = details?.mlsId || l.mls;
  const facts = [
    type,
    l.beds != null && `${l.beds} bd`,
    l.baths != null && `${l.baths} ba`,
    yearBuilt && `built ${yearBuilt}`,
    hoa > 0 && `HOA ${money(hoa)}/mo`,
    l.zestimate > 0 && `Zestimate ${money(l.zestimate)}`,
    l.daysOnMarket != null && `${l.daysOnMarket} days on market`,
    mls && `MLS# ${mls}`,
  ].filter(Boolean);
  const result = savedComps?.result;
  const notes = [
    listingNotesForDeal(savedNotes),
    [
      ON_MARKET_DEALS_TEXT.fromOnMarketDeals(facts.join(" · ")),
      l.keywords?.length &&
        ON_MARKET_DEALS_TEXT.matchedKeywords2(
          l.keywords.map(keywordLabel).join(", "),
        ),
      ...contacts.map(contactLine),
    ]
      .filter(Boolean)
      .join("\n"),
    details?.description?.trim(),
    result && formatCompsNote(result, new Date(result.runAt || Date.now())),
  ];
  return {
    ...createEmptyDealForm(),
    id: crypto.randomUUID(),
    userId,
    address: l.street || String(l.address || "").split(",")[0],
    city: l.city || "",
    state: l.state || "",
    zipCode: l.zip || "",
    propertyType: DEAL_TYPES[l.homeType] || "Single Family",
    onMarket: "Yes",
    listedPrice: l.price || "",
    askingPrice: l.price ? String(l.price) : "",
    listingUrl: l.zillowUrl || l.redfinUrl || "",
    agentName: agent?.name || "",
    agentPhone: agent?.phone || "",
    squareFootage: l.sqft || "",
    lotSize: l.lotSqft ? String(l.lotSqft) : "",
    arv: arv > 0 ? Math.round(arv) : "",
    source: "On Market Deals",
    // Its AI analysis is kept under the listing: see museRecordIds.
    followUpDate: savedNotes?.followUpDate || "",
    listingId: String(l.id),
    ...(result ? { compsResult: result } : {}),
    notes: notes.filter(Boolean).join("\n\n"),
  };
}
