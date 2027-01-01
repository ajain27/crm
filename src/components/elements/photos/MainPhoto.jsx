import { useEffect, useRef, useState } from "react";
import { ImageOff, Loader2, Move } from "lucide-react";
import { loadPhoto } from "./photoCache";
import { useListingPhoto } from "./useListingPhoto";
import { ELEMENTS_TEXT } from "../../../constants/strings";

const clamp = (n) => Math.min(100, Math.max(0, n));

// A deal's or lead's main photo (the first in its list), large — or an
// empty frame saying there's no photo yet. Dragging
// inside it moves which part of the photo shows in the frame; the position
// is saved on that photo (`focus: { x, y }` in percent) with
// `onChange(photos)` when the drag ends. With an `address`, a property
// without photos gets its listing photo (see useListingPhoto).
export default function MainPhoto({
  ownerId,
  photos: photoList,
  photoStore,
  onChange,
  address,
  listingPhotoUrl,
  currentUserId,
}) {
  const photos = Array.isArray(photoList) ? photoList : [];
  const main = photos[0];
  const [data, setData] = useState(null);
  const [focus, setFocus] = useState(null);
  const drag = useRef(null);
  const listing = useListingPhoto({
    ownerId,
    address,
    knownUrl: listingPhotoUrl,
    photos,
    photoStore,
    currentUserId,
    onChange,
  });

  useEffect(() => {
    if (!main) return;
    let cancelled = false;
    setData(null);
    loadPhoto(photoStore, ownerId, main.id).then((d) => {
      if (!cancelled) setData(d);
    });
    return () => {
      cancelled = true;
    };
  }, [ownerId, main?.id, photoStore]);

  // A saved position replaces one being dragged once it's stored.
  useEffect(() => setFocus(null), [main?.id, main?.focus?.x, main?.focus?.y]);

  // No photos yet: the same frame, empty, so the window's layout doesn't
  // change when the first photo is added.
  if (!main) {
    return (
      <div className="ddm-main-photo is-empty">
        {listing.status === "finding" ? (
          <>
            <Loader2 size={24} className="spin" />
            <span>{ELEMENTS_TEXT.lookingForTheListingPhoto}</span>
          </>
        ) : (
          <>
            <ImageOff size={24} />
            <span>
              {listing.status === "none"
                ? ELEMENTS_TEXT.noListingPhotoFound
                : ELEMENTS_TEXT.noPhotoYet}
            </span>
            {listing.status && listing.status !== "none" && (
              <span className="ddm-main-photo-error">{listing.status}</span>
            )}
            {listing.find && (
              <button
                type="button"
                className="secondary-btn"
                onClick={listing.find}
              >
                {ELEMENTS_TEXT.findPhoto}
              </button>
            )}
          </>
        )}
      </div>
    );
  }
  const current = focus || { x: main.focus?.x ?? 50, y: main.focus?.y ?? 50 };

  function handlePointerDown(e) {
    if (!data) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    drag.current = {
      startX: e.clientX,
      startY: e.clientY,
      from: current,
      width: rect.width || 1,
      height: rect.height || 1,
      moved: false,
    };
  }

  function handlePointerMove(e) {
    const d = drag.current;
    if (!d) return;
    // Dragging the photo right shows more of its left side.
    const next = {
      x: Math.round(clamp(d.from.x - ((e.clientX - d.startX) / d.width) * 100)),
      y: Math.round(
        clamp(d.from.y - ((e.clientY - d.startY) / d.height) * 100),
      ),
    };
    d.moved = d.moved || next.x !== d.from.x || next.y !== d.from.y;
    setFocus(next);
  }

  async function handlePointerUp() {
    const d = drag.current;
    drag.current = null;
    if (!d?.moved || !focus) return;
    try {
      await onChange(
        photos.map((p) =>
          p.id === main.id ? { ...p, focus: { x: focus.x, y: focus.y } } : p,
        ),
      );
    } catch (error) {
      console.error("Failed to save the photo position", error);
      setFocus(null);
    }
  }

  return (
    <div
      className="ddm-main-photo"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      title={ELEMENTS_TEXT.dragToAdjustWhichPartOf}
    >
      {data ? (
        <>
          <img
            src={data}
            alt={ELEMENTS_TEXT.mainPhoto}
            draggable={false}
            style={{ objectPosition: `${current.x}% ${current.y}%` }}
          />
          <span className="ddm-main-photo-hint">
            <Move size={12} /> {ELEMENTS_TEXT.dragToAdjust}
          </span>
        </>
      ) : (
        <Loader2 size={22} className="spin" />
      )}
    </div>
  );
}
