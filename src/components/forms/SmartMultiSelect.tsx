import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Plus, Search, X } from 'lucide-react';
import {
  addUniqueOptionValue,
  canCreateCustomOption,
  filterSmartOptions,
  mergeWithExistingOptions,
  normalizeOptionKey,
  type SmartOption,
} from '../../data/studentOptions';

export interface SmartMultiSelectProps {
  id?: string;
  label?: string;
  values: string[];
  onChange: (nextValues: string[]) => void;
  options: SmartOption<string>[];
  placeholder?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  creatable?: boolean;
  createPrefix?: string;
  maxItems?: number;
  maxLength?: number;
  disabled?: boolean;
  chipTone?: 'primary' | 'secondary' | 'success';
  className?: string;
}

const CHIP_STYLES: Record<NonNullable<SmartMultiSelectProps['chipTone']>, string> = {
  primary: 'border-op-primary/35 bg-op-primary/12 text-op-primary',
  secondary: 'border-op-secondary/35 bg-op-secondary/12 text-op-secondary',
  success: 'border-op-success/35 bg-op-success/12 text-op-success',
};

export function SmartMultiSelect({
  id,
  label,
  values,
  onChange,
  options,
  placeholder = 'Select or search options...',
  searchPlaceholder = 'Search or type custom...',
  emptyMessage = 'No matching options found.',
  creatable = true,
  createPrefix = 'Add custom:',
  maxItems = 20,
  maxLength = 100,
  disabled = false,
  chipTone = 'primary',
  className = '',
}: SmartMultiSelectProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const listboxId = `${controlId}-listbox`;

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const mergedOptions = useMemo(
    () => mergeWithExistingOptions(options, values),
    [options, values],
  );

  const filteredOptions = useMemo(
    () => filterSmartOptions(mergedOptions, query),
    [mergedOptions, query],
  );

  const atMax = values.length >= maxItems;
  const showCreate =
    creatable && !atMax && canCreateCustomOption(query, mergedOptions, values);

  const totalActionable = filteredOptions.length + (showCreate ? 1 : 0);

  useEffect(() => {
    if (!open) return;
    setActiveIndex(0);
    const raf = window.requestAnimationFrame(() => {
      searchInputRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(raf);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
        setQuery('');
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const toggleOption = (rawValue: string) => {
    const key = normalizeOptionKey(rawValue);
    const exists = values.some((v) => normalizeOptionKey(v) === key);
    if (exists) {
      onChange(values.filter((v) => normalizeOptionKey(v) !== key));
      return;
    }
    const next = addUniqueOptionValue(values, rawValue.slice(0, maxLength), maxItems);
    onChange(next);
  };

  const addCustom = (rawValue: string) => {
    const next = addUniqueOptionValue(values, rawValue.slice(0, maxLength), maxItems);
    if (next !== values) {
      onChange(next);
      setQuery('');
      setActiveIndex(0);
    }
  };

  const removeValue = (val: string) => {
    const key = normalizeOptionKey(val);
    onChange(values.filter((v) => normalizeOptionKey(v) !== key));
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (!open) {
      if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        if (!disabled) setOpen(true);
      }
      return;
    }

    if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
      setQuery('');
      return;
    }

    if (event.key === 'Backspace' && !query && values.length > 0) {
      onChange(values.slice(0, -1));
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (totalActionable > 0) {
        setActiveIndex((prev) => (prev + 1) % totalActionable);
      }
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (totalActionable > 0) {
        setActiveIndex((prev) => (prev - 1 + totalActionable) % totalActionable);
      }
      return;
    }

    if (event.key === 'Enter') {
      event.preventDefault();
      if (activeIndex < filteredOptions.length) {
        const chosen = filteredOptions[activeIndex];
        if (chosen) toggleOption(chosen.value);
      } else if (showCreate) {
        addCustom(query);
      }
    }
  };

  return (
    <div ref={containerRef} className={`relative ${className}`} onKeyDown={handleKeyDown}>
      {label ? (
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <label
            htmlFor={controlId}
            className="block text-xs font-medium text-op-muted"
          >
            {label}
          </label>
          <span className="text-[11px] text-op-muted">
            {values.length}/{maxItems} selected
          </span>
        </div>
      ) : null}

      {values.length > 0 ? (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {values.map((val) => (
            <span
              key={val}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${CHIP_STYLES[chipTone]}`}
            >
              <span className="max-w-[200px] truncate">{val}</span>
              {!disabled ? (
                <button
                  type="button"
                  aria-label={`Remove ${val}`}
                  onClick={() => removeValue(val)}
                  className="rounded-full p-0.5 hover:bg-op-bg/40"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              ) : null}
            </span>
          ))}
        </div>
      ) : null}

      <button
        id={controlId}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        onClick={() => {
          if (!disabled) setOpen((prev) => !prev);
        }}
        className="flex min-h-10 w-full items-center justify-between gap-2 rounded-xl border border-op-border bg-op-bg px-3 py-2 text-left text-sm text-op-text transition-colors motion-reduce:transition-none hover:border-op-primary/50 focus:border-op-primary focus:outline-none focus:ring-2 focus:ring-op-primary/25 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <span className="truncate text-op-muted">{placeholder}</span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-op-muted transition-transform duration-150 motion-reduce:transition-none ${
            open ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {open ? (
        <div className="absolute left-0 right-0 z-40 mt-1.5 overflow-hidden rounded-xl border border-op-border bg-op-surface shadow-xl transition-opacity duration-150 motion-reduce:transition-none">
          <div className="border-b border-op-border bg-op-elevated/40 p-2">
            <div className="relative flex items-center">
              <Search
                className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-op-muted"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                maxLength={maxLength}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActiveIndex(0);
                }}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                className="h-9 w-full rounded-lg border border-op-border bg-op-bg pl-8 pr-3 text-xs text-op-text placeholder:text-op-muted focus:border-op-primary focus:outline-none"
              />
            </div>
          </div>

          <ul
            id={listboxId}
            role="listbox"
            aria-multiselectable="true"
            aria-label={label ?? placeholder}
            className="max-h-60 overflow-y-auto p-1.5"
          >
            {filteredOptions.map((opt, idx) => {
              const isSelected = values.some(
                (v) => normalizeOptionKey(v) === normalizeOptionKey(opt.value),
              );
              const isActive = idx === activeIndex;

              return (
                <li
                  key={opt.value}
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    if (!atMax || isSelected) {
                      toggleOption(opt.value);
                    }
                  }}
                  className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs transition-colors motion-reduce:transition-none ${
                    isSelected
                      ? 'bg-op-primary/15 font-semibold text-op-primary'
                      : isActive
                        ? 'bg-op-elevated text-op-text'
                        : 'text-op-text hover:bg-op-elevated/70'
                  } ${atMax && !isSelected ? 'cursor-not-allowed opacity-50' : ''}`}
                >
                  <div className="min-w-0">
                    <p className="truncate">{opt.label}</p>
                    {opt.group ? (
                      <p className="truncate text-[10px] text-op-muted">
                        {opt.group}
                      </p>
                    ) : null}
                  </div>
                  {isSelected ? (
                    <Check className="h-3.5 w-3.5 shrink-0 text-op-primary" aria-hidden="true" />
                  ) : null}
                </li>
              );
            })}

            {showCreate ? (
              <li
                role="option"
                aria-selected={false}
                onMouseEnter={() => setActiveIndex(filteredOptions.length)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  addCustom(query);
                }}
                className={`mt-1 flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-op-primary/40 px-2.5 py-2 text-xs font-medium text-op-primary ${
                  activeIndex === filteredOptions.length
                    ? 'bg-op-primary/15'
                    : 'hover:bg-op-primary/10'
                }`}
              >
                <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {createPrefix} &ldquo;{query.trim()}&rdquo;
                </span>
              </li>
            ) : null}

            {filteredOptions.length === 0 && !showCreate ? (
              <li className="px-3 py-4 text-center text-xs text-op-muted">
                {atMax
                  ? `Maximum of ${maxItems} items selected.`
                  : emptyMessage}
              </li>
            ) : null}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
