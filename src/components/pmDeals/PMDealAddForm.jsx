import { useRef } from "react";
import { Plus } from "lucide-react";
import { useAddressAutocomplete } from "../../hooks/useAddressAutocomplete";
import "./PMDealsTable.css";
import CurrencyInput from "../elements/CurrencyInput";
import Spinner from "../elements/Spinner";
import { PM_DEALS_TEXT } from "../../constants/strings";

export default function PMDealAddForm({
  form,
  onChange,
  onBlur,
  onSubmit,
  saving,
  isFormComplete,
}) {
  const addressInputRef = useRef(null);
  useAddressAutocomplete(addressInputRef, ({ formatted }) => {
    onChange({ target: { name: "propertyAddress", value: formatted } });
  });

  return (
    <section
      className="panel pm-add-form-panel"
      data-reveal="left"
      style={{ "--reveal-delay": "80ms" }}
    >
      <div className="panel-header">
        <div>
          <h2>{PM_DEALS_TEXT.addPmlDeal}</h2>
          <p>{PM_DEALS_TEXT.payoutPrincipalFlatInterestLateFee}</p>
        </div>
      </div>

      <form className="add-form pm-deals-form" onSubmit={onSubmit}>
        <div className="field">
          <span>
            {PM_DEALS_TEXT.propertyAddress}{" "}
            <span className="required-star">*</span>
          </span>
          <input
            ref={addressInputRef}
            name="propertyAddress"
            value={form.propertyAddress}
            onChange={onChange}
            onBlur={onBlur}
            placeholder={PM_DEALS_TEXT.n123MainStAustinTx}
            required
          />
        </div>

        <div className="field">
          <span>{PM_DEALS_TEXT.borrowerCompany}</span>
          <input
            name="borrowerCompany"
            value={form.borrowerCompany}
            onChange={onChange}
            onBlur={onBlur}
            placeholder={PM_DEALS_TEXT.acmeLlc}
          />
        </div>

        <div className="field">
          <span>{PM_DEALS_TEXT.borrowerName}</span>
          <input
            name="borrowerName"
            value={form.borrowerName}
            onChange={onChange}
            onBlur={onBlur}
            placeholder={PM_DEALS_TEXT.johnSmith}
          />
        </div>

        <div className="field">
          <span>
            {PM_DEALS_TEXT.amountLent} <span className="required-star">*</span>
          </span>
          <CurrencyInput
            name="amountLent"
            value={form.amountLent}
            onChange={onChange}
            placeholder="$100,000"
            required
          />
        </div>

        <div className="field">
          <span>
            {PM_DEALS_TEXT.interestRate}{" "}
            <span className="required-star">*</span>
          </span>
          <input
            name="interestRate"
            value={form.interestRate}
            onChange={onChange}
            onBlur={onBlur}
            placeholder={PM_DEALS_TEXT.eG225}
            required
          />
        </div>

        <div className="field">
          <span>
            {PM_DEALS_TEXT.months} <span className="required-star">*</span>
          </span>
          <input
            name="months"
            value={form.months}
            onChange={onChange}
            inputMode="numeric"
            placeholder={PM_DEALS_TEXT.eG12}
            required
          />
        </div>

        <div className="field">
          <span>
            {PM_DEALS_TEXT.lendDate} <span className="required-star">*</span>
          </span>
          <input
            type="date"
            name="lendDate"
            value={form.lendDate}
            onChange={onChange}
            required
          />
        </div>

        <button
          className="primary-btn form-btn"
          type="submit"
          disabled={!isFormComplete || saving}
        >
          {saving ? (
            <Spinner size={14} decorative className="spinner--current" />
          ) : (
            <Plus size={14} />
          )}
          {saving ? PM_DEALS_TEXT.saving : PM_DEALS_TEXT.addDeal}
        </button>
      </form>
    </section>
  );
}
