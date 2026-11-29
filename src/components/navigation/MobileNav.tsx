import { NavLink, useLocation } from 'react-router-dom';
import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { BrandMark } from './BrandMark';
import { SIDEBAR_ITEMS, isNavItemActive } from './Sidebar';
import { ThemeSwitcher } from './ThemeSwitcher';

interface MobileNavProps {
  open: boolean;
  onClose: () => void;
  savedCount: number;
  trackerCount: number;
}

export function MobileNav({
  open,
  onClose,
  savedCount,
  trackerCount,
}: MobileNavProps) {
  const { pathname, search } = useLocation();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((element) => element.getAttribute('aria-hidden') !== 'true');
      if (focusable.length === 0) {
        event.preventDefault();
        dialogRef.current.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || !dialogRef.current.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !dialogRef.current.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      const previousFocus = previousFocusRef.current;
      if (previousFocus?.isConnected) previousFocus.focus();
      previousFocusRef.current = null;
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 md:hidden"
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="Mobile navigation menu"
    >
      <div
        className="fixed inset-0 bg-black/65 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative flex h-full w-72 max-w-[85vw] flex-col border-r border-op-border bg-op-surface p-4 shadow-2xl">
        <div className="flex items-center justify-between border-b border-op-border pb-3">
          <BrandMark to="/" />
          <button
            type="button"
            ref={closeButtonRef}
            onClick={onClose}
            aria-label="Close navigation menu"
            className="rounded-lg p-2 text-op-muted hover:bg-op-elevated hover:text-op-text"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-3">
          <ThemeSwitcher />
        </div>

        <nav className="mt-4 flex-1 space-y-1 overflow-y-auto">
          {SIDEBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isNavItemActive(item.matchKey, pathname, search);
            const badge =
              item.matchKey === 'saved'
                ? savedCount
                : item.matchKey === 'tracker'
                  ? trackerCount
                  : null;

            return (
              <NavLink
                key={item.matchKey}
                to={item.to}
                onClick={onClose}
                className={`flex items-center justify-between rounded-xl px-3.5 py-3 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-op-primary/14 text-op-text ring-1 ring-op-primary/40'
                    : 'text-op-muted hover:bg-op-elevated hover:text-op-text'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`h-4 w-4 ${active ? 'text-op-primary' : 'text-op-muted'}`}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </span>
                {badge !== null ? (
                  <span className="rounded-full bg-op-elevated px-2 py-0.5 text-xs text-op-muted">
                    {badge}
                  </span>
                ) : null}
              </NavLink>
            );
          })}
        </nav>

        <div className="mt-4 rounded-xl border border-op-border bg-op-elevated/70 p-3 text-xs text-op-muted">
          Local dev mode · Confirm official details with providers.
        </div>
      </div>
    </div>
  );
}
