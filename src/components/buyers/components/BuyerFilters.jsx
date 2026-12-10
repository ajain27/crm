import { Mail, Trash2 } from "lucide-react";
import { Select } from "../../elements/elements";
import ClearFiltersButton from "../../elements/ClearFiltersButton";
import SearchBox from "../../elements/SearchBox";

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
          <h2 style={{ margin: 0 }}>Find Buyer</h2>
          <SearchBox
            id="buyer-search"
            value={filters.search}
            onChange={handleFilter}
            onClear={() => setFilters((prev) => ({ ...prev, search: "" }))}
            placeholder="Search buyers by name, email, phone, city..."
            label="Find Buyer"
          />
        </div>
      </div>
      <div className="filters">
        <Select
          label="Filter by State"
          name="state"
          value={filters.state}
          onChange={handleFilter}
          options={states}
        />
        <Select
          label="Filter by Type"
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
              <Mail size={16} /> Compose Email ({selectedCount})
            </button>
            <button
              className="danger-btn buyer-compose-btn"
              onClick={onDeleteSelected}
            >
              <Trash2 size={16} /> Delete ({selectedCount})
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

export default BuyerFilters;
