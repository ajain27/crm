import { useEffect, useRef } from "react";

// How far the pointer travels before a press on a header becomes a drag
// (less is a click, e.g. to sort).
const DRAG_START = 6;
// Dragging this close to the edge of the table's scroller scrolls it.
const EDGE = 48;
const SCROLL_STEP = 14;

const movableHeaders = (table) => [
  ...table.querySelectorAll(":scope > thead > tr > th[data-column-id]"),
];

function scrollerOf(table) {
  let el = table.parentElement;
  while (el && el.scrollWidth <= el.clientWidth) el = el.parentElement;
  return el;
}

// Drag a column header sideways to move the column. Returns the table's
// onPointerDown; `onMove(id, targetId, after)` is called on the drop.
export function useColumnDrag(onMove) {
  const stopRef = useRef(null);
  useEffect(() => () => stopRef.current?.(), []);

  return function onPointerDown(e) {
    if (e.button > 0 || stopRef.current) return;
    if (e.target.closest("input, select, a, .col-remove-btn")) return;
    const th = e.target.closest("th[data-column-id]");
    const table = e.currentTarget;
    if (!th || th.closest("table") !== table) return;

    const startX = e.clientX;
    let x = startX;
    let dragging = false;
    let drop = null;
    let scrollTimer = null;

    const clearDrop = () => {
      drop?.th.removeAttribute("data-drop");
      drop = null;
    };
    const findDrop = () => {
      clearDrop();
      // Columns the page's own styles hide have no width: not a place to
      // drop on.
      const spots = movableHeaders(table)
        .map((cell) => ({ th: cell, rect: cell.getBoundingClientRect() }))
        .filter(({ rect }) => rect.width > 0);
      if (!spots.length) return;
      const spot =
        spots.find(({ rect }) => x < rect.right) || spots[spots.length - 1];
      if (spot.th === th) return;
      const after = x > spot.rect.left + spot.rect.width / 2;
      drop = { th: spot.th, after };
      spot.th.setAttribute("data-drop", after ? "after" : "before");
    };
    const autoScroll = () => {
      const scroller = scrollerOf(table);
      if (!scroller) return;
      const { left, right } = scroller.getBoundingClientRect();
      const step =
        x < left + EDGE ? -SCROLL_STEP : x > right - EDGE ? SCROLL_STEP : 0;
      if (!step) return;
      scroller.scrollLeft += step;
      findDrop();
    };

    const onPointerMove = (move) => {
      x = move.clientX;
      if (!dragging) {
        if (Math.abs(x - startX) < DRAG_START) return;
        dragging = true;
        table.classList.add("is-col-moving");
        th.setAttribute("data-dragging", "");
        scrollTimer = setInterval(autoScroll, 16);
      }
      findDrop();
    };
    const stop = () => {
      stopRef.current = null;
      clearInterval(scrollTimer);
      clearDrop();
      table.classList.remove("is-col-moving");
      th.removeAttribute("data-dragging");
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", stop);
      window.removeEventListener("blur", stop);
      window.removeEventListener("keydown", onKeyDown);
    };
    const onPointerUp = () => {
      const target = drop && {
        id: drop.th.dataset.columnId,
        after: drop.after,
      };
      const wasDragging = dragging;
      stop();
      if (!wasDragging) return;
      // The click that ends a drag mustn't also sort the column.
      const swallow = (click) => {
        click.stopPropagation();
        click.preventDefault();
      };
      window.addEventListener("click", swallow, { capture: true, once: true });
      setTimeout(() => window.removeEventListener("click", swallow, true), 0);
      if (target) onMove(th.dataset.columnId, target.id, target.after);
    };
    const onKeyDown = (key) => {
      if (key.key === "Escape") stop();
    };

    stopRef.current = stop;
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", stop);
    window.addEventListener("blur", stop);
    window.addEventListener("keydown", onKeyDown);
  };
}
