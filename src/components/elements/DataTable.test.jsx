import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import DataTable from "./DataTable";
import TableRow from "./TableRow";

const rows = [
  <thead key="h">
    <TableRow>
      <th>Name</th>
    </TableRow>
  </thead>,
  <tbody key="b">
    <TableRow>
      <td>Ann</td>
    </TableRow>
  </tbody>,
];

describe("DataTable", () => {
  it("is a compact table that turns into cards on small screens", () => {
    render(
      <DataTable resizeKey="t" className="mine">
        {rows}
      </DataTable>,
    );
    const table = screen.getByRole("table");
    expect(table).toHaveClass("data-table", "compact-table", "acc-card");
    expect(table).toHaveClass("mine");
    expect(table.closest(".acc-card-container")).not.toHaveClass(
      "acc-card-container--wide",
    );
    expect(screen.getByRole("cell", { name: "Ann" })).toBeInTheDocument();
  });

  it("can switch to cards sooner, or stay a table", () => {
    const { rerender } = render(
      <DataTable resizeKey="t" cards="wide" roomy>
        {rows}
      </DataTable>,
    );
    const table = screen.getByRole("table");
    expect(table).not.toHaveClass("compact-table");
    expect(table.closest(".acc-card-container--wide")).toBeTruthy();

    rerender(
      <DataTable resizeKey="t" cards={false}>
        {rows}
      </DataTable>,
    );
    expect(screen.getByRole("table")).toHaveClass("data-table");
    expect(screen.getByRole("table")).not.toHaveClass("acc-card");
  });
});
