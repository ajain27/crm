// Which fields hold ordinary writing. Names, addresses, emails, links,
// amounts and searches must stay exactly as typed.
const EXACT_FIELD =
  /name|address|street|city|county|\bstate\b|zip|e-?mail|phone|\burl\b|link|website|https?:|search|filter|user|password|login|company|\bllc\b|agent|officer|\bentity\b|owner|parcel|\bapn\b|legal|\bcode\b|\bdate\b|[$%]|\d|amount|price|sq ?ft|lot ?size|\bid\b/i;

function labelOf(field) {
  if (field.labels?.length)
    return [...field.labels].map((label) => label.textContent).join(" ");
  // Label and field side by side in a wrapper, without being tied together.
  const text = field.parentElement?.textContent || "";
  return text.length <= 60 ? text : "";
}

/** Whether spelling should be corrected in this element. */
export function isWritingField(field) {
  if (!field || field.readOnly || field.disabled) return false;
  if (field.closest?.('[data-autocorrect="off"]')) return false;
  if (field.tagName === "TEXTAREA") return true;
  if (field.tagName !== "INPUT" || field.type !== "text") return false;
  if (field.inputMode && field.inputMode !== "text") return false;
  if (field.getAttribute("role") === "combobox") return false;

  const description = [
    field.name,
    field.id,
    field.placeholder,
    field.getAttribute("aria-label"),
    labelOf(field),
  ]
    .filter(Boolean)
    .join(" ")
    // agentName, FIRST_NAME → separate words.
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/_/g, " ");
  // With nothing to tell what it's for, leave it alone.
  return /[a-z]/i.test(description) && !EXACT_FIELD.test(description);
}
