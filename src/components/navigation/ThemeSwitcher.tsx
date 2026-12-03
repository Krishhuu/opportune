import { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Moon, Sun, Palette, Sparkles, Monitor, Sliders, Check, ChevronDown } from 'lucide-react';
import { useTheme, type OpportuneTheme } from '../../app/ThemeContext';

const THEME_OPTIONS: Array<{
  id: OpportuneTheme;
  label: string;
  description: string;
  swatch: [string, string];
  Icon: typeof Moon;
}> = [
  {
    id: 'dark',
    label: 'Dark',
    description: 'Midnight navy & lime',
    swatch: ['#151B2B', '#C7F36B'],
    Icon: Moon,
  },
  {
    id: 'light',
    label: 'Light',
    description: 'Crisp slate & cobalt',
    swatch: ['#F5F7FA', '#315EFB'],
    Icon: Sun,
  },
  {
    id: 'warm',
    label: 'Warm',
    description: 'Cream & terracotta',
    swatch: ['#F2EBDD', '#C66B4E'],
    Icon: Palette,
  },
  {
    id: 'aurora',
    label: 'Aurora',
    description: 'Muted slate, lavender & teal',
    swatch: ['#101820', '#9B91C8'],
    Icon: Sparkles,
  },
  {
    id: 'system',
    label: 'System',
    description: 'Follows OS preference',
    swatch: ['#151B2B', '#F5F7FA'],
    Icon: Monitor,
  },
  {
    id: 'custom',
    label: 'Custom',
    description: 'Your saved 3D palette',
    swatch: ['#18232D', '#72B7AE'],
    Icon: Sliders,
  },
];

interface ThemeSwitcherProps {
  compact?: boolean;
}

export function ThemeSwitcher({ compact = false }: ThemeSwitcherProps) {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const activeOption =
    THEME_OPTIONS.find((opt) => opt.id === theme) ?? THEME_OPTIONS[0];
  const ActiveIcon = activeOption.Icon;

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Change theme (current: ${activeOption.label})`}
        title={`Theme: ${activeOption.label}`}
        className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-op-border bg-op-surface px-2.5 text-xs font-medium text-op-text transition-colors hover:border-op-primary/50 hover:bg-op-elevated"
      >
        <ActiveIcon className="h-3.5 w-3.5 shrink-0 text-op-primary" aria-hidden="true" />
        {!compact ? <span>{activeOption.label}</span> : null}
        <ChevronDown
          className={`h-3 w-3 text-op-muted transition-transform ${
            open ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {open ? (
        <div
          role="menu"
          aria-label="Theme selection"
          className="absolute right-0 z-50 mt-2 w-52 rounded-2xl border border-op-border bg-op-surface p-1.5 shadow-2xl"
        >
          <div className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-op-muted">
            Appearance Theme
          </div>
          {THEME_OPTIONS.map(({ id, label, description, swatch, Icon }) => {
            const active = theme === id;
            return (
              <button
                key={id}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => {
                  setTheme(id);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition-colors ${
                  active
                    ? 'bg-op-primary/14 text-op-text'
                    : 'text-op-muted hover:bg-op-elevated hover:text-op-text'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-op-border"
                    style={{
                      background: `linear-gradient(135deg, ${swatch[0]} 50%, ${swatch[1]} 50%)`,
                    }}
                  >
                    <Icon
                      className="h-3.5 w-3.5 drop-shadow-xs"
                      style={{
                        color:
                          id === 'dark' || id === 'aurora' ? '#EEF2FF' : '#18243B',
                      }}
                      aria-hidden="true"
                    />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-op-text">{label}</p>
                    <p className="truncate text-[10px] text-op-muted">
                      {id === 'system'
                        ? `OS: ${resolvedTheme === 'light' ? 'Light' : 'Dark'}`
                        : description}
                    </p>
                  </div>
                </div>
                {active ? (
                  <Check className="h-3.5 w-3.5 shrink-0 text-op-primary" aria-hidden="true" />
                ) : null}
              </button>
            );
          })}
          <div className="mt-1 border-t border-op-border pt-1">
            <Link
              to="/appearance"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-semibold text-op-primary hover:bg-op-elevated"
            >
              <Sliders className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Appearance Studio...</span>
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
