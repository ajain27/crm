import AccordionTable from "./AccordionTable";
import ResizableTable from "./ResizableTable";

// The app's standard list table: each row is bordered and rounded, with a
// hover highlight (DataTable.css), and its columns can be resized, moved and
// removed (ResizableTable). Use it for any list of records.
//
// `cards`: when rows turn into cards on smaller screens: "narrow" (below
// 900px, the default), "wide" (below 1300px, for many columns), or false to
// always stay a table. `roomy` gives cells more padding. Everything else goes
// to AccordionTable, or to ResizableTable without cards.
//
//   <DataTable resizeKey="buyers">
//     <thead><TableRow><th>Name</th>…</TableRow></thead>
//     <tbody><TableRow><td>…</td>…</TableRow></tbody>
//   </DataTable>
//
// On a row, `data-selected="true"` keeps its border highlighted and
// `data-status` (closed, rejected, withdrawn) its own color.
export default function DataTable({
  cards = "narrow",
  roomy = false,
  className = "",
  ...props
}) {
  const classes = [!roomy && "compact-table", "data-table", className]
    .filter(Boolean)
    .join(" ");
  return cards ? (
    <AccordionTable wide={cards === "wide"} className={classes} {...props} />
  ) : (
    <ResizableTable className={classes} {...props} />
  );
}
