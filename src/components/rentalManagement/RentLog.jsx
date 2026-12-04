import { useState } from "react";
import { ChevronDown, ChevronRight, X } from "lucide-react";
import { currency } from "../../utils/utils";
import { formatMonth, sortedRentChanges, tenantRentLog } from "./rentalUtils";
import RentChangeForm from "./RentChangeForm";

// A tenant's rent, month by month up to today, and the rent changes behind
// it, with the Change Rent form above. Every calculation uses the rent in
// effect for each month.
export default function RentLog({ tenant, onChange }) {
  const [open, setOpen] = useState(false);

  const changes = sortedRentChanges(tenant);
  const log = tenantRentLog(tenant);
  const total = log.reduce((sum, row) => sum + row.rent, 0);

  function emit(next) {
    onChange?.({
      target: {
        name: "rentChanges",
        value: next,
        dataset: { tenantId: tenant.id },
      },
    });
  }

  function removeChange(month) {
    emit(changes.filter((c) => c.from !== month));
  }

  return (
    <div className="rm-rent-log">
      <RentChangeForm tenant={tenant} onChange={onChange} />
      <button
        type="button"
        className="rm-rent-log-toggle"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        Rent Log
        <span className="rm-rent-log-count">
          {log.length} {log.length === 1 ? "month" : "months"} ·{" "}
          {currency(total)}
        </span>
      </button>

      {open && (
        <div className="rm-rent-log-body">
          <div className="rm-rent-changes">
            <span className="rm-rent-change-chip">
              Starting rent: {tenant.monthlyRent || "—"}
            </span>
            {changes.map((c) => (
              <span key={c.from} className="rm-rent-change-chip">
                From {formatMonth(c.from)}: {c.rent}
                {onChange && (
                  <button
                    type="button"
                    onClick={() => removeChange(c.from)}
                    title="Remove this rent change"
                    aria-label={`Remove rent change from ${formatMonth(c.from)}`}
                  >
                    <X size={12} />
                  </button>
                )}
              </span>
            ))}
          </div>

          {log.length ? (
            <table className="rm-rent-log-table">
              <thead>
                <tr>
                  <th>Month</th>
                  <th>Rent</th>
                </tr>
              </thead>
              <tbody>
                {[...log].reverse().map((row) => (
                  <tr
                    key={row.month}
                    className={row.changed ? "rm-rent-log-changed" : undefined}
                  >
                    <td>
                      {formatMonth(row.month)}
                      {row.changed && (
                        <span className="rm-rent-log-tag">New rent</span>
                      )}
                    </td>
                    <td>{currency(row.rent)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td>Total</td>
                  <td>{currency(total)}</td>
                </tr>
              </tfoot>
            </table>
          ) : (
            <p className="rm-rent-log-empty">
              {tenant.leaseStartDate
                ? "The lease hasn't started yet."
                : "Add a lease start date to see the rent month by month."}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
