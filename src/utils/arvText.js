// Takes sentences out of Muse's text.

// The text without the sentences (or parts after a ";") that match any of the
// patterns.
export const withoutSentences = (text, ...patterns) =>
  String(text || "")
    .split(/(?<=[.!?;])\s+/)
    .filter((sentence) => !patterns.some((p) => p.test(sentence)))
    .join(" ");

// A comps summary without what it says of the ARV, for when the property's
// ARV is another one.
export function withoutArv(text) {
  const rest = withoutSentences(text, /\bARV\b/i);
  return rest.charAt(0).toUpperCase() + rest.slice(1);
}
