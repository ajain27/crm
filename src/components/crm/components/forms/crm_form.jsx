import { useRef } from "react";
import { Field, Select } from "../../../elements/elements";
import { X } from "lucide-react";
import { useAddressAutocomplete } from "../../../../hooks/useAddressAutocomplete";

const SOURCES = [
  CRM_TEXT.drivingForDollars,
  CRM_TEXT.mlsZillow,
  CRM_TEXT.facebookInstagram,
  "Direct Mail",
  "Cold Call",
  "Referral",
  "PropStream",
  "Propwire",
  "Auction.com",
  "Other",
];
import { STATE_OPTIONS } from "../../../../constants/stateOptions";
import { formatPhone, parseCurrency } from "../../../../utils/utils";
import { REHAB_OPTIONS } from "../../../dealAnalyzer/components/fixAndFlip/fixAndFlipConfig";
import {
  getSuggestedWholesaleMao,
  getWholesaleRehabDetails,
  DEAL_TYPES,
  ASSIGNED_PRICE_ERROR,
  isAssignedPriceTooLow,
} from "../crmConfig";
import { joinName } from "../../../leads/leadUtils";
import CurrencyInput from "../../../elements/CurrencyInput";
import { CRM_TEXT } from "../../../../constants/strings";

// The add-deal form; `inModal` gives just the form, for the dashboard's
// Add a lead window.
function Wholesale_form({
  inModal = false,
  addDeal,
  form,
  formError,
  handleChange,
  handleBlur,
  handleAddressBlur,
  handleContractFileChange,
  clearContractFile,
}) {
  const addressInputRef = useRef(null);
  useAddressAutocomplete(
    addressInputRef,
    ({ street, city, state, zipCode }) => {
      handleChange({ target: { name: "address", value: street } });
      if (city) handleChange({ target: { name: "city", value: city } });
      if (state) handleChange({ target: { name: "state", value: state } });
      if (zipCode)
        handleChange({ target: { name: "zipCode", value: zipCode } });
    },
  );

  const today = new Date().toISOString().slice(0, 10);
  const {
    sqft,
    autoRehabCost,
    autoRehabEstimated,
    isManualRehab,
    rehabCostReady,
  } = getWholesaleRehabDetails(form);
  const suggestedMao = getSuggestedWholesaleMao(form);
  const suggestedMaoPlaceholder =
    suggestedMao !== 0
      ? CRM_TEXT.suggestedMao(
          suggestedMao < 0 ? "-" : "",
          Math.abs(suggestedMao).toLocaleString(),
        )
      : "";
  const isRental = form.dealType === "Potential Rental";

  const isBasePropertyComplete =
    Boolean(form.address?.trim()) &&
    Boolean(form.state?.trim()) &&
    Boolean(form.propertyType?.trim());

  const isRentalComplete =
    isBasePropertyComplete &&
    Boolean(form.onMarket?.trim()) &&
    (form.onMarket !== "Yes" || Boolean(form.listedPrice?.trim())) &&
    Boolean(form.occupied?.trim()) &&
    (form.occupied !== "Yes" || Boolean(form.rent?.trim())) &&
    Boolean(form.offerStatus?.trim()) &&
    (form.offerStatus !== "Offer Sent" || Boolean(form.offerDate?.trim())) &&
    (form.offerStatus === "Not Sent" || Boolean(form.contractPrice?.trim())) &&
    (form.offerStatus === "Not Sent" || Boolean(form.sellerAccepted?.trim())) &&
    Boolean(form.notes?.trim());

  const isWholesaleComplete =
    isBasePropertyComplete &&
    Boolean(form.arv?.trim()) &&
    rehabCostReady &&
    Boolean(form.desiredProfit?.trim()) &&
    Boolean(form.mao?.trim()) &&
    Boolean(form.onMarket?.trim()) &&
    (form.onMarket !== "Yes" || Boolean(form.listedPrice?.trim())) &&
    Boolean(form.offerStatus?.trim()) &&
    (form.offerStatus !== "Offer Sent" || Boolean(form.offerDate?.trim())) &&
    (form.offerStatus === "Not Sent" || Boolean(form.contractPrice?.trim())) &&
    (form.offerStatus === "Not Sent" || Boolean(form.sellerAccepted?.trim())) &&
    (form.sellerAccepted === "No" ||
      form.sellerAccepted === "Waiting" ||
      Boolean(form.assigned?.trim())) &&
    (form.assigned !== "Yes" ||
      (Boolean(form.assignedPrice?.trim()) &&
        Boolean(form.buyerName?.trim()) &&
        Boolean(form.buyerEmail?.trim()))) &&
    (form.jvDeal !== "Yes" ||
      (Boolean(form.jvPartnerName?.trim()) &&
        Boolean(form.jvPartnerEmail?.trim()) &&
        Boolean(form.jvSplit?.trim()))) &&
    Boolean(form.notes?.trim()) &&
    (form.closed !== "Yes" || Boolean(form.closedDate?.trim()));

  const isFormComplete = isRental ? isRentalComplete : isWholesaleComplete;

  // Set when adding another property for a deal's seller; the form has no
  // seller fields of its own.
  const sellerSummary = [
    joinName(form.sellerFirstName, form.sellerLastName),
    form.sellerPhone,
    form.sellerEmail,
  ]
    .filter(Boolean)
    .join(" · ");

  const formEl = (
    <form className="add-form" onSubmit={addDeal}>
      {sellerSummary && (
        <p className="add-form-seller">
          <strong>{CRM_TEXT.seller3}</strong> {sellerSummary}
        </p>
      )}
      <Select
        label={CRM_TEXT.dealType}
        name="dealType"
        value={form.dealType || "Wholesale"}
        onChange={handleChange}
        options={DEAL_TYPES}
        required
      />
      <label className="field" style={{ gridColumn: "span 2" }}>
        <span>
          {CRM_TEXT.propertyAddress2} <span className="required-marker">*</span>
        </span>
        {formError && (
          <span style={{ fontSize: "0.875rem", color: "#ef4444" }}>
            {formError}
          </span>
        )}
        <input
          ref={addressInputRef}
          name="address"
          value={form.address}
          onChange={handleChange}
          onBlur={handleAddressBlur}
          required
        />
      </label>
      <label className="field">
        <span>
          {CRM_TEXT.state}
          <span className="required-marker">*</span>
        </span>
        <select
          name="state"
          value={form.state}
          onChange={handleChange}
          disabled
          required
        >
          {STATE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      <Select
        label={CRM_TEXT.propertyType}
        name="propertyType"
        value={form.propertyType}
        onChange={handleChange}
        options={["Land", "Single Family", "Multi Family"]}
        required
      />
      <Select
        label="Lead Temperature"
        name="leadTemperature"
        value={form.leadTemperature || "Cold"}
        onChange={handleChange}
        options={["Cold", "Warm", "Hot"]}
        required
      />
      {isRental ? (
        <>
          <Select
            label={CRM_TEXT.onMarket}
            name="onMarket"
            value={form.onMarket}
            onChange={handleChange}
            options={["No", "Yes"]}
            required
          />
          {form.onMarket === "Yes" && (
            <>
              <Field
                currency
                label={CRM_TEXT.listedPrice}
                name="listedPrice"
                value={form.listedPrice}
                onChange={handleChange}
                onBlur={handleBlur}
                required
              />
              <Field
                label={CRM_TEXT.agentName}
                name="agentName"
                value={form.agentName}
                onChange={handleChange}
                placeholder={CRM_TEXT.eGJaneSmith}
              />
              <Field
                label={CRM_TEXT.agentPhone}
                name="agentPhone"
                type="tel"
                value={form.agentPhone}
                onChange={(e) =>
                  handleChange({
                    target: {
                      name: "agentPhone",
                      value: formatPhone(e.target.value),
                    },
                  })
                }
                placeholder={CRM_TEXT.eG5125550100}
              />
              <Field
                label={CRM_TEXT.listingUrlZillowMls}
                name="listingUrl"
                type="url"
                value={form.listingUrl}
                onChange={handleChange}
                placeholder={CRM_TEXT.eGHttpsWwwZillowCom}
              />
            </>
          )}
          <label className="field">
            <span>{CRM_TEXT.source}</span>
            <select name="source" value={form.source} onChange={handleChange}>
              <option value="">{CRM_TEXT.selectSource}</option>
              {SOURCES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <Select
            label={CRM_TEXT.occupied}
            name="occupied"
            value={form.occupied}
            onChange={handleChange}
            options={["No", "Yes"]}
            required
          />
          {form.occupied === "Yes" && (
            <Field
              currency
              label={CRM_TEXT.rent}
              name="rent"
              value={form.rent}
              onChange={handleChange}
              onBlur={handleBlur}
              placeholder={CRM_TEXT.eG1500}
              required
            />
          )}
          <Select
            label={CRM_TEXT.offerStatus}
            name="offerStatus"
            value={form.offerStatus}
            onChange={handleChange}
            options={["Not Sent", "Offer Sent"]}
            required
          />
          {form.offerStatus === "Offer Sent" && (
            <Field
              label={CRM_TEXT.offerDate}
              name="offerDate"
              type="date"
              value={form.offerDate}
              max={today}
              onChange={handleChange}
              required
            />
          )}
          {form.offerStatus !== "Not Sent" && (
            <Field
              currency
              label={CRM_TEXT.offerPrice}
              name="contractPrice"
              value={form.contractPrice}
              onChange={handleChange}
              onBlur={handleBlur}
              required
            />
          )}
          {form.offerStatus !== "Not Sent" && (
            <Select
              label={CRM_TEXT.accepted}
              name="sellerAccepted"
              value={form.sellerAccepted}
              onChange={handleChange}
              options={["No", "Waiting", "Yes"]}
              required
            />
          )}
        </>
      ) : (
        <>
          <Field
            currency
            label={CRM_TEXT.arv}
            name="arv"
            value={form.arv}
            onChange={handleChange}
            onBlur={handleBlur}
            required
          />
          <Field
            label={CRM_TEXT.squareFootage}
            name="squareFootage"
            value={form.squareFootage}
            onChange={handleChange}
            placeholder={CRM_TEXT.eG1800}
          />
          <Field
            label={CRM_TEXT.lotSize}
            name="lotSize"
            value={form.lotSize}
            onChange={handleChange}
            placeholder={CRM_TEXT.sqFtOrAcresEG}
          />
          <label className="field">
            <span>{CRM_TEXT.rehabType}</span>
            <select
              name="rehabType"
              value={form.rehabType}
              onChange={handleChange}
            >
              {REHAB_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          {form.rehabType !== "no-rehab" &&
            (autoRehabCost !== null ? (
              <label className="field">
                <span>
                  {CRM_TEXT.rehabCost}
                  <span className="deal-analyzer-auto-badge">
                    {autoRehabEstimated ? CRM_TEXT.estAvgSqft : CRM_TEXT.auto}
                  </span>
                </span>
                <input
                  value={`$${autoRehabCost.toLocaleString("en-US")}`}
                  readOnly
                  tabIndex={-1}
                />
              </label>
            ) : (
              <Field
                currency
                label={
                  isManualRehab && form.rehabType && sqft > 3500
                    ? CRM_TEXT.rehabCostManualSqFt3
                    : CRM_TEXT.rehabCost
                }
                name="rehabCost"
                value={form.rehabCost}
                onChange={handleChange}
                onBlur={handleBlur}
                required={Boolean(form.rehabType !== "no-rehab")}
              />
            ))}
          {form.rehabType !== "no-rehab" && (
            <Field
              currency
              label={CRM_TEXT.additionalRehabCost}
              name="additionalRehabCost"
              value={form.additionalRehabCost}
              onChange={handleChange}
              onBlur={handleBlur}
              placeholder={CRM_TEXT.eG5000}
            />
          )}
          <Field
            label={CRM_TEXT.buyersProfit}
            name="buyersProfit"
            value={form.buyersProfit}
            onChange={handleChange}
            onBlur={handleBlur}
            placeholder="30%"
          />
          <Field
            currency
            label={CRM_TEXT.desiredProfit}
            name="desiredProfit"
            value={form.desiredProfit}
            onChange={handleChange}
            onBlur={handleBlur}
            required
          />
          <label className="field">
            <span>
              {CRM_TEXT.mao}
              <span className="required-marker">*</span>
            </span>
            <CurrencyInput
              required
              id="mao"
              name="mao"
              value={form.mao}
              onChange={handleChange}
              onBlur={handleBlur}
              placeholder={suggestedMaoPlaceholder}
            />
          </label>
          <Select
            label={CRM_TEXT.onMarket}
            name="onMarket"
            value={form.onMarket}
            onChange={handleChange}
            options={["No", "Yes"]}
            required
          />
          {form.onMarket === "Yes" && (
            <>
              <Field
                currency
                label={CRM_TEXT.listedPrice}
                name="listedPrice"
                value={form.listedPrice}
                onChange={handleChange}
                onBlur={handleBlur}
                required
              />
              <Field
                label={CRM_TEXT.agentName}
                name="agentName"
                value={form.agentName}
                onChange={handleChange}
                placeholder={CRM_TEXT.eGJaneSmith}
              />
              <Field
                label={CRM_TEXT.agentPhone}
                name="agentPhone"
                type="tel"
                value={form.agentPhone}
                onChange={(e) =>
                  handleChange({
                    target: {
                      name: "agentPhone",
                      value: formatPhone(e.target.value),
                    },
                  })
                }
                placeholder={CRM_TEXT.eG5125550100}
              />
              <Field
                label={CRM_TEXT.listingUrlZillowMls}
                name="listingUrl"
                type="url"
                value={form.listingUrl}
                onChange={handleChange}
                placeholder={CRM_TEXT.eGHttpsWwwZillowCom}
              />
            </>
          )}
          <Select
            label={CRM_TEXT.offerStatus}
            name="offerStatus"
            value={form.offerStatus}
            onChange={handleChange}
            options={["Not Sent", "Offer Sent"]}
            required
          />
          {form.offerStatus === "Offer Sent" && (
            <>
              <Field
                label={CRM_TEXT.offerDate}
                name="offerDate"
                type="date"
                value={form.offerDate}
                max={today}
                onChange={handleChange}
                required
              />
              <label className="field">
                <span>{CRM_TEXT.contractUpload}</span>
                {form.contractFileName ? (
                  <div className="file-upload-status">
                    <span
                      className="file-upload-name"
                      title={form.contractFileName}
                    >
                      {form.contractFileName}
                    </span>
                    <button
                      type="button"
                      className="file-upload-remove-btn"
                      onClick={clearContractFile}
                      title={CRM_TEXT.removeContract}
                      aria-label={CRM_TEXT.removeContract}
                    >
                      <X size={15} />
                    </button>
                  </div>
                ) : (
                  <div className="file-upload-field">
                    <label
                      htmlFor="contractUpload"
                      className="secondary-btn file-upload-trigger"
                    >
                      {CRM_TEXT.chooseContract}
                    </label>
                    <input
                      id="contractUpload"
                      className="file-upload-input"
                      type="file"
                      accept="application/pdf,application/vnd.oasis.opendocument.text,application/vnd.oasis.opendocument.formula,.odt,.odf,image/*"
                      onChange={handleContractFileChange}
                    />
                  </div>
                )}
              </label>
            </>
          )}
          {form.offerStatus !== "Not Sent" && (
            <Field
              currency
              label={CRM_TEXT.contractPrice}
              name="contractPrice"
              value={form.contractPrice}
              onChange={handleChange}
              onBlur={handleBlur}
              required
            />
          )}
          {form.offerStatus !== "Not Sent" && (
            <Select
              label={CRM_TEXT.offerAccepted}
              name="sellerAccepted"
              value={form.sellerAccepted}
              onChange={handleChange}
              options={["No", "Waiting", "Yes"]}
              required
            />
          )}
          {form.sellerAccepted !== "No" &&
            form.sellerAccepted !== "Waiting" && (
              <Select
                label={CRM_TEXT.assigned}
                name="assigned"
                value={form.assigned}
                onChange={handleChange}
                options={["No", "Yes"]}
              />
            )}
          {form.assigned === "Yes" && (
            <>
              <Field
                currency
                label={CRM_TEXT.assignedPrice}
                name="assignedPrice"
                value={form.assignedPrice}
                onChange={handleChange}
                onBlur={handleBlur}
                required
                error={
                  isAssignedPriceTooLow(
                    parseCurrency(form.contractPrice),
                    parseCurrency(form.assignedPrice),
                  ) && ASSIGNED_PRICE_ERROR
                }
              />
              <Field
                label={CRM_TEXT.buyerNameLlc}
                name="buyerName"
                value={form.buyerName || ""}
                onChange={handleChange}
                required
              />
              <Field
                label={CRM_TEXT.buyerEmail}
                name="buyerEmail"
                type="email"
                value={form.buyerEmail || ""}
                onChange={handleChange}
                required
              />
            </>
          )}
          <Select
            label={CRM_TEXT.jvDeal}
            name="jvDeal"
            value={form.jvDeal}
            onChange={handleChange}
            options={["No", "Yes"]}
          />
          {form.jvDeal === "Yes" && (
            <>
              <Field
                label={CRM_TEXT.jvPartnerName}
                name="jvPartnerName"
                value={form.jvPartnerName || ""}
                onChange={handleChange}
                placeholder={CRM_TEXT.eGJaneSmith}
                required
              />
              <Field
                label={CRM_TEXT.jvPartnerEmail}
                name="jvPartnerEmail"
                type="email"
                value={form.jvPartnerEmail || ""}
                onChange={handleChange}
                placeholder={CRM_TEXT.eGJaneExampleCom}
                required
              />
              <Field
                currency
                label={CRM_TEXT.jvSplit}
                name="jvSplit"
                value={form.jvSplit || ""}
                onChange={handleChange}
                onBlur={handleBlur}
                placeholder={CRM_TEXT.eG5000}
                required
              />
            </>
          )}
          {form.sellerAccepted === "Yes" && form.assigned === "Yes" && (
            <>
              <Select
                label={CRM_TEXT.closed}
                name="closed"
                value={form.closed}
                onChange={handleChange}
                options={["No", "Yes"]}
                required
              />
              {form.closed === "Yes" && (
                <Field
                  label={CRM_TEXT.closedOn}
                  name="closedDate"
                  type="date"
                  value={form.closedDate}
                  onChange={handleChange}
                  required
                />
              )}
            </>
          )}
        </>
      )}
      <div className="form-row-break" aria-hidden="true" />
      <label className="field notes-field">
        <span>
          {CRM_TEXT.notes}
          <span className="required-marker">*</span>
        </span>
        <textarea
          required
          id="notes"
          name="notes"
          value={form.notes}
          onChange={handleChange}
          rows="4"
        />
      </label>
      <button
        className="primary-btn form-btn"
        type="submit"
        disabled={!isFormComplete || !!formError}
      >
        {CRM_TEXT.save}
      </button>
    </form>
  );

  if (inModal) return formEl;

  return (
    <section
      className="panel"
      id="add-property"
      data-reveal="left"
      style={{ "--reveal-delay": "120ms" }}
    >
      <div>
        <div className="panel-header">
          <div>
            <h2>{CRM_TEXT.addPropertyLead}</h2>
          </div>
        </div>
        {formEl}
      </div>
    </section>
  );
}

export default Wholesale_form;
