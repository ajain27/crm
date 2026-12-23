import { afterEach, describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import DealAnalysisModal from "./DealAnalysisModal";
import {
  downloadPdfBlob,
  renderElementToPdfAssets,
} from "../../../../utils/pdfExport";
import { clearPhotoCache } from "../../../elements/photos/photoCache";
import { reportFilename } from "./leadReport";

vi.mock("../../../../utils/pdfExport", () => ({
  renderElementToPdfAssets: vi.fn(),
  downloadPdfBlob: vi.fn(),
}));

const lead = {
  id: "l1",
  address: "6212 N 45th St, Tampa, FL 33610",
  firstName: "Ann",
  lastName: "Bell",
  phone: "813-555-0100",
  source: "PPL",
  askingPrice: "120000",
  compsResult: {
    runAt: "2026-11-01T00:00:00Z",
    arvEstimate: 184672,
    valueEstimates: { zestimate: 163600, redfinEstimate: 170000 },
    property: { beds: 3, baths: 2, sqft: 1200, yearBuilt: 1958 },
    topComps: [
      {
        address: "6100 N 44th St, Tampa, FL",
        price: 210000,
        beds: 3,
        baths: 2,
        sqft: 1300,
        soldDate: "2026-09-12",
        distance: 0.21,
        condition: "renovated",
      },
    ],
    otherSales: [
      {
        address: "5810 N 31st St, Tampa, FL",
        price: 135000,
        soldDate: "2026-04-02",
        reason: "Distressed sale (foreclosure)",
      },
    ],
    summary: "Only the renovated comps set the ARV.",
  },
};

describe("DealAnalysisModal report", () => {
  afterEach(() => {
    vi.clearAllMocks();
    clearPhotoCache();
  });

  it("shows a report with the photo and comps, to download from there", async () => {
    const photoStore = {
      fetch: vi.fn().mockResolvedValue({ data: "data:image/jpeg;base64,AAA" }),
    };
    let captured;
    renderElementToPdfAssets.mockImplementation(async (el) => {
      captured = el.cloneNode(true);
      return {
        blob: new Blob(["pdf"]),
        imgDataUrl: "data:image/jpeg;base64,RPT",
      };
    });
    render(
      <DealAnalysisModal
        isOpen
        onClose={() => {}}
        item={lead}
        address={lead.address}
        photoStore={photoStore}
        ownerId="l1"
        photos={[{ id: "p1" }]}
      />,
    );
    // The ARV comes from the comps when the lead has none.
    expect(screen.getByLabelText("ARV")).toHaveValue("$184,672");
    fireEvent.click(screen.getByRole("radio", { name: /Average/ }));
    fireEvent.change(screen.getByLabelText("Repair cost"), {
      target: { value: "30000" },
    });
    fireEvent.change(screen.getByLabelText("Novation fee"), {
      target: { value: "20000" },
    });
    fireEvent.click(screen.getByRole("button", { name: "View report" }));

    // Shown first; nothing is saved until Download PDF.
    const preview = await screen.findByAltText("Report preview");
    expect(preview).toHaveAttribute("src", "data:image/jpeg;base64,RPT");
    expect(downloadPdfBlob).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Download PDF" }));
    expect(downloadPdfBlob).toHaveBeenCalledWith(
      expect.any(Blob),
      "property-report-6212-n-45th-st",
    );
    expect(photoStore.fetch).toHaveBeenCalledWith("l1", "p1");
    expect(captured.querySelector(".lr-photo").style.backgroundImage).toContain(
      "data:image/jpeg;base64,AAA",
    );
    const text = captured.textContent;
    expect(text).toContain("6212 N 45th St, Tampa, FL 33610");
    expect(text).toContain("6100 N 44th St, Tampa, FL");
    expect(text).toContain("Renovated");
    expect(text).toContain("$163,600");
    expect(text).toContain("$184,672");
    expect(text).toContain("Only the renovated comps set the ARV.");
    // Every sale looked at, and why the others weren't used.
    expect(text).toContain("5810 N 31st St, Tampa, FL");
    expect(text).toContain("Distressed sale (foreclosure)");
    expect(captured.querySelectorAll(".lr-bar-row").length).toBeGreaterThan(0);
    // Nothing about the seller or the offer: it's shared with buyers.
    expect(text).not.toContain("Ann Bell");
    expect(text).not.toContain("Seller");
    expect(text).not.toContain("Offer to seller");
    expect(text).not.toContain("$89,270");
    expect(text).not.toContain("$116,205");
    expect(text).not.toContain("fee");
    expect(captured.querySelectorAll(".lr-donut-svg")).toHaveLength(0);
    // The report is only in the page while it's captured.
    expect(document.querySelector(".lr-hero")).toBeNull();
  });

  it("says when the report can't be made", async () => {
    renderElementToPdfAssets.mockRejectedValue(new Error("canvas"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    render(
      <DealAnalysisModal
        isOpen
        onClose={() => {}}
        item={lead}
        address={lead.address}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "View report" }));
    expect(
      await screen.findByText("Couldn't make the report. Try again."),
    ).toBeInTheDocument();
    expect(downloadPdfBlob).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});

describe("leadReport", () => {
  it("names the file after the street", () => {
    expect(reportFilename("4332 W Cortez St, Phoenix, AZ")).toBe(
      "property-report-4332-w-cortez-st",
    );
    expect(reportFilename("")).toBe("property-report");
  });
});

describe("DealAnalysisModal for a vacant lot", () => {
  it("runs the numbers from the lot value, with no repairs or novation", () => {
    render(
      <DealAnalysisModal
        isOpen
        onClose={vi.fn()}
        item={{
          propertyType: "Land",
          // A house's ARV entered before the lot's comps.
          arv: "$400,000",
          desiredProfit: "$5,000",
          compsResult: {
            arvEstimate: 40000,
            lot: { newBuildAverage: 400000, newBuildCount: 3, share: 0.1 },
          },
        }}
        address="1 Main St"
      />,
    );
    expect(screen.getByLabelText("Lot value")).toHaveValue("$40,000");
    expect(
      screen.getByText(/sold for \$400,000 on average/),
    ).toBeInTheDocument();
    // $40,000 less the buyer's 30% ($12,000) and the $5,000 fee.
    expect(screen.getByLabelText("Wholesale")).toHaveTextContent("$23,000");
    expect(screen.queryByLabelText("Novation")).toBeNull();
    expect(screen.queryByText(/How much work/)).toBeNull();
  });
});
