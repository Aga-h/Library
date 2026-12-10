"use client";

import { useRef, useState, useEffect } from "react";
import { Search } from "lucide-react";

interface SearchInputProps {
  defaultValue: string;
  onSearch: (q: string) => void;
  placeholder?: string;
  /** Fill the row on every screen, for a page that is mostly this box. */
  wide?: boolean;
  autoFocus?: boolean;
}

export default function SearchInput({ defaultValue, onSearch, placeholder = "Search...", wide = false, autoFocus }: SearchInputProps) {
  const [value, setValue] = useState(defaultValue);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Without this, a fast navigation leaves the pending debounce to fire after unmount.
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const v = e.target.value;
    setValue(v);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => onSearch(v), 300);
  }

  return (
    // Every filter row it sits in wraps, so on phones it takes a line of its own at full width
    // (and full tap height) instead of a fixed 192px squeezed in beside the tabs.
    <div className={`relative w-full ${wide ? "" : "sm:w-auto"}`}>
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
      <input
        aria-label={placeholder ?? "Search"}
        type="search"
        value={value}
        onChange={handleChange}
        placeholder={placeholder}
        autoFocus={autoFocus}
        className={`text-sm border border-gray-200 rounded-lg pl-9 pr-3 py-2 sm:py-1.5 bg-white text-gray-700 focus:outline-none focus:ring-2 focus:ring-gray-300 w-full ${wide ? "" : "sm:w-48"}`}
      />
    </div>
  );
}
