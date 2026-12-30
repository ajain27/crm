// Builds an A4 PDF of the rendered technical document (the About window's
// content) and downloads it. Pages break between blocks (headings,
// paragraphs, tables, diagrams), never through one, and a heading is kept
// with what follows it. Each page is drawn with html2canvas and placed in
// the PDF with jsPDF, with a footer giving the page and the document date.

import { keepPageStyles } from "../../utils/keepPageStyles";

// A4 in points, and the layout inside it.
const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN = 40;
const FOOTER = 22;
// The width the document is laid out at for the PDF, in CSS pixels.
export const PRINT_WIDTH_PX = 760;
const PT_PER_PX = (PAGE_W - MARGIN * 2) / PRINT_WIDTH_PX;
// How much of a block's height fits on one page, in CSS pixels.
export const PAGE_CONTENT_PX = Math.floor(
  (PAGE_H - MARGIN * 2 - FOOTER) / PT_PER_PX,
);

const isHeading = (el) => /^H[1-6]$/.test(el.tagName);

// Groups blocks into pages from their heights (`heightOf(block)`): a block
// that doesn't fit starts a new page, taking a heading left at the bottom
// of the page with it. A block taller than a page gets a page to itself
// (and is scaled down to fit). Pure, so it's testable.
export function paginateBlocks(blocks, heightOf, pageHeight = PAGE_CONTENT_PX) {
  const pages = [];
  let page = [];
  let used = 0;
  for (const block of blocks) {
    const height = heightOf(block);
    if (page.length && used + height > pageHeight) {
      const carried = [];
      while (page.length > 1 && isHeading(page[page.length - 1])) {
        carried.unshift(page.pop());
      }
      pages.push(page);
      page = carried;
      used = carried.reduce((sum, b) => sum + heightOf(b), 0);
    }
    page.push(block);
    used += height;
  }
  if (page.length) pages.push(page);
  return pages;
}

function outerHeight(el) {
  const style = window.getComputedStyle(el);
  return (
    el.getBoundingClientRect().height +
    (parseFloat(style.marginTop) || 0) +
    (parseFloat(style.marginBottom) || 0)
  );
}

// The styles that decide how a diagram looks. Mermaid sets them through
// CSS variables and rules outside the SVG, which an SVG drawn on its own
// as an image doesn't have, so they're copied onto each element.
const SVG_STYLE_PROPS = [
  "fill",
  "fill-opacity",
  "stroke",
  "stroke-width",
  "stroke-dasharray",
  "stroke-opacity",
  "stroke-linecap",
  "stroke-linejoin",
  "opacity",
  "font-family",
  "font-size",
  "font-weight",
  "font-style",
  "text-anchor",
  "dominant-baseline",
  "alignment-baseline",
  "visibility",
  "display",
  "color",
];

export function inlineComputedStyles(original, copy) {
  const originals = [original, ...original.querySelectorAll("*")];
  const copies = [copy, ...copy.querySelectorAll("*")];
  originals.forEach((el, i) => {
    const target = copies[i];
    if (!target) return;
    const computed = window.getComputedStyle(el);
    const inline = SVG_STYLE_PROPS.map((prop) => {
      const value = computed.getPropertyValue(prop);
      return value ? `${prop}:${value}` : "";
    })
      .filter(Boolean)
      .join(";");
    target.setAttribute("style", inline);
    // Attributes that point at CSS variables (font-family="var(--_ff)")
    // mean nothing outside the page.
    ["font-family", "font-size", "fill", "stroke"].forEach((attr) => {
      if (String(target.getAttribute(attr) || "").includes("var("))
        target.removeAttribute(attr);
    });
  });
}

// Draws each diagram's SVG into a PNG, so html2canvas copies it exactly.
// One that can't be converted is left as it is.
async function diagramsToImages(root) {
  const svgs = [...root.querySelectorAll(".tech-doc-diagram svg")];
  await Promise.all(
    svgs.map(async (svg) => {
      try {
        const box = svg.viewBox?.baseVal;
        const width = box?.width || svg.getBoundingClientRect().width;
        const height = box?.height || svg.getBoundingClientRect().height;
        if (!width || !height) return;
        const copy = svg.cloneNode(true);
        inlineComputedStyles(svg, copy);
        copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
        copy.setAttribute("width", width);
        copy.setAttribute("height", height);
        const source = new XMLSerializer().serializeToString(copy);
        const image = new Image();
        image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(source)}`;
        await image.decode();
        const scale = 2;
        const canvas = document.createElement("canvas");
        canvas.width = Math.ceil(width * scale);
        canvas.height = Math.ceil(height * scale);
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
        const img = document.createElement("img");
        img.src = canvas.toDataURL("image/png");
        img.alt = "Diagram";
        img.style.width = `${Math.min(width, PRINT_WIDTH_PX - 32)}px`;
        img.style.maxHeight = `${PAGE_CONTENT_PX - 40}px`;
        img.style.objectFit = "contain";
        svg.replaceWith(img);
      } catch {
        /* left as SVG */
      }
    }),
  );
}

// html2canvas 1.4 reads only rgb()/hsl() colors, and throws on the
// newer ones the app's styles produce (Tailwind 4's oklch, color-mix()
// computed as color(srgb …)). In its copy of the page, every color an
// element uses is turned into rgb first, and shadows and gradients that
// use one are dropped.
const MODERN_COLOR = /\b(color|oklch|oklab|lab|lch|color-mix|hwb)\(/i;
const COLOR_PROPS = [
  "color",
  "background-color",
  "border-top-color",
  "border-right-color",
  "border-bottom-color",
  "border-left-color",
  "outline-color",
  "text-decoration-color",
  "column-rule-color",
  "caret-color",
  "fill",
  "stroke",
];
const DROP_IF_MODERN = ["box-shadow", "text-shadow", "background-image"];

let probe = null;
// Any CSS color → "rgba(r, g, b, a)", by painting one pixel with it.
export function toRgb(value) {
  if (!probe) {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    probe = canvas.getContext("2d", { willReadFrequently: true });
  }
  if (!probe) return "rgba(0, 0, 0, 0)";
  probe.clearRect(0, 0, 1, 1);
  probe.fillStyle = "rgba(0, 0, 0, 0)";
  probe.fillStyle = value;
  probe.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = probe.getImageData(0, 0, 1, 1).data;
  return `rgba(${r}, ${g}, ${b}, ${Math.round((a / 255) * 1000) / 1000})`;
}

export function plainColors(root) {
  const view = root.ownerDocument.defaultView || window;
  [root, ...root.querySelectorAll("*")].forEach((el) => {
    const computed = view.getComputedStyle(el);
    COLOR_PROPS.forEach((prop) => {
      const value = computed.getPropertyValue(prop);
      if (value && MODERN_COLOR.test(value)) {
        el.style.setProperty(prop, toRgb(value), "important");
      }
    });
    DROP_IF_MODERN.forEach((prop) => {
      const value = computed.getPropertyValue(prop);
      if (value && MODERN_COLOR.test(value)) {
        el.style.setProperty(prop, "none", "important");
      }
    });
  });
  // ::before / ::after can't be styled inline; the document has none it
  // needs, so they're turned off.
  const style = root.ownerDocument.createElement("style");
  style.textContent =
    ".tech-doc--print *::before, .tech-doc--print *::after { content: none !important; }";
  root.ownerDocument.head.appendChild(style);
}

function offscreen(className) {
  const el = document.createElement("div");
  el.className = className;
  el.style.cssText = `position:fixed;left:-20000px;top:0;width:${PRINT_WIDTH_PX}px;background:#fff;`;
  document.body.appendChild(el);
  return el;
}

// The You Win Estates band at the top of the first page, the same as the
// Deal Analyzer's reports (DealPdfLayout): company name and what the
// document is on the left, its dates on the right, then a blue rule.
export function pdfHeader({ lastUpdated, downloaded }) {
  const header = document.createElement("div");
  header.className = "tech-doc-pdf-header";
  const brand = document.createElement("div");
  const name = document.createElement("p");
  name.className = "tech-doc-pdf-company";
  name.textContent = "You Win Estates";
  const tagline = document.createElement("p");
  tagline.className = "tech-doc-pdf-tagline";
  tagline.textContent = "CRM · Technical Documentation";
  brand.append(name, tagline);
  const meta = document.createElement("div");
  meta.className = "tech-doc-pdf-meta";
  [
    ["Last updated", lastUpdated || "—"],
    ["Downloaded", downloaded],
  ].forEach(([label, value]) => {
    const l = document.createElement("p");
    l.className = "tech-doc-pdf-meta-label";
    l.textContent = label;
    const v = document.createElement("p");
    v.className = "tech-doc-pdf-meta-value";
    v.textContent = value;
    meta.append(l, v);
  });
  header.append(brand, meta);
  const rule = document.createElement("div");
  rule.className = "tech-doc-pdf-rule";
  const wrap = document.createElement("div");
  wrap.className = "tech-doc-pdf-masthead";
  wrap.append(header, rule);
  return wrap;
}

export function techDocFilename(lastUpdated) {
  return `you-win-estates-crm-technical-documentation${lastUpdated ? `-${lastUpdated}` : ""}.pdf`;
}

// `source`: the element holding the rendered document. `onProgress(done,
// total)` is called as pages are drawn.
export async function downloadTechDocPdf(
  source,
  { title, lastUpdated, onProgress } = {},
) {
  const [{ jsPDF }, { default: html2canvas }] = await Promise.all([
    import("jspdf"),
    import("html2canvas"),
  ]);

  const layout = offscreen("tech-doc tech-doc--print");
  const pageHosts = [];
  try {
    const downloaded = new Date().toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
    layout.innerHTML = source.innerHTML;
    layout.prepend(pdfHeader({ lastUpdated, downloaded }));
    await diagramsToImages(layout);
    const blocks = [...layout.children];
    const heights = new Map(blocks.map((b) => [b, outerHeight(b)]));
    const pages = paginateBlocks(blocks, (b) => heights.get(b));

    const pdf = new jsPDF({ unit: "pt", format: "a4", compress: true });
    pdf.setProperties({ title: title || "Technical documentation" });

    for (let i = 0; i < pages.length; i += 1) {
      const host = offscreen("tech-doc tech-doc--print");
      pageHosts.push(host);
      pages[i].forEach((block) => host.appendChild(block));
      host.dataset.techDocPage = String(i);
      const canvas = await html2canvas(host, {
        scale: 2,
        backgroundColor: "#ffffff",
        logging: false,
        useCORS: true,
        onclone: (clonedDoc) => {
          keepPageStyles(clonedDoc);
          const copy = clonedDoc.querySelector(`[data-tech-doc-page="${i}"]`);
          if (copy) plainColors(copy);
        },
      });
      host.remove();

      if (i > 0) pdf.addPage();
      const maxW = PAGE_W - MARGIN * 2;
      const maxH = PAGE_H - MARGIN * 2 - FOOTER;
      let w = maxW;
      let h = (canvas.height / canvas.width) * w;
      if (h > maxH) {
        w *= maxH / h;
        h = maxH;
      }
      pdf.addImage(
        canvas.toDataURL("image/jpeg", 0.9),
        "JPEG",
        MARGIN,
        MARGIN,
        w,
        h,
        undefined,
        "FAST",
      );
      pdf.setFontSize(8);
      pdf.setTextColor(130);
      pdf.text(
        `${title || "You Win Estates — Technical documentation"} · last updated ${lastUpdated || "—"}`,
        MARGIN,
        PAGE_H - MARGIN / 2,
      );
      pdf.text(
        `${i + 1} / ${pages.length}`,
        PAGE_W - MARGIN,
        PAGE_H - MARGIN / 2,
        {
          align: "right",
        },
      );
      onProgress?.(i + 1, pages.length);
    }
    pdf.save(techDocFilename(lastUpdated));
  } finally {
    layout.remove();
    pageHosts.forEach((host) => host.remove());
  }
}
