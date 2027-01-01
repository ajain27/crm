import TableRow from "../../elements/TableRow";
import { useState } from "react";
import { AccordionHeaderCell, ReadOnlyCell } from "../../elements/elements";
import { formatPhone } from "../../../utils/utils";
import { Edit2, Check } from "lucide-react";
import Pagination from "../../pagination/Pagination";
import DataTable from "../../elements/DataTable";
import { PAGE_SIZE } from "../../pagination/usePagination";
import { PhoneLink } from "../../leads/components/LeadTableCells";
import { BUYERS_TEXT } from "../../../constants/strings";

const EMPTY_SET = new Set();

function BuyerData({
  filteredBuyers,
  buyers,
  updateBuyer,
  selectedIds = EMPTY_SET,
  onToggleSelect = () => {},
  onSelectAll = () => {},
  onOpenBuyer = () => {},
  propertyTypes = [],
}) {
  const [editingBuyerId, setEditingBuyerId] = useState(null);
  const [editingField, setEditingField] = useState(null);
  const [editFieldValue, setEditFieldValue] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  const itemsPerPage = PAGE_SIZE;
  const totalPages = Math.ceil(filteredBuyers.length / itemsPerPage) || 1;
  const safePage = Math.min(currentPage, totalPages);

  const startIndex = (safePage - 1) * itemsPerPage;
  const endIndex = Math.min(startIndex + itemsPerPage, filteredBuyers.length);
  const paginatedBuyers = filteredBuyers.slice(startIndex, endIndex);

  // The header checkbox selects every buyer in the list (all pages, after
  // filters), not just the page on screen.
  const selectedInList = filteredBuyers.filter((b) =>
    selectedIds.has(b.id),
  ).length;
  const allSelected =
    filteredBuyers.length > 0 && selectedInList === filteredBuyers.length;
  const someSelected = !allSelected && selectedInList > 0;

  function startEditingField(buyer, field) {
    setEditingBuyerId(buyer.id);
    setEditingField(field);
    if (field === "realEstateType") {
      const val = buyer.realEstateType;
      setEditFieldValue(Array.isArray(val) ? val : val ? [val] : []);
    } else {
      setEditFieldValue(buyer[field] || "");
    }
  }

  function saveField(id) {
    if (!editingField) return;
    updateBuyer(id, editingField, editFieldValue);
    setEditingBuyerId(null);
    setEditingField(null);
    setEditFieldValue("");
  }

  return (
    <div data-reveal="zoom" style={{ "--reveal-delay": "240ms" }}>
      <DataTable resizeKey="buyers">
        <thead>
          <TableRow>
            <th className="buyer-checkbox-cell">
              <input
                type="checkbox"
                className="buyer-checkbox"
                checked={allSelected}
                ref={(el) => {
                  if (el) el.indeterminate = someSelected;
                }}
                onChange={() => onSelectAll(!allSelected)}
                title={
                  allSelected
                    ? BUYERS_TEXT.clearSelection
                    : BUYERS_TEXT.selectAllBuyers(filteredBuyers.length)
                }
                aria-label={BUYERS_TEXT.selectAllBuyers2}
              />
            </th>
            <th data-column="keep">{BUYERS_TEXT.name}</th>
            <th>{BUYERS_TEXT.email}</th>
            <th>{BUYERS_TEXT.state}</th>
            <th>{BUYERS_TEXT.city}</th>
            <th>{BUYERS_TEXT.buys}</th>
            <th>{BUYERS_TEXT.phoneNumber}</th>
            <th>{BUYERS_TEXT.notes}</th>
          </TableRow>
        </thead>
        <tbody>
          {paginatedBuyers.length === 0 && (
            <tr>
              <td
                colSpan={9}
                style={{
                  textAlign: "center",
                  padding: "2rem",
                  color: "var(--muted)",
                }}
              >
                {BUYERS_TEXT.noBuyersFound}
              </td>
            </tr>
          )}
          {paginatedBuyers.map((buyer, index) => (
            <TableRow
              key={buyer.id}
              className="clickable-row"
              onClick={(e) => {
                // The checkboxes, inline edits and call / text links keep
                // their own clicks
                // (the name's accordion label still opens the buyer).
                if (
                  e.target.closest(
                    "a, button, input, textarea, .buyer-type-option, .buyer-checkbox-cell",
                  )
                ) {
                  return;
                }
                onOpenBuyer(buyer.id);
              }}
              data-reveal
              data-selected={selectedIds.has(buyer.id) ? "true" : undefined}
              style={{ "--reveal-delay": `${index * 35}ms` }}
            >
              <td className="buyer-checkbox-cell acc-col-hide-mobile">
                <input
                  type="checkbox"
                  className="buyer-checkbox"
                  checked={selectedIds.has(buyer.id)}
                  onChange={() => onToggleSelect(buyer.id)}
                />
              </td>
              {/* On smaller screens each buyer is a card headed by their
                    name, with the select checkbox beside it. */}
              <AccordionHeaderCell
                id={buyer.id}
                label={BUYERS_TEXT.name}
                value={buyer.fullName || "—"}
                valueClassName="readonly-input wide"
                leading={
                  <input
                    type="checkbox"
                    className="buyer-checkbox"
                    checked={selectedIds.has(buyer.id)}
                    onChange={() => onToggleSelect(buyer.id)}
                    aria-label={BUYERS_TEXT.selectBuyer}
                  />
                }
              />
              <td data-label={BUYERS_TEXT.email}>
                {editingBuyerId === buyer.id && editingField === "email" ? (
                  <div className="inline-edit-row">
                    <input
                      id={`edit-email-${buyer.id}`}
                      className="editable-input wide"
                      value={editFieldValue}
                      onChange={(e) => setEditFieldValue(e.target.value)}
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === "Enter") saveField(buyer.id);
                        if (e.key === "Escape") {
                          setEditingBuyerId(null);
                          setEditingField(null);
                        }
                      }}
                    />
                    <button
                      className="ghost-btn icon-button"
                      onClick={() => saveField(buyer.id)}
                      title={BUYERS_TEXT.save}
                    >
                      <Check size={16} color="var(--green)" />
                    </button>
                  </div>
                ) : (
                  <div className="field-with-action">
                    <span className="table-text">{buyer.email || "—"}</span>
                    <button
                      className="ghost-btn icon-button"
                      onClick={() => startEditingField(buyer, "email")}
                      title={BUYERS_TEXT.editEmail}
                    >
                      <Edit2 size={16} color="var(--muted)" />
                    </button>
                  </div>
                )}
              </td>
              <ReadOnlyCell
                value={buyer.state}
                small
                label={BUYERS_TEXT.state}
              />
              <ReadOnlyCell value={buyer.city} label={BUYERS_TEXT.city} />
              <td data-label={BUYERS_TEXT.buys}>
                {editingBuyerId === buyer.id &&
                editingField === "realEstateType" ? (
                  <div className="buyer-type-edit">
                    {propertyTypes.map((type) => (
                      <label key={type} className="buyer-type-option">
                        <input
                          type="checkbox"
                          className="buyer-checkbox"
                          checked={
                            Array.isArray(editFieldValue) &&
                            editFieldValue.includes(type)
                          }
                          onChange={() =>
                            setEditFieldValue((prev) =>
                              Array.isArray(prev) && prev.includes(type)
                                ? prev.filter((t) => t !== type)
                                : [...(Array.isArray(prev) ? prev : []), type],
                            )
                          }
                        />
                        <span>{type}</span>
                      </label>
                    ))}
                    <button
                      className="ghost-btn icon-button"
                      onClick={() => saveField(buyer.id)}
                      title={BUYERS_TEXT.save}
                    >
                      <Check size={16} color="var(--green)" />
                    </button>
                  </div>
                ) : (
                  <div className="field-with-action">
                    <span className="table-text">
                      {(Array.isArray(buyer.realEstateType)
                        ? buyer.realEstateType
                        : buyer.realEstateType
                          ? [buyer.realEstateType]
                          : []
                      ).join(", ") || "—"}
                    </span>
                    <button
                      className="ghost-btn icon-button"
                      onClick={() => startEditingField(buyer, "realEstateType")}
                      title={BUYERS_TEXT.editTypes}
                    >
                      <Edit2 size={16} color="var(--muted)" />
                    </button>
                  </div>
                )}
              </td>
              <td data-label={BUYERS_TEXT.phoneNumber}>
                {editingBuyerId === buyer.id && editingField === "phone" ? (
                  <div className="inline-edit-row">
                    <input
                      id={`edit-phone-${buyer.id}`}
                      className="editable-input narrow"
                      value={editFieldValue}
                      onChange={(e) =>
                        setEditFieldValue(formatPhone(e.target.value))
                      }
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === "Enter") saveField(buyer.id);
                        if (e.key === "Escape") {
                          setEditingBuyerId(null);
                          setEditingField(null);
                        }
                      }}
                    />
                    <button
                      className="ghost-btn icon-button"
                      onClick={() => saveField(buyer.id)}
                      title={BUYERS_TEXT.save}
                    >
                      <Check size={16} color="var(--green)" />
                    </button>
                  </div>
                ) : (
                  <div className="field-with-action">
                    {/* The number calls through the power dialer; the speech
                        bubble texts. */}
                    <PhoneLink
                      phone={buyer.phone}
                      contact={{
                        name: buyer.fullName,
                        state: buyer.state,
                        source: "Buyer",
                      }}
                    />
                    <button
                      className="ghost-btn icon-button"
                      onClick={() => startEditingField(buyer, "phone")}
                      title={BUYERS_TEXT.editPhone}
                    >
                      <Edit2 size={16} color="var(--muted)" />
                    </button>
                  </div>
                )}
              </td>
              <td data-label={BUYERS_TEXT.notes}>
                {editingBuyerId === buyer.id && editingField === "notes" ? (
                  <div className="inline-edit-row">
                    <textarea
                      id={`edit-notes-${buyer.id}`}
                      className="editable-input wide"
                      value={editFieldValue}
                      onChange={(e) => setEditFieldValue(e.target.value)}
                      autoFocus
                      rows={3}
                      onKeyDown={(e) => {
                        if (e.key === "Escape") {
                          setEditingBuyerId(null);
                          setEditingField(null);
                        }
                      }}
                    />
                    <button
                      className="ghost-btn icon-button"
                      onClick={() => saveField(buyer.id)}
                      title={BUYERS_TEXT.save}
                    >
                      <Check size={16} color="var(--green)" />
                    </button>
                  </div>
                ) : (
                  <div className="field-with-action">
                    <span
                      className="table-text"
                      style={{
                        maxWidth: "120px",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        display: "block",
                      }}
                    >
                      {buyer.notes || "—"}
                    </span>
                    <button
                      className="ghost-btn icon-button"
                      onClick={() => startEditingField(buyer, "notes")}
                      title={BUYERS_TEXT.editNotes}
                    >
                      <Edit2 size={16} color="var(--muted)" />
                    </button>
                  </div>
                )}
              </td>
            </TableRow>
          ))}
        </tbody>
      </DataTable>

      <Pagination
        currentPage={safePage}
        totalPages={totalPages}
        setCurrentPage={setCurrentPage}
      >
        <div>
          {BUYERS_TEXT.showing} {filteredBuyers.length > 0 ? startIndex + 1 : 0}{" "}
          {BUYERS_TEXT.to} {endIndex} {BUYERS_TEXT.of} {filteredBuyers.length}{" "}
          {BUYERS_TEXT.resultsTotalBuyers} {buyers.length})
        </div>
      </Pagination>
    </div>
  );
}

export default BuyerData;
