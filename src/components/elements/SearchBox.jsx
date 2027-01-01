import { Search, X } from "lucide-react";
import { ELEMENTS_TEXT } from "../../constants/strings";

// The app's one search field, used by every page so they all look and
// behave the same: always open, magnifier inside on the left, and a clear
// (×) button once something is typed. It grows to fill the room it's given
// (up to 500px; a page can lift that cap) and takes a full line on phones.
// Extra props (onFocus, onKeyDown, aria-label…) go to the <input>.
function SearchBox({
  id,
  name = "search",
  value,
  onChange,
  onClear,
  placeholder,
  label,
  className = "",
  ...inputProps
}) {
  return (
    <div className={`search-input-wrap ${className}`.trim()}>
      <Search size={16} className="search-input-icon" aria-hidden="true" />
      <input
        type="text"
        className="search-input-expanded"
        id={id}
        name={name}
        placeholder={placeholder}
        aria-label={label || placeholder}
        value={value}
        onChange={onChange}
        {...inputProps}
      />
      {value && (
        <button
          type="button"
          className="search-clear-btn"
          onClick={onClear}
          title={ELEMENTS_TEXT.clearSearch}
          aria-label={ELEMENTS_TEXT.clearSearch}
        >
          <X size={14} />
        </button>
      )}
    </div>
  );
}

export default SearchBox;
