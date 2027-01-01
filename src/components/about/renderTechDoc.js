// Turns docs/TECHNICAL_DOCUMENTATION.md into HTML for the About window:
// markdown through marked, then each ```mermaid block drawn as an SVG
// diagram. The document ships with the build, so the About window (and the
// PDF made from it) always shows the version that's deployed.
//
// Loaded only when About opens (marked and mermaid are large).
import { marked } from "marked";
import techDocMarkdown from "../../../docs/TECHNICAL_DOCUMENTATION.md?raw";
import { ABOUT_TEXT } from "../../constants/strings.js";

export { techDocMarkdown };

// "5.4 Power dialer" → "54-power-dialer", the way GitHub makes heading
// anchors, so links like (#keeping-this-document-current) work here too.
export function headingSlug(text) {
  return String(text || "")
    .trim()
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-");
}

// The "**Last updated:** 2026-12-18" line at the top of the document.
export function lastUpdatedOf(markdown = techDocMarkdown) {
  const match = String(markdown).match(/\*\*Last updated:\*\*\s*([^\s·*]+)/);
  return match ? match[1] : "";
}

let mermaidReady = null;
function loadMermaid() {
  if (!mermaidReady) {
    mermaidReady = import("mermaid").then(({ default: mermaid }) => {
      mermaid.initialize({
        startOnLoad: false,
        theme: "default",
        securityLevel: "strict",
        // Labels as SVG text, not HTML: an SVG with HTML inside can't be
        // drawn into the PDF.
        htmlLabels: false,
        flowchart: { htmlLabels: false },
        fontFamily: "Hanken Grotesk, Helvetica, Arial, sans-serif",
      });
      return mermaid;
    });
  }
  return mermaidReady;
}

let diagramCount = 0;

// Fills `container` with the rendered document. Resolves once every
// diagram is drawn; a diagram that fails says why in its place.
export async function renderTechDoc(container, markdown = techDocMarkdown) {
  container.innerHTML = marked.parse(markdown, { gfm: true });

  container.querySelectorAll("h1, h2, h3, h4").forEach((heading) => {
    heading.id = headingSlug(heading.textContent);
  });
  // Dates ("2026-12-18") stay on one line in tables.
  container.querySelectorAll("td").forEach((cell) => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(cell.textContent.trim()))
      cell.classList.add("is-date");
  });
  container.querySelectorAll("a[href]").forEach((link) => {
    if (!link.getAttribute("href").startsWith("#")) {
      link.target = "_blank";
      link.rel = "noopener noreferrer";
    }
  });

  const blocks = [...container.querySelectorAll("pre > code.language-mermaid")];
  if (!blocks.length) return;
  const mermaid = await loadMermaid();
  for (const code of blocks) {
    const figure = document.createElement("div");
    figure.className = "tech-doc-diagram";
    try {
      diagramCount += 1;
      const { svg } = await mermaid.render(
        `tech-doc-diagram-${diagramCount}`,
        code.textContent,
      );
      figure.innerHTML = svg;
    } catch (err) {
      figure.classList.add("is-broken");
      figure.textContent = ABOUT_TEXT.diagramCouldntBeDrawn(
        err?.message || err,
      );
    }
    code.parentElement.replaceWith(figure);
  }
}
