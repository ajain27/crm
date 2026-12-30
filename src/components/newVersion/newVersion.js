// A tab stays on the version it was opened with. Once a newer one is live,
// the files the old one loads on demand (the dialer, About) are gone.

// This tab's own script, e.g. "/assets/index-Djd5gBL5.js" (none in dev).
const appScript = (doc) =>
  doc
    .querySelector('script[type="module"][src^="/assets/"]')
    ?.getAttribute("src") || "";

// Whether the live site now runs another version than this tab.
export async function isNewVersionLive() {
  const mine = appScript(document);
  if (!mine) return false;
  try {
    const res = await fetch("/", { cache: "no-store" });
    if (!res.ok) return false;
    const live = appScript(
      new DOMParser().parseFromString(await res.text(), "text/html"),
    );
    return Boolean(live) && live !== mine;
  } catch {
    return false; // Offline: nothing to say.
  }
}

// Whether `err` is a file loaded on demand that couldn't be fetched, as
// Chrome, Safari and Firefox put it.
export function isMissingFileError(err) {
  return /dynamically imported module|importing a module script failed|unable to preload css/i.test(
    String(err?.message || err || ""),
  );
}
