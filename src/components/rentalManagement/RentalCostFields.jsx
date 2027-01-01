import { Field } from "../elements/elements";
import { PM_FEE_TYPES, INSURANCE_PAID_EVERY } from "./rentalUtils";
import { RENTAL_MANAGEMENT_TEXT } from "../../constants/strings";

// "Is there a management fee? How much?" — used by the add form and the
// edit window. The fee is a flat $ per month or a % of rent.
export function PmFeeFields({ form, onChange }) {
  const isPercent = form.pmFeeType === "percent";
  return (
    <>
      <label className="field">
        <span>{RENTAL_MANAGEMENT_TEXT.managementFee}</span>
        <select
          name="hasPmFee"
          value={form.hasPmFee || "No"}
          onChange={onChange}
        >
          <option value="No">{RENTAL_MANAGEMENT_TEXT.no}</option>
          <option value="Yes">{RENTAL_MANAGEMENT_TEXT.yes}</option>
        </select>
      </label>
      {form.hasPmFee === "Yes" && (
        <>
          <label className="field">
            <span>{RENTAL_MANAGEMENT_TEXT.feeChargedAs}</span>
            <select
              name="pmFeeType"
              value={form.pmFeeType || "flat"}
              onChange={onChange}
            >
              {PM_FEE_TYPES.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          {isPercent ? (
            <Field
              label={RENTAL_MANAGEMENT_TEXT.managementFeeOfRent}
              name="pmFeeAmount"
              value={form.pmFeeAmount || ""}
              onChange={onChange}
              placeholder="8"
              inputMode="decimal"
            />
          ) : (
            <Field
              currency
              label={RENTAL_MANAGEMENT_TEXT.managementFeePerMonth}
              name="pmFeeAmount"
              value={form.pmFeeAmount || ""}
              onChange={onChange}
              placeholder="$150"
              inputMode="numeric"
            />
          )}
        </>
      )}
    </>
  );
}

// How often the appliance insurance price is paid.
export function InsurancePaidEveryField({ form, onChange }) {
  return (
    <label className="field">
      <span>{RENTAL_MANAGEMENT_TEXT.paidHowOften}</span>
      <select
        name="applianceInsurancePaidEvery"
        value={form.applianceInsurancePaidEvery || "month"}
        onChange={onChange}
      >
        {INSURANCE_PAID_EVERY.map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}

// Read-only text for the summaries.
export function pmFeeLabel(form) {
  if (form.hasPmFee !== "Yes") return "None";
  if (!form.pmFeeAmount) return "—";
  return form.pmFeeType === "percent"
    ? `${form.pmFeeAmount}% of rent`
    : `${form.pmFeeAmount} / month`;
}

export function insurancePaidEveryLabel(form) {
  const every = form.applianceInsurancePaidEvery || "month";
  return INSURANCE_PAID_EVERY.find(([v]) => v === every)?.[1] || "";
}
