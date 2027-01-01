import { Select } from "../../../elements/elements";
import ClearFiltersButton from "../../../elements/ClearFiltersButton";
import SearchBox from "../../../elements/SearchBox";
import AddLeadButton from "../../../leads/components/AddLeadButton";
import { CRM_TEXT } from "../../../../constants/strings";

function Crm_filters({
  filters,
  states,
  propertyTypes,
  months,
  years,
  RefreshCw,
  setFilters,
  onAddLead,
}) {
  return (
    <div>
      <section
        className="panel board-panel"
        data-reveal="right"
        style={{ "--reveal-delay": "180ms" }}
      >
        <div className="panel-header">
          <div className="search-container search-container--inline">
            <h2 style={{ margin: 0 }}>{CRM_TEXT.filterLead}</h2>
            <SearchBox
              value={filters.search}
              onChange={(e) =>
                setFilters({ ...filters, search: e.target.value })
              }
              onClear={() => setFilters({ ...filters, search: "" })}
              placeholder={CRM_TEXT.searchDeals}
              label={CRM_TEXT.findLead}
            />
          </div>
          {onAddLead && <AddLeadButton onClick={onAddLead} />}
        </div>
        <div className="filters">
          <Select
            label={CRM_TEXT.state}
            value={filters.state}
            onChange={(e) =>
              setFilters({
                ...filters,
                state: e.target.value,
              })
            }
            options={states}
          />
          <Select
            label={CRM_TEXT.propertyType}
            value={filters.propertyType}
            onChange={(e) =>
              setFilters({
                ...filters,
                propertyType: e.target.value,
              })
            }
            options={propertyTypes}
          />
          <Select
            label={CRM_TEXT.offerSentIn}
            value={filters.offerMonth}
            onChange={(e) =>
              setFilters({ ...filters, offerMonth: e.target.value })
            }
            options={months}
          />
          <Select
            label={CRM_TEXT.year}
            value={filters.year}
            onChange={(e) => setFilters({ ...filters, year: e.target.value })}
            options={years}
          />
          <Select
            label={CRM_TEXT.offerStatus}
            value={filters.offerStatus}
            onChange={(e) =>
              setFilters({ ...filters, offerStatus: e.target.value })
            }
            options={["All", "Not Sent", "Offer Sent", "Offer Withdrawn"]}
          />
          <Select
            label={CRM_TEXT.offerAccepted}
            value={filters.offerAccepted}
            onChange={(e) =>
              setFilters({ ...filters, offerAccepted: e.target.value })
            }
            options={["All", "No", "Waiting", "Yes"]}
          />
          <Select
            label={CRM_TEXT.assigned}
            value={filters.assigned}
            onChange={(e) =>
              setFilters({ ...filters, assigned: e.target.value })
            }
            options={["All", "No", "Yes"]}
          />
          <ClearFiltersButton
            onClear={() =>
              setFilters({
                state: "All",
                propertyType: "All",
                offerAccepted: "All",
                offerStatus: "All",
                assigned: "All",
                search: "",
                closed: "All",
                offerMonth: "All",
                closedMonth: "All",
                year: "All",
              })
            }
            hasActiveFilters={
              filters.state !== "All" ||
              filters.propertyType !== "All" ||
              filters.offerAccepted !== "All" ||
              filters.offerStatus !== "All" ||
              filters.assigned !== "All" ||
              filters.closed !== "All" ||
              filters.offerMonth !== "All" ||
              filters.year !== "All" ||
              Boolean(filters.search)
            }
            iconSize={16}
          />
        </div>
      </section>
    </div>
  );
}

export default Crm_filters;
