import { cloneElement, useContext } from "react";
import { X } from "lucide-react";
import { TableColumnsContext, flattenCells } from "./tableColumns";
import { ELEMENTS_TEXT } from "../../constants/strings";

const isCardOnly = (cell) =>
  String(cell.props?.className || "").includes("acc-col-card-only");

// A header or body row of a ResizableTable (or AccordionTable), used in place
// of <tr>. Write its cells in the header's default order, one per column; it
// shows them in the order the user set, without the columns they removed.
// Card-only cells (acc-col-card-only) belong to no column and stay with the
// cell before them. `tag` is added to the row's first named column, whichever
// that is. Outside a ResizableTable it's a plain <tr>. For rows whose cells
// span columns, see TableSummaryRow.
export default function TableRow({ tag, children, ...props }) {
  const table = useContext(TableColumnsContext);
  if (!table) return <tr {...props}>{children}</tr>;

  // Each column's cell, and the card-only cells after it.
  const cells = [];
  const extras = new Map();
  flattenCells(children).forEach((cell) => {
    if (isCardOnly(cell)) {
      const at = cells.length - 1;
      extras.set(at, [...(extras.get(at) || []), cell]);
    } else cells.push(cell);
  });

  const isHeader =
    cells[0]?.type === "th" || cells.some((c) => c.type === "th");
  const tagged = tag && table.visible.find((c) => !c.pinned);
  const shown = new Set(table.visible.map((c) => c.index));

  return (
    <tr {...props}>
      {extras.get(-1)}
      {table.visible.flatMap((column) => {
        const cell = cells[column.index];
        if (!cell) return [];
        const key = column.id;
        let shownCell = cloneElement(cell, { key });
        if (isHeader && !column.pinned) {
          shownCell = headerCell(cell, column, table);
        } else if (column === tagged) {
          shownCell = cloneElement(cell, { key }, cell.props.children, tag);
        }
        return [shownCell, ...(extras.get(column.index) || [])];
      })}
      {/* Card-only cells stay when the column before them is removed. */}
      {[...extras].flatMap(([at, extra]) =>
        at >= 0 && !shown.has(at) ? extra : [],
      )}
    </tr>
  );
}

function headerCell(th, column, table) {
  const { id, label, keep } = column;
  // Something must be left to show.
  const canRemove =
    !keep && table.visible.filter((c) => !c.pinned || c.label).length > 1;
  return cloneElement(
    th,
    {
      key: id,
      "data-column-id": id,
      "aria-label": label,
      title: th.props.title || ELEMENTS_TEXT.dragToMoveThisColumn,
      onKeyDown: (e) => {
        if (!e.altKey || !["ArrowLeft", "ArrowRight"].includes(e.key)) return;
        e.preventDefault();
        table.step(id, e.key === "ArrowRight" ? 1 : -1);
      },
    },
    th.props.children,
    canRemove && (
      <button
        type="button"
        className="col-remove-btn"
        aria-label={ELEMENTS_TEXT.removeColumn(label)}
        title={ELEMENTS_TEXT.removeThisColumnAltMovesIt}
        onClick={(e) => {
          e.stopPropagation();
          table.remove(id);
        }}
      >
        <X size={12} />
      </button>
    ),
  );
}

// A totals or group row: `label` (a cell) starts the row and spans the
// columns up to the first that has a value; `values` ({ [column]: content })
// stay under their columns wherever those are moved. The table's first column
// should be data-column="fixed". `skipClass` is the class of columns the
// table's own styles hide in table view.
export function TableSummaryRow({ label, values, skipClass, ...props }) {
  const table = useContext(TableColumnsContext);
  const columns = (table?.visible || []).filter(
    (c) => !skipClass || !c.className.includes(skipClass),
  );
  const firstValue = columns.findIndex((c) => c.id in values);
  const span = Math.max(1, firstValue === -1 ? columns.length : firstValue);
  return (
    <tr {...props}>
      {cloneElement(label, { colSpan: span })}
      {columns.slice(span).map((c) =>
        c.id in values ? (
          <td key={c.id} data-label={c.label}>
            {values[c.id]}
          </td>
        ) : (
          <td key={c.id} className="acc-col-hide-mobile" />
        ),
      )}
    </tr>
  );
}
