import { useState } from "react";
import { ChevronDown, ChevronRight, X } from "lucide-react";
import CurrencyInput from "../elements/CurrencyInput";
import { currency, parseCurrency } from "../../utils/utils";
import {
  formatMonth,
  monthKey,
  sortedRentChanges,
  tenantRentLog,
} from "./rentalUtils";

// A tenant's rent, month by month up to today, and the rent changes behind
// it. "Change rent from <month> to <amount>" adds a change; every
// calculation uses the rent in effect for each month.
export default function RentLog({ tenant, onChange }) {
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(monthKey());
  const [rent, setRent] = useState("");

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

  function addChange() {
    if (!from || !parseCurrency(rent)) return;
    // One change per month: a second one for the same month replaces it.
    emit([...changes.filter((c) => c.from !== from), { from, rent }]);
    setRent("");
  }

  function removeChange(month) {
    emit(changes.filter((c) => c.from !== month));
  }

  return (
    <div className="rm-rent-log">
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
          {onChange && (
            <div className="rm-rent-change-form">
              <span>Change rent from</span>
              <input
                type="month"
                aria-label="Month the new rent starts"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
              />
              <span>to</span>
              <CurrencyInput
                aria-label="New monthly rent"
                value={rent}
                onValueChange={setRent}
                placeholder="$1,700"
              />
              <button
                type="button"
                className="rm-add-tenant-btn"
                onClick={addChange}
                disabled={!from || !parseCurrency(rent)}
              >
                Save Change
              </button>
            </div>
          )}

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
