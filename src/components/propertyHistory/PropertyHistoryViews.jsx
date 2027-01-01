import TableRow from "../elements/TableRow";
import ResizableTable from "../elements/ResizableTable";
import "./PropertyHistory.css";
import { PROPERTY_HISTORY_TEXT } from "../../constants/strings";

// A property's history as comps and the property-history lookup return it
// ({ timeline, sales, taxes }), shown two ways: the price history (every
// listing, price change and sale) and the property history (its sales and
// tax years). Used by Find Comps and the lead windows.

const EVENT_COLORS = {
  sold: "#2563eb",
  listed: "#16a34a",
  pending: "#d97706",
  priceChange: "var(--orange)",
  delisted: "var(--muted)",
  rental: "#7c3aed",
  other: "var(--muted)",
};

const money = (n) =>
  typeof n === "number" && Number.isFinite(n) && n > 0
    ? `$${Math.round(n).toLocaleString("en-US")}`
    : "—";

// "2022-09-16" → "Sep 16, 2022".
const longDate = (iso) =>
  iso
    ? new Date(`${iso}T00:00:00`).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "—";

const change = (n) =>
  n == null ? "—" : `${n >= 0 ? "+" : "−"}${money(Math.abs(n))}`;

// Every listing, price change and sale, newest first.
export function PriceHistory({ history }) {
  const timeline = history?.timeline || [];
  if (!timeline.length) {
    return (
      <p className="ph-empty">
        {PROPERTY_HISTORY_TEXT.zillowRedfinAndRealtorComShow}
      </p>
    );
  }
  return (
    <div className="ph-section">
      <span className="ph-label">
        {PROPERTY_HISTORY_TEXT.priceHistory}
        {timeline.length})
      </span>
      <div className="table-wrap">
        <ResizableTable resizeKey="price-history" className="compact-table">
          <thead>
            <TableRow>
              <th>{PROPERTY_HISTORY_TEXT.date}</th>
              <th>{PROPERTY_HISTORY_TEXT.event}</th>
              <th>{PROPERTY_HISTORY_TEXT.price}</th>
              <th>{PROPERTY_HISTORY_TEXT.source}</th>
            </TableRow>
          </thead>
          <tbody>
            {timeline.map((e) => (
              <TableRow key={`${e.date}-${e.kind}`}>
                <td>{longDate(e.date)}</td>
                <td>
                  <span
                    className="ph-event"
                    style={{ color: EVENT_COLORS[e.kind] }}
                  >
                    {e.event}
                  </span>
                </td>
                <td>{money(e.price)}</td>
                <td className="ph-muted">{e.sources.join(", ")}</td>
              </TableRow>
            ))}
          </tbody>
        </ResizableTable>
      </div>
    </div>
  );
}

// The property's sales (with the change and years from the sale before)
// and its tax years.
export function PropertyHistory({ history }) {
  const sales = history?.sales || [];
  const taxes = history?.taxes || [];
  if (!sales.length && !taxes.length) {
    return (
      <p className="ph-empty">
        {PROPERTY_HISTORY_TEXT.zillowRedfinAndRealtorComShow2}
      </p>
    );
  }
  return (
    <>
      <div className="ph-section">
        <span className="ph-label">
          {PROPERTY_HISTORY_TEXT.sales}
          {sales.length})
        </span>
        {sales.length ? (
          <div className="table-wrap">
            <ResizableTable
              resizeKey="property-history-sales"
              className="compact-table"
            >
              <thead>
                <TableRow>
                  <th>{PROPERTY_HISTORY_TEXT.sold}</th>
                  <th>{PROPERTY_HISTORY_TEXT.price}</th>
                  <th>{PROPERTY_HISTORY_TEXT.changeFromPriorSale}</th>
                  <th>{PROPERTY_HISTORY_TEXT.yearsSincePriorSale}</th>
                </TableRow>
              </thead>
              <tbody>
                {sales.map((s) => (
                  <TableRow key={s.date}>
                    <td>{longDate(s.date)}</td>
                    <td>
                      <strong>{money(s.price)}</strong>
                    </td>
                    <td
                      className={
                        s.change > 0
                          ? "ph-up"
                          : s.change < 0
                            ? "ph-down"
                            : undefined
                      }
                    >
                      {change(s.change)}
                    </td>
                    <td>{s.heldYears ?? "—"}</td>
                  </TableRow>
                ))}
              </tbody>
            </ResizableTable>
          </div>
        ) : (
          <p className="ph-muted">{PROPERTY_HISTORY_TEXT.noRecordedSales}</p>
        )}
      </div>
      {taxes.length > 0 && (
        <div className="ph-section">
          <span className="ph-label">{PROPERTY_HISTORY_TEXT.taxHistory}</span>
          <div className="table-wrap">
            <ResizableTable
              resizeKey="property-history-taxes"
              className="compact-table"
            >
              <thead>
                <TableRow>
                  <th>{PROPERTY_HISTORY_TEXT.year}</th>
                  <th>{PROPERTY_HISTORY_TEXT.propertyTax}</th>
                  <th>{PROPERTY_HISTORY_TEXT.assessedValue}</th>
                </TableRow>
              </thead>
              <tbody>
                {taxes.map((t) => (
                  <TableRow key={t.year}>
                    <td>{t.year}</td>
                    <td>{money(t.tax)}</td>
                    <td>{money(t.assessedValue)}</td>
                  </TableRow>
                ))}
              </tbody>
            </ResizableTable>
          </div>
        </div>
      )}
    </>
  );
}
