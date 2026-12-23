import { Children, Fragment, createContext, isValidElement } from "react";

// What a ResizableTable tells its rows: { columns, visible, remove, step }.
export const TableColumnsContext = createContext(null);

// A row's cells, with fragments opened up and empty slots dropped.
export function flattenCells(children) {
  return Children.toArray(children).flatMap((child) =>
    isValidElement(child) && child.type === Fragment
      ? flattenCells(child.props.children)
      : [child],
  );
}

// The text a header shows; decorations (aria-hidden, e.g. ▲) don't count.
function textOf(node) {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (!isValidElement(node) || node.props["aria-hidden"]) return "";
  return textOf(node.props.children);
}

function findHeaderRow(children) {
  for (const child of flattenCells(children)) {
    if (isValidElement(child) && child.type === "thead") {
      return flattenCells(child.props.children)[0];
    }
  }
  return null;
}

// The table's columns, read from its header row, in their default order. A
// column is known by its header's text. One without any (checkboxes, row
// buttons) is pinned: it can't be moved or removed. A header can also set
// data-column="fixed" (pinned) or "keep" (can move, can't be removed).
export function columnsOf(children) {
  const seen = new Map();
  return flattenCells(findHeaderRow(children)?.props.children).map(
    (th, index) => {
      const label = textOf(th).trim();
      const rule = th.props?.["data-column"];
      const name = label || "(no name)";
      const count = (seen.get(name) || 0) + 1;
      seen.set(name, count);
      return {
        id: count > 1 ? `${name} #${count}` : name,
        index,
        label,
        className: th.props?.className || "",
        pinned: !label || rule === "fixed",
        keep: rule === "keep",
      };
    },
  );
}
