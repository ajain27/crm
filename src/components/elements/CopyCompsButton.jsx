import { useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";
import { ELEMENTS_TEXT } from "../../constants/strings";
import "./CopyCompsButton.css";

// Copies every comp at once as plain text that pastes the same anywhere;
// a check shows for a moment once it has. `getText` returns the text.
export default function CopyCompsButton({ getText }) {
  const [state, setState] = useState(null); // null | "copied" | "failed"
  useEffect(() => {
    if (!state) return undefined;
    const timer = setTimeout(() => setState(null), 2000);
    return () => clearTimeout(timer);
  }, [state]);

  async function handleClick() {
    try {
      await navigator.clipboard.writeText(getText());
      setState("copied");
    } catch {
      setState("failed");
    }
  }

  return (
    <button type="button" className="copy-comps-btn" onClick={handleClick}>
      {state === "copied" ? <Check size={13} /> : <Copy size={13} />}
      {state === "copied"
        ? ELEMENTS_TEXT.copied
        : state === "failed"
          ? ELEMENTS_TEXT.couldntCopy
          : ELEMENTS_TEXT.copyComps}
    </button>
  );
}
