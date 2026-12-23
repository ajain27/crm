import { LIKELY_WORDS, TRADE_WORDS, TYPOS } from "./typos";

// Finds the word meant by a misspelled one. It only answers when one
// everyday word is clearly the likeliest: a wrong correction in a note is
// worse than a typo left alone (the browser still underlines those).

const MIN_LENGTH = 4;
// How much likelier the best word must be than the next one.
const CLEAR_LEAD = 6;
// The least common word worth correcting to. Short words are close to many
// others, so they need a much commoner one.
const minScore = (word) => (word.length <= MIN_LENGTH ? 500 : 40);
const LIKELY_BOOST = 15;
const likelyWords = new Set(LIKELY_WORDS);

const ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];
const VOWELS = "aeiou";

function areNeighbours(a, b) {
  const place = (c) => {
    const row = ROWS.findIndex((r) => r.includes(c));
    return [row, ROWS[row].indexOf(c) + row * 0.5];
  };
  const [rowA, colA] = place(a);
  const [rowB, colB] = place(b);
  return Math.abs(rowA - rowB) <= 1 && Math.abs(colA - colB) <= 1;
}

/** Reads words.txt: common words with how often they're used, then others. */
export function parseWords(text) {
  const [common, others] = text.trim().split(/\r?\n\r?\n/);
  const counts = new Map(
    common.split(/\r?\n/).map((line) => {
      const [word, count] = line.split(" ");
      return [word, Number(count)];
    }),
  );
  const known = new Set((others || "").split(/\r?\n/));
  TRADE_WORDS.forEach((word) => known.add(word));
  return { counts, known };
}

function likeliest(word, counts) {
  const scores = new Map();
  const consider = (candidate, weight) => {
    const count = counts.get(candidate);
    if (!count) return;
    const boost = likelyWords.has(candidate) ? LIKELY_BOOST : 1;
    const score = count * weight * boost;
    if (score > (scores.get(candidate) || 0)) scores.set(candidate, score);
  };
  const letters = "abcdefghijklmnopqrstuvwxyz";

  for (let i = 0; i <= word.length; i += 1) {
    const before = word.slice(0, i);
    const after = word.slice(i);
    // The first letter is rarely the wrong one.
    const start = i === 0 ? 0.05 : 1;
    // Two letters swapped: the usual slip when typing fast.
    if (after.length > 1)
      consider(before + after[1] + after[0] + after.slice(2), 4);
    // A letter too many, most often a doubled one.
    if (after) {
      const doubled = after[0] === word[i - 1];
      consider(before + after.slice(1), (doubled ? 3 : 0.4) * start);
    }
    for (const letter of letters) {
      // A letter missing, most often one of a pair.
      const pair = letter === word[i - 1] || letter === word[i];
      consider(before + letter + after, (pair ? 3 : 1.5) * start);
      // A wrong letter: the key next to it, or a vowel for a vowel.
      if (after && letter !== after[0]) {
        const vowels = VOWELS.includes(letter) && VOWELS.includes(after[0]);
        if (vowels || areNeighbours(letter, after[0]))
          consider(
            before + letter + after.slice(1),
            (vowels ? 1 : 0.7) * start,
          );
      }
    }
  }

  const [best, next] = [...scores].sort((a, b) => b[1] - a[1]);
  if (!best || best[1] < minScore(word)) return null;
  if (next && best[1] < next[1] * CLEAR_LEAD) return null;
  return best[0];
}

/** The correct spelling of `word`, or null to leave it as typed. */
export function correctWord(word, words) {
  if (!/^[A-Za-z]+$/.test(word)) return null;
  const lower = word.toLowerCase();
  const capitalized = word[0] !== lower[0];
  // ARV, MLS, TX: capitals are typed on purpose.
  if (word.length > 1 && word.slice(1) !== lower.slice(1)) return null;

  if (Object.hasOwn(TYPOS, lower)) {
    const fixed = TYPOS[lower];
    if (fixed === word) return null;
    return capitalized ? fixed[0].toUpperCase() + fixed.slice(1) : fixed;
  }
  // A capitalized word that isn't known is most likely a name.
  if (capitalized || !words || word.length < MIN_LENGTH) return null;
  if (words.counts.has(word) || words.known.has(word)) return null;
  return likeliest(word, words.counts);
}
