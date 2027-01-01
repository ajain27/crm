import CompRows from "../elements/CompRows";
import CopyCompsButton from "../elements/CopyCompsButton";
import { compsCopyText, compsInText } from "./museComps";

// Muse's analysis is plain text: ALL-CAPS heading lines ("NUMBERS",
// "RISKS / UNVERIFIED"), "- " bullets, "1. " numbered points and
// paragraphs. Laid out here as headed sections with real lists; the
// label before a colon ("Asking:", "ARV:") is bold. Markdown-style
// "## Heading" and "**bold**" work too. Muse also writes whole sections
// as one long paragraph; those are broken up: a leading "SELLER PITCH
// (note)" becomes a heading, inline "A) … B) … C) …" options a list, one
// per line, and a sentence opening with a label ("Opening:",
// "Objections:") a paragraph of its own, label in bold. Comps run together in
// a sentence are listed one per row (see museComps.js). Built from React
// elements, never as HTML, so nothing Muse writes can run in the page.

// "CASH ASSIGNMENT (best): Contract $18K-$22K, …", numbered or lettered.
export const BEST_OPTION =
  /^(?:[A-Z]\)\s*)?([^:(]{3,60}?)\s*\(best\)\s*:\s*(.*)$/is;

const BULLET = /^\s*[-•*]\s+/;
const NUMBERED = /^\s*(\d+)[.)]\s+/;

function isHeading(line) {
  const text = line.trim();
  if (/^#{1,6}\s+/.test(text)) return true;
  // A short line with letters, none of them lowercase: NEXT STEP, BUYER FIT.
  return (
    text.length > 2 &&
    text.length <= 60 &&
    /[A-Z]/.test(text) &&
    !/[a-z]/.test(text) &&
    !BULLET.test(text) &&
    !NUMBERED.test(text)
  );
}

// A line that is only a heading in capitals and a "(note)": "WHAT IT IS
// (public check 12/23/2026)".
const NOTED_HEADING = /^([A-Z][^a-z()]{2,59}?)\s*\(([^()]+)\):?$/;

function headingText(line) {
  return line
    .trim()
    .replace(/^#{1,6}\s+/, "")
    .replace(/:$/, "");
}

// A paragraph opening with a heading in capitals: "SELLER PITCH (Hawa +
// stepdaughter) Angle: …". Two or more words, then an optional
// "(note)", then a capitalized word.
const LEAD_HEADING =
  /^((?:[A-Z][A-Z0-9&/'-]*\s+)+[A-Z][A-Z0-9&/'-]+)\s*(\([^)]*\))?\s+(?=[A-Z"'])/;

// "A) …" options run together in one paragraph: where each starts, when
// they go A, B, C… in order (two at least).
function letteredStarts(text) {
  const starts = [];
  const re = /(^|\s)([A-Z])\)\s/g;
  let m;
  while ((m = re.exec(text))) {
    const expected = String.fromCharCode(65 + starts.length);
    if (m[2] === expected) starts.push(m.index + m[1].length);
  }
  return starts.length >= 2 ? starts : [];
}

function cut(text, starts) {
  return starts.map((s, i) => text.slice(s, starts[i + 1]).trim());
}

// A paragraph split where a sentence opens with a short label and a
// colon: ". Objections: …", ". Send to: …".
const LABELLED_SENTENCE =
  /(?<=[.!?"”])\s+(?=[A-Z][A-Za-z'-]*(?: [a-z][A-Za-z'-]*){0,2}: )/;

// Breaks up one paragraph block (see the comment at the top).
function expandParagraph(text) {
  const out = [];
  let rest = text;
  const head = rest.match(LEAD_HEADING);
  if (head && /[a-z]/.test(rest.slice(head[0].length))) {
    out.push({
      type: "heading",
      text: head[1],
      note: head[2] ? head[2].slice(1, -1) : "",
    });
    rest = rest.slice(head[0].length);
  }
  const starts = letteredStarts(rest);
  const intro = starts.length ? rest.slice(0, starts[0]).trim() : rest;
  for (const part of intro ? intro.split(LABELLED_SENTENCE) : []) {
    out.push({ type: "p", text: part.trim(), labels: true });
  }
  if (starts.length) {
    out.push({ type: "letters", items: cut(rest, starts) });
  }
  return out;
}

// Splits the text into blocks: { type: "heading" | "ul" | "ol" |
// "letters" | "p" }.
export function parseMuseText(text) {
  return splitLines(text).flatMap((block) =>
    block.type === "p" ? expandParagraph(block.text) : [block],
  );
}

function splitLines(text) {
  const blocks = [];
  let list = null;
  let para = null;
  const close = () => {
    list = null;
    para = null;
  };
  for (const raw of String(text || "").split(/\r?\n/)) {
    const line = raw.trimEnd();
    if (!line.trim()) {
      close();
      continue;
    }
    if (isHeading(line)) {
      close();
      blocks.push({ type: "heading", text: headingText(line) });
      continue;
    }
    const noted = line.trim().match(NOTED_HEADING);
    if (noted) {
      close();
      blocks.push({ type: "heading", text: noted[1], note: noted[2] });
      continue;
    }
    const bullet = BULLET.test(line);
    const numbered = NUMBERED.test(line);
    if (bullet || numbered) {
      const type = bullet ? "ul" : "ol";
      if (!list || list.type !== type) {
        para = null;
        list = { type, items: [] };
        blocks.push(list);
      }
      list.items.push(line.replace(bullet ? BULLET : NUMBERED, ""));
      continue;
    }
    // A line under a list item that isn't a new item continues it.
    if (list) {
      list.items[list.items.length - 1] += ` ${line.trim()}`;
      continue;
    }
    if (para) para.text += ` ${line.trim()}`;
    else {
      para = { type: "p", text: line.trim() };
      blocks.push(para);
    }
  }
  return blocks;
}

// **bold** spans, and (`labels`) a short leading "Label:" in bold.
function Inline({ text, labels = false }) {
  const label = labels ? text.match(/^([A-Za-z][^:]{0,40}):\s+(.*)$/s) : null;
  const body = label ? label[2] : text;
  const parts = body.split(/(\*\*[^*]+\*\*)/g).filter(Boolean);
  return (
    <>
      {label && <strong>{label[1]}: </strong>}
      {parts.map((part, i) =>
        /^\*\*[^*]+\*\*$/.test(part) ? (
          <strong key={i}>{part.slice(2, -2)}</strong>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  );
}

// A list item's or paragraph's text, with any comps in it as rows.
function Body({ text, labels }) {
  const found = compsInText(text);
  if (!found) return <Inline text={text} labels={labels} />;
  return (
    <>
      {found.intro && <Inline text={found.intro} labels={labels} />}
      <CompRows comps={found.comps} />
      {found.rest && <Inline text={found.rest} labels={labels} />}
    </>
  );
}

// The comps in a block: what compsInText gives for each of its texts.
const compsInBlock = (block) =>
  block.type === "heading"
    ? []
    : (block.items || [block.text]).map(compsInText).filter(Boolean);

// `address`: the property's, which heads the comps when they're copied.
export default function MuseAnalysisText({ text, address }) {
  const blocks = parseMuseText(text);
  const found = blocks.map(compsInBlock);
  // Copy comps goes on the heading over the first ones, else just above them.
  const first = found.findIndex((list) => list.length > 0);
  const heading = blocks.findLastIndex(
    (block, i) => i < first && block.type === "heading",
  );
  const copyButton = first >= 0 && (
    <CopyCompsButton getText={() => compsCopyText(found.flat(), address)} />
  );
  return (
    <div className="muse-text">
      {heading < 0 && copyButton}
      {blocks.map((block, i) => {
        if (block.type === "heading")
          return i === heading ? (
            <div key={i} className="muse-text-heading muse-text-heading--tools">
              <h4>
                {block.text}
                {block.note && (
                  <span className="muse-text-heading-note"> {block.note}</span>
                )}
              </h4>
              {copyButton}
            </div>
          ) : (
            <h4 key={i} className="muse-text-heading">
              {block.text}
              {block.note && (
                <span className="muse-text-heading-note"> {block.note}</span>
              )}
            </h4>
          );
        if (block.type === "p")
          return (
            // Not a <p>: comps in it are blocks.
            <div key={i} className="muse-text-p">
              <Body text={block.text} labels={block.labels} />
            </div>
          );
        const List = block.type === "ol" ? "ol" : "ul";
        const letters = block.type === "letters";
        return (
          <List
            key={i}
            className={`muse-text-list${letters ? " muse-text-list--options" : ""}`}
          >
            {block.items.map((item, j) => (
              <li
                key={j}
                className={
                  BEST_OPTION.test(item)
                    ? "muse-text-best"
                    : block.type === "ul" && compsInText(item)?.intro === ""
                      ? "muse-text-comp"
                      : undefined
                }
              >
                <Body text={item} labels />
              </li>
            ))}
          </List>
        );
      })}
    </div>
  );
}
