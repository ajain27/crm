import { useRef } from "react";
import { Link2, Mail, Plus } from "lucide-react";
import { useAddressAutocomplete } from "../../../hooks/useAddressAutocomplete";
import { DEAL_TYPES } from "../../crm/components/crmConfig";
import {
  AddressField,
  FormError,
  LeadField,
  LeadSelectField,
  PhoneField,
  SourceSelectField,
  TextField,
} from "../components/LeadFormFields";
import { ZillowLink } from "../components/LeadTableCells";
import { todayStr } from "../leadUtils";
import { fmtCurrencyInput } from "../../../utils/utils";
import {
  OCCUPANT_OPTIONS,
  SELLER_MOTIVATION_OPTIONS,
  SELLING_URGENCY_OPTIONS,
} from "../leadsConfig";
import Spinner from "../../elements/Spinner";
import { LEADS_TEXT } from "../../../constants/strings";

const YES_NO = ["No", "Yes"];

// `leadForm` is the useLeadForm() state for residential leads. The PPC and
// PPL tabs reuse it in a modal (`inModal`: just the form, no panel) with a
// `fixedSource`, which hides the Source picker so the lead always lands in
// that tab.
export default function ResidentialLeadForm({
  leadForm,
  title = LEADS_TEXT.addResidentialLead,
  fixedSource,
  inModal = false,
}) {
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

  const isRental = form.dealType === "Potential Rental";

  const agentNameField = (
    <TextField
      label={LEADS_TEXT.agentName}
      name="agentName"
      value={form.agentName}
      onChange={handleNameChange}
      onBlur={handleTrimBlur}
      placeholder={LEADS_TEXT.listingAgentsName}
    />
  );
  const agentPhoneField = (
    <PhoneField
      label={LEADS_TEXT.agentPhone}
      name="agentPhone"
      value={form.agentPhone}
      onChange={handlePhoneChange}
    />
  );
  const sellerNameField = (
    <TextField
      label={LEADS_TEXT.sellerName}
      name="sellerName"
      value={form.sellerName}
      onChange={handleNameChange}
      onBlur={handleTrimBlur}
      placeholder={LEADS_TEXT.sellersName}
    />
  );
  const listingUrlField = (
    <TextField
      label={LEADS_TEXT.listingUrl}
      icon={Link2}
      type="url"
      name="url"
      value={form.url}
      onChange={handleChange}
      onBlur={handleTrimBlur}
      placeholder={LEADS_TEXT.httpsZillowCom}
    />
  );
  const sourceField = fixedSource ? null : (
    <SourceSelectField value={form.source} onChange={handleChange} />
  );

  const formEl = (
    <form className="add-form leads-add-form" onSubmit={handleSubmit}>
      <LeadSelectField
        label={LEADS_TEXT.dealType}
        name="dealType"
        value={form.dealType || "Wholesale"}
        onChange={handleChange}
        options={DEAL_TYPES}
      />

      <AddressField
        ref={addressInputRef}
        value={form.address}
        onChange={handleChange}
        onBlur={handleAddressBlur}
        placeholder={LEADS_TEXT.eG123MainStDallas}
        action={<ZillowLink address={form.address} />}
      />

      {isRental ? (
        <>
          <LeadSelectField
            label={LEADS_TEXT.onMarket}
            name="onMarket"
            value={form.onMarket || "No"}
            onChange={handleChange}
            options={YES_NO}
          />

          {form.onMarket === "Yes" ? (
            <>
              <TextField
                currency
                label={LEADS_TEXT.listedPrice}
                name="listedPrice"
                value={form.listedPrice}
                onChange={handleChange}
                placeholder="$0"
              />
              {agentNameField}
              {agentPhoneField}
              {listingUrlField}
            </>
          ) : (
            sellerNameField
          )}

          {sourceField}

          <TextField
            currency
            label={LEADS_TEXT.rent}
            name="rent"
            value={form.rent}
            onChange={handleChange}
            placeholder="$0"
          />
          <LeadSelectField
            label={LEADS_TEXT.occupied}
            name="occupied"
            value={form.occupied || "No"}
            onChange={handleChange}
            options={YES_NO}
          />
          <LeadSelectField
            label={LEADS_TEXT.offerStatus}
            name="offerStatus"
            value={form.offerStatus || "Not Sent"}
            onChange={handleChange}
            options={["Not Sent", "Offer Sent"]}
          />

          {form.offerStatus !== "Not Sent" && (
            <>
              <TextField
                currency
                label={LEADS_TEXT.offerPrice}
                name="offerPrice"
                value={form.offerPrice}
                onChange={handleChange}
                placeholder="$0"
              />
              <LeadSelectField
                label={LEADS_TEXT.accepted}
                name="sellerAccepted"
                value={form.sellerAccepted || "No"}
                onChange={handleChange}
                options={["No", "Waiting", "Yes"]}
              />
            </>
          )}
        </>
      ) : (
        <>
          {sourceField}

          {form.source === "MLS / Zillow" && (
            <>
              {agentNameField}
              {agentPhoneField}
            </>
          )}

          <TextField
            label={LEADS_TEXT.firstName}
            name="firstName"
            value={form.firstName}
            onChange={handleNameChange}
            onBlur={handleTrimBlur}
            placeholder={LEADS_TEXT.sellersFirstName}
          />
          <TextField
            label={LEADS_TEXT.lastName}
            name="lastName"
            value={form.lastName}
            onChange={handleNameChange}
            onBlur={handleTrimBlur}
            placeholder={LEADS_TEXT.sellersLastName}
          />
          <PhoneField
            name="phone"
            value={form.phone}
            onChange={handlePhoneChange}
          />
          <TextField
            currency
            label={LEADS_TEXT.askingPrice}
            name="askingPrice"
            value={form.askingPrice}
            onChange={handleChange}
            onBlur={handleTrimBlur}
            placeholder="$0"
          />
          {form.source === "PPL" && (
            <TextField
              currency
              label={LEADS_TEXT.arv}
              name="arv"
              value={form.arv}
              onChange={(e) =>
                setField("arv", fmtCurrencyInput(e.target.value))
              }
              placeholder="$0"
            />
          )}
          <LeadSelectField
            label={LEADS_TEXT.whosLivingInTheProperty}
            name="occupant"
            value={form.occupant}
            onChange={handleChange}
            options={OCCUPANT_OPTIONS}
            placeholder={LEADS_TEXT.select}
          />
          <LeadSelectField
            label={LEADS_TEXT.sellingUrgency}
            name="sellingUrgency"
            value={form.sellingUrgency}
            onChange={handleChange}
            options={SELLING_URGENCY_OPTIONS}
            placeholder={LEADS_TEXT.select}
          />
          <LeadSelectField
            label={LEADS_TEXT.sellerMotivation}
            name="sellerMotivation"
            value={form.sellerMotivation}
            onChange={handleChange}
            options={SELLER_MOTIVATION_OPTIONS}
            placeholder={LEADS_TEXT.select}
          />

          {form.source !== "Cold Call" && listingUrlField}

          <LeadField label={LEADS_TEXT.followUpDate} required>
            <input
              type="date"
              name="followUpDate"
              value={form.followUpDate}
              onChange={handleChange}
              min={todayStr()}
              required
            />
          </LeadField>

          {form.source !== "MLS / Zillow" && (
            <TextField
              label={LEADS_TEXT.email}
              icon={Mail}
              type="email"
              name="email"
              value={form.email}
              onChange={handleChange}
              onBlur={handleTrimBlur}
              placeholder={LEADS_TEXT.sellerEmailCom}
            />
          )}
        </>
      )}

      <LeadField label={LEADS_TEXT.notes} className="leads-notes-field">
        <textarea
          name="notes"
          value={form.notes}
          onChange={handleChange}
          placeholder={LEADS_TEXT.anyInitialNotesAboutThisLead}
          rows={3}
        />
      </LeadField>

      <FormError message={error} />

      <button
        className="primary-btn form-btn"
        type="submit"
        disabled={
          !form.address.trim() ||
          (!isRental && !form.followUpDate) ||
          !!error ||
          saving
        }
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
          <h2>{title}</h2>
          <p>{LEADS_TEXT.logAPropertyYouWantTo}</p>
        </div>
      </div>

      {formEl}
    </section>
  );
}
