import { expect, it } from "vitest";
import { loadCountyFinder } from "./countyLookup";

it("finds the county a point is in", async () => {
  const countyAt = await loadCountyFinder();
  expect(countyAt(42.3314, -83.0458)).toBe("Wayne"); // Detroit
  expect(countyAt(42.6389, -83.291)).toBe("Oakland"); // Pontiac
  expect(countyAt(40.65, -73.95)).toBe("Kings"); // Brooklyn
  expect(countyAt(37.54, -77.436)).toBe("Richmond"); // a city of its own
  expect(countyAt(0, 0)).toBe("");
  expect(countyAt(null, null)).toBe("");
});
