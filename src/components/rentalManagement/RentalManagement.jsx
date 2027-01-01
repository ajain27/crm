import TableRow from "../elements/TableRow";
import DialLink from "../leads/dialer/DialLink";
import { useState, useEffect, useMemo } from "react";
import { KeyRound } from "lucide-react";
import { Select, AccordionHeaderCell } from "../elements/elements";
import ClearFiltersButton from "../elements/ClearFiltersButton";
import {
  formatPhone,
  displayPhone,
  fmtCurrencyInput,
  parseCurrency,
  currency,
  findDuplicateByField,
} from "../../utils/utils";
import {
  TENANT_TYPES,
  createEmptyTenant,
  calculateTenantTotalRent,
  getCurrentTenant,
  normalizeRentalForm,
  monthlyCashflow,
  monthKey,
  monthsBetween,
  propertyRentForMonth,
  propertyCurrentRent,
} from "./rentalUtils";
import RentalStatsGrid from "./RentalStatsGrid";
import RentalAddForm from "./RentalAddForm";
import RentalEditModal from "./RentalEditModal";
import YweSpinner from "../loader/YweSpinner";
import useMinLoading from "../loader/useMinLoading";
import "./RentalManagement.css";
import AccordionTable from "../elements/AccordionTable";
import SearchBox from "../elements/SearchBox";
import Pagination from "../pagination/Pagination";
import { usePagination } from "../pagination/usePagination";
import { RENTAL_MANAGEMENT_TEXT } from "../../constants/strings";

function createEmptyForm() {
  return {
    address: "",
    city: "",
    state: "",
    zipCode: "",
    purchaseDate: "",
    monthlyMortgage: "",
    monthlyRent: "",
    rentDepositDate: "",
    tenantName: "",
    tenantPhone: "",
    tenantEmail: "",
    tenantType: "Regular",
    pmCompanyName: "",
    pmAgentName: "",
    pmContactPhone: "",
    pmContactEmail: "",
    hasPmFee: "No",
    pmFeeType: "flat",
    pmFeeAmount: "",
    hasApplianceInsurance: "No",
    applianceInsurancePaidEvery: "month",
    applianceInsuranceCompany: "",
    applianceInsuranceTermYears: "",
    applianceInsurancePricePaid: "",
  };
}

function isComplete(form) {
  return form.address.trim() && form.state.trim();
}

const normalizeForm = normalizeRentalForm;

function applyFieldChange(prev, name, value, tenantId) {
  // Handle tenant array fields in edit form (check this first)
  if (tenantId && prev.tenants) {
    const updatedTenants = prev.tenants.map((t) => {
      if (t.id !== tenantId) return t;
      if (name === "phone") return { ...t, phone: formatPhone(value) };
      if (name === "monthlyRent")
        return { ...t, monthlyRent: fmtCurrencyInput(value) };
      return { ...t, [name]: value };
    });
    return { ...prev, tenants: updatedTenants };
  }
  // Switching between $ and % starts the fee amount over.
  if (name === "pmFeeType") {
    return { ...prev, pmFeeType: value, pmFeeAmount: "" };
  }
  if (name === "pmFeeAmount") {
    return {
      ...prev,
      pmFeeAmount:
        prev.pmFeeType === "percent"
          ? String(value).replace(/[^0-9.]/g, "")
          : fmtCurrencyInput(value),
    };
  }
  // Handle form-level fields
  if (
    name === "monthlyMortgage" ||
    name === "monthlyRent" ||
    name === "applianceInsurancePricePaid"
  ) {
    return { ...prev, [name]: fmtCurrencyInput(value) };
  }
  // Handle single tenant phone field in add form
  if (name === "tenantPhone") {
    return { ...prev, tenantPhone: formatPhone(value) };
  }
  if (name === "pmContactPhone") {
    return { ...prev, pmContactPhone: formatPhone(value) };
  }
  return { ...prev, [name]: value };
}

export default function RentalManagement({
  currentUser,
  fetchRentals,
  saveRental,
  deleteRentalById,
}) {
  const [rentals, setRentals] = useState([]);
  const [form, setForm] = useState(createEmptyForm());
  const [addressError, setAddressError] = useState("");
  const [saving, setSaving] = useState(false);

  const [filterState, setFilterState] = useState("All");
  const [filterCity, setFilterCity] = useState("All");
  const [filterTenantType, setFilterTenantType] = useState("All");
  const [search, setSearch] = useState("");

  const [editingRental, setEditingRental] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [editSaving, setEditSaving] = useState(false);

  const [loading, setLoading] = useState(
    Boolean(fetchRentals && currentUser?.id),
  );
  const showLoading = useMinLoading(loading);

  useEffect(() => {
    if (!fetchRentals || !currentUser?.id) return;
    fetchRentals(currentUser.id)
      .then(setRentals)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [currentUser?.id]);

  function handleChange(e) {
    const { name, value } = e.target;
    if (name === "address") setAddressError("");
    const tenantId = e.target.dataset.tenantId;
    setForm((p) => applyFieldChange(p, name, value, tenantId));
  }

  function handleAddressBlur(e) {
    const value = e.target.value;
    if (!value.trim()) return;
    const dup = findDuplicateByField(rentals, "address", value);
    if (dup)
      setAddressError(RENTAL_MANAGEMENT_TEXT.isAlreadyInYourList(dup.address));
  }

  async function handleAdd(e) {
    e.preventDefault();
    if (!isComplete(form) || addressError) return;
    setSaving(true);
    try {
      const rental = {
        id: crypto.randomUUID(),
        userId: currentUser?.id || "",
        createdAt: new Date().toISOString(),
        ...normalizeForm(form, true),
      };
      await saveRental(rental);
      setRentals((p) => [rental, ...p]);
      setForm(createEmptyForm());
    } catch {
      alert(RENTAL_MANAGEMENT_TEXT.failedToSaveCheckYourConnection);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    if (!window.confirm(RENTAL_MANAGEMENT_TEXT.deleteThisRentalProperty))
      return;
    await deleteRentalById(id);
    setRentals((p) => p.filter((r) => r.id !== id));
  }

  async function handleDeleteFromModal() {
    if (!editingRental) return;
    await handleDelete(editingRental.id);
    closeEdit();
  }

  async function handleApplianceInsuranceChange(rental, value) {
    const updated = {
      ...rental,
      hasApplianceInsurance: value,
      applianceInsuranceCompany:
        value === "Yes" ? rental.applianceInsuranceCompany || "" : "",
      applianceInsuranceTermYears:
        value === "Yes" ? rental.applianceInsuranceTermYears || "" : "",
      applianceInsurancePricePaid:
        value === "Yes" ? rental.applianceInsurancePricePaid || "" : "",
    };
    setRentals((p) => p.map((r) => (r.id === updated.id ? updated : r)));
    try {
      await saveRental(updated);
    } catch {
      alert(RENTAL_MANAGEMENT_TEXT.failedToSaveCheckYourConnection);
      setRentals((p) => p.map((r) => (r.id === rental.id ? rental : r)));
    }
  }

  function openEdit(rental) {
    setEditingRental(rental);

    // Handle tenants - support both new format (tenants array) and old format (property-level fields)
    let tenants = rental.tenants;
    if (!tenants || tenants.length === 0) {
      // Create tenant from property-level fields (backward compatibility)
      if (rental.tenantName || rental.tenantPhone || rental.tenantEmail) {
        tenants = [
          {
            id: crypto.randomUUID(),
            name: rental.tenantName || "",
            phone: rental.tenantPhone || "",
            email: rental.tenantEmail || "",
            type: rental.tenantType || "Regular",
            monthlyRent: rental.monthlyRent || "",
            leaseStartDate: "",
            leaseEndDate: "",
            isCurrent: true,
          },
        ];
      } else {
        tenants = [createEmptyTenant(true)];
      }
    }

    setEditForm({
      address: rental.address || "",
      city: rental.city || "",
      state: rental.state || "",
      zipCode: rental.zipCode || "",
      purchaseDate: rental.purchaseDate || "",
      monthlyMortgage: rental.monthlyMortgage || "",
      monthlyRent: rental.monthlyRent || "",
      pmCompanyName: rental.pmCompanyName || "",
      pmAgentName: rental.pmAgentName || "",
      pmContactPhone: rental.pmContactPhone || "",
      pmContactEmail: rental.pmContactEmail || "",
      hasPmFee: rental.hasPmFee || "No",
      pmFeeType: rental.pmFeeType || "flat",
      pmFeeAmount: rental.pmFeeAmount || "",
      hasApplianceInsurance: rental.hasApplianceInsurance || "No",
      applianceInsurancePaidEvery:
        rental.applianceInsurancePaidEvery || "month",
      applianceInsuranceCompany: rental.applianceInsuranceCompany || "",
      applianceInsuranceTermYears: rental.applianceInsuranceTermYears || "",
      applianceInsurancePricePaid: rental.applianceInsurancePricePaid || "",
      tenants,
    });
  }

  function closeEdit() {
    setEditingRental(null);
    setEditForm(null);
  }

  function handleEditChange(e) {
    const { name, value } = e.target;
    const tenantId = e.target.dataset.tenantId;
    setEditForm((p) => applyFieldChange(p, name, value, tenantId));
  }

  function handleEditAddTenant(newTenantData) {
    setEditForm((p) => ({
      ...p,
      tenants: [
        ...p.tenants.map((t) => ({ ...t, isCurrent: false })),
        {
          ...createEmptyTenant(true),
          ...newTenantData,
          id: crypto.randomUUID(),
        },
      ],
    }));
  }

  function handleEditRemoveTenant(tenantId) {
    setEditForm((p) => ({
      ...p,
      tenants: p.tenants.filter((t) => t.id !== tenantId),
    }));
  }

  async function handleEditSave() {
    if (!editingRental) return;
    setEditSaving(true);
    try {
      const updated = { ...editingRental, ...normalizeForm(editForm, false) };
      await saveRental(updated);
      setRentals((p) => p.map((r) => (r.id === updated.id ? updated : r)));
      closeEdit();
    } catch {
      alert(RENTAL_MANAGEMENT_TEXT.failedToSaveChangesCheckYour);
    } finally {
      setEditSaving(false);
    }
  }

  const stateOptions = useMemo(
    () => [
      RENTAL_MANAGEMENT_TEXT.all,
      ...new Set(
        rentals
          .map((r) => r.state)
          .filter(Boolean)
          .sort(),
      ),
    ],
    [rentals],
  );

  const cityOptions = useMemo(
    () => [
      RENTAL_MANAGEMENT_TEXT.all,
      ...new Set(
        rentals
          .map((r) => r.city)
          .filter(Boolean)
          .sort((a, b) => a.localeCompare(b)),
      ),
    ],
    [rentals],
  );

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return rentals.filter((r) => {
      if (filterState !== "All" && r.state !== filterState) return false;
      if (filterCity !== "All" && r.city !== filterCity) return false;
      if (filterTenantType !== "All") {
        const currentTenant = getCurrentTenant(r.tenants);
        if (
          !currentTenant ||
          (currentTenant.type || "Regular") !== filterTenantType
        )
          return false;
      }
      if (term) {
        const tenantNames = (r.tenants || [])
          .map((t) => t.name || "")
          .join(" ");
        const tenantEmails = (r.tenants || [])
          .map((t) => t.email || "")
          .join(" ");
        const haystack =
          `${r.address || ""} ${tenantNames} ${tenantEmails}`.toLowerCase();
        if (!haystack.includes(term)) return false;
      }
      return true;
    });
  }, [rentals, filterState, filterCity, filterTenantType, search]);
  const rentalPages = usePagination(filtered, {
    resetOn: [filterState, filterCity, filterTenantType, search],
  });

  const hasActiveFilters =
    filterState !== "All" ||
    filterCity !== "All" ||
    filterTenantType !== "All" ||
    search.trim() !== "";

  function clearFilters() {
    setFilterState("All");
    setFilterCity("All");
    setFilterTenantType("All");
    setSearch("");
  }

  // This month's rent for each property (rent changes included).
  const totalRent = filtered.reduce(
    (sum, r) => sum + propertyCurrentRent(r),
    0,
  );

  const totalMortgage = filtered.reduce(
    (sum, r) => sum + parseCurrency(r.monthlyMortgage),
    0,
  );
  // Rent − mortgage − management fee − appliance insurance.
  const netCashflow = filtered.reduce((sum, r) => sum + monthlyCashflow(r), 0);
  const section8Count = filtered.filter((r) => {
    const currentTenant = getCurrentTenant(r.tenants);
    return currentTenant && currentTenant.type === "Section 8";
  }).length;
  const regularCount = filtered.filter((r) => {
    const currentTenant = getCurrentTenant(r.tenants);
    return currentTenant && (currentTenant.type || "Regular") === "Regular";
  }).length;

  // Accumulated gross rent collected across all tenants in filtered properties
  const accumulatedRentCollected = filtered.reduce((sum, r) => {
    return (
      sum +
      (r.tenants || []).reduce((tenantSum, tenant) => {
        return tenantSum + calculateTenantTotalRent(tenant, r.monthlyRent);
      }, 0)
    );
  }, 0);

  // Total rent across all rentals (unfiltered, current tenants only)
  const totalRentAllProperties = rentals.reduce(
    (sum, r) => sum + propertyCurrentRent(r),
    0,
  );

  // Net rent across all properties: each month since purchase, that month's
  // rent (rent changes included) − mortgage − fees.
  const netCashflowAllProperties = rentals.reduce((sum, r) => {
    if (!r.purchaseDate) return sum;
    const months = monthsBetween(monthKey(r.purchaseDate), monthKey());
    return (
      sum +
      months.reduce(
        (s, ym) => s + monthlyCashflow(r, propertyRentForMonth(r, ym)),
        0,
      )
    );
  }, 0);

  const statsSubtitle = hasActiveFilters
    ? RENTAL_MANAGEMENT_TEXT.currentFilters
    : RENTAL_MANAGEMENT_TEXT.allProperties;

  // From the form, so it updates as the fields change.
  const editingCashflow = editForm ? monthlyCashflow(editForm) : 0;
  const editingAccumulatedRent = editingRental
    ? (editingRental.tenants || []).reduce(
        (sum, tenant) =>
          sum + calculateTenantTotalRent(tenant, editingRental.monthlyRent),
        0,
      )
    : 0;

  return (
    <>
      {/* ── Stats ────────────────────────────────────────── */}
      <RentalStatsGrid
        propertiesCount={filtered.length}
        totalRent={totalRent}
        totalMortgage={totalMortgage}
        netCashflow={netCashflow}
        section8Count={section8Count}
        regularCount={regularCount}
        totalRentAllProperties={totalRentAllProperties}
        netCashflowAllProperties={netCashflowAllProperties}
        accumulatedRentCollected={accumulatedRentCollected}
        statsSubtitle={statsSubtitle}
      />

      {/* ── Add form ─────────────────────────────────────── */}
      <RentalAddForm
        form={form}
        onChange={handleChange}
        onBlur={handleAddressBlur}
        onSubmit={handleAdd}
        addressError={addressError}
        saving={saving}
        isComplete={isComplete}
      />

      {/* ── Filters + table ──────────────────────────────── */}
      <section
        className="panel"
        data-reveal="left"
        style={{ "--reveal-delay": "180ms" }}
      >
        <div className="panel-header rm-table-header">
          <div>
            <h2>{RENTAL_MANAGEMENT_TEXT.properties}</h2>
            <p>
              {showLoading
                ? RENTAL_MANAGEMENT_TEXT.loading
                : rentals.length === 0
                  ? RENTAL_MANAGEMENT_TEXT.noPropertiesYet
                  : filtered.length === rentals.length
                    ? RENTAL_MANAGEMENT_TEXT.propert(
                        rentals.length,
                        rentals.length !== 1 ? RENTAL_MANAGEMENT_TEXT.ies : "y",
                      )
                    : RENTAL_MANAGEMENT_TEXT.ofProperties(
                        filtered.length,
                        rentals.length,
                      )}
            </p>
          </div>
          {rentals.length > 0 && (
            <div className="rm-filters">
              <SearchBox
                className="rm-search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onClear={() => setSearch("")}
                placeholder={RENTAL_MANAGEMENT_TEXT.addressTenantEmail}
                label={RENTAL_MANAGEMENT_TEXT.searchRentals}
              />
              <Select
                label={RENTAL_MANAGEMENT_TEXT.state}
                name="filterState"
                value={filterState}
                onChange={(e) => setFilterState(e.target.value)}
                options={stateOptions}
              />
              <Select
                label={RENTAL_MANAGEMENT_TEXT.city}
                name="filterCity"
                value={filterCity}
                onChange={(e) => setFilterCity(e.target.value)}
                options={cityOptions}
              />
              <Select
                label={RENTAL_MANAGEMENT_TEXT.tenantType}
                name="filterTenantType"
                value={filterTenantType}
                onChange={(e) => setFilterTenantType(e.target.value)}
                options={[RENTAL_MANAGEMENT_TEXT.all, ...TENANT_TYPES]}
              />
              <ClearFiltersButton
                onClear={clearFilters}
                hasActiveFilters={hasActiveFilters}
              />
            </div>
          )}
        </div>

        {showLoading ? (
          <YweSpinner label={RENTAL_MANAGEMENT_TEXT.loadingProperties} block />
        ) : rentals.length === 0 ? (
          <div className="rm-empty">
            <KeyRound size={32} className="rm-empty-icon" />
            <p>{RENTAL_MANAGEMENT_TEXT.noRentalPropertiesYet}</p>
            <span>{RENTAL_MANAGEMENT_TEXT.addYourFirstOneAbove}</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rm-empty">
            <p>{RENTAL_MANAGEMENT_TEXT.noPropertiesMatchYourFilters}</p>
          </div>
        ) : (
          <AccordionTable
            resizeKey="rentals"
            className="compact-table rm-properties-table"
            wrapClassName="rm-table-container"
          >
            <thead>
              <TableRow>
                <th className="rm-name rm-col-sticky" data-column="fixed">
                  {RENTAL_MANAGEMENT_TEXT.address}
                </th>
                <th>{RENTAL_MANAGEMENT_TEXT.cityState}</th>
                <th className="rm-col-extra">{RENTAL_MANAGEMENT_TEXT.phone}</th>
                <th className="rm-col-extra">{RENTAL_MANAGEMENT_TEXT.email}</th>
                <th className="rm-col-extra">{RENTAL_MANAGEMENT_TEXT.type}</th>
                <th>{RENTAL_MANAGEMENT_TEXT.rent}</th>
                <th>{RENTAL_MANAGEMENT_TEXT.mortgage}</th>
                <th>{RENTAL_MANAGEMENT_TEXT.cashflow}</th>
                <th className="rm-col-extra">
                  {RENTAL_MANAGEMENT_TEXT.accumulatedRent}
                </th>
                <th className="rm-col-extra">
                  {RENTAL_MANAGEMENT_TEXT.managementDetails}
                </th>
                <th className="rm-col-extra">
                  {RENTAL_MANAGEMENT_TEXT.applianceInsured}
                </th>
                <th className="acc-col-hide-mobile">
                  {RENTAL_MANAGEMENT_TEXT.details}
                </th>
              </TableRow>
            </thead>
            <tbody>
              {rentalPages.pageItems.map((rental) => {
                const cashflow = monthlyCashflow(rental);
                const currentTenant = getCurrentTenant(rental.tenants);
                const hasMultipleTenants = (rental.tenants || []).length > 1;
                const propertyAccumulatedRent = (rental.tenants || []).reduce(
                  (sum, tenant) => {
                    return (
                      sum + calculateTenantTotalRent(tenant, rental.monthlyRent)
                    );
                  },
                  0,
                );
                return (
                  <TableRow
                    key={rental.id}
                    className="rm-row"
                    onClick={() => openEdit(rental)}
                    data-status={hasMultipleTenants ? "multiple-tenants" : ""}
                  >
                    <AccordionHeaderCell
                      id={rental.id}
                      label={RENTAL_MANAGEMENT_TEXT.address}
                      value={rental.address}
                      className="rm-name rm-col-sticky"
                    />
                    <td
                      className="rm-muted"
                      data-label={RENTAL_MANAGEMENT_TEXT.cityState}
                    >
                      {rental.city && rental.state
                        ? `${rental.city}, ${rental.state}`
                        : rental.city || rental.state || "—"}
                    </td>
                    <td
                      className="rm-muted rm-col-extra"
                      data-label={RENTAL_MANAGEMENT_TEXT.phone}
                    >
                      {displayPhone(currentTenant?.phone) || "—"}
                    </td>
                    <td
                      className="rm-muted rm-col-extra"
                      data-label={RENTAL_MANAGEMENT_TEXT.email}
                    >
                      {currentTenant?.email || "—"}
                    </td>
                    <td
                      className="rm-col-extra"
                      data-label={RENTAL_MANAGEMENT_TEXT.type}
                    >
                      <span
                        className={`rm-type-badge${
                          currentTenant?.type === "Section 8"
                            ? " rm-type-badge--section8"
                            : ""
                        }`}
                      >
                        {currentTenant?.type || RENTAL_MANAGEMENT_TEXT.regular}
                      </span>
                    </td>
                    <td data-label={RENTAL_MANAGEMENT_TEXT.rent}>
                      {currency(propertyCurrentRent(rental))}
                    </td>
                    <td data-label={RENTAL_MANAGEMENT_TEXT.mortgage}>
                      {currency(parseCurrency(rental.monthlyMortgage))}
                    </td>
                    <td
                      className={cashflow < 0 ? "rm-negative" : "rm-positive"}
                      data-label={RENTAL_MANAGEMENT_TEXT.cashflow}
                    >
                      {currency(cashflow)}
                    </td>
                    <td
                      className="rm-positive rm-col-extra"
                      data-label={RENTAL_MANAGEMENT_TEXT.accumulatedRent}
                    >
                      {currency(propertyAccumulatedRent)}
                    </td>
                    <td
                      className="acc-col-block rm-col-extra"
                      data-label={RENTAL_MANAGEMENT_TEXT.managementDetails}
                    >
                      {rental.pmCompanyName ||
                      rental.pmAgentName ||
                      rental.pmContactPhone ||
                      rental.pmContactEmail ? (
                        <div className="rm-pm-display">
                          {rental.pmCompanyName && (
                            <span className="rm-pm-company">
                              {rental.pmCompanyName}
                            </span>
                          )}
                          {rental.pmAgentName && (
                            <span>{rental.pmAgentName}</span>
                          )}
                          {rental.pmContactPhone && (
                            <DialLink
                              phone={rental.pmContactPhone}
                              className="rm-pm-link"
                              contact={{
                                name: [rental.pmAgentName, rental.pmCompanyName]
                                  .filter(Boolean)
                                  .join(" · "),
                                address: [rental.address, rental.city]
                                  .filter(Boolean)
                                  .join(", "),
                                state: rental.state,
                                source: "Property manager",
                              }}
                            />
                          )}
                          {rental.pmContactEmail && (
                            <a
                              href={`mailto:${rental.pmContactEmail}`}
                              className="rm-pm-link"
                            >
                              {rental.pmContactEmail}
                            </a>
                          )}
                        </div>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td
                      className="rm-col-extra"
                      data-label={RENTAL_MANAGEMENT_TEXT.applianceInsured}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <select
                        className="rm-inline-select"
                        value={
                          rental.hasApplianceInsurance === "Yes" ? "Yes" : "No"
                        }
                        onChange={(e) =>
                          handleApplianceInsuranceChange(rental, e.target.value)
                        }
                      >
                        <option value="No">{RENTAL_MANAGEMENT_TEXT.no}</option>
                        <option value="Yes">
                          {RENTAL_MANAGEMENT_TEXT.yes}
                        </option>
                      </select>
                    </td>
                    <td
                      className="acc-col-hide-mobile"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        className="rm-details-link"
                        onClick={() => openEdit(rental)}
                      >
                        {RENTAL_MANAGEMENT_TEXT.details}
                      </button>
                    </td>
                  </TableRow>
                );
              })}
            </tbody>
          </AccordionTable>
        )}
        {filtered.length > 0 && (
          <Pagination
            currentPage={rentalPages.page}
            totalPages={rentalPages.totalPages}
            setCurrentPage={rentalPages.setPage}
          >
            <span className="table-footer-count">
              {rentalPages.from}–{rentalPages.to} {RENTAL_MANAGEMENT_TEXT.of}{" "}
              {rentalPages.total}{" "}
              {rentalPages.total === 1
                ? RENTAL_MANAGEMENT_TEXT.property
                : RENTAL_MANAGEMENT_TEXT.properties2}
            </span>
          </Pagination>
        )}
      </section>

      {/* ── Edit modal ───────────────────────────────────── */}
      <RentalEditModal
        isOpen={!!editingRental}
        editingRental={editingRental}
        editForm={editForm}
        editSaving={editSaving}
        cashflow={editingCashflow}
        accumulatedRent={editingAccumulatedRent}
        onChange={handleEditChange}
        onRemoveTenant={handleEditRemoveTenant}
        onAddTenant={handleEditAddTenant}
        onClose={closeEdit}
        onSave={handleEditSave}
        onDelete={handleDeleteFromModal}
      />
    </>
  );
}
