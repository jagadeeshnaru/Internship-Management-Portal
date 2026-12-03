import { useState, useRef, useEffect } from "react";
import { X, Check } from "lucide-react";

const MultiSelect = ({
  placeholder = "Select options...",
  options = [],
  selected = [],
  onChange,
  allowCustom = false,
  error
}) => {
  const [search, setSearch] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleRemove = (itemToRemove, e) => {
    e.stopPropagation();
    onChange(selected.filter((item) => item !== itemToRemove));
  };

  const handleSelect = (item, e) => {
    if (e) e.stopPropagation();
    if (!selected.includes(item)) {
      onChange([...selected, item]);
    } else {
      onChange(selected.filter((x) => x !== item));
    }
    setSearch("");
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      const val = search.trim();
      if (val) {
        if (allowCustom) {
          if (!selected.includes(val)) {
            onChange([...selected, val]);
          }
          setSearch("");
        } else {
          // Check if there is a matching option
          const matchingOption = filteredOptions.find(
            (opt) => opt.toLowerCase() === val.toLowerCase()
          );
          if (matchingOption) {
            handleSelect(matchingOption);
          }
        }
      }
    } else if (e.key === "Backspace" && !search && selected.length > 0) {
      // Remove last tag if backspace is pressed on empty search input
      onChange(selected.slice(0, -1));
    }
  };

  const handleAddCustom = () => {
    const val = search.trim();
    if (val && !selected.includes(val)) {
      onChange([...selected, val]);
      setSearch("");
    }
  };

  // Filter options by search query and remove already selected options
  const filteredOptions = options.filter((option) => {
    const matchesSearch = option.toLowerCase().includes(search.toLowerCase());
    return matchesSearch;
  });

  const hasNoMatchesAndCustomAllowed =
    search.trim() &&
    allowCustom &&
    !options.some((opt) => opt.toLowerCase() === search.trim().toLowerCase()) &&
    !selected.some((sel) => sel.toLowerCase() === search.trim().toLowerCase());

  return (
    <div ref={containerRef} className="relative w-full">
      <div
        onClick={() => setIsOpen(true)}
        className={`w-full rounded-2xl border px-3.5 py-3 text-sm font-semibold bg-white dark:bg-slate-900 cursor-text transition-all flex flex-wrap gap-2 items-center min-h-[50px] ${
          isOpen
            ? "border-blue-500 ring-2 ring-blue-100 dark:ring-blue-900/30"
            : error
            ? "border-rose-400 focus-within:border-rose-500"
            : "border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700"
        }`}
      >
        {/* Selected Chips */}
        {selected.map((item) => (
          <span
            key={item}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-50/85 dark:bg-slate-800 text-blue-700 dark:text-slate-200 px-3 py-1.5 text-xs font-bold border border-blue-100/30 select-none"
          >
            {item}
            <button
              type="button"
              onClick={(e) => handleRemove(item, e)}
              className="text-blue-500 hover:text-blue-700 dark:text-slate-400 dark:hover:text-white transition-colors"
            >
              <X size={12} strokeWidth={2.5} />
            </button>
          </span>
        ))}

        {/* Input Field */}
        <input
          type="text"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          onFocus={() => setIsOpen(true)}
          placeholder={selected.length === 0 ? placeholder : ""}
          className="flex-1 min-w-[120px] bg-transparent outline-none py-1 text-slate-850 dark:text-slate-200 placeholder-slate-400 font-semibold text-sm"
        />
      </div>

      {error && <p className="mt-1.5 text-xs font-bold text-rose-500">{error}</p>}

      {/* Dropdown Options */}
      {isOpen && (
        <div className="absolute left-0 right-0 top-full mt-2 bg-white dark:bg-slate-950 border border-slate-100 dark:border-slate-800 rounded-2xl shadow-xl max-h-60 overflow-y-auto z-[999] py-2">
          {/* Predefined Options */}
          {filteredOptions.length > 0 ? (
            filteredOptions.map((option) => {
              const isSelected = selected.includes(option);
              return (
                <div
                  key={option}
                  onClick={(e) => handleSelect(option, e)}
                  className={`px-4 py-2.5 text-sm font-semibold cursor-pointer transition-colors flex items-center justify-between ${
                    isSelected
                      ? "bg-blue-50/50 text-blue-600 dark:bg-blue-950/20 dark:text-blue-400"
                      : "text-slate-700 dark:text-slate-355 hover:bg-slate-50 dark:hover:bg-slate-900"
                  }`}
                >
                  <span>{option}</span>
                  {isSelected && <Check size={14} className="text-blue-600 dark:text-blue-400" strokeWidth={3} />}
                </div>
              );
            })
          ) : !hasNoMatchesAndCustomAllowed ? (
            <div className="px-4 py-3 text-sm text-slate-400 text-center font-semibold">
              No matching options
            </div>
          ) : null}

          {/* Custom tag addition row */}
          {hasNoMatchesAndCustomAllowed && (
            <div
              onClick={handleAddCustom}
              className="px-4 py-2.5 text-sm font-bold text-blue-600 dark:text-blue-400 hover:bg-slate-50 dark:hover:bg-slate-900 cursor-pointer transition-colors"
            >
              Add custom: "{search.trim()}"
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default MultiSelect;
