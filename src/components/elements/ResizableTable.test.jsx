import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import ResizableTable from "./ResizableTable";
import TableRow, { TableSummaryRow } from "./TableRow";
import { orderColumns } from "../../hooks/useTableColumns";

function Table() {
  return (
    <ResizableTable resizeKey="test-table" className="compact-table">
      <thead>
        <TableRow>
          <th>Address</th>
          <th>Seller</th>
        </TableRow>
      </thead>
      <tbody>
        <TableRow>
          <td>1 Main St</td>
          <td>Ann</td>
        </TableRow>
      </tbody>
    </ResizableTable>
  );
}

describe("ResizableTable", () => {
  beforeEach(() => localStorage.clear());

  it("adds a resize handle to every header and keeps its classes", () => {
    const { container } = render(<Table />);
    const table = container.querySelector("table");
    expect(table).toHaveClass("compact-table", "is-col-resizable");
    expect(table.querySelectorAll("th > .col-resize-handle")).toHaveLength(2);
  });

  it("remembers a dragged width for the same table", () => {
    const { unmount } = render(<Table />);
    const handle = screen
      .getByRole("columnheader", { name: "Address" })
      .querySelector(".col-resize-handle");
    // jsdom has no PointerEvent; a MouseEvent carries the position.
    const pointer = (type, clientX) =>
      fireEvent(handle, new MouseEvent(type, { bubbles: true, clientX }));
    pointer("pointerdown", 0);
    pointer("pointermove", 260);
    pointer("pointerup", 260);
    unmount();

    render(<Table />);
    expect(
      screen.getByRole("columnheader", { name: "Address" }).style.width,
    ).toBe("260px");
  });

  it("drops the resize cursor however the drag ends", () => {
    const { container } = render(<Table />);
    const table = container.querySelector("table");
    const handle = table.querySelector(".col-resize-handle");
    fireEvent(handle, new MouseEvent("pointerdown", { bubbles: true }));
    expect(table).toHaveClass("is-col-resizing");
    // Released away from the handle, which never hears it.
    fireEvent(window, new MouseEvent("pointerup"));
    expect(table).not.toHaveClass("is-col-resizing");

    fireEvent(handle, new MouseEvent("pointerdown", { bubbles: true }));
    fireEvent(handle, new MouseEvent("lostpointercapture"));
    expect(table).not.toHaveClass("is-col-resizing");
  });

  it("still fills its card when the saved columns are narrower", () => {
    localStorage.setItem("columnWidths:test-table:2", JSON.stringify([80, 60]));
    const { container } = render(<Table />);
    const table = container.querySelector("table");
    expect(table.style.width).toBe("140px");
    expect(table.style.minWidth).toBe("100%");
  });
});

describe("moving and removing columns", () => {
  beforeEach(() => localStorage.clear());

  function Leads({ onSort, notes = true, columnsKey }) {
    return (
      <ResizableTable resizeKey="leads" columnsKey={columnsKey}>
        <thead>
          <TableRow>
            <th>
              <input type="checkbox" aria-label="Select all" />
            </th>
            <th data-column="keep">Seller</th>
            <>
              <th>
                <button onClick={onSort}>
                  Price <span aria-hidden="true">▲</span>
                </button>
              </th>
              {notes && <th>Notes</th>}
            </>
            <th></th>
          </TableRow>
        </thead>
        <tbody>
          <TableRow tag={<b>In CRM</b>}>
            <td>[ ]</td>
            <td>Ann</td>
            <>
              <td>$5</td>
              <td className="acc-col-card-only">card</td>
              {notes && <td>Call back</td>}
            </>
            <td>Delete</td>
          </TableRow>
        </tbody>
      </ResizableTable>
    );
  }

  const cellTexts = (container, selector) =>
    [...container.querySelectorAll(selector)].map((c) => c.textContent.trim());
  const body = (container) => cellTexts(container, "tbody td");
  const ids = (container) =>
    [...container.querySelectorAll("th[data-column-id]")].map(
      (th) => th.dataset.columnId,
    );

  // Lays the headers out 100px wide each, as jsdom has no layout.
  function drag(container, name, toX) {
    const headers = [...container.querySelectorAll("th")];
    headers.forEach((th, i) => {
      th.getBoundingClientRect = () => ({
        left: i * 100,
        right: i * 100 + 100,
        width: 100,
      });
    });
    const th = headers.find((h) => h.dataset.columnId === name);
    const from = headers.indexOf(th) * 100 + 50;
    const at = (type, clientX) =>
      new MouseEvent(type, { bubbles: true, cancelable: true, clientX });
    const grip = th.querySelector("button:not(.col-remove-btn)") || th;
    fireEvent(grip, at("pointerdown", from));
    fireEvent(window, at("pointermove", toX));
    fireEvent(window, at("pointerup", toX));
    fireEvent.click(grip);
  }

  it("moves a column and its cells by dragging, without sorting", () => {
    const onSort = vi.fn();
    const { container, unmount } = render(<Leads onSort={onSort} />);
    drag(container, "Price", 390);
    expect(ids(container)).toEqual(["Seller", "Notes", "Price"]);
    // Checkbox and delete stay at the ends; the card-only cell follows its
    // column; the tag is on the first named column.
    expect(body(container)).toEqual([
      "[ ]",
      "AnnIn CRM",
      "Call back",
      "$5",
      "card",
      "Delete",
    ]);
    expect(onSort).not.toHaveBeenCalled();
    unmount();
    expect(ids(render(<Leads />).container)).toEqual([
      "Seller",
      "Notes",
      "Price",
    ]);
  });

  it("still sorts on a click", () => {
    const onSort = vi.fn();
    const { container } = render(<Leads onSort={onSort} />);
    drag(container, "Price", 252);
    expect(onSort).toHaveBeenCalledTimes(1);
    expect(ids(container)).toEqual(["Seller", "Price", "Notes"]);
  });

  it("moves a column with Alt and the arrow keys", () => {
    const { container } = render(<Leads />);
    fireEvent.keyDown(screen.getByRole("columnheader", { name: "Notes" }), {
      key: "ArrowLeft",
      altKey: true,
    });
    expect(ids(container)).toEqual(["Seller", "Notes", "Price"]);
  });

  it("removes a column and adds it back", () => {
    const { container } = render(<Leads />);
    fireEvent.click(
      screen.getByRole("button", { name: "Remove Price column" }),
    );
    expect(ids(container)).toEqual(["Seller", "Notes"]);
    expect(body(container)).toEqual([
      "[ ]",
      "AnnIn CRM",
      "Call back",
      "Delete",
      "card",
    ]);
    fireEvent.click(
      screen.getByRole("button", { name: "Add back Price column" }),
    );
    expect(ids(container)).toEqual(["Seller", "Price", "Notes"]);
    expect(container.querySelector("caption")).toBeNull();
  });

  it("can't remove a kept column or one without a name", () => {
    render(<Leads />);
    const names = screen
      .getAllByRole("button", { name: /^Remove/ })
      .map((b) => b.getAttribute("aria-label"));
    expect(names).toEqual(["Remove Price column", "Remove Notes column"]);
  });

  it("always leaves a column", () => {
    render(<Table />);
    fireEvent.click(
      screen.getByRole("button", { name: "Remove Seller column" }),
    );
    expect(screen.queryByRole("button", { name: /^Remove/ })).toBeNull();
  });

  it("keeps the choices of each columnsKey apart", () => {
    const { container, rerender } = render(<Leads columnsKey="a" />);
    fireEvent.click(
      screen.getByRole("button", { name: "Remove Price column" }),
    );
    rerender(<Leads columnsKey="b" />);
    expect(ids(container)).toEqual(["Seller", "Price", "Notes"]);
  });

  it("keeps each column's width when others are moved or removed", () => {
    localStorage.setItem(
      "columnWidths:leads:5",
      JSON.stringify([40, 100, 200, 300, 50]),
    );
    const { container } = render(<Leads />);
    const widths = () =>
      [...container.querySelectorAll("th")].map((th) => th.style.width);
    drag(container, "Price", 390);
    expect(widths()).toEqual(["40px", "100px", "300px", "200px", "50px"]);
    fireEvent.click(
      screen.getByRole("button", { name: "Remove Notes column" }),
    );
    expect(widths()).toEqual(["40px", "100px", "200px", "50px"]);
  });

  it("keeps a summary row's values under their columns", () => {
    const { container } = render(
      <ResizableTable resizeKey="sum">
        <thead>
          <TableRow>
            <th data-column="fixed">Name</th>
            <th>Company</th>
            <th className="extra">Rate</th>
            <th>Amount</th>
            <th>Term</th>
          </TableRow>
        </thead>
        <tfoot>
          <TableSummaryRow
            label={<td>Totals</td>}
            values={{ Amount: "$9" }}
            skipClass="extra"
          />
        </tfoot>
      </ResizableTable>,
    );
    const foot = () =>
      [...container.querySelectorAll("tfoot td")].map((td) => [
        td.textContent,
        td.colSpan,
      ]);
    expect(foot()).toEqual([
      ["Totals", 2],
      ["$9", 1],
      ["", 1],
    ]);
    fireEvent.click(
      screen.getByRole("button", { name: "Remove Company column" }),
    );
    expect(foot()).toEqual([
      ["Totals", 1],
      ["$9", 1],
      ["", 1],
    ]);
  });

  it("puts a column added later after the one it follows", () => {
    const columns = ["A", "B", "New", "C"].map((id) => ({ id }));
    expect(orderColumns(columns, ["C", "B", "A"]).map((c) => c.id)).toEqual([
      "C",
      "B",
      "New",
      "A",
    ]);
  });
});
