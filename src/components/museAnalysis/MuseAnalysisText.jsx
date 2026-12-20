// Muse's analysis is plain text: ALL-CAPS heading lines ("NUMBERS",
// "RISKS / UNVERIFIED"), "- " bullets, "1. " numbered points and
// paragraphs. Laid out here as headed sections with real lists; the
// label before a colon ("Asking:", "ARV:") is bold. Markdown-style
// "## Heading" and "**bold**" work too. Built from React elements, never
// as HTML, so nothing Muse writes can run in the page.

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

function headingText(line) {
  return line
    .trim()
    .replace(/^#{1,6}\s+/, "")
    .replace(/:$/, "");
}

// Splits the text into blocks: { type: "heading" | "ul" | "ol" | "p" }.
export function parseMuseText(text) {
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

// **bold** spans, and (in list items) a short leading "Label:" in bold.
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

export default function MuseAnalysisText({ text }) {
  const blocks = parseMuseText(text);
  return (
    <div className="muse-text">
      {blocks.map((block, i) => {
        if (block.type === "heading")
          return (
            <h4 key={i} className="muse-text-heading">
              {block.text}
            </h4>
          );
        if (block.type === "p")
          return (
            <p key={i} className="muse-text-p">
              <Inline text={block.text} />
            </p>
          );
        const List = block.type === "ol" ? "ol" : "ul";
        return (
          <List key={i} className="muse-text-list">
            {block.items.map((item, j) => (
              <li key={j}>
                <Inline text={item} labels />
              </li>
            ))}
          </List>
        );
      })}
    </div>
  );
}
