import { useMemo, useSyncExternalStore } from "react";

// Column choices ({ order, hidden }, by column id) are kept per table, in
// this browser only, like the column widths (useColumnResize).
const storageId = (key) => `columnPrefs:${key}`;
const listeners = new Set();
// Used only when storage is unavailable (private mode).
const unsaved = new Map();

function readRaw(key) {
  if (!key) return null;
  if (unsaved.has(key)) return unsaved.get(key);
  try {
    return localStorage.getItem(storageId(key));
  } catch {
    return null;
  }
}

function write(key, prefs) {
  const raw = prefs ? JSON.stringify(prefs) : null;
  try {
    if (raw) localStorage.setItem(storageId(key), raw);
    else localStorage.removeItem(storageId(key));
    unsaved.delete(key);
  } catch {
    unsaved.set(key, raw);
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function parsePrefs(raw) {
  try {
    const prefs = JSON.parse(raw) || {};
    return {
      order: Array.isArray(prefs.order) ? prefs.order : [],
      hidden: Array.isArray(prefs.hidden) ? prefs.hidden : [],
    };
  } catch {
    return { order: [], hidden: [] };
  }
}

// Every column in the order to show it, removed ones included. Pinned
// columns (checkboxes, row buttons) keep their place and the others fill the
// places between. A column the saved order doesn't know (added since) goes
// after the one it follows by default.
export function orderColumns(columns, order) {
  const movable = columns.filter((c) => !c.pinned);
  const byId = new Map(movable.map((c) => [c.id, c]));
  const ids = [...new Set(order)].filter((id) => byId.has(id));
  movable.forEach((column, i) => {
    if (ids.includes(column.id)) return;
    const before = i > 0 ? ids.indexOf(movable[i - 1].id) : -1;
    ids.splice(before + 1, 0, column.id);
  });
  let next = 0;
  return columns.map((c) => (c.pinned ? c : byId.get(ids[next++])));
}

// The order and removed columns of one table. `columns` are its columns in
// their default order: { id, index, pinned, keep }.
export function useTableColumns(key, columns) {
  const raw = useSyncExternalStore(subscribe, () => readRaw(key));
  const prefs = useMemo(() => parsePrefs(raw), [raw]);

  const ordered = orderColumns(columns, prefs.order);
  const isHidden = (c) => !c.pinned && !c.keep && prefs.hidden.includes(c.id);
  const visible = ordered.filter((c) => !isHidden(c));
  const hidden = ordered.filter(isHidden);
  const orderIds = ordered.filter((c) => !c.pinned).map((c) => c.id);

  return {
    visible,
    hidden,
    // Puts a column just before or after another.
    move(id, targetId, after) {
      if (id === targetId) return;
      const order = orderIds.filter((other) => other !== id);
      const at = order.indexOf(targetId);
      if (at === -1) return;
      order.splice(after ? at + 1 : at, 0, id);
      write(key, { ...prefs, order });
    },
    remove: (id) =>
      write(key, { ...prefs, hidden: [...new Set([...prefs.hidden, id])] }),
    restore: (id) =>
      write(key, { ...prefs, hidden: prefs.hidden.filter((h) => h !== id) }),
    reset: () => write(key, null),
  };
}
