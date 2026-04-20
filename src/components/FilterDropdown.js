import { useState, useEffect, useRef, useCallback, useMemo } from "react";

export default function FilterDropdown({
  filters = {},
  selectedFilters = [],
  setSelectedFilters,
}) {
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef(null);

  const filterConfig = filters?.filters || filters?.filter;
  const filterType = filterConfig?.type || filters?.type || "";

  const filterValues = useMemo(() => {
    if (!filterConfig) return [];
    if (Array.isArray(filterConfig)) return filterConfig;
    if (Array.isArray(filterConfig.filter)) return filterConfig.filter;
    if (Array.isArray(filterConfig.values)) return filterConfig.values;
    if (Array.isArray(filterConfig.options)) return filterConfig.options;
    return [];
  }, [filterConfig]);

  const formatLabel = useCallback((str = "") => {
    return str.replace(/[-_]+/g, " ").replace(/^\w/, (c) => c.toUpperCase());
  }, []);

  const isAllSelected =
    !selectedFilters.length ||
    (selectedFilters[0]?.value && selectedFilters[0].value.length === 0);

  const displayLabel = useMemo(() => {
    const rawValue = selectedFilters[0]?.value?.[0];
    if (!rawValue) return "All";
    const label = formatLabel(rawValue);
    return label.length > 14 ? `${label.slice(0, 14)}…` : label;
  }, [selectedFilters, formatLabel]);

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  const handleSelect = useCallback(
    (value) => {
      const nextSelection = value
        ? [
            {
              type: filterType,
              filter: [value],
            },
          ]
        : [
            {
              type: filterType,
              value: [],
            },
          ];
      setSelectedFilters(nextSelection);
      setOpen(false);
    },
    [filterType, setSelectedFilters],
  );

  if (!filters.filtersEnabled || !filterValues.length) return null;

  const getLabel = (item) =>
    typeof item === "string"
      ? item
      : item?.label || item?.name || item?.Contentname || "";

  const selectedValue = selectedFilters[0]?.value?.[0];

  return (
    <div ref={dropdownRef} className="relative inline-block text-left">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex justify-between items-center w-40 rounded-md border px-3 py-1.5 text-sm font-medium shadow-sm focus:outline-none"
        style={{
          backgroundColor: "var(--header-text-background)",
          color: "var(--header-text-filter)",
          borderColor: "var(--header-border)",
        }}
        aria-expanded={open}
        aria-haspopup="listbox"
      >
        {displayLabel}

        <svg
          className={`ml-2 h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`}
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            d="M19 9l-7 7-7-7"
          />
        </svg>
      </button>

      {open && (
        <div className="absolute mt-1 w-40 rounded-md bg-white shadow-lg ring-1 ring-black ring-opacity-5 z-10">
          <div className="py-1 max-h-48 overflow-auto">
            <DropdownItem
              active={isAllSelected}
              onClick={() => handleSelect(null)}
            >
              All
            </DropdownItem>
            {filterValues.map((value, index) => {
              const label = getLabel(value);
              return (
                <DropdownItem
                  key={`${label}-${index}`}
                  onClick={() => handleSelect(label)}
                  active={selectedValue === label}
                >
                  {label}
                </DropdownItem>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function DropdownItem({ children, active, ...props }) {
  return (
    <button
      type="button"
      className={`block w-full text-left px-4 py-2 text-sm hover:bg-gray-100 ${
        active ? "bg-gray-100 font-medium" : ""
      }`}
      {...props}
    >
      {children}
    </button>
  );
}
