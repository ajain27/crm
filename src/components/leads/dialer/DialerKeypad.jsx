import { useEffect, useRef } from "react";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"];
const KEY_NAMES = { "*": "Star", "#": "Pound" };

// The phone keypad for a live call: phone menus ("press 1 for…") and
// extensions. Keys can be clicked, or typed while the keypad has the focus,
// which it takes when it opens.
export default function DialerKeypad({ digits, onPress }) {
  const padRef = useRef(null);
  useEffect(() => padRef.current?.focus(), []);

  function typeKey(e) {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    if (!KEYS.includes(e.key)) return;
    e.preventDefault();
    onPress(e.key);
  }

  return (
    <div
      ref={padRef}
      className="dialer-keypad"
      role="group"
      aria-label="Keypad"
      tabIndex={-1}
      onKeyDown={typeKey}
    >
      <div className="dialer-keypad-digits" aria-label="Keys pressed">
        {digits || "Click or type the keys"}
      </div>
      {KEYS.map((key) => (
        <button
          key={key}
          type="button"
          className="dialer-key"
          aria-label={KEY_NAMES[key]}
          onClick={() => onPress(key)}
        >
          {key}
        </button>
      ))}
    </div>
  );
}
