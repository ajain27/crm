import { useEffect, useRef, useState } from "react";
import {
  forgetListingPhoto,
  requestListingPhoto,
} from "../../../services/listingPhotoService";
import {
  MAX_PHOTO_DATA_URL_LENGTH,
  compressImage,
} from "../../../utils/compressImage";
import { rememberPhoto } from "./photoCache";
import { ELEMENTS_TEXT } from "../../../constants/strings.js";

// Properties already looked up by themselves in this browser, so one with
// no photo isn't looked up on every opening, and a photo the user deleted
// doesn't come back.
const LOOKED_UP_KEY = "listingPhotosLookedUp";
const MAX_REMEMBERED = 2000;

function lookedUp() {
  try {
    const list = JSON.parse(localStorage.getItem(LOOKED_UP_KEY));
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function rememberLookedUp(key) {
  try {
    const list = lookedUp().filter((k) => k !== key);
    localStorage.setItem(
      LOOKED_UP_KEY,
      JSON.stringify([...list, key].slice(-MAX_REMEMBERED)),
    );
  } catch {
    // Without storage it's just looked up again.
  }
}

// A downloaded photo (a data URL) small enough to store as one document.
async function storablePhoto(data) {
  if (data.length <= MAX_PHOTO_DATA_URL_LENGTH) return data;
  const blob = await (await fetch(data)).blob();
  return compressImage(new File([blob], "listing.jpg", { type: blob.type }));
}

// Finds the listing photo of a deal or lead that has no photos and saves
// it as its main one: by itself the first time the property is opened, or
// with `find()`. `knownUrl` is a photo Muse found with the comps; a new
// one is looked up even if the address already was.
// `status` is "", "finding", "none" or an error message.
export function useListingPhoto({
  ownerId,
  address,
  knownUrl = null,
  photos,
  photoStore,
  currentUserId,
  onChange,
}) {
  const [status, setStatus] = useState("");
  const where = String(address || "").trim();
  const canFind = Boolean(
    ownerId && where.length >= 8 && photoStore?.save && photos.length === 0,
  );
  // What the window shows now, for a lookup that finishes later.
  const now = useRef({});
  now.current = { ownerId, where, photos, onChange };
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  async function find() {
    const current = () =>
      mounted.current &&
      now.current.ownerId === ownerId &&
      now.current.where === where;
    setStatus("finding");
    try {
      const found = await requestListingPhoto(where, knownUrl);
      // Closed or on another property: the next opening gets this answer.
      if (!current()) return;
      if (!found) {
        rememberLookedUp(`${ownerId}|${where}|${knownUrl || ""}`);
        setStatus("none");
        return;
      }
      // One was added by hand meanwhile.
      if (now.current.photos.length > 0) return;
      const data = await storablePhoto(found.data);
      const photo = {
        id: crypto.randomUUID(),
        uploadedAt: new Date().toISOString(),
        sourceUrl: found.url,
      };
      await photoStore.save({
        ...photo,
        ownerId,
        userId: currentUserId,
        data,
      });
      rememberPhoto(ownerId, photo.id, data);
      if (!current()) return;
      await now.current.onChange([...now.current.photos, photo]);
      rememberLookedUp(`${ownerId}|${where}|${knownUrl || ""}`);
      if (current()) setStatus("");
    } catch (err) {
      console.warn("Couldn't add the listing photo:", err);
      if (current())
        setStatus(err.message || ELEMENTS_TEXT.couldntLoadThePhoto);
    }
  }

  useEffect(() => {
    setStatus("");
    if (
      canFind &&
      !lookedUp().includes(`${ownerId}|${where}|${knownUrl || ""}`)
    ) {
      find();
    }
    // When a property without photos opens, or Muse finds a photo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ownerId, where, knownUrl, canFind]);

  return {
    status,
    find: canFind
      ? () => {
          forgetListingPhoto(where, knownUrl);
          find();
        }
      : null,
  };
}
