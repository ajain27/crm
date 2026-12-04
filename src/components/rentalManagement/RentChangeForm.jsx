import { useState } from "react";
import CurrencyInput from "../elements/CurrencyInput";
import { parseCurrency } from "../../utils/utils";
import {
  currentTenantRent,
  formatMonth,
  monthKey,
  sortedRentChanges,
} from "./rentalUtils";

// Change a tenant's rent from a chosen month. The change is added to the
// tenant's rent log (`rentChanges`); every calculation uses the new rent
// from that month on. One change per month: a second one replaces it.
export default function RentChangeForm({ tenant, onChange, fallbackRent }) {
  const [from, setFrom] = useState(monthKey());
  const [rent, setRent] = useState("");
  const [saved, setSaved] = useState(null);

  if (!tenant || !onChange) return null;
  const [fromYear, fromMonth] = from.split("-");
  const years = yearOptions(tenant, fromYear);

  function setFromPart(year, month) {
    setFrom(`${year}-${month}`);
    setSaved(null);
  }
  const canSave = Boolean(from) && parseCurrency(rent) > 0;

  function save() {
    if (!canSave) return;
    const changes = sortedRentChanges(tenant).filter((c) => c.from !== from);
    onChange({
      target: {
        name: "rentChanges",
        value: [...changes, { from, rent }],
        dataset: { tenantId: tenant.id },
      },
    });
    setSaved({ from, rent });
    setRent("");
  }

  return (
    <div className="rm-rent-change">
      <div className="rm-rent-change-title">
        Change Rent
        <span className="rm-rent-change-now">
          Now {fmt(currentTenantRent(tenant, fallbackRent))} / month
        </span>
      </div>
      <div className="rm-rent-change-fields">
        <label className="field">
          <span>New Monthly Rent</span>
          <CurrencyInput
            aria-label="New monthly rent"
            value={rent}
            onValueChange={(v) => {
              setRent(v);
              setSaved(null);
            }}
            placeholder="$1,700"
          />
        </label>
        {/* Month and year drop-downs rather than <input type="month">,
            which Safari doesn't support and is hard to use on the dark theme. */}
        <label className="field">
          <span>Starting Month</span>
          <select
            aria-label="Month the new rent starts"
            value={fromMonth}
            onChange={(e) => setFromPart(fromYear, e.target.value)}
          >
            {MONTHS.map((name, i) => (
              <option key={name} value={String(i + 1).padStart(2, "0")}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Starting Year</span>
          <select
            aria-label="Year the new rent starts"
            value={fromYear}
            onChange={(e) => setFromPart(e.target.value, fromMonth)}
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="rm-add-tenant-btn rm-rent-change-btn"
          onClick={save}
          disabled={!canSave}
        >
          Change Rent
        </button>
      </div>
      {saved && (
        <p className="rm-rent-change-saved" role="status">
          Rent set to {saved.rent} from {formatMonth(saved.from)} and added to
          the rent log. Click <strong>Save Changes</strong> to keep it.
        </p>
      )}
    </div>
  );
}

function fmt(n) {
  return n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  });
}

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

// From the lease start year (or 5 years back) through 3 years ahead.
function yearOptions(tenant, selected) {
  const thisYear = new Date().getFullYear();
  const leaseYear = Number(String(tenant.leaseStartDate || "").slice(0, 4));
  const first = Math.min(leaseYear || thisYear - 5, thisYear, Number(selected));
  const last = Math.max(thisYear + 3, Number(selected));
  const out = [];
  for (let y = first; y <= last; y += 1) out.push(String(y));
  return out;
}
