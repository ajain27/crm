// Reading and comparing street addresses, which the sites write in
// different ways: "2212 TX-361 unit 112" is "2212 State Highway 361 #112"
// on Redfin.

import { stateFromAddress } from "./arv.js";

const UNIT = /(?:\b(?:unit|apt|apartment|suite|ste)\b\.?\s*#?|#)\s*([\w-]+)/i;

// "… Unit 112", "… Apt 4B", "… #12" → "112", "4b", "12"; else null.
export function unitOf(address) {
  return (
    String(address || "")
      .match(UNIT)?.[1]
      .toLowerCase() ?? null
  );
}

// "2212 TX-361 …" → "2212 State Highway 361 …", as listing sites have it;
// only when the letters are the address's own state.
export function spellStateHighway(address) {
  const text = String(address || "");
  const state = stateFromAddress(text);
  if (!state) return text;
  return text.replace(
    new RegExp(`^(\\s*\\d+\\w?\\s+)${state}[- ]?(\\d+)\\b`, "i"),
    "$1State Highway $2",
  );
}

const WORDS = {
  street: "st",
  avenue: "ave",
  road: "rd",
  drive: "dr",
  lane: "ln",
  court: "ct",
  circle: "cir",
  boulevard: "blvd",
  place: "pl",
  terrace: "ter",
  parkway: "pkwy",
  trail: "trl",
  beach: "bch",
  north: "n",
  south: "s",
  east: "e",
  west: "w",
};

// The address's own Zillow page, which Zillow opens from the address alone
// (no search needed).
export function zillowAddressUrl(address) {
  const slug = spellStateHighway(address)
    .replace(/,?\s*USA$/i, "")
    .replace(UNIT, " UNIT $1 ")
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `https://www.zillow.com/homes/${slug}_rb/`;
}

// The building or complex an address is in: its number and street, without
// the unit, spelled one way. Null without a house number.
export function buildingKey(address) {
  const street = spellStateHighway(address)
    .split(",")[0]
    .replace(new RegExp(`${UNIT.source}.*$`, "i"), " ")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\b(?:state )?(?:highway|hwy|route|rte|rt|sh) (?=\d)/g, "hwy ")
    .trim()
    .split(" ")
    .map((w) => WORDS[w] || w)
    .join(" ");
  return /^\d+\w? \S/.test(street) ? street : null;
}
