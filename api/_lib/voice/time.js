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

// The UTC instant when the clock in `timeZone` reads the given wall time.
export function zonedTimeToUtc({ year, month, day, hour, minute }, timeZone) {
  const guess = Date.UTC(year, month - 1, day, hour, minute);
  // Offset of the zone at (about) that time, applied twice to settle DST.
  let utc = guess;
  for (let i = 0; i < 2; i++) {
    const p = zonedParts(new Date(utc), timeZone);
    const asIfUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
    utc = guess - (asIfUtc - utc);
  }
  return new Date(utc);
}

// "Thursday, December 3 at 2:00 PM" in `timeZone`.
export function spokenTime(date, timeZone) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  })
    .format(date)
    .replace(/, (\d{1,2}:\d{2})/, " at $1");
}

// ISO 8601 with the zone's offset ("2026-12-03T14:00:00-08:00").
export function isoInZone(date, timeZone) {
  const p = zonedParts(date, timeZone);
  const offsetMin = Math.round(
    (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) -
      Math.floor(date.getTime() / 60000) * 60000) /
      60000,
  );
  const sign = offsetMin >= 0 ? "+" : "-";
  const abs = Math.abs(offsetMin);
  const pad = (n) => String(n).padStart(2, "0");
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}:00${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}

// "2026-12-03" for `date` in `timeZone` — the CRM's followUpDate format.
export function dateInZone(date, timeZone) {
  return isoInZone(date, timeZone).slice(0, 10);
}
