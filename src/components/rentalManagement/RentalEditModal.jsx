import { useState, useEffect } from "react";
import { Check, Pencil, Trash2 } from "lucide-react";
import Modal from "../modal/Modal";
import { Field } from "../elements/elements";
import { STATE_OPTIONS } from "../../constants/stateOptions";
import { currency, displayPhone } from "../../utils/utils";
import TenantFormSection from "./TenantFormSection";
import RentChangeForm from "./RentChangeForm";
import {
  PmFeeFields,
  InsurancePaidEveryField,
  pmFeeLabel,
  insurancePaidEveryLabel,
} from "./RentalCostFields";
import {
  monthlyPmFee,
  monthlyApplianceInsurance,
  getCurrentTenant,
  propertyCurrentRent,
} from "./rentalUtils";
import ModalActions, { ActionButton } from "../elements/ModalActions";
import { RENTAL_MANAGEMENT_TEXT } from "../../constants/strings";

function formatAddress(form) {
  if (!form) return "";
  const cityState = [
    form.city,
    [form.state, form.zipCode].filter(Boolean).join(" "),
  ]
    .filter(Boolean)
    .join(", ");
  return [form.address, cityState].filter(Boolean).join(", ");
}

function formatDate(dateStr) {
  if (!dateStr) return "";
  const d = new Date(dateStr + "T00:00:00");
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

function ReadOnlyField({ label, value, wide }) {
  return (
    <div className={`rm-record-detail${wide ? " rm-detail-wide" : ""}`}>
      <span className="rm-detail-label">{label}:</span>
      <span className="rm-detail-value">{value || "—"}</span>
    </div>
  );
}

function EditableSection({
  title,
  isEditing,
  onToggleEdit,
  summary,
  children,
}) {
  return (
    <div className="rm-edit-section">
      <div className="rm-edit-section-label-row">
        <div className="rm-edit-section-label">{title}</div>
        <button
          type="button"
          className="rm-edit-tenant-btn"
          onClick={onToggleEdit}
          title={
            isEditing
              ? RENTAL_MANAGEMENT_TEXT.doneEditing
              : RENTAL_MANAGEMENT_TEXT.edit
          }
        >
          {isEditing ? <Check size={14} /> : <Pencil size={14} />}
        </button>
      </div>
      {isEditing ? (
        <div className="rm-edit-grid">{children}</div>
      ) : (
        <div className="rm-readonly-card">
          <div className="rm-record-details">{summary}</div>
        </div>
      )}
    </div>
  );
}

export default function RentalEditModal({
  isOpen,
  editingRental,
  editForm,
  editSaving,
  cashflow,
  accumulatedRent,
  onChange,
  onRemoveTenant,
  onAddTenant,
  onClose,
  onSave,
  onDelete,
}) {
  const [isEditingAddress, setIsEditingAddress] = useState(false);
  const [isEditingFinancials, setIsEditingFinancials] = useState(false);
  const [isEditingPM, setIsEditingPM] = useState(false);
  const [isEditingInsurance, setIsEditingInsurance] = useState(false);

  // RentalEditModal stays mounted between opens (only the inner <Modal>
  // conditionally renders), so these toggles must be reset explicitly —
  // otherwise re-opening the modal resumes whichever section was being
  // edited when it was last closed.
  useEffect(() => {
    setIsEditingAddress(false);
    setIsEditingFinancials(false);
    setIsEditingPM(false);
    setIsEditingInsurance(false);
  }, [isOpen]);

  // This month's rent: from the current tenant's rent log when they have a
  // rent, else the property's own Monthly Rent.
  const rent = editForm ? propertyCurrentRent(editForm) : 0;
  const currentTenant = getCurrentTenant(editForm?.tenants);
  const rentFromTenant = Boolean(
    currentTenant &&
    (currentTenant.monthlyRent || (currentTenant.rentChanges || []).length),
  );
  const pmFeeMonthly = editForm ? monthlyPmFee(editForm, rent) : 0;
  const insuranceMonthly = editForm ? monthlyApplianceInsurance(editForm) : 0;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div className="rm-title-row">
          {isEditingAddress && editForm ? (
            <div className="rm-title-edit-fields">
              <input
                className="rm-title-input rm-title-input-address"
                name="address"
                value={editForm.address}
                onChange={onChange}
                placeholder={RENTAL_MANAGEMENT_TEXT.streetAddress}
              />
              <input
                className="rm-title-input"
                name="city"
                value={editForm.city}
                onChange={onChange}
                placeholder={RENTAL_MANAGEMENT_TEXT.city}
              />
              <select
                className="rm-title-input"
                name="state"
                value={editForm.state}
                onChange={onChange}
              >
                <option value="">{RENTAL_MANAGEMENT_TEXT.state}</option>
                {STATE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <input
                className="rm-title-input rm-title-input-zip"
                name="zipCode"
                value={editForm.zipCode || ""}
                onChange={onChange}
                placeholder={RENTAL_MANAGEMENT_TEXT.zip}
              />
            </div>
          ) : (
            <span className="rm-title-address">
              {editForm
                ? formatAddress(editForm) ||
                  RENTAL_MANAGEMENT_TEXT.editRentalProperty
                : editingRental?.address ||
                  RENTAL_MANAGEMENT_TEXT.editRentalProperty}
            </span>
          )}
          {editForm && (
            <button
              type="button"
              className="rm-edit-tenant-btn rm-title-edit-btn"
              onClick={() => setIsEditingAddress((v) => !v)}
              title={
                isEditingAddress
                  ? RENTAL_MANAGEMENT_TEXT.doneEditing
                  : RENTAL_MANAGEMENT_TEXT.editAddress
              }
            >
              {isEditingAddress ? <Check size={14} /> : <Pencil size={14} />}
            </button>
          )}
          {!isEditingAddress && editForm?.purchaseDate && (
            <span className="rm-title-purchased">
              {RENTAL_MANAGEMENT_TEXT.purchasedOn}{" "}
              {formatDate(editForm.purchaseDate)}
            </span>
          )}
        </div>
      }
      className="rental-edit-modal"
      style={{ maxWidth: 900, width: "min(900px, 96vw)" }}
      actions={
        <ModalActions
          start={
            <ActionButton
              icon={Trash2}
              label={RENTAL_MANAGEMENT_TEXT.deleteProperty}
              tone="danger"
              onClick={onDelete}
            />
          }
          end={
            <>
              <ActionButton
                label={RENTAL_MANAGEMENT_TEXT.cancel}
                onClick={onClose}
              />
              <ActionButton
                busy={editSaving}
                label={
                  editSaving
                    ? RENTAL_MANAGEMENT_TEXT.saving
                    : RENTAL_MANAGEMENT_TEXT.saveChanges
                }
                tone="primary"
                onClick={onSave}
                disabled={
                  editSaving ||
                  !editForm?.address?.trim() ||
                  !editForm?.state?.trim()
                }
              />
            </>
          }
        />
      }
    >
      {editForm && (
        <div className="rm-modal-body">
          <TenantFormSection
            tenants={editForm.tenants}
            onChange={onChange}
            onRemoveTenant={onRemoveTenant}
            onAddTenant={onAddTenant}
            isEditMode={true}
          />

          <EditableSection
            title={RENTAL_MANAGEMENT_TEXT.financials}
            isEditing={isEditingFinancials}
            onToggleEdit={() => setIsEditingFinancials((v) => !v)}
            summary={
              <>
                <ReadOnlyField
                  label={RENTAL_MANAGEMENT_TEXT.monthlyRent}
                  value={currency(rent)}
                />
                <ReadOnlyField
                  label={RENTAL_MANAGEMENT_TEXT.monthlyMortgage}
                  value={editForm.monthlyMortgage}
                />
                <ReadOnlyField
                  label={RENTAL_MANAGEMENT_TEXT.managementFee2}
                  value={currency(pmFeeMonthly)}
                />
                <ReadOnlyField
                  label={RENTAL_MANAGEMENT_TEXT.applianceInsurance}
                  value={currency(insuranceMonthly)}
                />
                <ReadOnlyField
                  label={RENTAL_MANAGEMENT_TEXT.cashflow}
                  value={currency(cashflow)}
                />
                <ReadOnlyField
                  label={RENTAL_MANAGEMENT_TEXT.accumulatedRent}
                  value={currency(accumulatedRent)}
                />
              </>
            }
          >
            {rentFromTenant ? (
              <label className="field">
                <span>{RENTAL_MANAGEMENT_TEXT.monthlyRent}</span>
                <span className="readonly-input">{currency(rent)}</span>
                <span className="rm-field-hint">
                  {RENTAL_MANAGEMENT_TEXT.thisMonthFrom}{" "}
                  {currentTenant.name || RENTAL_MANAGEMENT_TEXT.theTenant}
                  {RENTAL_MANAGEMENT_TEXT.sRentLog}
                </span>
              </label>
            ) : (
              <Field
                currency
                label={RENTAL_MANAGEMENT_TEXT.monthlyRent}
                name="monthlyRent"
                value={editForm.monthlyRent}
                onChange={onChange}
                placeholder="$2,000"
                inputMode="numeric"
              />
            )}
            <Field
              currency
              label={RENTAL_MANAGEMENT_TEXT.monthlyMortgage}
              name="monthlyMortgage"
              value={editForm.monthlyMortgage}
              onChange={onChange}
              placeholder="$1,200"
              inputMode="numeric"
            />
            {currentTenant && (
              <div className="rm-field-wide">
                <RentChangeForm
                  key={currentTenant.id}
                  tenant={currentTenant}
                  onChange={onChange}
                  fallbackRent={editForm.monthlyRent}
                />
              </div>
            )}
            {/* The costs cashflow subtracts, editable here as well as in
                their own sections below (same form values). */}
            <PmFeeFields form={editForm} onChange={onChange} />
            <label className="field">
              <span>{RENTAL_MANAGEMENT_TEXT.applianceInsurance}</span>
              <select
                name="hasApplianceInsurance"
                value={editForm.hasApplianceInsurance}
                onChange={onChange}
              >
                <option value="No">{RENTAL_MANAGEMENT_TEXT.no}</option>
                <option value="Yes">{RENTAL_MANAGEMENT_TEXT.yes}</option>
              </select>
            </label>
            {editForm.hasApplianceInsurance === "Yes" && (
              <>
                <Field
                  currency
                  label={RENTAL_MANAGEMENT_TEXT.insurancePrice}
                  name="applianceInsurancePricePaid"
                  value={editForm.applianceInsurancePricePaid}
                  onChange={onChange}
                  placeholder="$30"
                  inputMode="numeric"
                />
                <InsurancePaidEveryField form={editForm} onChange={onChange} />
              </>
            )}
            <label className="field">
              <span>{RENTAL_MANAGEMENT_TEXT.cashflow}</span>
              <span className="readonly-input">{currency(cashflow)}</span>
            </label>
            <label className="field">
              <span>{RENTAL_MANAGEMENT_TEXT.accumulatedRent}</span>
              <span className="readonly-input">
                {currency(accumulatedRent)}
              </span>
            </label>
          </EditableSection>

          <EditableSection
            title={RENTAL_MANAGEMENT_TEXT.propertyManagement}
            isEditing={isEditingPM}
            onToggleEdit={() => setIsEditingPM((v) => !v)}
            summary={
              <>
                <ReadOnlyField
                  label={RENTAL_MANAGEMENT_TEXT.company}
                  value={editForm.pmCompanyName}
                />
                <ReadOnlyField
                  label={RENTAL_MANAGEMENT_TEXT.agentName}
                  value={editForm.pmAgentName}
                />
                <ReadOnlyField
                  label={RENTAL_MANAGEMENT_TEXT.contactPhone}
                  value={displayPhone(editForm.pmContactPhone)}
                />
                <ReadOnlyField
                  label={RENTAL_MANAGEMENT_TEXT.contactEmail}
                  value={editForm.pmContactEmail}
                />
                <ReadOnlyField
                  label={RENTAL_MANAGEMENT_TEXT.managementFee2}
                  value={pmFeeLabel(editForm)}
                />
              </>
            }
          >
            <Field
              label={RENTAL_MANAGEMENT_TEXT.propertyManagementCompany}
              name="pmCompanyName"
              value={editForm.pmCompanyName}
              onChange={onChange}
              placeholder={RENTAL_MANAGEMENT_TEXT.acmePropertyManagement}
            />
            <Field
              label={RENTAL_MANAGEMENT_TEXT.pmAgentName}
              name="pmAgentName"
              value={editForm.pmAgentName}
              onChange={onChange}
              placeholder={RENTAL_MANAGEMENT_TEXT.janeDoe}
            />
            <Field
              label={RENTAL_MANAGEMENT_TEXT.pmContactPhone}
              name="pmContactPhone"
              value={editForm.pmContactPhone}
              onChange={onChange}
              placeholder="555-867-5309"
            />
            <Field
              label={RENTAL_MANAGEMENT_TEXT.pmContactEmail}
              name="pmContactEmail"
              type="email"
              value={editForm.pmContactEmail}
              onChange={onChange}
              placeholder={RENTAL_MANAGEMENT_TEXT.managerAcmepmCom}
            />
            <PmFeeFields form={editForm} onChange={onChange} />
          </EditableSection>

          <EditableSection
            title={RENTAL_MANAGEMENT_TEXT.applianceInsurance}
            isEditing={isEditingInsurance}
            onToggleEdit={() => setIsEditingInsurance((v) => !v)}
            summary={
              <>
                <ReadOnlyField
                  label={RENTAL_MANAGEMENT_TEXT.insured}
                  value={editForm.hasApplianceInsurance}
                />
                {editForm.hasApplianceInsurance === "Yes" && (
                  <>
                    <ReadOnlyField
                      label={RENTAL_MANAGEMENT_TEXT.insuranceCompany}
                      value={editForm.applianceInsuranceCompany}
                    />
                    <ReadOnlyField
                      label={RENTAL_MANAGEMENT_TEXT.termYears}
                      value={editForm.applianceInsuranceTermYears}
                    />
                    <ReadOnlyField
                      label={RENTAL_MANAGEMENT_TEXT.pricePaid}
                      value={
                        editForm.applianceInsurancePricePaid
                          ? `${editForm.applianceInsurancePricePaid} (${insurancePaidEveryLabel(editForm).toLowerCase()})`
                          : ""
                      }
                    />
                  </>
                )}
              </>
            }
          >
            <label className="field">
              <span>{RENTAL_MANAGEMENT_TEXT.applianceInsurance}</span>
              <select
                name="hasApplianceInsurance"
                value={editForm.hasApplianceInsurance}
                onChange={onChange}
              >
                <option value="No">{RENTAL_MANAGEMENT_TEXT.no}</option>
                <option value="Yes">{RENTAL_MANAGEMENT_TEXT.yes}</option>
              </select>
            </label>
            {editForm.hasApplianceInsurance === "Yes" && (
              <>
                <Field
                  label={RENTAL_MANAGEMENT_TEXT.insuranceCompany}
                  name="applianceInsuranceCompany"
                  value={editForm.applianceInsuranceCompany}
                  onChange={onChange}
                  placeholder={RENTAL_MANAGEMENT_TEXT.acmeHomeWarranty}
                />
                <Field
                  label={RENTAL_MANAGEMENT_TEXT.termYears}
                  name="applianceInsuranceTermYears"
                  value={editForm.applianceInsuranceTermYears}
                  onChange={onChange}
                  placeholder="2"
                  inputMode="numeric"
                />
                <Field
                  currency
                  label={RENTAL_MANAGEMENT_TEXT.pricePaid}
                  name="applianceInsurancePricePaid"
                  value={editForm.applianceInsurancePricePaid}
                  onChange={onChange}
                  placeholder="$500"
                  inputMode="numeric"
                />
                <InsurancePaidEveryField form={editForm} onChange={onChange} />
              </>
            )}
          </EditableSection>
        </div>
      )}
    </Modal>
  );
}
