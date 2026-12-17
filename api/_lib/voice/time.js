// Time-zone helpers built on Intl, so no date library is needed in the
// serverless functions.

const STATE_TZ = {
  WA: "America/Los_Angeles",
  OR: "America/Los_Angeles",
  CA: "America/Los_Angeles",
  NV: "America/Los_Angeles",
  AZ: "America/Phoenix",
  ID: "America/Boise",
  MT: "America/Denver",
  WY: "America/Denver",
  UT: "America/Denver",
  CO: "America/Denver",
  NM: "America/Denver",
  TX: "America/Chicago",
  OK: "America/Chicago",
  KS: "America/Chicago",
  NE: "America/Chicago",
  SD: "America/Chicago",
  ND: "America/Chicago",
  MN: "America/Chicago",
  IA: "America/Chicago",
  MO: "America/Chicago",
  AR: "America/Chicago",
  LA: "America/Chicago",
  WI: "America/Chicago",
  IL: "America/Chicago",
  MS: "America/Chicago",
  AL: "America/Chicago",
  TN: "America/Chicago",
  AK: "America/Anchorage",
  HI: "Pacific/Honolulu",
};

// The seller's time zone from the state in their address ("…, Everett, WA
// 98201"); Eastern for other states, the business zone when there's no state.
export function timezoneForAddress(address, fallback) {
  const match = String(address || "")
    .toUpperCase()
    .match(/(?:,|\s)\s*([A-Z]{2})(?:\s+\d{5}(?:-\d{4})?)?\s*(?:,\s*USA?)?\s*$/);
  if (!match) return fallback;
  return STATE_TZ[match[1]] || "America/New_York";
}

// { year, month, day, hour, minute, weekday (0 = Sunday) } of `date` as a
// wall clock in `timeZone`.
export function zonedParts(date, timeZone) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      weekday: "short",
    })
      .formatToParts(date)
      .map((p) => [p.type, p.value]),
  );
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    weekday: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(
      parts.weekday,
    ),
  };
}
