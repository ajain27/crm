import { useEffect, useMemo, useState } from "react";
import { loadCountyFinder } from "../utils/countyLookup";

// The listings with the `county` their coordinates are in ("" when it can't
// be told). `ready` is false until the county map has loaded.
export function useListingCounties(listings) {
  const [countyAt, setCountyAt] = useState(null);
  const needed = listings.length > 0;

  useEffect(() => {
    if (!needed) return undefined;
    let active = true;
    loadCountyFinder()
      .then((find) => active && setCountyAt(() => find))
      .catch((err) => console.error("Couldn't load the county map", err));
    return () => {
      active = false;
    };
  }, [needed]);

  const withCounties = useMemo(
    () =>
      countyAt
        ? listings.map((l) => ({ ...l, county: countyAt(l.lat, l.lng) }))
        : listings,
    [listings, countyAt],
  );
  return { listings: withCounties, ready: Boolean(countyAt) };
}
