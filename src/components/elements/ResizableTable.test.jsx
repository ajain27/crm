import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import ResizableTable from "./ResizableTable";

function Table() {
  return (
    <ResizableTable resizeKey="test-table" className="compact-table">
      <thead>
        <tr>
          <th>Address</th>
          <th>Seller</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>1 Main St</td>
          <td>Ann</td>
        </tr>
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
