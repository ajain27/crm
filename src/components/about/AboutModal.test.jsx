import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import AboutModal from "./AboutModal";

const renderTechDoc = vi.fn(async (el) => {
  el.innerHTML = '<h1 id="title">Technical Documentation</h1><p>Body</p>';
});
vi.mock("./renderTechDoc", () => ({
  renderTechDoc: (...args) => renderTechDoc(...args),
  lastUpdatedOf: () => "2026-12-18",
}));
const downloadTechDocPdf = vi.fn(async () => {});
vi.mock("./techDocPdf", () => ({
  downloadTechDocPdf: (...args) => downloadTechDocPdf(...args),
}));

describe("AboutModal", () => {
  beforeEach(() => {
    renderTechDoc.mockClear();
    downloadTechDocPdf.mockClear();
  });

  it("shows the technical document and its version", async () => {
    render(<AboutModal isOpen onClose={() => {}} />);
    expect(await screen.findByText("Body")).toBeInTheDocument();
    expect(screen.getByText(/Version of 2026-12-18/)).toBeInTheDocument();
  });

  it("downloads it as a PDF", async () => {
    render(<AboutModal isOpen onClose={() => {}} />);
    await screen.findByText("Body");
    const button = screen.getByRole("button", { name: /Download PDF/ });
    await waitFor(() => expect(button).not.toBeDisabled());
    fireEvent.click(button);
    await waitFor(() => expect(downloadTechDocPdf).toHaveBeenCalledTimes(1));
    const [element, options] = downloadTechDocPdf.mock.calls[0];
    expect(element.textContent).toContain("Body");
    expect(options.lastUpdated).toBe("2026-12-18");
  });

  it("says so when the PDF can't be made", async () => {
    downloadTechDocPdf.mockRejectedValueOnce(new Error("no canvas"));
    render(<AboutModal isOpen onClose={() => {}} />);
    await screen.findByText("Body");
    const button = screen.getByRole("button", { name: /Download PDF/ });
    await waitFor(() => expect(button).not.toBeDisabled());
    fireEvent.click(button);
    expect(await screen.findByRole("alert")).toHaveTextContent("no canvas");
  });
});
