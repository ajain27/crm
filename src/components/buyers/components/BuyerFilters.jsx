import { Mail, Trash2 } from "lucide-react";
import { Select } from "../../elements/elements";
import ClearFiltersButton from "../../elements/ClearFiltersButton";
import SearchBox from "../../elements/SearchBox";
import { BUYERS_TEXT } from "../../../constants/strings";

function BuyerFilters({
  filters,
  states,
  types,
  setFilters,
  selectedCount,
  onCompose,
  onDeleteSelected,
  onClearSelection,
}) {
  const handleFilter = (e) => {
    const { name, value } = e.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
  };

  const clearFilters = () => {
    setFilters({
      state: "All",
      realEstateType: "All",
      search: "",
    });
    onClearSelection?.();
  };

  return (
    <section
      className="panel"
      data-reveal="right"
      style={{ "--reveal-delay": "180ms" }}
    >
      <div className="panel-header">
        <div className="search-container search-container--inline">
          <h2 style={{ margin: 0 }}>{BUYERS_TEXT.findBuyer}</h2>
          <SearchBox
            id="buyer-search"
            value={filters.search}
            onChange={handleFilter}
            onClear={() => setFilters((prev) => ({ ...prev, search: "" }))}
            placeholder={BUYERS_TEXT.searchBuyersByNameEmailPhone}
            label={BUYERS_TEXT.findBuyer}
          />
        </div>
      </div>
      <div className="filters">
        <Select
          label={BUYERS_TEXT.filterByState}
          name="state"
          value={filters.state}
          onChange={handleFilter}
          options={states}
        />
        <Select
          label={BUYERS_TEXT.filterByType}
          name="realEstateType"
          value={filters.realEstateType}
          onChange={handleFilter}
          options={types}
        />
        <ClearFiltersButton
          onClear={clearFilters}
          hasActiveFilters={
            filters.state !== "All" ||
            filters.realEstateType !== "All" ||
            Boolean(filters.search)
          }
          iconSize={16}
        />
        {selectedCount > 0 && (
          <div className="buyer-bulk-actions">
            <button
              className="primary-btn buyer-compose-btn"
              onClick={onCompose}
            >
              <Mail size={16} /> {BUYERS_TEXT.composeEmail}
              {selectedCount})
            </button>
            <button
              className="danger-btn buyer-compose-btn"
              onClick={onDeleteSelected}
            >
              <Trash2 size={16} /> {BUYERS_TEXT.delete}
              {selectedCount})
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

export default BuyerFilters;
