import { useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";
import { ActionButton } from "../elements/ModalActions";
import { isNewVersionLive } from "./newVersion";
import "./NewVersionNotice.css";
import { NEW_VERSION_TEXT } from "../../constants/strings";

const CHECK_EVERY_MS = 5 * 60 * 1000;

// Says when a newer version of the app is live, and offers to refresh. It
// never refreshes by itself: there may be unsaved work or a call going on.
export default function NewVersionNotice() {
  const [ready, setReady] = useState(false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    if (ready) return undefined;
    let alive = true;
    const check = async () => {
      if (document.visibilityState === "hidden") return;
      if ((await isNewVersionLive()) && alive) setReady(true);
    };
    const timer = setInterval(check, CHECK_EVERY_MS);
    // Coming back to a tab left open is when it's most likely out of date.
    document.addEventListener("visibilitychange", check);
    // Vite: a file loaded on demand couldn't be fetched.
    window.addEventListener("vite:preloadError", check);
    return () => {
      alive = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("vite:preloadError", check);
    };
  }, [ready]);

  if (!ready || hidden) return null;
  return (
    <div className="new-version" role="status">
      <span>{NEW_VERSION_TEXT.aNewVersionOfTheCrm}</span>
      <ActionButton
        label={NEW_VERSION_TEXT.later}
        onClick={() => setHidden(true)}
      />
      <ActionButton
        icon={RotateCcw}
        label={NEW_VERSION_TEXT.refresh}
        tone="primary"
        onClick={() => window.location.reload()}
      />
    </div>
  );
}
