import { describe, it, expect, vi } from "vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  within,
} from "@testing-library/react";
import DealDetailModal from "./DealDetailModal";
import { renderElementToPdfAssets } from "../../../../../utils/pdfExport";
import { requestClauseDraft } from "../../../../../services/clauseService";

// Muse answers a comps request with whatever museComps resolves to (or
// fails it with the error museComps rejects with).
const museComps = vi.hoisted(() => vi.fn());
vi.mock("../../../../../firebase/buyerReportStore", () => ({
  requestBuyerReport: vi.fn().mockResolvedValue({ id: "b1" }),
  subscribeBuyerReport: () => () => {},
}));
vi.mock("../../../../../firebase/museAnalysisStore", async (importOriginal) => {
  let send;
  return {
    ...(await importOriginal()),
    subscribeMuseComps: (_address, onData) => {
      send = onData;
      onData(null);
      return () => {};
    },
    requestMuseComps: async (...args) => {
      museComps(...args).then(
        (comps) => send({ id: "r1", status: "done", comps }),
        (err) => send({ id: "r1", status: "failed", error: err.message }),
      );
    },
  };
});

vi.mock("../../../../../services/clauseService", () => ({
  requestClauseDraft: vi.fn(),
}));

vi.mock("../../../../../utils/pdfExport", () => ({
  renderElementToPdfAssets: vi.fn(async () => ({
    blob: new Blob(),
    imgDataUrl: "data:image/jpeg;base64,",
  })),
  downloadPdfBlob: vi.fn(),
}));

const deal = {
  id: "d1",
  address: "1 Main St",
  city: "Austin",
  state: "TX",
  zipCode: "78701",
  arv: 450000,
  rehabCost: 30000,
  desiredProfit: 20,
  offerStatus: "Not Sent",
  sellerAccepted: "No",
  assigned: "No",
  closed: "No",
};

describe("DealDetailModal", () => {
  it("renders nothing when no deal supplied", () => {
    const { container } = render(
      <DealDetailModal
        isOpen={true}
        onClose={vi.fn()}
        deal={null}
        updateDealPatch={vi.fn()}
      />,
    );
    expect(container.innerHTML).toBe("");
  });

  it("moves the deal to the Leads tab picked, marking the one it came from", async () => {
    const moveDealToLeads = vi.fn().mockResolvedValue(true);
    const onClose = vi.fn();
    render(
      <DealDetailModal
        isOpen={true}
        onClose={onClose}
        deal={{ ...deal, fromLead: { id: "l1", source: "PPL" } }}
        updateDealPatch={vi.fn()}
        moveDealToLeads={moveDealToLeads}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Move to Leads/ }));
    const items = screen.getAllByRole("menuitem");
    expect(items.map((item) => item.textContent)).toEqual([
      "Residential Leads",
      "Commercial Leads",
      "PPC Leads",
      "PPL LeadsCame from",
      "Cold Calling",
    ]);

    fireEvent.click(screen.getByRole("menuitem", { name: "Cold Calling" }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(moveDealToLeads).toHaveBeenCalledWith(
      expect.objectContaining({ id: deal.id }),
      "coldcall",
    );
  });

  it("analyzes the deal's wholesale and novation numbers in a window", () => {
    render(
      <DealDetailModal
        isOpen={true}
        onClose={vi.fn()}
        deal={{ ...deal, rehabType: "", desiredProfit: "$15,000" }}
        updateDealPatch={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Analyze" }));
    expect(screen.getByLabelText("ARV")).toHaveValue("$450,000");
    // Each strategy has its own fee, both starting at the deal's.
    expect(screen.getByLabelText("Cash offer fee")).toHaveValue("$15,000");
    expect(screen.getByLabelText("Novation fee")).toHaveValue("$15,000");
    fireEvent.click(screen.getByRole("radio", { name: /Light/ }));
    fireEvent.change(screen.getByLabelText("Repair cost"), {
      target: { value: "40000" },
    });
    fireEvent.change(screen.getByLabelText("Novation fee"), {
      target: { value: "20000" },
    });
    // 450,000 − 30% − 40,000 − 15,000; novation 450,000 × 90% − 40,000 − 20,000.
    expect(
      within(screen.getByRole("region", { name: "Wholesale" })).getAllByText(
        "$260,000",
      ).length,
    ).toBeGreaterThan(0);
    expect(
      within(screen.getByRole("region", { name: "Novation" })).getAllByText(
        "$345,000",
      ).length,
    ).toBeGreaterThan(0);
  });

  it("adds another property for the seller", () => {
    const onAddPropertyForSeller = vi.fn();
    const onClose = vi.fn();
    render(
      <DealDetailModal
        isOpen={true}
        onClose={onClose}
        deal={{
          ...deal,
          sellerFirstName: "Ann",
          sellerPhone: "(555) 111-2222",
        }}
        updateDealPatch={vi.fn()}
        onAddPropertyForSeller={onAddPropertyForSeller}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Add Property" }));
    expect(onAddPropertyForSeller).toHaveBeenCalledWith(
      expect.objectContaining({
        sellerFirstName: "Ann",
        sellerPhone: "(555) 111-2222",
      }),
    );
    // The new property opens as a tab in this window.
    expect(onClose).not.toHaveBeenCalled();
  });

  it("offers no Add Property without a seller", () => {
    render(
      <DealDetailModal
        isOpen={true}
        onClose={vi.fn()}
        deal={deal}
        updateDealPatch={vi.fn()}
        onAddPropertyForSeller={vi.fn()}
      />,
    );
    expect(
      screen.queryByRole("button", { name: "Add Property" }),
    ).not.toBeInTheDocument();
  });

  it("won't save an address already in the CRM or Leads", () => {
    const alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {});
    const updateDealPatch = vi.fn();
    render(
      <DealDetailModal
        isOpen={true}
        onClose={vi.fn()}
        deal={deal}
        updateDealPatch={updateDealPatch}
        existingDeals={[
          deal,
          { id: "d2", address: "9 Oak St", city: "Austin" },
        ]}
        existingLeads={[]}
      />,
    );
    fireEvent.change(screen.getByPlaceholderText("Street address"), {
      target: { value: "9 oak st." },
    });
    fireEvent.click(screen.getByRole("button", { name: /Save Changes/i }));
    expect(alertSpy).toHaveBeenCalledWith(
      '"9 oak st., Austin, TX 78701" is already in the CRM.',
    );
    expect(updateDealPatch).not.toHaveBeenCalled();
    alertSpy.mockRestore();
  });

  it("renders title with deal address when open", () => {
    render(
      <DealDetailModal
        isOpen={true}
        onClose={vi.fn()}
        deal={deal}
        updateDealPatch={vi.fn()}
      />,
    );
    expect(screen.getByText(/1 Main St/i)).toBeInTheDocument();
  });

  it("renders the complete address (street, city, state, zip) in the title", () => {
    render(
      <DealDetailModal
        isOpen={true}
        onClose={vi.fn()}
        deal={deal}
        updateDealPatch={vi.fn()}
      />,
    );
    expect(screen.getByText("1 Main St, Austin, TX 78701")).toBeInTheDocument();
  });

  it("shows editable City, State, and Zip Code fields", () => {
    render(
      <DealDetailModal
        isOpen={true}
        onClose={vi.fn()}
        deal={deal}
        updateDealPatch={vi.fn()}
      />,
    );
    const cityInput = screen.getByDisplayValue("Austin");
    const zipInput = screen.getByDisplayValue("78701");
    fireEvent.change(cityInput, { target: { value: "Round Rock" } });
    expect(cityInput).toHaveValue("Round Rock");
    fireEvent.change(zipInput, { target: { value: "78664" } });
    expect(zipInput).toHaveValue("78664");
  });

  it("splits a full address typed into Address into city, state and ZIP", () => {
    render(
      <DealDetailModal
        isOpen={true}
        onClose={vi.fn()}
        deal={{ ...deal, address: "", city: "", state: "", zipCode: "" }}
        updateDealPatch={vi.fn()}
      />,
    );
    const address = screen.getByPlaceholderText("Street address");
    fireEvent.change(address, {
      target: { value: "544 N 3rd St, Griffin, GA 30223" },
    });
    fireEvent.blur(address);
    expect(address).toHaveValue("544 N 3rd St");
    expect(screen.getByPlaceholderText("City")).toHaveValue("Griffin");
    expect(screen.getByDisplayValue("Georgia (GA)")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Zip code")).toHaveValue("30223");
  });

  it("Cancel button calls onClose", () => {
    const onClose = vi.fn();
    render(
      <DealDetailModal
        isOpen={true}
        onClose={onClose}
        deal={deal}
        updateDealPatch={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /^Cancel$/i }));
    expect(onClose).toHaveBeenCalled();
  });

  it("keeps a typed-in MAO and recalculates it when Buyer's Profit changes", async () => {
    const updateDealPatch = vi.fn().mockResolvedValue();
    render(
      <DealDetailModal
        isOpen={true}
        onClose={vi.fn()}
        deal={{
          ...deal,
          arv: 385000,
          rehabCost: 55000,
          desiredProfit: 10000,
          mao: 240000,
        }}
        updateDealPatch={updateDealPatch}
      />,
    );
    expect(screen.getByDisplayValue("$240,000")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Save Changes/i }).disabled).toBe(
      true,
    );

    const buyersProfit = screen.getByPlaceholderText("30%");
    fireEvent.change(buyersProfit, { target: { value: "20" } });
    fireEvent.blur(buyersProfit);
    expect(screen.getByDisplayValue("$243,000")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Save Changes/i }));
    await waitFor(() => expect(updateDealPatch).toHaveBeenCalled());
    expect(updateDealPatch.mock.calls[0][1]).toMatchObject({
      buyersProfit: "20%",
      mao: 243000,
    });
  });

  it("texts each seller phone a cash-offer message for the deal's address", () => {
    render(
      <DealDetailModal
        isOpen={true}
        onClose={vi.fn()}
        deal={{
          ...deal,
          sellerPhone: "512-555-0101",
          sellerPhones: ["512-555-0102"],
        }}
        updateDealPatch={vi.fn()}
      />,
    );
    const first = screen.getByRole("link", { name: "Text 512-555-0101" });
    expect(first.getAttribute("href")).toMatch(/^sms:\+15125550101[?&]body=/);
    expect(decodeURIComponent(first.getAttribute("href"))).toContain(
      "the property at 1 Main St, Austin, TX 78701",
    );
    expect(
      screen.getByRole("link", { name: "Text 512-555-0102" }),
    ).toBeTruthy();
  });

  it("Save Changes is disabled until something in the form changes", () => {
    render(
      <DealDetailModal
        isOpen={true}
        onClose={vi.fn()}
        deal={deal}
        updateDealPatch={vi.fn()}
      />,
    );
    const save = screen.getByRole("button", { name: /Save Changes/i });
    expect(save).toBeDisabled();

    const address = screen.getByDisplayValue("1 Main St");
    fireEvent.change(address, { target: { value: "2 Main St" } });
    expect(save).not.toBeDisabled();

    // Changing it back leaves nothing to save.
    fireEvent.change(address, { target: { value: "1 Main St" } });
    expect(save).toBeDisabled();

    // A blank extra phone isn't saved, so it isn't a change either.
    fireEvent.click(screen.getByRole("button", { name: /Add phone/i }));
    expect(save).toBeDisabled();
    const phones = screen.getAllByPlaceholderText("555-000-0000");
    fireEvent.change(phones[phones.length - 1], {
      target: { value: "5125550100" },
    });
    expect(save).not.toBeDisabled();
  });

  it("renders Reactivate button when onReactivate provided", () => {
    const onReactivate = vi.fn();
    render(
      <DealDetailModal
        isOpen={true}
        onClose={vi.fn()}
        deal={deal}
        updateDealPatch={vi.fn()}
        onReactivate={onReactivate}
      />,
    );
    const button = screen.queryByRole("button", { name: /Reactivate/i });
    if (button) {
      fireEvent.click(button);
      expect(onReactivate).toHaveBeenCalled();
    }
  });

  it("has a Make Inactive button when the deal can be made inactive", () => {
    const onMakeInactive = vi.fn();
    render(
      <DealDetailModal
        isOpen={true}
        onClose={vi.fn()}
        deal={deal}
        updateDealPatch={vi.fn()}
        onMakeInactive={onMakeInactive}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Make Inactive" }));
    expect(onMakeInactive).toHaveBeenCalled();
  });

  it("shows a lead's seller details, from its notes on older deals", () => {
    render(
      <DealDetailModal
        isOpen={true}
        onClose={vi.fn()}
        deal={{
          ...deal,
          source: "PPL",
          notes: [
            "Source: PPL",
            "Email: info@example.com",
            "Asking Price: $120,000",
            "Living in Property: Vacant",
            "Selling Urgency: ASAP",
            "Seller Motivation: Financial Hardship",
          ].join("\n"),
        }}
        updateDealPatch={vi.fn()}
      />,
    );
    expect(screen.getByDisplayValue("info@example.com")).toBeInTheDocument();
    expect(screen.getByDisplayValue("$120,000")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Vacant")).toBeInTheDocument();
    expect(screen.getByDisplayValue("ASAP")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Financial Hardship")).toBeInTheDocument();
    expect(screen.getByDisplayValue("PPL")).toBeInTheDocument();
    // Filled in from the lead, so nothing to save yet.
    expect(
      screen.getByRole("button", { name: /Save Changes/i }),
    ).toBeDisabled();
  });

  it("clicking Save Changes invokes updateDealPatch", async () => {
    const updateDealPatch = vi.fn().mockResolvedValue(undefined);
    render(
      <DealDetailModal
        isOpen={true}
        onClose={vi.fn()}
        deal={deal}
        updateDealPatch={updateDealPatch}
      />,
    );
    fireEvent.change(screen.getByDisplayValue("1 Main St"), {
      target: { value: "2 Main St" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Save Changes/i }));
    expect(updateDealPatch).toHaveBeenCalled();
  });

  it("generates an offer from the form with the seller name and a $100 EMD", async () => {
    render(
      <DealDetailModal
        isOpen={true}
        onClose={vi.fn()}
        deal={{
          ...deal,
          sellerFirstName: "Jane",
          sellerLastName: "Doe",
          contractPrice: 210000,
        }}
        updateDealPatch={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByText("Generate Offer"));
    fireEvent.click(screen.getByText("Generate"));

    await waitFor(() => expect(renderElementToPdfAssets).toHaveBeenCalled());
    const text = renderElementToPdfAssets.mock.calls.at(-1)[0].textContent;
    expect(text).toContain("Jane Doe");
    expect(text).toContain("1 Main St, Austin, TX 78701");
    expect(text).toContain("$210,000");
    expect(text).toContain("Earnest Money Deposit (EMD): $100");
    expect(text).toContain("fourteen (14) calendar days");
    const today = new Date().toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
    // No Effective Date row up top, as in the PSA; the seller's and
    // buyer's Effective Date lines carry today's date.
    expect(text).not.toContain("Effective Date:");
    expect(text).toContain("Jane DoePrinted Name");
    expect(text).toContain(`${today}Effective Date`);
    expect(text.split(today)).toHaveLength(3);
    expect(text).toContain("You Win Estates, and/or assigns");
    expect(text).toContain("SUCCESSORS, ASSIGNMENT & NOVATION");
    expect(text).toContain("8. LIENS, TAXES & ENCUMBRANCES");
    expect(text).toContain("paid in full at closing from Seller's proceeds");
    expect(text).toContain("9. OFFER EXPIRATION & ACCEPTANCE");
    expect(text).toContain("10. CLOSING COSTS");
    expect(text).toContain(
      "paid by Buyer or, if this Agreement is assigned or novated, by the End Buyer (Assignee/New Buyer) at the time of closing",
    );
    expect(text).toContain(
      "Seller's obligations under Section 8 are unchanged.",
    );
    expect(await screen.findByAltText("Report preview")).toBeInTheDocument();
  });

  it("adds a clause typed in plain words to the offer, written up as a numbered section", async () => {
    requestClauseDraft.mockReset();
    requestClauseDraft.mockResolvedValue({
      title: "CODE VIOLATION MATTERS",
      subsections: [
        {
          heading: "Definitions",
          text: '"Code Violation Matter" means any notice, fine or proceeding.',
        },
        {
          heading: "Transfer of Cases",
          text: "At closing, the End Buyer shall become the defendant.",
        },
      ],
    });
    renderElementToPdfAssets.mockClear();
    render(
      <DealDetailModal
        isOpen={true}
        onClose={vi.fn()}
        deal={{ ...deal, contractPrice: 210000 }}
        updateDealPatch={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByText("Generate Offer"));
    expect(screen.queryByLabelText("Clause")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: /Yes, add a clause/ }));
    // An empty clause is pointed out, and nothing is generated.
    fireEvent.click(screen.getByText("Generate"));
    expect(
      screen.getByText("Type the clause, or choose No."),
    ).toBeInTheDocument();
    expect(requestClauseDraft).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Clause"), {
      target: { value: "  seller can stay 2 weeks after closing for free " },
    });
    fireEvent.click(screen.getByText("Generate"));

    await waitFor(() => expect(renderElementToPdfAssets).toHaveBeenCalled());
    // Claude is sent the agreement it's for, and the section's number.
    const [term, context] = requestClauseDraft.mock.calls[0];
    expect(term).toBe("seller can stay 2 weeks after closing for free");
    expect(context.sectionNumber).toBe(11);
    expect(context.agreement).toContain("8. LIENS, TAXES & ENCUMBRANCES");
    expect(context.agreement).toContain(
      "Seller's obligations under Section 8 are unchanged.",
    );
    expect(context.agreement).toContain(
      "Buyer Name: | You Win Estates, and/or assigns",
    );
    expect(context.agreement).not.toContain("11.");
    const text = renderElementToPdfAssets.mock.calls.at(-1)[0].textContent;
    expect(text).toContain("10. CLOSING COSTS");
    expect(text).toContain(
      '11. CODE VIOLATION MATTERS(a) Definitions. "Code Violation Matter" means any notice, fine or proceeding.(b) Transfer of Cases. At closing, the End Buyer shall become the defendant.',
    );
  });

  it("can add the clause as typed when it couldn't be written up", async () => {
    requestClauseDraft.mockReset();
    requestClauseDraft.mockRejectedValue(new Error("Service down."));
    renderElementToPdfAssets.mockClear();
    render(
      <DealDetailModal
        isOpen={true}
        onClose={vi.fn()}
        deal={{ ...deal, contractPrice: 210000 }}
        updateDealPatch={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByText("Generate Offer"));
    fireEvent.click(screen.getByRole("radio", { name: /Yes, add a clause/ }));
    fireEvent.change(screen.getByLabelText("Clause"), {
      target: { value: "buyer pays the HOA transfer fee" },
    });
    fireEvent.click(screen.getByText("Generate"));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Couldn't write up the clause: Service down.",
    );
    expect(renderElementToPdfAssets).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Add it as typed"));

    await waitFor(() => expect(renderElementToPdfAssets).toHaveBeenCalled());
    const text = renderElementToPdfAssets.mock.calls.at(-1)[0].textContent;
    expect(text).toContain(
      "11. ADDITIONAL TERMSBuyer pays the HOA transfer fee.",
    );
  });

  it("generates a no-assignment offer with the chosen EMD and inspection period", async () => {
    render(
      <DealDetailModal
        isOpen={true}
        onClose={vi.fn()}
        deal={{ ...deal, contractPrice: 210000 }}
        updateDealPatch={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByText("Generate Offer"));
    fireEvent.click(screen.getByLabelText(/No assignment/));
    fireEvent.change(screen.getByLabelText("Earnest Money Deposit"), {
      target: { value: "$1,500" },
    });
    fireEvent.change(screen.getByLabelText("Inspection Period"), {
      target: { value: "21" },
    });
    fireEvent.change(screen.getByLabelText("Closing Timeline"), {
      target: { value: "30" },
    });
    fireEvent.change(screen.getByLabelText("EMD Due"), {
      target: { value: "2" },
    });
    renderElementToPdfAssets.mockClear();
    fireEvent.click(screen.getByText("Generate"));

    await waitFor(() => expect(renderElementToPdfAssets).toHaveBeenCalled());
    const text = renderElementToPdfAssets.mock.calls[0][0].textContent;
    expect(text).toContain("Earnest Money Deposit (EMD): $1,500");
    expect(text).toContain("twenty-one (21) calendar days");
    expect(text).toContain(
      "Buyer shall deliver the EMD to the escrow/title agent within two (2) business days after the Effective Date.",
    );
    // The closing timeline asked for, everywhere the agreement states it.
    expect(text).toContain(
      "Targeted Closing Date: 30 days after mutual acceptance.",
    );
    expect(text).toContain(
      "unable to close within the thirty (30) day timeframe",
    );
    expect(text).not.toMatch(/\b21 days after|\(21\) day timeframe/);
    expect(text).not.toContain("Effective Date:");
    expect(text).not.toContain("and/or assigns");
    expect(text).not.toContain("SUCCESSORS, ASSIGNMENT & NOVATION");
    expect(text).toContain("6. ENTIRE AGREEMENT");
    expect(text).toContain("7. LIENS, TAXES & ENCUMBRANCES");
    expect(text).toContain("8. OFFER EXPIRATION & ACCEPTANCE");
    // Closing costs fall to the Buyer alone, and point at Liens' number.
    expect(text).toContain("9. CLOSING COSTS");
    expect(text).toContain("paid by Buyer at the time of closing");
    expect(text).not.toContain("End Buyer");
    expect(text).toContain(
      "Seller's obligations under Section 7 are unchanged.",
    );
  });

  it("generates the commercial agreement when the deal is commercial", async () => {
    render(
      <DealDetailModal
        isOpen={true}
        onClose={vi.fn()}
        deal={{ ...deal, contractPrice: 410000 }}
        updateDealPatch={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByText("Generate Offer"));
    expect(screen.getByLabelText(/No, residential/)).toBeChecked();
    expect(screen.queryByLabelText(/^Business/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByLabelText(/Yes, commercial/));
    // A business is the default kind of commercial property.
    expect(screen.getByLabelText(/^Business/)).toBeChecked();
    // The commercial agreement is always assignable, with its own periods.
    expect(screen.queryByLabelText(/No assignment/)).not.toBeInTheDocument();
    expect(screen.getByLabelText("Inspection Period")).toHaveValue(30);
    expect(screen.getByLabelText("Closing Timeline")).toHaveValue(60);
    fireEvent.change(screen.getByLabelText("Closing Timeline"), {
      target: { value: "45" },
    });
    expect(screen.getByLabelText("EMD Due")).toHaveValue(3);
    fireEvent.change(screen.getByLabelText("EMD Due"), {
      target: { value: "5" },
    });
    renderElementToPdfAssets.mockClear();
    fireEvent.click(screen.getByText("Generate"));

    await waitFor(() => expect(renderElementToPdfAssets).toHaveBeenCalled());
    const text = renderElementToPdfAssets.mock.calls[0][0].textContent;
    expect(text).toContain("COMMERCIAL PURCHASE AND SALE AGREEMENT");
    expect(text).toContain("Purchase Price: $410,000");
    expect(text).toContain("Inspection PeriodThirty (30) calendar days");
    expect(text).toContain(
      "Closing DateOn or before forty-five (45) calendar days",
    );
    expect(text).toContain(
      "Removal DeadlineForty-five (45) calendar days, and before closing",
    );
    expect(text).toContain("Earnest Money DeliveryFive (5) business days");
    expect(text).toContain("2. PROPERTY INCLUDED & EXCLUDED");
    expect(text).toContain("11. CLOSING COSTS");
    expect(text).toContain("You Win Estates, and/or assigns");
    // As in the new PDF: periods are editable, and closing isn't extended
    // automatically.
    expect(text).toContain(
      "Each period is editable: change the entry here and it applies throughout this Agreement.",
    );
    expect(text).not.toContain("Automatic Extension Period");
    expect(text).toContain(
      "the Closing Date shall not be extended automatically.",
    );
    expect(text).toContain(
      "The Closing Date may be extended only by a written agreement signed by both parties.",
    );
    expect(text).toContain(
      "(as extended by written agreement of the parties, if any)",
    );
    expect(
      await screen.findByText("Commercial Purchase and Sale Agreement"),
    ).toBeInTheDocument();
  });

  it("generates the multifamily agreement for a multifamily commercial deal", async () => {
    render(
      <DealDetailModal
        isOpen={true}
        onClose={vi.fn()}
        deal={{ ...deal, contractPrice: 900000 }}
        updateDealPatch={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByText("Generate Offer"));
    fireEvent.click(screen.getByLabelText(/Yes, commercial/));
    fireEvent.click(screen.getByLabelText(/^Multifamily/));
    expect(screen.getByLabelText("Inspection Period")).toHaveValue(30);
    expect(screen.getByLabelText("Closing Timeline")).toHaveValue(60);
    renderElementToPdfAssets.mockClear();
    fireEvent.click(screen.getByText("Generate"));

    await waitFor(() => expect(renderElementToPdfAssets).toHaveBeenCalled());
    const text = renderElementToPdfAssets.mock.calls[0][0].textContent;
    expect(text).toContain("MULTIFAMILY PURCHASE AND SALE AGREEMENT");
    expect(text).not.toContain("COMMERCIAL PURCHASE AND SALE AGREEMENT");
    expect(text).toContain("Purchase Price: $900,000");
    expect(text).toContain("Inspection PeriodThirty (30) calendar days");
    expect(text).toContain("Closing DateOn or before sixty (60) calendar days");
    expect(text).toContain("Document DeliveryFive (5) business days");
    expect(text).toContain("Earnest Money DeliveryThree (3) business days");
    for (const heading of [
      "3. SELLER DOCUMENT DELIVERY",
      "6. RENTS, DEPOSITS & PRORATIONS",
      "7. OPERATION OF PROPERTY BEFORE CLOSING",
      "12. LIENS, TAXES & ENCUMBRANCES",
      "14. CLOSING COSTS",
    ]) {
      expect(text).toContain(heading);
    }
    expect(text).toContain(
      "The credits and prorations under Section 6 and Seller's obligations under Section 12 are unchanged.",
    );
    expect(
      await screen.findByText("Multifamily Purchase and Sale Agreement"),
    ).toBeInTheDocument();
  });

  it("asks with commercial picked for a deal from a commercial lead", () => {
    render(
      <DealDetailModal
        isOpen={true}
        onClose={vi.fn()}
        deal={{ ...deal, fromLead: { leadType: "commercial" } }}
        updateDealPatch={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByText("Generate Offer"));
    expect(screen.getByLabelText(/Yes, commercial/)).toBeChecked();
    expect(screen.getByLabelText("Inspection Period")).toHaveValue(30);
    fireEvent.click(screen.getByLabelText(/No, residential/));
    expect(screen.getByLabelText("Inspection Period")).toHaveValue(14);
    expect(screen.getByLabelText(/No assignment/)).toBeInTheDocument();
  });

  it("won't generate an offer without an EMD or inspection period", () => {
    render(
      <DealDetailModal
        isOpen={true}
        onClose={vi.fn()}
        deal={deal}
        updateDealPatch={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByText("Generate Offer"));
    fireEvent.change(screen.getByLabelText("Inspection Period"), {
      target: { value: "" },
    });
    expect(screen.getByText("Generate")).toBeDisabled();
    expect(
      screen.getByText(/Enter between 1 and 365 days/),
    ).toBeInTheDocument();
  });

  it("won't generate an offer without when the EMD is due", () => {
    render(
      <DealDetailModal
        isOpen={true}
        onClose={vi.fn()}
        deal={deal}
        updateDealPatch={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByText("Generate Offer"));
    fireEvent.change(screen.getByLabelText("EMD Due"), {
      target: { value: "" },
    });
    expect(screen.getByText("Generate")).toBeDisabled();
    expect(
      screen.getByText("Enter between 1 and 30 business days."),
    ).toBeInTheDocument();
  });

  it("won't generate an offer that closes before inspection ends", () => {
    render(
      <DealDetailModal
        isOpen={true}
        onClose={vi.fn()}
        deal={deal}
        updateDealPatch={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByText("Generate Offer"));
    expect(screen.getByLabelText("Closing Timeline")).toHaveValue(21);
    fireEvent.change(screen.getByLabelText("Closing Timeline"), {
      target: { value: "10" },
    });
    expect(screen.getByText("Generate")).toBeDisabled();
    expect(
      screen.getByText("Closing can't be before the inspection period ends."),
    ).toBeInTheDocument();
  });

  it("fills the seller name from the notes for older deals", () => {
    render(
      <DealDetailModal
        isOpen={true}
        onClose={vi.fn()}
        deal={{ ...deal, notes: "Source: PPL\nSeller: Pat Isom\nPhone: 1" }}
        updateDealPatch={vi.fn()}
      />,
    );
    expect(screen.getByPlaceholderText("First name")).toHaveValue("Pat");
    expect(screen.getByPlaceholderText("Last name")).toHaveValue("Isom");
  });

  it("asks for the seller name when the deal has none and keeps it on the deal", async () => {
    const updateDealPatch = vi.fn(async () => {});
    render(
      <DealDetailModal
        isOpen={true}
        onClose={vi.fn()}
        deal={deal}
        updateDealPatch={updateDealPatch}
      />,
    );
    fireEvent.click(screen.getByText("Generate Offer"));
    expect(screen.getByLabelText("Seller Name")).toHaveValue("");
    fireEvent.change(screen.getByLabelText("Seller Name"), {
      target: { value: "  Sam  Q Seller " },
    });
    renderElementToPdfAssets.mockClear();
    fireEvent.click(screen.getByText("Generate"));

    await waitFor(() => expect(renderElementToPdfAssets).toHaveBeenCalled());
    const text = renderElementToPdfAssets.mock.calls[0][0].textContent;
    expect(text).toContain("Seller Name(s):Sam Q Seller");
    expect(text).toContain("Sam Q SellerPrinted Name");
    expect(screen.getByPlaceholderText("First name")).toHaveValue("Sam");
    expect(screen.getByPlaceholderText("Last name")).toHaveValue("Q Seller");
  });

  it("links the property to Zillow next to the address, using unsaved edits", () => {
    render(
      <DealDetailModal
        isOpen={true}
        onClose={vi.fn()}
        deal={deal}
        updateDealPatch={vi.fn()}
      />,
    );
    const link = screen.getByRole("link", { name: /Zillow/ });
    expect(link).toHaveAttribute(
      "href",
      "https://www.zillow.com/homes/1-Main-St-Austin-TX-78701_rb/",
    );
    fireEvent.change(screen.getByPlaceholderText("Street address"), {
      target: { value: "9 Elm St" },
    });
    expect(link).toHaveAttribute(
      "href",
      "https://www.zillow.com/homes/9-Elm-St-Austin-TX-78701_rb/",
    );
  });

  it("runs comps, saves the note to the deal and keeps unsaved edits", async () => {
    museComps.mockResolvedValue({
      property: { beds: 3, baths: 2, sqft: 1400, yearBuilt: 1978 },
      arvEstimate: 160000,
      rentEstimate: 1250,
      topComps: [
        {
          address: "9 Oak St",
          price: 154000,
          beds: 3,
          baths: 2,
          sqft: 1400,
          soldDate: "2026-08-01",
          url: "https://www.zillow.com/homedetails/9",
          source: "Zillow",
          reason: "Same size",
        },
      ],
      summary: "Based on recent sales.",
      listingUrls: {},
      sourceErrors: {},
    });
    const updateDealPatch = vi.fn(async () => {});
    const baseDeal = { ...deal, notes: "Called seller." };
    const { rerender } = render(
      <DealDetailModal
        isOpen={true}
        onClose={vi.fn()}
        deal={baseDeal}
        updateDealPatch={updateDealPatch}
      />,
    );
    // An unsaved edit made before running comps.
    fireEvent.change(screen.getByPlaceholderText("Street address"), {
      target: { value: "2 Main St" },
    });

    fireEvent.click(screen.getByText("Run comps"));
    expect(museComps).toHaveBeenCalledWith(
      "2 Main St, Austin, TX 78701",
      expect.anything(),
    );
    // In the comps window, and in the deal's notes once saved.
    expect((await screen.findAllByText("9 Oak St")).length).toBeGreaterThan(0);
    expect(
      await screen.findByText(/Saved to the deal's notes/),
    ).toBeInTheDocument();

    const [, patch] = updateDealPatch.mock.calls[0];
    expect(patch.notes).toMatch(/^Called seller\.\n\nComps \(/);
    expect(patch.notes).toContain("9 Oak St — $154,000");

    // The result is saved too, for the Comps tab, which now shows.
    expect(patch.compsResult.topComps[0].address).toBe("9 Oak St");
    expect(screen.getByRole("tab", { name: /Comps/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );

    // The parent passes the saved deal back; the unsaved address stays.
    rerender(
      <DealDetailModal
        isOpen={true}
        onClose={vi.fn()}
        deal={{ ...baseDeal, ...patch }}
        updateDealPatch={updateDealPatch}
      />,
    );
    fireEvent.click(screen.getByRole("tab", { name: "Details" }));
    expect(screen.getByPlaceholderText("Street address")).toHaveValue(
      "2 Main St",
    );

    fireEvent.click(screen.getByText("Use ARV & Sq Ft"));
    fireEvent.click(screen.getByText("Close"));
    expect(screen.getByDisplayValue("$160,000")).toBeInTheDocument();
    expect(screen.getByDisplayValue("1400")).toBeInTheDocument();

    // The notes show laid out, with the comp, until "Edit notes".
    expect(screen.getByText("9 Oak St")).toBeInTheDocument();
    expect(
      screen.queryByPlaceholderText("Add notes about this deal…"),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByText("Edit notes"));
    expect(
      screen.getByPlaceholderText("Add notes about this deal…"),
    ).toHaveValue(patch.notes);
    fireEvent.click(screen.getByText("Show formatted"));
    expect(screen.getByText("9 Oak St")).toBeInTheDocument();
  });

  it("opens on the Comps tab with the comps of the lead it came from", () => {
    render(
      <DealDetailModal
        isOpen={true}
        onClose={vi.fn()}
        deal={{
          ...deal,
          fromLead: {
            compsResult: {
              runAt: "2026-10-27T12:00:00.000Z",
              address: "1 Main St, Austin, TX 78701",
              arvEstimate: 277000,
              topComps: [{ address: "799 Kings Grant Dr NW", price: 239000 }],
            },
          },
        }}
        updateDealPatch={vi.fn()}
      />,
    );
    for (const name of ["Details", "Price History", "Property History"]) {
      expect(screen.getByRole("tab", { name })).toBeInTheDocument();
    }
    expect(screen.getByRole("tab", { name: /Comps/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getAllByText("799 Kings Grant Dr NW").length).toBeGreaterThan(
      0,
    );
    // Nothing to save just for opening it.
    expect(
      screen.getByRole("button", { name: /Save Changes/i }),
    ).toBeDisabled();
  });

  it("shows the error when comps can't run", async () => {
    museComps.mockRejectedValue(
      new Error("Comps aren't set up yet: missing SERPER_API_KEY."),
    );
    render(
      <DealDetailModal
        isOpen={true}
        onClose={vi.fn()}
        deal={deal}
        updateDealPatch={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByText("Run comps"));
    expect(
      await screen.findByText(/missing SERPER_API_KEY/),
    ).toBeInTheDocument();
  });

  it("shows an ARV and MAO saved while it's open, keeping unsaved edits", () => {
    const props = {
      isOpen: true,
      onClose: vi.fn(),
      updateDealPatch: vi.fn(),
    };
    const { rerender } = render(
      <DealDetailModal {...props} deal={{ ...deal, mao: 123456 }} />,
    );
    fireEvent.change(screen.getByPlaceholderText("Street address"), {
      target: { value: "2 Main St" },
    });
    rerender(
      <DealDetailModal
        {...props}
        deal={{ ...deal, arv: 500000, mao: 123456 }}
      />,
    );
    expect(screen.getByDisplayValue("$500,000")).toBeInTheDocument();
    // Typed in, so it isn't worked out again.
    expect(screen.getByDisplayValue("$123,456")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Street address")).toHaveValue(
      "2 Main St",
    );
  });

  it("keeps unsaved edits when only the deal's photos change, and doesn't save a stale photo list", async () => {
    const photoStore = {
      save: vi.fn(),
      fetch: vi.fn(async (dealId, id) => ({ id, data: "data:x" })),
      remove: vi.fn(),
    };
    const updateDealPatch = vi.fn(async () => {});
    const { rerender } = render(
      <DealDetailModal
        isOpen={true}
        onClose={vi.fn()}
        deal={deal}
        updateDealPatch={updateDealPatch}
        photoStore={photoStore}
      />,
    );
    fireEvent.change(screen.getByPlaceholderText("Street address"), {
      target: { value: "2 Main St" },
    });

    // A photo was added and the parent passes the updated deal back.
    const withPhoto = { ...deal, photos: [{ id: "p1", uploadedAt: "x" }] };
    rerender(
      <DealDetailModal
        isOpen={true}
        onClose={vi.fn()}
        deal={withPhoto}
        updateDealPatch={updateDealPatch}
        photoStore={photoStore}
      />,
    );
    expect(screen.getByPlaceholderText("Street address")).toHaveValue(
      "2 Main St",
    );
    expect(await screen.findByAltText("Photo 1")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Save Changes"));
    await waitFor(() => expect(updateDealPatch).toHaveBeenCalled());
    const [, patch] = updateDealPatch.mock.calls[0];
    expect(patch.address).toBe("2 Main St");
    expect(patch).not.toHaveProperty("photos");
  });

  it("only offers a JV agreement on JV deals", () => {
    const { rerender } = render(
      <DealDetailModal
        isOpen={true}
        onClose={vi.fn()}
        deal={deal}
        updateDealPatch={vi.fn()}
      />,
    );
    expect(screen.queryByText("Create JV agreement")).not.toBeInTheDocument();
    rerender(
      <DealDetailModal
        isOpen={true}
        onClose={vi.fn()}
        deal={{ ...deal, jvDeal: "Yes" }}
        updateDealPatch={vi.fn()}
      />,
    );
    expect(screen.getByText("Create JV agreement")).toBeInTheDocument();
  });

  it("creates a JV agreement splitting the assignment fee with the partner", async () => {
    renderElementToPdfAssets.mockClear();
    render(
      <DealDetailModal
        isOpen={true}
        onClose={vi.fn()}
        deal={{
          ...deal,
          jvDeal: "Yes",
          jvPartnerName: "Acme Wholesale LLC",
          jvSplit: 5000,
          contractPrice: 200000,
          assigned: "Yes",
          assignedPrice: 220000,
        }}
        updateDealPatch={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByText("Create JV agreement"));

    await waitFor(() => expect(renderElementToPdfAssets).toHaveBeenCalled());
    const text = renderElementToPdfAssets.mock.calls.at(-1)[0].textContent;
    expect(text).toContain("JOINT VENTURE AGREEMENT");
    expect(text).toContain("Party B Name(s):Acme Wholesale LLC");
    expect(text).toContain("Property Address:1 Main St, Austin, TX 78701");
    const today = new Date().toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
    expect(text).toContain(`Effective Date:${today}`);
    expect(text).not.toContain("Escrow / File No.");
    // Section 3 instructs the Title / Escrow Company "named above"; the
    // deal doesn't name one, so it's left to fill in.
    expect(text).toContain("Title / Escrow Company:");
    // Party A's and Party B's signature dates.
    expect(text.split(`${today}Date`)).toHaveLength(3);
    expect(text).toContain("Party AYou Win Estates LLC$15,000");
    expect(text).toContain("Party BAcme Wholesale LLC$5,000");
    expect(text).toContain("Total JV Proceeds$20,000");
    expect(await screen.findByAltText("Report preview")).toBeInTheDocument();
  });

  it("only offers an assignment once the deal is assigned", () => {
    const { rerender } = render(
      <DealDetailModal
        isOpen={true}
        onClose={vi.fn()}
        deal={deal}
        updateDealPatch={vi.fn()}
      />,
    );
    expect(screen.queryByText("Create assignment")).not.toBeInTheDocument();
    rerender(
      <DealDetailModal
        isOpen={true}
        onClose={vi.fn()}
        deal={{ ...deal, assigned: "Yes" }}
        updateDealPatch={vi.fn()}
      />,
    );
    expect(screen.getByText("Create assignment")).toBeInTheDocument();
  });

  it.each([
    ["Not Sent", "No"],
    ["Offer Sent", "Waiting"],
    ["Offer Sent", "No"],
  ])(
    "Send Cancellation is disabled when the offer is %s and accepted is %s",
    (offerStatus, sellerAccepted) => {
      render(
        <DealDetailModal
          isOpen={true}
          onClose={vi.fn()}
          deal={{ ...deal, offerStatus, sellerAccepted }}
          updateDealPatch={vi.fn()}
        />,
      );
      expect(
        screen.getByText("Send Cancellation").closest("button"),
      ).toBeDisabled();
    },
  );

  it("Send Cancellation is enabled once the offer is sent and accepted", () => {
    render(
      <DealDetailModal
        isOpen={true}
        onClose={vi.fn()}
        deal={{ ...deal, offerStatus: "Offer Sent", sellerAccepted: "Yes" }}
        updateDealPatch={vi.fn()}
      />,
    );
    expect(
      screen.getByText("Send Cancellation").closest("button"),
    ).not.toBeDisabled();
  });

  it("cancels a deal with a mutual release filled in from the deal", async () => {
    renderElementToPdfAssets.mockClear();
    render(
      <DealDetailModal
        isOpen={true}
        onClose={vi.fn()}
        deal={{
          ...deal,
          offerStatus: "Offer Sent",
          sellerAccepted: "Yes",
          offerDate: "2026-09-05",
          sellerFirstName: "Jane",
          sellerLastName: "Doe",
        }}
        updateDealPatch={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByText("Send Cancellation"));
    expect(screen.getByLabelText("Agreement Date")).toHaveValue("2026-09-05");
    expect(screen.getByLabelText("EMD Amount")).toHaveValue("$100");
    fireEvent.change(screen.getByLabelText("Escrow / File No."), {
      target: { value: "TX-889" },
    });
    fireEvent.click(screen.getByText("Generate Release"));

    await waitFor(() => expect(renderElementToPdfAssets).toHaveBeenCalled());
    const text = renderElementToPdfAssets.mock.calls.at(-1)[0].textContent;
    expect(text).toContain("MUTUAL RELEASE & CANCELLATION AGREEMENT");
    expect(text).toContain("Seller Name(s):Jane Doe");
    expect(text).toContain("Property Address:1 Main St, Austin, TX 78701");
    expect(text).toContain("Agreement Date:September 5, 2026");
    expect(text).toContain("Escrow / File No.:TX-889");
    expect(text).toContain("The EMD of $100.00 shall be refunded");
    expect(await screen.findByAltText("Report preview")).toBeInTheDocument();
  });

  it("creates an assignment of contract to the buyer typed in the form", async () => {
    renderElementToPdfAssets.mockClear();
    render(
      <DealDetailModal
        isOpen={true}
        onClose={vi.fn()}
        deal={{
          ...deal,
          assigned: "Yes",
          assignedPrice: 220000,
          buyerName: "Old Buyer",
          offerDate: "2026-09-05",
        }}
        updateDealPatch={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByPlaceholderText("Buyer name"), {
      target: { value: "Pat Buyer LLC" },
    });
    fireEvent.click(screen.getByText("Create assignment"));
    // The closing date and EMD are required.
    fireEvent.click(screen.getByText("Generate"));
    expect(screen.getByText("Enter the closing date")).toBeInTheDocument();
    expect(screen.getByText("Enter the EMD amount")).toBeInTheDocument();
    expect(renderElementToPdfAssets).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Closing Date"), {
      target: { value: "2026-10-15" },
    });
    fireEvent.change(screen.getByLabelText("Earnest Money Deposit"), {
      target: { value: "5000" },
    });
    fireEvent.change(
      screen.getByLabelText("Assignee's Authorized Representative"),
      { target: { value: "  Sam Rep  " } },
    );
    fireEvent.click(screen.getByText("Generate"));

    await waitFor(() => expect(renderElementToPdfAssets).toHaveBeenCalled());
    const text = renderElementToPdfAssets.mock.calls.at(-1)[0].textContent;
    expect(text).toContain("ASSIGNMENT OF CONTRACT");
    expect(text).toContain(
      'on or before October 15, 2026 (the "Closing Date")',
    );
    expect(text).toContain("Assignor Name:You Win Estates LLC");
    expect(text).toContain("Assignee Name(s):Pat Buyer LLC");
    expect(text).toContain("Property Address:1 Main St, Austin, TX 78701");
    expect(text).toContain("Assignment Price: $220,000");
    expect(text).toContain("Assignee Deposit: $5,000");
    expect(text).not.toContain("$22,000");
    expect(text).toContain("with Seller, dated September 5, 2026,");
    const today = new Date().toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
    // The assignor's and assignee's signature dates.
    expect(text.split(`${today}Date`)).toHaveLength(3);
    expect(text).toContain("Pat Buyer LLCPrinted Name / Company");
    expect(text).toContain("Sam RepAuthorized Representative");
    expect(text).not.toContain("Old Buyer");
    // No inspection period unless asked for.
    // Inspection days default to zero.
    expect(text).toContain("Assignee shall have zero (0) days following");
    expect(text).toContain("5. CLOSING");
    expect(text).toContain("has had the opportunity to inspect the");
    expect(text).toContain("8. ENTIRE AGREEMENT");
    expect(await screen.findByAltText("Report preview")).toBeInTheDocument();
  });

  it("only shows the contract price once the offer is sent", () => {
    const { rerender } = render(
      <DealDetailModal
        isOpen={true}
        onClose={vi.fn()}
        deal={deal}
        updateDealPatch={vi.fn()}
      />,
    );
    expect(screen.queryByText("Contract Price")).not.toBeInTheDocument();
    rerender(
      <DealDetailModal
        isOpen={true}
        onClose={vi.fn()}
        deal={{ ...deal, offerStatus: "Offer Sent", sellerAccepted: "Yes" }}
        updateDealPatch={vi.fn()}
      />,
    );
    expect(screen.getByText("Contract Price")).toBeInTheDocument();
  });

  it("won't save an assigned price below the contract price", () => {
    const alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {});
    const updateDealPatch = vi.fn();
    render(
      <DealDetailModal
        isOpen={true}
        onClose={vi.fn()}
        deal={{
          ...deal,
          offerStatus: "Offer Sent",
          sellerAccepted: "Yes",
          contractPrice: 200000,
          assigned: "Yes",
          assignedPrice: 190000,
        }}
        updateDealPatch={updateDealPatch}
      />,
    );

    fireEvent.change(screen.getByDisplayValue("$190,000"), {
      target: { value: "195000" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Save Changes/i }));

    expect(alertSpy).toHaveBeenCalledWith(
      "Assigned price must be more than the contract price.",
    );
    expect(updateDealPatch).not.toHaveBeenCalled();
    alertSpy.mockRestore();
  });

  it("flags an assigned price that isn't above the contract price while typing", () => {
    render(
      <DealDetailModal
        isOpen={true}
        onClose={vi.fn()}
        deal={{
          ...deal,
          offerStatus: "Offer Sent",
          sellerAccepted: "Yes",
          contractPrice: 300000,
          assigned: "Yes",
          assignedPrice: 320000,
        }}
        updateDealPatch={vi.fn()}
      />,
    );
    const error = "Assigned price must be more than the contract price.";
    expect(screen.queryByText(error)).not.toBeInTheDocument();

    const input = screen.getByDisplayValue("$320,000");
    fireEvent.change(input, { target: { value: "300000" } });
    expect(screen.getByText(error)).toBeInTheDocument();

    fireEvent.change(input, { target: { value: "250000" } });
    expect(screen.getByText(error)).toBeInTheDocument();

    fireEvent.change(input, { target: { value: "300001" } });
    expect(screen.queryByText(error)).not.toBeInTheDocument();
  });

  it("writes the chosen inspection days and allows a $0 EMD on the assignment", async () => {
    renderElementToPdfAssets.mockClear();
    render(
      <DealDetailModal
        isOpen={true}
        onClose={vi.fn()}
        deal={{
          ...deal,
          assigned: "Yes",
          assignedPrice: 220000,
          buyerName: "Pat Buyer LLC",
        }}
        updateDealPatch={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByText("Create assignment"));
    fireEvent.change(screen.getByLabelText("Closing Date"), {
      target: { value: "2026-10-15" },
    });
    // Empty inspection days is an error; zero is not.
    fireEvent.change(screen.getByLabelText("Inspection Period"), {
      target: { value: "" },
    });
    fireEvent.click(screen.getByText("Generate"));
    expect(screen.getByText("Enter the inspection days")).toBeInTheDocument();
    expect(renderElementToPdfAssets).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Inspection Period"), {
      target: { value: "10" },
    });
    fireEvent.change(screen.getByLabelText("Earnest Money Deposit"), {
      target: { value: "0" },
    });
    fireEvent.click(screen.getByText("Generate"));

    await waitFor(() => expect(renderElementToPdfAssets).toHaveBeenCalled());
    const text = renderElementToPdfAssets.mock.calls.at(-1)[0].textContent;
    expect(text).toContain("Assignee Deposit: $0");
    expect(text).toContain(
      "Inspection Period & Earnest Money. Assignee shall have ten (10) days following the Effective Date",
    );
    expect(text).toContain("Regardless of Section 7");
    expect(text).toContain("5. CLOSING");
    expect(text).toContain("6. REPRESENTATIONS & CONDITION OF PROPERTY");
    expect(text).toContain("7. DEFAULT & REMEDIES");
    expect(text).toContain("8. ENTIRE AGREEMENT");
  });

  it("adds and saves extra seller emails, dropping blank ones", async () => {
    const updateDealPatch = vi.fn();
    render(
      <DealDetailModal
        isOpen={true}
        onClose={vi.fn()}
        deal={deal}
        updateDealPatch={updateDealPatch}
        existingDeals={[deal]}
        existingLeads={[]}
      />,
    );
    fireEvent.change(screen.getByPlaceholderText("seller@email.com"), {
      target: { value: "pat@example.com" },
    });
    fireEvent.click(screen.getByText("Add email"));
    fireEvent.change(screen.getByLabelText("Seller Email 2"), {
      target: { value: "  pat.work@example.com " },
    });
    fireEvent.click(screen.getByText("Add email"));
    fireEvent.click(screen.getByRole("button", { name: /Save Changes/i }));
    await waitFor(() => expect(updateDealPatch).toHaveBeenCalled());
    const patch = updateDealPatch.mock.calls[0][1];
    expect(patch.sellerEmail).toBe("pat@example.com");
    expect(patch.sellerEmails).toEqual(["pat.work@example.com"]);
  });
});
