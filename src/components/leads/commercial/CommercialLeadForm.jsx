import { useRef } from "react";
import { Globe, Plus } from "lucide-react";
import { useAddressAutocomplete } from "../../../hooks/useAddressAutocomplete";
import { STATE_OPTIONS } from "../../../constants/stateOptions";
import {
  AddressField,
  FormError,
  LeadField,
  LeadSelectField,
  PhoneField,
  SourceSelectField,
  TextField,
} from "../components/LeadFormFields";
import { COMMERCIAL_PROPERTY_TYPES } from "../leadsConfig";
import Spinner from "../../elements/Spinner";
import { LEADS_TEXT } from "../../../constants/strings";

// `leadForm` is the useLeadForm() state for commercial leads. `inModal`
// gives just the form, for the Add a lead window.
export default function CommercialLeadForm({ leadForm, inModal = false }) {
  const {
    form,
    saving,
    error,
    setField,
    handleChange,
    handleTrimBlur,
    handlePhoneChange,
    handleNameChange,
    handleAddressBlur,
    handleSubmit,
  } = leadForm;

  const addressInputRef = useRef(null);
  useAddressAutocomplete(addressInputRef, ({ formatted }) => {
    setField("address", formatted);
  });

  const formEl = (
    <form className="add-form leads-add-form" onSubmit={handleSubmit}>
      <TextField
        label={LEADS_TEXT.name}
        name="name"
        value={form.name}
        onChange={handleChange}
        onBlur={handleTrimBlur}
        placeholder={LEADS_TEXT.eGOfficeBuildingRetailStrip}
      />

      <AddressField
        ref={addressInputRef}
        value={form.address}
        onChange={handleChange}
        onBlur={handleAddressBlur}
        placeholder={LEADS_TEXT.eG500CommerceStDallas}
      />

      <LeadSelectField
        label={LEADS_TEXT.propertyType}
        name="propertyType"
        value={form.propertyType}
        onChange={handleChange}
        options={COMMERCIAL_PROPERTY_TYPES}
        placeholder={LEADS_TEXT.selectType}
      />

      <SourceSelectField value={form.source} onChange={handleChange} />

      {form.source === "Cold Call" && (
        <>
          <TextField
            label={LEADS_TEXT.sellerName}
            name="sellerName"
            value={form.sellerName}
            onChange={handleNameChange}
            onBlur={handleTrimBlur}
            placeholder={LEADS_TEXT.sellersName}
          />
          <TextField
            label={LEADS_TEXT.sellerEmail}
            type="email"
            name="sellerEmail"
            value={form.sellerEmail}
            onChange={handleChange}
            onBlur={handleTrimBlur}
            placeholder={LEADS_TEXT.sellerEmailCom}
          />
        </>
      )}

      <LeadSelectField
        label={LEADS_TEXT.state}
        name="state"
        value={form.state}
        onChange={handleChange}
        options={STATE_OPTIONS}
        placeholder={LEADS_TEXT.selectState}
      />

      <TextField
        label={LEADS_TEXT.website}
        icon={Globe}
        type="url"
        name="website"
        value={form.website}
        onChange={handleChange}
        onBlur={handleTrimBlur}
        placeholder={LEADS_TEXT.httpsLoopnetCom}
      />

      <PhoneField
        name="phone"
        value={form.phone}
        onChange={handlePhoneChange}
      />

      <LeadField label={LEADS_TEXT.notes} style={{ gridColumn: "1 / -1" }}>
        <textarea
          name="notes"
          value={form.notes}
          onChange={handleChange}
          placeholder={LEADS_TEXT.addNotesAboutThisLead}
          rows={3}
          style={{ width: "100%", resize: "vertical" }}
        />
      </LeadField>

      <FormError message={error} />

      <button
        className="primary-btn form-btn"
        type="submit"
        disabled={!form.address.trim() || saving}
      >
        {saving ? (
          <Spinner size={15} decorative className="spinner--current" />
        ) : (
          <Plus size={15} />
        )}
        {saving ? LEADS_TEXT.saving : LEADS_TEXT.addLead}
      </button>
    </form>
  );

  if (inModal) return formEl;

  return (
    <section
      className="panel"
      data-reveal="left"
      style={{ "--reveal-delay": "80ms" }}
    >
      <div className="panel-header">
        <div>
          <h2>{LEADS_TEXT.addCommercialLead}</h2>
          <p>{LEADS_TEXT.logACommercialPropertyYouWant}</p>
        </div>
      </div>

      {formEl}
    </section>
  );
}
