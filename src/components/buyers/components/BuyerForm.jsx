import { Field } from "../../elements/elements";
import { formatPhone } from "../../../utils/utils";
import { STATE_OPTIONS } from "../../../constants/stateOptions";
import { BUYERS_TEXT } from "../../../constants/strings";

function BuyerForm({
  addBuyer,
  form,
  handleChange,
  onCancel,
  propertyTypes = [],
}) {
  function handlePhoneChange(e) {
    handleChange({
      target: { name: "phone", value: formatPhone(e.target.value) },
    });
  }

  function handleTypeToggle(type) {
    const current = Array.isArray(form.realEstateType)
      ? form.realEstateType
      : [];
    const next = current.includes(type)
      ? current.filter((t) => t !== type)
      : [...current, type];
    handleChange({ target: { name: "realEstateType", value: next } });
  }

  const isFormComplete =
    Boolean(form.fullName?.trim()) &&
    Boolean(form.email?.trim()) &&
    Boolean(form.state?.trim());

  const selected = Array.isArray(form.realEstateType)
    ? form.realEstateType
    : [];

  return (
    <section
      className="panel"
      id="add-buyer"
      data-reveal="left"
      style={{ "--reveal-delay": "120ms" }}
    >
      <div className="panel-header">
        <div>
          <h2>{BUYERS_TEXT.addBuyer}</h2>
          <p>{BUYERS_TEXT.maintainYourListOfCashBuyers}</p>
        </div>
      </div>

      <form className="add-form buyer-add-form" onSubmit={addBuyer}>
        {/* Row 1 – Full Name (full width) */}
        <Field
          label={BUYERS_TEXT.fullName}
          name="fullName"
          value={form.fullName}
          onChange={handleChange}
          placeholder={BUYERS_TEXT.johnSmith}
          required
        />

        {/* Row 2 – Email | Phone */}
        <Field
          label={BUYERS_TEXT.email}
          name="email"
          type="email"
          value={form.email}
          onChange={handleChange}
          placeholder={BUYERS_TEXT.johnExampleCom}
          required
        />
        <Field
          label={BUYERS_TEXT.phoneNumber}
          name="phone"
          value={form.phone}
          onChange={handlePhoneChange}
          placeholder="555-867-5309"
        />

        {/* Row 3 – City | State */}
        <Field
          label={BUYERS_TEXT.cityTheyBuyIn}
          name="city"
          value={form.city}
          onChange={handleChange}
          placeholder={BUYERS_TEXT.austin}
        />
        <label className="field">
          <span>
            {BUYERS_TEXT.state} <span className="required-marker">*</span>
          </span>
          <select
            name="state"
            value={form.state}
            onChange={handleChange}
            required
          >
            {STATE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        {/* Row 4 – Buys (full width) */}
        <div className="field buyer-buys-field">
          <span>{BUYERS_TEXT.propertyTypesTheyBuy}</span>
          <div className="buyer-type-checkboxes">
            {propertyTypes.map((type) => (
              <label
                key={type}
                className={`buyer-type-pill${selected.includes(type) ? " buyer-type-pill--active" : ""}`}
              >
                <input
                  type="checkbox"
                  className="buyer-checkbox"
                  checked={selected.includes(type)}
                  onChange={() => handleTypeToggle(type)}
                />
                {type}
              </label>
            ))}
          </div>
        </div>

        {/* Row 5 – Notes (full width) */}
        <Field
          label={BUYERS_TEXT.notes}
          name="notes"
          value={form.notes}
          onChange={handleChange}
          placeholder={BUYERS_TEXT.addAnyNotesAboutThisBuyer}
          textarea
        />

        <div className="buyer-form-actions">
          <button
            className="secondary-btn form-btn"
            type="button"
            onClick={onCancel}
          >
            {BUYERS_TEXT.cancel}
          </button>
          <button
            className="primary-btn form-btn"
            type="submit"
            disabled={!isFormComplete}
          >
            {BUYERS_TEXT.saveBuyer}
          </button>
        </div>
      </form>
    </section>
  );
}

export default BuyerForm;
