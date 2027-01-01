import { useState } from "react";
import { Trash2, Plus, Pencil, Check, X } from "lucide-react";
import { Field } from "../elements/elements";
import { TENANT_TYPES, currentTenantRent } from "./rentalUtils";
import RentLog from "./RentLog";
import {
  currency,
  displayPhone,
  formatPhone,
  fmtCurrencyInput,
} from "../../utils/utils";
import { RENTAL_MANAGEMENT_TEXT } from "../../constants/strings";

function formatDate(dateStr) {
  if (!dateStr) return "—";
  const d = new Date(dateStr + "T00:00:00");
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

function emptyDraft() {
  return {
    name: "",
    phone: "",
    email: "",
    type: "Regular",
    monthlyRent: "",
    leaseStartDate: "",
    leaseEndDate: "",
  };
}

function TenantRecord({ tenant, current, onEdit, onRemove, onChange }) {
  const hasRent = tenant.monthlyRent || (tenant.rentChanges || []).length > 0;
  return (
    <div
      className={`rm-tenant-record${current ? " rm-tenant-record--current" : ""}`}
    >
      <div className="rm-record-header">
        <div className="rm-record-name">
          {tenant.name || "—"}
          {current && (
            <span className="rm-current-badge">
              {RENTAL_MANAGEMENT_TEXT.current}
            </span>
          )}
        </div>
        <div className="rm-record-actions">
          {onEdit && (
            <button
              type="button"
              className="rm-edit-tenant-btn"
              onClick={onEdit}
              title={RENTAL_MANAGEMENT_TEXT.editTenant}
            >
              <Pencil size={14} />
            </button>
          )}
          <button
            type="button"
            className="rm-remove-tenant-btn"
            onClick={onRemove}
            title={RENTAL_MANAGEMENT_TEXT.removeTenant}
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>
      <div className="rm-record-details">
        <div className="rm-record-detail">
          <span className="rm-detail-label">
            {RENTAL_MANAGEMENT_TEXT.phone2}
          </span>
          <span className="rm-detail-value">
            {displayPhone(tenant.phone) || "—"}
          </span>
        </div>
        <div className="rm-record-detail">
          <span className="rm-detail-label">
            {RENTAL_MANAGEMENT_TEXT.email2}
          </span>
          <span className="rm-detail-value">{tenant.email || "—"}</span>
        </div>
        <div className="rm-record-detail">
          <span className="rm-detail-label">
            {RENTAL_MANAGEMENT_TEXT.type2}
          </span>
          <span className="rm-detail-value">
            {tenant.type || RENTAL_MANAGEMENT_TEXT.regular}
          </span>
        </div>
        <div className="rm-record-detail">
          <span className="rm-detail-label">
            {current
              ? RENTAL_MANAGEMENT_TEXT.rentThisMonth
              : RENTAL_MANAGEMENT_TEXT.lastRent}
          </span>
          <span className="rm-detail-value">
            {hasRent ? currency(currentTenantRent(tenant)) : "—"}
          </span>
        </div>
        <div className="rm-record-detail">
          <span className="rm-detail-label">
            {RENTAL_MANAGEMENT_TEXT.lease}
          </span>
          <span className="rm-detail-value">
            {formatDate(tenant.leaseStartDate)} {RENTAL_MANAGEMENT_TEXT.to}{" "}
            {formatDate(tenant.leaseEndDate)}
          </span>
        </div>
      </div>
      <RentLog tenant={tenant} onChange={onChange} />
    </div>
  );
}

export default function TenantFormSection({
  tenants,
  onChange,
  onRemoveTenant,
  onAddTenant,
  isEditMode = false,
}) {
  const [isEditingCurrent, setIsEditingCurrent] = useState(false);
  const [draft, setDraft] = useState(null);
  const currentTenant = tenants.find((t) => t.isCurrent);
  const previousTenants = tenants
    .filter((t) => !t.isCurrent)
    .sort(
      (a, b) =>
        new Date(b.leaseEndDate || "").getTime() -
        new Date(a.leaseEndDate || "").getTime(),
    );

  function handleDraftChange(e) {
    const { name, value } = e.target;
    setDraft((prev) => {
      if (name === "phone") return { ...prev, phone: formatPhone(value) };
      if (name === "monthlyRent")
        return { ...prev, monthlyRent: fmtCurrencyInput(value) };
      return { ...prev, [name]: value };
    });
  }

  function handleDraftSave() {
    if (!draft.name.trim()) return;
    onAddTenant(draft);
    setDraft(null);
  }

  const isBusy = isEditingCurrent || !!draft;

  return (
    <div className="rm-tenants-section">
      <div className="rm-tenants-header">
        <span className="rm-tenants-label">
          {RENTAL_MANAGEMENT_TEXT.tenants}
        </span>
        {onAddTenant && !isBusy && (
          <button
            type="button"
            className="rm-add-tenant-btn"
            onClick={() => setDraft(emptyDraft())}
          >
            <Plus size={14} />
            {RENTAL_MANAGEMENT_TEXT.addTenant}
          </button>
        )}
      </div>

      {currentTenant && !isEditingCurrent && (
        <TenantRecord
          tenant={currentTenant}
          current
          onEdit={draft ? undefined : () => setIsEditingCurrent(true)}
          onRemove={() => onRemoveTenant(currentTenant.id)}
          onChange={isEditMode ? onChange : undefined}
        />
      )}

      {/* Current tenant (editable form, in place) */}
      {currentTenant && isEditingCurrent && (
        <div key={currentTenant.id} className="rm-tenant-card">
          <div className="rm-tenant-card-header">
            <span className="rm-tenant-index">
              {RENTAL_MANAGEMENT_TEXT.currentTenant}
            </span>
            <div className="rm-record-actions">
              <button
                type="button"
                className="rm-edit-tenant-btn"
                onClick={() => setIsEditingCurrent(false)}
                title={RENTAL_MANAGEMENT_TEXT.doneEditing}
              >
                <Check size={14} />
              </button>
              {tenants.length > 1 && (
                <button
                  type="button"
                  className="rm-remove-tenant-btn"
                  onClick={() => onRemoveTenant(currentTenant.id)}
                  title={RENTAL_MANAGEMENT_TEXT.removeTenant}
                >
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          </div>
          <Field
            label={RENTAL_MANAGEMENT_TEXT.tenantName}
            name="name"
            value={currentTenant.name}
            onChange={onChange}
            placeholder={RENTAL_MANAGEMENT_TEXT.johnSmith}
            data-tenant-id={currentTenant.id}
          />
          <Field
            label={RENTAL_MANAGEMENT_TEXT.tenantPhone}
            name="phone"
            value={currentTenant.phone}
            onChange={onChange}
            placeholder="555-867-5309"
            data-tenant-id={currentTenant.id}
          />
          <Field
            label={RENTAL_MANAGEMENT_TEXT.tenantEmail}
            name="email"
            type="email"
            value={currentTenant.email}
            onChange={onChange}
            placeholder={RENTAL_MANAGEMENT_TEXT.johnExampleCom}
            data-tenant-id={currentTenant.id}
          />
          <label className="field">
            <span>{RENTAL_MANAGEMENT_TEXT.type}</span>
            <select
              name="type"
              value={currentTenant.type}
              onChange={onChange}
              data-tenant-id={currentTenant.id}
            >
              {TENANT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <Field
            currency
            label={RENTAL_MANAGEMENT_TEXT.startingRent2}
            name="monthlyRent"
            value={currentTenant.monthlyRent}
            onChange={onChange}
            placeholder="$1,500"
            inputMode="numeric"
            data-tenant-id={currentTenant.id}
          />
          <Field
            label={RENTAL_MANAGEMENT_TEXT.leaseStartDate}
            name="leaseStartDate"
            type="date"
            value={currentTenant.leaseStartDate}
            onChange={onChange}
            data-tenant-id={currentTenant.id}
          />
          <Field
            label={RENTAL_MANAGEMENT_TEXT.leaseEndDate}
            name="leaseEndDate"
            type="date"
            value={currentTenant.leaseEndDate}
            onChange={onChange}
            data-tenant-id={currentTenant.id}
          />
        </div>
      )}

      {/* New tenant draft — not committed until saved */}
      {draft && (
        <div className="rm-tenant-card">
          <div className="rm-tenant-card-header">
            <span className="rm-tenant-index">
              {RENTAL_MANAGEMENT_TEXT.newTenant}
            </span>
            <div className="rm-record-actions">
              <button
                type="button"
                className="rm-edit-tenant-btn"
                onClick={handleDraftSave}
                disabled={!draft.name.trim()}
                title={RENTAL_MANAGEMENT_TEXT.saveTenant}
              >
                <Check size={14} />
              </button>
              <button
                type="button"
                className="rm-remove-tenant-btn"
                onClick={() => setDraft(null)}
                title={RENTAL_MANAGEMENT_TEXT.discard}
              >
                <X size={14} />
              </button>
            </div>
          </div>
          <Field
            label={RENTAL_MANAGEMENT_TEXT.tenantName}
            name="name"
            value={draft.name}
            onChange={handleDraftChange}
            placeholder={RENTAL_MANAGEMENT_TEXT.johnSmith}
            required
          />
          <Field
            label={RENTAL_MANAGEMENT_TEXT.tenantPhone}
            name="phone"
            value={draft.phone}
            onChange={handleDraftChange}
            placeholder="555-867-5309"
          />
          <Field
            label={RENTAL_MANAGEMENT_TEXT.tenantEmail}
            name="email"
            type="email"
            value={draft.email}
            onChange={handleDraftChange}
            placeholder={RENTAL_MANAGEMENT_TEXT.johnExampleCom}
          />
          <label className="field">
            <span>{RENTAL_MANAGEMENT_TEXT.type}</span>
            <select name="type" value={draft.type} onChange={handleDraftChange}>
              {TENANT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <Field
            currency
            label={RENTAL_MANAGEMENT_TEXT.monthlyRent}
            name="monthlyRent"
            value={draft.monthlyRent}
            onChange={handleDraftChange}
            placeholder="$1,500"
            inputMode="numeric"
          />
          <Field
            label={RENTAL_MANAGEMENT_TEXT.leaseStartDate}
            name="leaseStartDate"
            type="date"
            value={draft.leaseStartDate}
            onChange={handleDraftChange}
          />
          <Field
            label={RENTAL_MANAGEMENT_TEXT.leaseEndDate}
            name="leaseEndDate"
            type="date"
            value={draft.leaseEndDate}
            onChange={handleDraftChange}
          />
        </div>
      )}

      {/* Previous tenants (read-only records) */}
      {previousTenants.length > 0 && (
        <div className="rm-previous-tenants">
          <div className="rm-previous-tenants-label">
            {RENTAL_MANAGEMENT_TEXT.previousTenants}
          </div>
          {previousTenants.map((tenant) => (
            <TenantRecord
              key={tenant.id}
              tenant={tenant}
              onRemove={() => onRemoveTenant(tenant.id)}
              onChange={isEditMode ? onChange : undefined}
            />
          ))}
        </div>
      )}
    </div>
  );
}
