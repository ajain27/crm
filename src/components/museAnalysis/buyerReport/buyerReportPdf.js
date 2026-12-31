import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import { keepPageStyles } from "../../../utils/keepPageStyles";
import { plainColors } from "../../../utils/plainColors";

// US Letter, in points.
const PAGE_W = 612;
const PAGE_H = 792;

// Captures each [data-pdf-page] in `host` as one PDF page. A page whose
// content runs long makes a longer PDF page instead of being cut off. Links
// stay clickable.
export async function buyerReportPdf(host, title) {
  await document.fonts?.ready;
  const pages = [...host.querySelectorAll("[data-pdf-page]")];
  let pdf = null;
  for (const [i, page] of pages.entries()) {
    const canvas = await html2canvas(page, {
      scale: 2,
      backgroundColor: "#ffffff",
      useCORS: true,
      logging: false,
      onclone: (copy) => {
        keepPageStyles(copy);
        // The app's own styles use colors the capture can't read.
        plainColors(copy.querySelectorAll(".br-print [data-pdf-page]")[i]);
      },
    });
    const box = page.getBoundingClientRect();
    const scale = PAGE_W / box.width;
    const height = Math.max(PAGE_H, box.height * scale);
    if (pdf) pdf.addPage([PAGE_W, height], "portrait");
    else {
      pdf = new jsPDF({
        unit: "pt",
        format: [PAGE_W, height],
        orientation: "portrait",
        compress: true,
      });
      pdf.setProperties({ title });
    }
    pdf.addImage(
      canvas.toDataURL("image/jpeg", 0.92),
      "JPEG",
      0,
      0,
      PAGE_W,
      box.height * scale,
    );
    page.querySelectorAll("a[href]").forEach((a) => {
      const r = a.getBoundingClientRect();
      pdf.link(
        (r.left - box.left) * scale,
        (r.top - box.top) * scale,
        r.width * scale,
        r.height * scale,
        { url: a.href },
      );
    });
  }
  return pdf.output("blob");
}

// "9534 Littlefield St, Detroit, MI" → "investment-report-9534-littlefield-st".
export const buyerReportFilename = (address) =>
  `investment-report-${address
    .split(",")[0]
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")}`;
