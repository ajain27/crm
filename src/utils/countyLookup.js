// The US county a point is in, from the Census county map in `us-atlas`.
// The map is a separate download (about 250 KB), loaded the first time it's
// needed. Its lines are simplified, so a home near a county line can come out
// on the wrong side: checked against the Census's detailed map, 99.7% of
// points around Detroit are right and 97-99% around Atlanta and New York.

const polygonsOf = ({ type, coordinates }) =>
  type === "Polygon" ? [coordinates] : coordinates;

function boundsOf(polygons) {
  let [west, south, east, north] = [Infinity, Infinity, -Infinity, -Infinity];
  polygons.forEach(([outline]) =>
    outline.forEach(([lng, lat]) => {
      west = Math.min(west, lng);
      east = Math.max(east, lng);
      south = Math.min(south, lat);
      north = Math.max(north, lat);
    }),
  );
  return { west, south, east, north };
}

// Whether a line going east from the point crosses the ring an odd number
// of times.
function insideRing(lng, lat, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[j];
    if (
      y1 > lat !== y2 > lat &&
      lng < ((x2 - x1) * (lat - y1)) / (y2 - y1) + x1
    )
      inside = !inside;
  }
  return inside;
}

// Inside the outline and not in one of its holes.
const insidePolygon = (lng, lat, [outline, ...holes]) =>
  insideRing(lng, lat, outline) &&
  !holes.some((hole) => insideRing(lng, lat, hole));

async function buildFinder() {
  const [{ feature }, { default: atlas }] = await Promise.all([
    import("topojson-client"),
    import("us-atlas/counties-10m.json"),
  ]);
  const counties = feature(atlas, atlas.objects.counties).features.map(
    ({ geometry, properties }) => {
      const polygons = polygonsOf(geometry);
      return { name: properties.name, polygons, bounds: boundsOf(polygons) };
    },
  );
  return (lat, lng) => {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return "";
    const county = counties.find(
      ({ bounds, polygons }) =>
        lng >= bounds.west &&
        lng <= bounds.east &&
        lat >= bounds.south &&
        lat <= bounds.north &&
        polygons.some((polygon) => insidePolygon(lng, lat, polygon)),
    );
    return county?.name || "";
  };
}

let finder = null;

// Resolves to (lat, lng) => "Wayne", or "" when the point is in no county.
export function loadCountyFinder() {
  finder ||= buildFinder().catch((err) => {
    finder = null; // Try again next time.
    throw err;
  });
  return finder;
}
