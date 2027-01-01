import { forwardRef } from "react";
import { MapPin, Phone, Tag } from "lucide-react";
import { SOURCES } from "../leadUtils";
import CurrencyInput from "../../elements/CurrencyInput";
import { LEADS_TEXT } from "../../../constants/strings";

// A labelled form cell in the "Add Lead" grids. Pass `icon` to show a
// lucide icon inside the input.
export function LeadField({
  label,
  required,
  action,
  icon: Icon,
  className = "",
  style,
  children,
}) {
  return (
    <div className={`field ${className}`.trim()} style={style}>
      <span>
        {label}
        {required && (
          <>
            {" "}
            <span className="required-star">*</span>
          </>
        )}
        {action && <span className="leads-field-action">{action}</span>}
      </span>
      {Icon ? (
        <div className="leads-input-icon-wrap">
          <Icon size={15} className="leads-field-icon" />
          {children}
        </div>
      ) : (
        children
      )}
    </div>
  );
}

// Labelled <select>. `options` is a list of strings or { value, label }.
export function LeadSelectField({
  label,
  icon,
  name,
  value,
  onChange,
  options,
  placeholder,
}) {
  return (
    <LeadField label={label} icon={icon}>
      <select
        name={name}
        value={value}
        onChange={onChange}
        className="leads-select"
      >
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((opt) => {
          const { value: optValue, label: optLabel } =
            typeof opt === "string" ? { value: opt, label: opt } : opt;
          return (
            <option key={optValue} value={optValue}>
              {optLabel}
            </option>
          );
        })}
      </select>
    </LeadField>
  );
}

export function SourceSelectField({ value, onChange }) {
  return (
    <LeadSelectField
      label={LEADS_TEXT.source}
      icon={Tag}
      name="source"
      value={value}
      onChange={onChange}
      options={SOURCES}
      placeholder={LEADS_TEXT.selectSource}
    />
  );
}

export function PhoneField({
  label = LEADS_TEXT.phone,
  name,
  value,
  onChange,
}) {
  return (
    <LeadField label={label} icon={Phone}>
      <input
        type="tel"
        name={name}
        value={value || ""}
        onChange={onChange}
        placeholder="555-000-0000"
      />
    </LeadField>
  );
}

// `currency` makes it a dollar-amount input (see CurrencyInput).
export function TextField({
  label,
  icon,
  type = "text",
  name,
  value,
  onChange,
  onBlur,
  placeholder,
  currency = false,
}) {
  if (currency) {
    return (
      <LeadField label={label} icon={icon}>
        <CurrencyInput
          name={name}
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          placeholder={placeholder}
        />
      </LeadField>
    );
  }
  return (
    <LeadField label={label} icon={icon}>
      <input
        type={type}
        name={name}
        value={value || ""}
        onChange={onChange}
        onBlur={onBlur}
        placeholder={placeholder}
      />
    </LeadField>
  );
}

export const AddressField = forwardRef(function AddressField(
  { value, onChange, onBlur, placeholder, action },
  ref,
) {
  return (
    <LeadField
      label={LEADS_TEXT.propertyAddress}
      required
      action={action}
      icon={MapPin}
      className="leads-address-field"
    >
      <input
        ref={ref}
        type="text"
        name="address"
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        placeholder={placeholder}
        required
      />
    </LeadField>
  );
});

export function FormError({ message }) {
  if (!message) return null;
  return <p className="leads-form-error col-span-full">{message}</p>;
}
