import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import CommercialLeadDetailModal from "./CommercialLeadDetailModal";
import { requestPropertyHistory } from "../../services/propertyHistoryService";

vi.mock("../../services/propertyHistoryService", () => ({
  requestPropertyHistory: vi.fn(),
}));

describe("CommercialLeadDetailModal", () => {
  it("links the property to Zillow next to the address", () => {
    render(
      <CommercialLeadDetailModal
        isOpen
        onClose={vi.fn()}
        onSave={vi.fn()}
        lead={{
          id: "c1",
          name: "Plaza",
          address: "500 Commerce St, Dallas, TX 75201",
        }}
      />,
    );
    expect(screen.getByRole("link", { name: /Zillow/ })).toHaveAttribute(
      "href",
      "https://www.zillow.com/homes/500-Commerce-St-Dallas-TX-75201_rb/",
    );
  });
});

describe("CommercialLeadDetailModal map", () => {
  it("shows the saved address on a map with a Google Maps link", () => {
    render(
      <CommercialLeadDetailModal
        isOpen
        onClose={vi.fn()}
        lead={{
          id: "c1",
          name: "Starlight Hills",
          address: "1 Hill Rd, Kerrville, TX",
        }}
        onSave={vi.fn()}
      />,
    );
    expect(screen.getByText("Location")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Open in Google Maps" }),
    ).toHaveAttribute(
      "href",
      "https://www.google.com/maps/search/?api=1&query=1%20Hill%20Rd%2C%20Kerrville%2C%20TX",
    );
  });

  it("asks for an address when there isn't one", () => {
    render(
      <CommercialLeadDetailModal
        isOpen
        onClose={vi.fn()}
        lead={{ id: "c2", name: "No address yet" }}
        onSave={vi.fn()}
      />,
    );
    expect(
      screen.getByText("Add an address to see the property on the map."),
    ).toBeInTheDocument();
  });
});

describe("CommercialLeadDetailModal seller name", () => {
  it("splits an older combined name and saves first + last joined", async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(
      <CommercialLeadDetailModal
        isOpen
        onClose={vi.fn()}
        lead={{ id: "c3", name: "Park", sellerName: "Ann Bell" }}
        onSave={onSave}
      />,
    );
    expect(screen.getByDisplayValue("Ann")).toBeInTheDocument();
    const last = screen.getByDisplayValue("Bell");
    fireEvent.change(last, { target: { value: "Bellamy" } });
    fireEvent.click(screen.getByRole("button", { name: /Save Changes/ }));
    await waitFor(() => expect(onSave).toHaveBeenCalled());
    expect(onSave.mock.calls[0][0]).toMatchObject({
      firstName: "Ann",
      lastName: "Bellamy",
      sellerName: "Ann Bellamy",
    });
  });
});

describe("CommercialLeadDetailModal imported details", () => {
  it("shows Phone 2 and the file's extra columns", () => {
    render(
      <CommercialLeadDetailModal
        isOpen
        onClose={vi.fn()}
        lead={{
          id: "c4",
          name: "Princess RV Resort",
          phone: "407-375-6065",
          phone2: "407-654-5788",
          extraFields: { Sites: "120", Brochure: "https://x.example/b.pdf" },
        }}
        onSave={vi.fn()}
      />,
    );
    expect(screen.getByDisplayValue("407-654-5788")).toBeInTheDocument();
    expect(screen.getByText("More details")).toBeInTheDocument();
    expect(screen.getByText("Sites")).toBeInTheDocument();
    expect(screen.getByText("120")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "https://x.example/b.pdf" }),
    ).toBeInTheDocument();
  });
});

describe("CommercialLeadDetailModal photos", () => {
  it("shows the main photo and photo grid, and keeps them on save", async () => {
    const photos = [
      { id: "p1", uploadedAt: "2026-10-01T00:00:00.000Z" },
      { id: "p2", uploadedAt: "2026-10-01T00:00:00.000Z" },
    ];
    const photoStore = {
      save: vi.fn(),
      fetch: vi.fn(async (ownerId, id) => ({ id, data: `data:${id}` })),
      remove: vi.fn(),
    };
    const onPhotosChange = vi.fn().mockResolvedValue(undefined);
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(
      <CommercialLeadDetailModal
        isOpen
        onClose={vi.fn()}
        lead={{ id: "c9", name: "Park", photos }}
        onSave={onSave}
        photoStore={photoStore}
        onPhotosChange={onPhotosChange}
        currentUserId="u1"
      />,
    );
    expect(await screen.findByAltText("Main photo")).toHaveAttribute(
      "src",
      "data:p1",
    );
    expect(screen.getByText("Photos")).toBeInTheDocument();

    // Make the second photo main: saved at once and kept in the draft.
    fireEvent.click(
      screen.getByRole("button", { name: "Make photo 2 the main photo" }),
    );
    await waitFor(() =>
      expect(onPhotosChange).toHaveBeenCalledWith("c9", [photos[1], photos[0]]),
    );
    fireEvent.click(screen.getByRole("button", { name: /Save Changes/ }));
    await waitFor(() => expect(onSave).toHaveBeenCalled());
    expect(onSave.mock.calls[0][0].photos).toEqual([photos[1], photos[0]]);
  });

  it("has no photos section without a photo store", () => {
    render(
      <CommercialLeadDetailModal
        isOpen
        onClose={vi.fn()}
        lead={{ id: "c10", name: "Park" }}
        onSave={vi.fn()}
      />,
    );
    expect(screen.queryByText("Photos")).toBeNull();
  });

  it("keeps the main photo frame, empty, until a photo is added", () => {
    render(
      <CommercialLeadDetailModal
        isOpen
        onClose={vi.fn()}
        lead={{ id: "c11", name: "Park" }}
        onSave={vi.fn()}
        photoStore={{ save: vi.fn(), fetch: vi.fn(), remove: vi.fn() }}
        onPhotosChange={vi.fn()}
        currentUserId="u1"
      />,
    );
    expect(screen.getByText("No photo yet")).toBeInTheDocument();
    expect(screen.getByText("0 of 5 photos")).toBeInTheDocument();
  });
});

describe("CommercialLeadDetailModal history", () => {
  it("looks up the property's history when asked and shows it in the Property History tab", async () => {
    requestPropertyHistory.mockResolvedValue({
      timeline: [],
      sales: [
        { date: "2019-05-01", price: 900000, heldYears: null, change: null },
      ],
      taxes: [],
    });
    render(
      <CommercialLeadDetailModal
        isOpen
        onClose={vi.fn()}
        onSave={vi.fn()}
        lead={{ id: "c1", address: "500 Commerce St, Dallas, TX 75201" }}
      />,
    );
    fireEvent.click(screen.getByRole("tab", { name: "Property History" }));
    fireEvent.click(screen.getByRole("button", { name: "Load history" }));
    expect(await screen.findByText("$900,000")).toBeInTheDocument();
    expect(requestPropertyHistory).toHaveBeenCalledWith(
      "500 Commerce St, Dallas, TX 75201",
    );
  });

  it("analyzes a commercial lead's wholesale and novation numbers", () => {
    render(
      <CommercialLeadDetailModal
        isOpen
        onClose={vi.fn()}
        lead={{ id: "c1", address: "9 Market St, Dallas, TX 75201" }}
        onSave={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Analyze" }));
    expect(
      screen.getByText("How much work does the property need?"),
    ).toBeInTheDocument();
  });
});
