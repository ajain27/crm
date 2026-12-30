// A short fingerprint of a lead or deal as Muse would see it, saved with
// each Analyze with AI request: when the latest analysis has the record's
// current fingerprint, nothing changed since (the button's tooltip says so).
//
// Fields that change without anyone editing the record don't count:
// the follow-up email automation's progress, the id, and the ARV (with the MAO
// worked out from it), which each finished analysis sets.
const IGNORED = new Set(["id", "emailSequence", "arv", "mao"]);

function stable(value) {
  if (Array.isArray(value)) return `[${value.map(stable).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value)
      .filter((k) => value[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stable(value[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value ?? null);
}

// FNV-1a, 32 bits, as hex: enough to tell edits apart, not a secret.
function hash(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

export function museFingerprint(record) {
  if (!record) return "";
  const fields = Object.fromEntries(
    Object.entries(record).filter(
      ([key, value]) =>
        !IGNORED.has(key) &&
        value !== "" &&
        value !== null &&
        value !== undefined,
    ),
  );
  return hash(stable(fields));
}

// Whether the latest finished analysis is of the record as it is now.
export function analysisIsCurrent(lastDone, record) {
  return Boolean(
    lastDone?.fingerprint && lastDone.fingerprint === museFingerprint(record),
  );
}
