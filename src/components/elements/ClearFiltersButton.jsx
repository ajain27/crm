import { RefreshCw } from "lucide-react";
import { ELEMENTS_TEXT } from "../../constants/strings";

export default function ClearFiltersButton({
  onClear,
  hasActiveFilters = true,
  label = ELEMENTS_TEXT.clearFilters,
  iconSize = 14,
  className = "secondary-btn",
  title,
}) {
  const resolvedTitle =
    title ??
    (hasActiveFilters
      ? ELEMENTS_TEXT.clearAllFilters
      : ELEMENTS_TEXT.noFiltersApplied);
  return (
    <button
      type="button"
      className={`clear-filters-btn ${className}`.trim()}
      onClick={onClear}
      disabled={!hasActiveFilters}
      title={resolvedTitle}
    >
      <RefreshCw size={iconSize} />
      {label}
    </button>
  );
}
