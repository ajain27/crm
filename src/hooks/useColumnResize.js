import { useLayoutEffect, useRef } from "react";
import { APP_TEXT } from "../constants/strings.js";

const MIN_WIDTH = 40;
// For a column added back after the others were resized without it.
const DEFAULT_WIDTH = 140;
const HANDLE_CLASS = "col-resize-handle";

// Widths are kept per table and per column count (a table can have more
// or fewer columns, e.g. the read-only PPC view), in this browser only. They're
// saved in the columns' default order, removed ones included, so each column
// keeps its width when it's moved, or removed and added back.
const storageId = (key, count) => `columnWidths:${key}:${count}`;

function readWidths(key, count) {
  try {
    const widths = JSON.parse(localStorage.getItem(storageId(key, count)));
    return Array.isArray(widths) && widths.length === count ? widths : null;
  } catch {
    return null;
  }
}

function writeWidths(key, widths) {
  try {
    if (widths) {
      localStorage.setItem(
        storageId(key, widths.length),
        JSON.stringify(widths),
      );
    }
  } catch {
    // Storage can be unavailable (private mode); widths just won't persist.
  }
}

function clearWidths(key, count) {
  try {
    localStorage.removeItem(storageId(key, count));
  } catch {
    // Nothing saved to clear.
  }
}

const headerCells = (table) => [
  ...table.querySelectorAll(":scope > thead > tr > th"),
];

// Fixed layout keeps the columns in their set proportions. The table still
// fills its card when the columns add up to less (narrowing one never leaves
// a gap on the right), and is as wide as its columns when they add up to
// more, so widening one scrolls instead of squeezing the others.
function applyWidths(table, widths) {
  headerCells(table).forEach((th, i) => {
    th.style.width = `${widths[i]}px`;
  });
  table.style.tableLayout = "fixed";
  table.style.width = `${widths.reduce((sum, w) => sum + w, 0)}px`;
  table.style.minWidth = "100%";
}

function resetWidths(table) {
  headerCells(table).forEach((th) => {
    th.style.width = "";
  });
  table.style.tableLayout = "";
  table.style.width = "";
  table.style.minWidth = "";
}

// Drag the right edge of a column header to resize that column;
// double-click the edge to go back to automatic widths. Attach the
// returned ref to the <table>. Handles are added to the header cells
// directly, so the table's own markup doesn't change.
//
// `shown` lists the default position of each column in the order shown, and
// `total` counts them all; without them, columns are taken as they stand.
export function useColumnResize(storageKey, { shown, total } = {}) {
  const tableRef = useRef(null);
  const layoutRef = useRef(null);
  // Whether a column is being dragged right now.
  const draggingRef = useRef(false);

  // Runs after every render: the header can re-render with different
  // columns, and new cells need handles and their saved widths.
  useLayoutEffect(() => {
    const table = tableRef.current;
    if (!table || !storageKey) return;
    // A drag that ended without its handle hearing (the header re-rendered,
    // the pointer was released elsewhere) mustn't leave the resize cursor
    // on the whole table.
    if (!draggingRef.current) table.classList.remove("is-col-resizing");
    const cells = headerCells(table);
    layoutRef.current =
      shown?.length === cells.length
        ? { shown, total }
        : { shown: cells.map((_, i) => i), total: cells.length };

    cells.forEach((th) => {
      if (th.querySelector(`:scope > .${HANDLE_CLASS}`)) return;
      const handle = document.createElement("span");
      handle.className = HANDLE_CLASS;
      handle.title = APP_TEXT.dragToResizeDoubleClickTo;
      handle.setAttribute("aria-hidden", "true");
      // Keep header clicks (sorting, select all) from firing.
      handle.addEventListener("click", (e) => e.stopPropagation());
      handle.addEventListener("dblclick", (e) => {
        e.stopPropagation();
        clearWidths(storageKey, layoutRef.current.total);
        resetWidths(table);
      });
      handle.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const headers = headerCells(table);
        const index = headers.indexOf(th);
        const widths = headers.map(
          (cell) => cell.getBoundingClientRect().width,
        );
        const startX = e.clientX;
        const startWidth = widths[index];
        handle.setPointerCapture?.(e.pointerId);
        draggingRef.current = true;
        table.classList.add("is-col-resizing");

        const onMove = (move) => {
          widths[index] = Math.max(
            MIN_WIDTH,
            Math.round(startWidth + move.clientX - startX),
          );
          applyWidths(table, widths);
        };
        // However the drag ends: released, cancelled, or the pointer lost
        // (e.g. the handle left the page).
        const onUp = () => {
          if (!draggingRef.current) return;
          draggingRef.current = false;
          handle.removeEventListener("pointermove", onMove);
          handle.removeEventListener("pointerup", onUp);
          handle.removeEventListener("pointercancel", onUp);
          handle.removeEventListener("lostpointercapture", onUp);
          window.removeEventListener("pointerup", onUp);
          window.removeEventListener("blur", onUp);
          table.classList.remove("is-col-resizing");
          const layout = layoutRef.current;
          const all =
            readWidths(storageKey, layout.total) ||
            Array(layout.total).fill(null);
          layout.shown.forEach((column, i) => {
            all[column] = Math.round(widths[i]);
          });
          writeWidths(storageKey, all);
        };
        handle.addEventListener("pointermove", onMove);
        handle.addEventListener("pointerup", onUp);
        handle.addEventListener("pointercancel", onUp);
        handle.addEventListener("lostpointercapture", onUp);
        window.addEventListener("pointerup", onUp);
        window.addEventListener("blur", onUp);
      });
      th.appendChild(handle);
    });

    const layout = layoutRef.current;
    const saved = readWidths(storageKey, layout.total);
    if (saved) {
      applyWidths(
        table,
        layout.shown.map((column) => saved[column] ?? DEFAULT_WIDTH),
      );
    }
    // No widths saved for this set of columns: drop any left from another.
    else if (!table.classList.contains("is-col-resizing")) resetWidths(table);
  });

  return tableRef;
}
