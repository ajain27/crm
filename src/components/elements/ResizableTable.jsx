import { Plus } from "lucide-react";
import { useColumnDrag } from "../../hooks/useColumnDrag";
import { useColumnResize } from "../../hooks/useColumnResize";
import { useTableColumns } from "../../hooks/useTableColumns";
import { TableColumnsContext, columnsOf } from "./tableColumns";
import { ELEMENTS_TEXT } from "../../constants/strings";

// The app's <table>. Its columns can be:
// - resized, by dragging the right edge of a header (double-click resets);
// - moved, by dragging a header sideways (or Alt + ← → on a focused one);
// - removed, with the × on a header. Nothing is deleted: removed columns are
//   listed above the table, to add back.
// Rows must be <TableRow> (header row included), which places the cells.
//
// Widths, order and removed columns are remembered in this browser under
// `resizeKey`, one per table; `columnsKey` keeps the order and removed
// columns separately (e.g. per county list). In the mobile card layout
// (acc-card) the set widths are ignored.
export default function ResizableTable({
  resizeKey,
  columnsKey = resizeKey,
  className = "",
  children,
  ...props
}) {
  const columns = columnsOf(children);
  const { visible, hidden, move, remove, restore, reset } = useTableColumns(
    columnsKey,
    columns,
  );
  const tableRef = useColumnResize(resizeKey, {
    shown: visible.map((c) => c.index),
    total: columns.length,
  });
  const onPointerDown = useColumnDrag(move);

  // Moves a column one place, past any the page's own styles hide.
  function step(id, by) {
    const ids = [
      ...tableRef.current.querySelectorAll(
        ":scope > thead > tr > th[data-column-id]",
      ),
    ]
      .filter((th) => getComputedStyle(th).display !== "none")
      .map((th) => th.dataset.columnId);
    const target = ids[ids.indexOf(id) + by];
    if (target) move(id, target, by > 0);
  }

  return (
    <TableColumnsContext.Provider value={{ visible, remove, step }}>
      <table
        ref={tableRef}
        className={`${className} is-col-resizable`.trim()}
        onPointerDown={onPointerDown}
        {...props}
      >
        {hidden.length > 0 && (
          <caption className="removed-columns">
            <div className="removed-columns-bar">
              <span>{ELEMENTS_TEXT.removedColumns}</span>
              {hidden.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className="removed-columns-btn"
                  onClick={() => restore(c.id)}
                  aria-label={ELEMENTS_TEXT.addBackColumn(c.label)}
                  title={ELEMENTS_TEXT.addThisColumnBack}
                >
                  <Plus size={12} />
                  {c.label}
                </button>
              ))}
              <button
                type="button"
                className="removed-columns-reset"
                onClick={reset}
                title={ELEMENTS_TEXT.showEveryColumnInTheOriginal}
              >
                {ELEMENTS_TEXT.resetColumns}
              </button>
            </div>
          </caption>
        )}
        {children}
      </table>
    </TableColumnsContext.Provider>
  );
}
