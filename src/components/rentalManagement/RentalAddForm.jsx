import { useRef } from "react";
import { Plus } from "lucide-react";
import { Field } from "../elements/elements";
import { STATE_OPTIONS } from "../../constants/stateOptions";
import { TENANT_TYPES } from "./rentalUtils";
import { PmFeeFields, InsurancePaidEveryField } from "./RentalCostFields";
import { useAddressAutocomplete } from "../../hooks/useAddressAutocomplete";
import Spinner from "../elements/Spinner";
import { RENTAL_MANAGEMENT_TEXT } from "../../constants/strings";

export default function RentalAddForm({
  form,
  onChange,
  onBlur,
  onSubmit,
  addressError,
  saving,
  isComplete,
}) {
  const addressInputRef = useRef(null);
  useAddressAutocomplete(
    addressInputRef,
    ({ street, city, state, zipCode }) => {
      onChange({ target: { name: "address", value: street, dataset: {} } });
      if (city)
        onChange({ target: { name: "city", value: city, dataset: {} } });
      if (zipCode)
        onChange({ target: { name: "zipCode", value: zipCode, dataset: {} } });
      if (state)
        onChange({ target: { name: "state", value: state, dataset: {} } });
    },
  );

  return (
    <section
      className="panel"
      data-reveal="left"
      style={{ "--reveal-delay": "120ms" }}
    >
      <div className="panel-header">
        <div>
          <h2>{RENTAL_MANAGEMENT_TEXT.addRentalProperty}</h2>
          <p>{RENTAL_MANAGEMENT_TEXT.propertyAddressAndStateAreRequired}</p>
        </div>
      </div>

      <form className="add-form" onSubmit={onSubmit}>
        <Field
          ref={addressInputRef}
          label={RENTAL_MANAGEMENT_TEXT.propertyAddress}
          name="address"
          value={form.address}
          onChange={onChange}
          onBlur={onBlur}
          placeholder={RENTAL_MANAGEMENT_TEXT.n123MainSt}
          required
        />
        <Field
          label={RENTAL_MANAGEMENT_TEXT.city}
          name="city"
          value={form.city}
          disabled
          placeholder={RENTAL_MANAGEMENT_TEXT.autoFilledFromAddress}
        />
        <Field
          label={RENTAL_MANAGEMENT_TEXT.zipCode}
          name="zipCode"
          value={form.zipCode}
          disabled
          placeholder={RENTAL_MANAGEMENT_TEXT.autoFilledFromAddress}
        />
        <label className="field">
          <span>
            {RENTAL_MANAGEMENT_TEXT.state}{" "}
            <span className="required-marker">*</span>
          </span>
          <select name="state" value={form.state} disabled required>
            {STATE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
        <Field
          label={RENTAL_MANAGEMENT_TEXT.purchaseDate}
          name="purchaseDate"
          type="date"
          value={form.purchaseDate}
          onChange={onChange}
        />
        <label className="field">
          <span>{RENTAL_MANAGEMENT_TEXT.typeOfTenant}</span>
          <select name="tenantType" value={form.tenantType} onChange={onChange}>
            {TENANT_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>

        <Field
          label={RENTAL_MANAGEMENT_TEXT.tenantName}
          name="tenantName"
          value={form.tenantName}
          onChange={onChange}
          placeholder={RENTAL_MANAGEMENT_TEXT.johnSmith}
        />
        <Field
          label={RENTAL_MANAGEMENT_TEXT.tenantPhone}
          name="tenantPhone"
          value={form.tenantPhone}
          onChange={onChange}
          placeholder="555-867-5309"
        />
        <Field
          label={RENTAL_MANAGEMENT_TEXT.tenantEmail}
          name="tenantEmail"
          type="email"
          value={form.tenantEmail}
          onChange={onChange}
          placeholder={RENTAL_MANAGEMENT_TEXT.johnExampleCom}
        />
        <Field
          currency
          label={RENTAL_MANAGEMENT_TEXT.monthlyRent}
          name="monthlyRent"
          value={form.monthlyRent}
          onChange={onChange}
          placeholder="$2,000"
          inputMode="numeric"
        />
        <Field
          currency
          label={RENTAL_MANAGEMENT_TEXT.monthlyMortgage}
          name="monthlyMortgage"
          value={form.monthlyMortgage}
          onChange={onChange}
          placeholder="$1,200"
          inputMode="numeric"
        />
        <Field
          label={RENTAL_MANAGEMENT_TEXT.rentDepositDate}
          name="rentDepositDate"
          type="date"
          value={form.rentDepositDate}
          onChange={onChange}
        />
        <span className="rm-rent-deposit-hint">
          {RENTAL_MANAGEMENT_TEXT.rentAccumulatesAutomaticallyEachMonthFrom}
        </span>
        <Field
          label={RENTAL_MANAGEMENT_TEXT.propertyManagementCompany}
          name="pmCompanyName"
          value={form.pmCompanyName}
          onChange={onChange}
          placeholder={RENTAL_MANAGEMENT_TEXT.acmePropertyManagement}
        />
        <Field
          label={RENTAL_MANAGEMENT_TEXT.pmAgentName}
          name="pmAgentName"
          value={form.pmAgentName}
          onChange={onChange}
          placeholder={RENTAL_MANAGEMENT_TEXT.janeDoe}
        />
        <Field
          label={RENTAL_MANAGEMENT_TEXT.pmContactPhone}
          name="pmContactPhone"
          value={form.pmContactPhone}
          onChange={onChange}
          placeholder="555-867-5309"
        />
        <Field
          label={RENTAL_MANAGEMENT_TEXT.pmContactEmail}
          name="pmContactEmail"
          type="email"
          value={form.pmContactEmail}
          onChange={onChange}
          placeholder={RENTAL_MANAGEMENT_TEXT.managerAcmepmCom}
        />
        <PmFeeFields form={form} onChange={onChange} />
        <label className="field">
          <span>{RENTAL_MANAGEMENT_TEXT.applianceInsurance}</span>
          <select
            name="hasApplianceInsurance"
            value={form.hasApplianceInsurance}
            onChange={onChange}
          >
            <option value="No">{RENTAL_MANAGEMENT_TEXT.no}</option>
            <option value="Yes">{RENTAL_MANAGEMENT_TEXT.yes}</option>
          </select>
        </label>
        {form.hasApplianceInsurance === "Yes" && (
          <>
            <Field
              label={RENTAL_MANAGEMENT_TEXT.insuranceCompany}
              name="applianceInsuranceCompany"
              value={form.applianceInsuranceCompany}
              onChange={onChange}
              placeholder={RENTAL_MANAGEMENT_TEXT.acmeHomeWarranty}
            />
            <Field
              label={RENTAL_MANAGEMENT_TEXT.termYears}
              name="applianceInsuranceTermYears"
              value={form.applianceInsuranceTermYears}
              onChange={onChange}
              placeholder="2"
              inputMode="numeric"
            />
            <Field
              currency
              label={RENTAL_MANAGEMENT_TEXT.pricePaid}
              name="applianceInsurancePricePaid"
              value={form.applianceInsurancePricePaid}
              onChange={onChange}
              placeholder="$500"
              inputMode="numeric"
            />
            <InsurancePaidEveryField form={form} onChange={onChange} />
          </>
        )}

        {addressError && (
          <span className="field-error rm-address-error">{addressError}</span>
        )}

        <div className="rm-submit-row">
          <button
            className="primary-btn"
            type="submit"
            disabled={!isComplete(form) || !!addressError || saving}
          >
            {saving ? (
              <Spinner size={14} decorative className="spinner--current" />
            ) : (
              <Plus size={14} />
            )}
            {saving
              ? RENTAL_MANAGEMENT_TEXT.saving
              : RENTAL_MANAGEMENT_TEXT.addProperty}
          </button>
        </div>
      </form>
    </section>
  );
}
