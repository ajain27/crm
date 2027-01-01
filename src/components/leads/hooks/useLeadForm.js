import { useState } from "react";
import { formatPhone, trimFieldOnBlur } from "../../../utils/utils";
import { joinName, todayStr } from "../leadUtils";
import { addressConflictMessage, findAddressConflict } from "../leadDuplicates";
import { LEADS_TEXT } from "../../../constants/strings.js";

// State + handlers for an "Add Lead" form (residential and commercial share
// this). Rejects an address already in any lead list (`existingLeads`) or
// the CRM (`existingDeals`), and on submit saves a new lead of `leadType`
// and prepends it to the list, then calls `onSaved`.
export function useLeadForm({
  createEmpty,
  leadType,
  existingLeads,
  existingDeals = [],
  currentUser,
  saveLead,
  setLeads,
  onSaved,
}) {
  const [form, setForm] = useState(createEmpty);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function setField(name, value) {
    if (name === "address") setError("");
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  // Starts the form over with `values` filled in (e.g. another property
  // for a lead's seller); startWith({}) empties it.
  function startWith(values) {
    setForm({ ...createEmpty(), ...values });
    setError("");
  }

  function handleChange(e) {
    setField(e.target.name, e.target.value);
  }

  const handleTrimBlur = trimFieldOnBlur(handleChange);

  function handlePhoneChange(e) {
    setField(e.target.name, formatPhone(e.target.value));
  }

  // Letters, spaces, apostrophes and periods only — for person names.
  function handleNameChange(e) {
    setField(e.target.name, e.target.value.replace(/[^a-zA-Z\s'.]/g, ""));
  }

  function checkDuplicate(address) {
    const conflict = findAddressConflict({
      address,
      leads: existingLeads,
      deals: existingDeals,
    });
    if (conflict) setError(addressConflictMessage(address, conflict));
    return Boolean(conflict);
  }

  function handleAddressBlur(e) {
    handleTrimBlur(e);
    checkDuplicate(e.target.value.trim());
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.address.trim()) return;
    if (checkDuplicate(form.address)) return;
    setSaving(true);
    setError("");
    try {
      const lead = {
        ...form,
        leadType,
        address: form.address.trim(),
        // Residential leads collect first/last name separately; keep the
        // combined sellerName the rest of the app reads.
        sellerName: joinName(form.firstName, form.lastName) || form.sellerName,
        id: crypto.randomUUID(),
        userId: currentUser.id,
        dateAdded: todayStr(),
        dateAddedAt: new Date().toISOString(),
      };
      await saveLead(lead);
      setLeads((prev) => [lead, ...prev]);
      setForm(createEmpty());
      onSaved?.(lead);
    } catch {
      setError(LEADS_TEXT.failedToSaveLeadPleaseTry);
    } finally {
      setSaving(false);
    }
  }

  return {
    form,
    saving,
    error,
    setField,
    startWith,
    handleChange,
    handleTrimBlur,
    handlePhoneChange,
    handleNameChange,
    handleAddressBlur,
    handleSubmit,
  };
}
