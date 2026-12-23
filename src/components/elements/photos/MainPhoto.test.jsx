import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import MainPhoto from "./MainPhoto";
import { clearPhotoCache } from "./photoCache";
import { requestListingPhoto } from "../../../services/listingPhotoService";

vi.mock("../../../services/listingPhotoService", () => ({
  requestListingPhoto: vi.fn(),
  forgetListingPhoto: vi.fn(),
}));

const store = {
  fetch: vi.fn(async (dealId, id) => ({ id, data: `data:${id}` })),
};

const deal = {
  id: "d1",
  photos: [
    { id: "p1", uploadedAt: "2026-10-01T00:00:00.000Z" },
    { id: "p2", uploadedAt: "2026-10-01T00:00:00.000Z" },
  ],
};

// jsdom has no PointerEvent; a MouseEvent carries the position.
const pointer = (el, type, clientX, clientY) =>
  fireEvent(el, new MouseEvent(type, { bubbles: true, clientX, clientY }));

describe("MainPhoto", () => {
  beforeEach(() => clearPhotoCache());

  describe("the listing photo", () => {
    const FOUND = {
      url: "https://photos.zillowstatic.com/fp/a.jpg",
      data: "data:a",
    };
    const renderEmpty = (photos = []) => {
      const onChange = vi.fn(async () => {});
      const photoStore = { ...store, save: vi.fn(async () => {}) };
      render(
        <MainPhoto
          ownerId="d1"
          photos={photos}
          photoStore={photoStore}
          onChange={onChange}
          address="1 Main St, Austin, TX"
          currentUserId="u1"
        />,
      );
      return { onChange, photoStore };
    };
    beforeEach(() => {
      localStorage.clear();
      requestListingPhoto.mockReset();
    });

    it("is found and saved when there are no photos, once", async () => {
      requestListingPhoto.mockResolvedValue(FOUND);
      const { onChange, photoStore } = renderEmpty();
      await waitFor(() =>
        expect(onChange).toHaveBeenCalledWith([
          expect.objectContaining({ sourceUrl: FOUND.url }),
        ]),
      );
      expect(photoStore.save).toHaveBeenCalledWith(
        expect.objectContaining({
          ownerId: "d1",
          userId: "u1",
          data: "data:a",
        }),
      );
      // Deleted later, it doesn't come back by itself.
      await waitFor(() =>
        expect(localStorage.getItem("listingPhotosLookedUp")).toContain("d1"),
      );
      renderEmpty();
      expect(requestListingPhoto).toHaveBeenCalledTimes(1);
    });

    it("isn't looked for when there's a photo", () => {
      renderEmpty(deal.photos);
      expect(requestListingPhoto).not.toHaveBeenCalled();
    });

    it("says why it couldn't be loaded, and can be tried again", async () => {
      requestListingPhoto.mockRejectedValueOnce(new Error("Out of credits."));
      const { onChange } = renderEmpty();
      expect(await screen.findByText("Out of credits.")).toBeInTheDocument();
      requestListingPhoto.mockResolvedValue(FOUND);
      fireEvent.click(screen.getByText("Find photo"));
      await waitFor(() => expect(onChange).toHaveBeenCalled());
    });
  });

  it("shows the first photo, centered", async () => {
    render(
      <MainPhoto
        ownerId="d1"
        photos={deal.photos}
        photoStore={store}
        onChange={vi.fn()}
      />,
    );
    const img = await screen.findByAltText("Main photo");
    expect(img).toHaveAttribute("src", "data:p1");
    expect(img.style.objectPosition).toBe("50% 50%");
  });

  it("saves where the photo is dragged to", async () => {
    const onChange = vi.fn().mockResolvedValue(undefined);
    const { container } = render(
      <MainPhoto
        ownerId="d1"
        photos={deal.photos}
        photoStore={store}
        onChange={onChange}
      />,
    );
    await screen.findByAltText("Main photo");
    const frame = container.querySelector(".ddm-main-photo");
    frame.getBoundingClientRect = () => ({ width: 200, height: 100 });

    // Dragging 50px left in a 200px-wide frame shows 25% more of the right.
    pointer(frame, "pointerdown", 100, 50);
    pointer(frame, "pointermove", 50, 50);
    pointer(frame, "pointerup", 50, 50);

    await waitFor(() => expect(onChange).toHaveBeenCalled());
    expect(onChange).toHaveBeenCalledWith([
      { ...deal.photos[0], focus: { x: 75, y: 50 } },
      deal.photos[1],
    ]);
  });

  it("shows an empty frame without photos", () => {
    const { container } = render(
      <MainPhoto
        ownerId="d2"
        photos={[]}
        photoStore={store}
        onChange={vi.fn()}
      />,
    );
    expect(container.querySelector(".ddm-main-photo.is-empty")).not.toBeNull();
    expect(screen.getByText("No photo yet")).toBeInTheDocument();
  });
});
