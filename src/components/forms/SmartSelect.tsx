import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Plus, Search, X } from 'lucide-react';
import {
  canCreateCustomOption,
  filterSmartOptions,
  mergeWithExistingOptions,
  normalizeOptionKey,
  type SmartOption,
} from '../../data/studentOptions';

export interface SmartSelectProps {
  id?: string;
  label?: string;
  value: string;
  onChange: (nextValue: string) => void;
  options: SmartOption<string>[];
  placeholder?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  creatable?: boolean;
  createPrefix?: string;
  clearable?: boolean;
  disabled?: boolean;
  maxLength?: number;
  className?: string;
  'aria-label'?: string;
}

export function SmartSelect({
  id,
  label,
  value,
  onChange,
  options,
  placeholder = 'Select an option',
  searchPlaceholder = 'Search options...',
  emptyMessage = 'No matching options found.',
  creatable = false,
  createPrefix = 'Use custom:',
  clearable = false,
  disabled = false,
  maxLength = 100,
  className = '',
  'aria-label': ariaLabel,
}: SmartSelectProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const listboxId = `${controlId}-listbox`;

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const mergedOptions = useMemo(
    () => mergeWithExistingOptions(options, value ? [value] : []),
    [options, value],
  );

  const filteredOptions = useMemo(
    () => filterSmartOptions(mergedOptions, query),
    [mergedOptions, query],
  );

  const showCreate =
    creatable && canCreateCustomOption(query, mergedOptions, value ? [value] : []);

  const totalActionable = filteredOptions.length + (showCreate ? 1 : 0);

  const selectedOption = mergedOptions.find(
    (opt) => normalizeOptionKey(opt.value) === normalizeOptionKey(value),
  );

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

  const selectValue = (nextValue: string) => {
    const cleaned = nextValue.trim().slice(0, maxLength);
    onChange(cleaned);
    setOpen(false);
    setQuery('');
    triggerRef.current?.focus();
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
      triggerRef.current?.focus();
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
        if (chosen) selectValue(chosen.value);
      } else if (showCreate) {
        selectValue(query);
      }
    }
  };

  return (
    <div ref={containerRef} className={`relative ${className}`} onKeyDown={handleKeyDown}>
      {label ? (
        <label
          htmlFor={controlId}
          className="mb-1.5 block text-xs font-medium text-op-muted"
        >
          {label}
        </label>
      ) : null}

      <div className="relative flex items-center">
        <button
          ref={triggerRef}
          id={controlId}
          type="button"
          disabled={disabled}
          aria-label={ariaLabel ?? label ?? placeholder}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? listboxId : undefined}
          onClick={() => {
            if (!disabled) setOpen((prev) => !prev);
          }}
          className={`flex min-h-10 w-full items-center justify-between gap-2 rounded-xl border border-op-border bg-op-bg px-3 py-2 text-left text-sm text-op-text transition-colors motion-reduce:transition-none hover:border-op-primary/50 focus:border-op-primary focus:outline-none focus:ring-2 focus:ring-op-primary/25 disabled:cursor-not-allowed disabled:opacity-50 ${
            clearable && value ? 'pr-16' : 'pr-9'
          }`}
        >
          <span className={`truncate ${selectedOption ? 'text-op-text' : 'text-op-muted'}`}>
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </button>

        <div className="pointer-events-none absolute right-2.5 flex items-center gap-1">
          {clearable && value && !disabled ? (
            <button
              type="button"
              aria-label={`Clear ${label ?? 'selection'}`}
              onClick={(e) => {
                e.stopPropagation();
                onChange('');
              }}
              className="pointer-events-auto rounded-md p-1 text-op-muted hover:bg-op-elevated hover:text-op-text"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : null}
          <ChevronDown
            className={`h-4 w-4 text-op-muted transition-transform duration-150 motion-reduce:transition-none ${
              open ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </div>
      </div>

      {open ? (
        <div
          className="absolute left-0 right-0 z-40 mt-1.5 overflow-hidden rounded-xl border border-op-border bg-op-surface shadow-xl transition-opacity duration-150 motion-reduce:transition-none"
        >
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
            aria-label={label ?? placeholder}
            className="max-h-60 overflow-y-auto p-1.5"
          >
            {filteredOptions.map((opt, idx) => {
              const isSelected =
                normalizeOptionKey(opt.value) === normalizeOptionKey(value);
              const isActive = idx === activeIndex;

              return (
                <li
                  key={opt.value}
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    selectValue(opt.value);
                  }}
                  className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs transition-colors motion-reduce:transition-none ${
                    isSelected
                      ? 'bg-op-primary/15 font-semibold text-op-primary'
                      : isActive
                        ? 'bg-op-elevated text-op-text'
                        : 'text-op-text hover:bg-op-elevated/70'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate">{opt.label}</p>
                    {opt.subtitle ? (
                      <p className="truncate text-[11px] text-op-muted">
                        {opt.subtitle}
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
                  selectValue(query);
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
                {emptyMessage}
              </li>
            ) : null}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
