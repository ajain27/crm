import { correctWord, parseWords } from "./correctWord";
import { isWritingField } from "./fields";

// Corrects misspelled words as they're typed, in every notes box and text
// field of the app: one listener on the document, so new fields need no
// setup. A word is checked when the space (or Enter) after it is typed, and the
// last one when the field is left.
// Backspace straight after a correction puts back what was typed, and that
// word is then left alone on this browser.

const IGNORED_KEY = "autocorrectIgnored";

function loadIgnored() {
  try {
    const saved = JSON.parse(localStorage.getItem(IGNORED_KEY));
    return new Set(Array.isArray(saved) ? saved : []);
  } catch {
    return new Set();
  }
}

function saveIgnored(ignored) {
  try {
    localStorage.setItem(IGNORED_KEY, JSON.stringify([...ignored]));
  } catch {
    // Storage is full or blocked: ignored until the page is reloaded.
  }
}

// Sets the field's text so that React sees the change.
function setValue(field, value) {
  const prototype =
    field.tagName === "TEXTAREA"
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(prototype, "value").set.call(field, value);
  field.dispatchEvent(new Event("input", { bubbles: true }));
}

// Replaces part of the text the way typing does, so Ctrl/Cmd+Z can undo it.
function replaceText(field, start, end, text, caret) {
  field.setSelectionRange(start, end);
  if (!document.execCommand?.("insertText", false, text)) {
    const { value } = field;
    setValue(field, value.slice(0, start) + text + value.slice(end));
  }
  field.setSelectionRange(caret, caret);
}

// The word that ends where the just-typed space is, without the quotes,
// brackets and punctuation around it.
function wordBefore(value, spaceAt) {
  const run = value.slice(0, spaceAt).match(/\S+$/)?.[0];
  const parts = run?.match(/^(["'(]*)([A-Za-z]+)[)"',.;:!?]*$/);
  if (!parts) return null;
  const start = spaceAt - run.length + parts[1].length;
  return { word: parts[2], start, end: start + parts[2].length };
}

/** Starts correcting; returns a function that stops it. */
export function installAutocorrect({
  loadWords = () =>
    import("./words.txt?raw").then((module) => parseWords(module.default)),
} = {}) {
  const ignored = loadIgnored();
  let words = null;
  let loading = false;
  let applying = false;
  // The correction Backspace would take back.
  let last = null;
  // The field whose last word was typed here and isn't checked yet.
  let typedIn = null;

  function handleFocus({ target }) {
    last = null;
    typedIn = null;
    if (!isWritingField(target)) return;
    // The browser underlines what isn't corrected.
    target.spellcheck = true;
    if (words || loading) return;
    loading = true;
    loadWords()
      .then((loaded) => {
        words = loaded;
      })
      .catch(() => {
        // Common typos are still corrected; the next field tries again.
        loading = false;
      });
  }

  function handleInput(event) {
    if (applying) return;
    last = null;
    const { target: field } = event;
    typedIn = event.inputType === "insertText" ? field : null;
    if (event.isComposing) return;
    const typedSpace =
      event.inputType === "insertLineBreak" ||
      (event.inputType === "insertText" && event.data === " ");
    if (!typedSpace || !isWritingField(field)) return;

    const { value, selectionStart: caret } = field;
    const found = wordBefore(value, caret - 1);
    if (!found || ignored.has(found.word.toLowerCase())) return;
    const fixed = correctWord(found.word, words);
    if (!fixed) return;

    // After React has handled the space itself.
    queueMicrotask(() => {
      if (
        document.activeElement !== field ||
        field.value !== value ||
        field.selectionStart !== caret
      )
        return;
      const newCaret = caret + fixed.length - found.word.length;
      applying = true;
      try {
        replaceText(field, found.start, found.end, fixed, newCaret);
      } finally {
        applying = false;
      }
      last = {
        field,
        value: field.value,
        caret: newCaret,
        start: found.start,
        typed: found.word,
        fixed,
      };
    });
  }

  // Before the field's own blur handler, so that one saves the right text.
  function handleLeave({ target: field }) {
    // Only the window was left, perhaps in the middle of a word.
    if (document.activeElement === field) return;
    const typed = typedIn === field;
    typedIn = null;
    if (!typed || !isWritingField(field)) return;
    const { value } = field;
    // Only at the end of the text: elsewhere the word may be half edited.
    if (field.selectionStart !== value.length) return;
    const found = wordBefore(value, value.length);
    if (!found || ignored.has(found.word.toLowerCase())) return;
    const fixed = correctWord(found.word, words);
    if (!fixed) return;
    applying = true;
    try {
      setValue(
        field,
        value.slice(0, found.start) + fixed + value.slice(found.end),
      );
    } finally {
      applying = false;
    }
  }

  function handleKeyDown(event) {
    if (event.key !== "Backspace" || !last) return;
    const { field, value, caret, start, typed, fixed } = last;
    last = null;
    if (
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.target !== field ||
      field.value !== value ||
      field.selectionStart !== caret ||
      field.selectionEnd !== caret
    )
      return;
    event.preventDefault();
    ignored.add(typed.toLowerCase());
    saveIgnored(ignored);
    applying = true;
    try {
      replaceText(
        field,
        start,
        start + fixed.length,
        typed,
        caret + typed.length - fixed.length,
      );
    } finally {
      applying = false;
    }
  }

  document.addEventListener("focusin", handleFocus);
  document.addEventListener("input", handleInput);
  document.addEventListener("focusout", handleLeave, true);
  document.addEventListener("keydown", handleKeyDown, true);
  return () => {
    document.removeEventListener("focusin", handleFocus);
    document.removeEventListener("input", handleInput);
    document.removeEventListener("focusout", handleLeave, true);
    document.removeEventListener("keydown", handleKeyDown, true);
  };
}
