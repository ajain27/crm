// Builds src/utils/autocorrect/words.txt, the word list behind spelling
// correction while typing. Only needed again to change the list:
//
//   mkdir /tmp/words && cd /tmp/words && npm init -y
//   npm i --ignore-scripts nspell dictionary-en subtlex-word-frequencies
//   node <repo>/scripts/build-autocorrect-words.mjs /tmp/words
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const folder = path.resolve(process.argv[2] || ".");
const require = createRequire(path.join(folder, "package.json"));
const nspell = require("nspell");
const modules = path.join(folder, "node_modules");
const read = (file) => readFileSync(path.join(modules, file), "utf8");

const speller = nspell(
  read("dictionary-en/index.aff"),
  read("dictionary-en/index.dic"),
);
const frequencies = JSON.parse(read("subtlex-word-frequencies/index.json"));

// A word can be a correction when it's a real, everyday, lowercase word.
const MIN_COUNT = 20;
const plain = /^[a-z]{3,}$/;
const dictionary = new Set(Object.keys(speller.data));
const common = frequencies.filter(
  ({ word, count }) =>
    count >= MIN_COUNT && plain.test(word) && dictionary.has(word),
);
const commonWords = new Set(common.map(({ word }) => word));

// Everything else that is a word or a name: never corrected.
const known = new Set();
for (const word of dictionary) {
  const lower = word.toLowerCase();
  if (plain.test(lower) && !commonWords.has(lower)) known.add(lower);
}
for (const { word, count } of frequencies) {
  const lower = word.toLowerCase();
  if (count >= MIN_COUNT && plain.test(lower) && !commonWords.has(lower))
    known.add(lower);
}

const target = new URL("../src/utils/autocorrect/words.txt", import.meta.url);
writeFileSync(
  target,
  [
    common.map(({ word, count }) => `${word} ${count}`).join("\n"),
    [...known].sort().join("\n"),
  ].join("\n\n") + "\n",
);
console.log(`${common.length} common words, ${known.size} other known words`);
