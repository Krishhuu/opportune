import { useState, useEffect, useRef } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Menu,
  Search,
  Bell,
  ChevronRight,
  X,
  CheckCircle2,
  User,
  LogOut,
} from 'lucide-react';
import { Sidebar } from '../navigation/Sidebar';
import { MobileNav } from '../navigation/MobileNav';
import { BrandMark } from '../navigation/BrandMark';
import { ThemeSwitcher } from '../navigation/ThemeSwitcher';
import { useOpportune } from '../../app/OpportuneContext';
import { useAuth } from '../../app/AuthContext';
import { formatDisplayDate } from '../../lib/formatters';

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

interface AppShellProps {
  title: string;
  breadcrumbs?: BreadcrumbItem[];
  actions?: ReactNode;
  children: ReactNode;
}

export function AppShell({
  title,
  breadcrumbs,
  actions,
  children,
}: AppShellProps) {
  const navigate = useNavigate();
  const { opportunities, profile, savedIds, applications, toast, dismissToast, showToast } =
    useOpportune();
  const { user, isAuthenticated, authMode, signOut, exitDemoMode } = useAuth();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileMenuTriggerRef = useRef<HTMLButtonElement>(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(dismissToast, 3500);
    return () => window.clearTimeout(timer);
  }, [toast, dismissToast]);

  const handleQuickSearch = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = quickQuery.trim();
    navigate(trimmed ? `/discover?q=${encodeURIComponent(trimmed)}` : '/discover');
  };

  return (
    <div className="flex min-h-screen bg-op-bg text-op-text">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        savedCount={savedIds.length}
        trackerCount={applications.length}
      />

      <MobileNav
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        savedCount={savedIds.length}
        trackerCount={applications.length}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-op-border bg-op-bg/90 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:gap-3 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                ref={mobileMenuTriggerRef}
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation menu"
                aria-haspopup="dialog"
                aria-expanded={mobileMenuOpen}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-op-border bg-op-surface text-op-text hover:bg-op-elevated md:hidden"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>

              <div className="md:hidden">
                <BrandMark to="/dashboard" compact />
              </div>

              <div className="min-w-0">
                {breadcrumbs && breadcrumbs.length > 0 ? (
                  <nav aria-label="Breadcrumb" className="hidden sm:flex items-center gap-1 text-xs text-op-muted">
                    {breadcrumbs.map((crumb, idx) => (
                      <span key={`${crumb.label}-${idx}`} className="flex items-center gap-1 truncate">
                        {idx > 0 ? <ChevronRight className="h-3 w-3 shrink-0" aria-hidden="true" /> : null}
                        {crumb.to ? (
                          <Link
                            to={crumb.to}
                            className="truncate hover:text-op-text"
                          >
                            {crumb.label}
                          </Link>
                        ) : (
                          <span className="truncate text-op-text">{crumb.label}</span>
                        )}
                      </span>
                    ))}
                  </nav>
                ) : null}
                <h1 className="truncate text-sm font-semibold text-op-text sm:text-lg">
                  {title}
                </h1>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
              <form
                onSubmit={handleQuickSearch}
                className="hidden xl:flex items-center"
                role="search"
                aria-label="Quick opportunity search"
              >
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-op-muted"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={quickQuery}
                    onChange={(e) => setQuickQuery(e.target.value)}
                    placeholder="Search opportunities..."
                    aria-label="Search opportunities"
                    className="h-9 w-52 rounded-xl border border-op-border bg-op-surface pl-9 pr-3 text-sm text-op-text placeholder:text-op-muted transition-colors focus:border-op-primary focus:outline-none"
                  />
                </div>
              </form>

              <ThemeSwitcher compact />

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotificationsOpen((open) => !open)}
                  aria-expanded={notificationsOpen}
                  aria-label="Toggle demo reminders"
                  className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-op-border bg-op-surface text-op-muted transition-colors hover:bg-op-elevated hover:text-op-text"
                >
                  <Bell className="h-4 w-4" aria-hidden="true" />
                  <span
                    className="absolute right-2 top-2 h-2 w-2 rounded-full bg-op-primary"
                    aria-hidden="true"
                  />
                </button>

                {notificationsOpen ? (
                  <div
                    role="region"
                    aria-label="Demo session reminders"
                    className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-op-border bg-op-surface p-4 shadow-xl"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase tracking-wider text-op-muted">
                        Demo Reminders
                      </span>
                      <button
                        type="button"
                        onClick={() => setNotificationsOpen(false)}
                        aria-label="Close reminders"
                        className="rounded p-1 text-op-muted hover:text-op-text"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                    <ul className="mt-3 space-y-2.5 text-xs">
                      {opportunities
                        .filter(
                          (o) => o.deadline && o.verificationStatus !== 'expired'
                        )
                        .sort((a, b) => (a.deadline! < b.deadline! ? -1 : 1))
                        .slice(0, 2)
                        .map((item) => (
                          <li
                            key={item.id}
                            className="rounded-xl border border-op-border bg-op-elevated p-3"
                          >
                            <Link
                              to={`/opportunity/${item.id}`}
                              onClick={() => setNotificationsOpen(false)}
                              className="block font-medium text-op-text hover:underline"
                            >
                              {item.title}
                            </Link>
                            <p className="mt-1 text-op-muted">
                              Deadline: {formatDisplayDate(item.deadline)}
                            </p>
                          </li>
                        ))}
                      <li className="rounded-xl border border-op-border bg-op-elevated/60 p-3">
                        <p className="font-medium text-op-text">
                          In-app deadline reminders
                        </p>
                        <p className="mt-1 text-op-muted">
                          Email/SMS push reminders are not active yet; view all
                          tracked dates in Tracker.
                        </p>
                      </li>
                    </ul>
                  </div>
                ) : null}
              </div>

              <Link
                to="/profile"
                className="inline-flex items-center gap-2 rounded-xl border border-op-border bg-op-surface px-2.5 py-1.5 text-xs font-medium text-op-text transition-colors hover:bg-op-elevated"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-op-primary/20 text-op-primary">
                  <User className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span className="hidden sm:inline max-w-[140px] truncate">
                  {authMode === 'authenticated'
                    ? (user?.email ?? 'Authenticated')
                    : authMode === 'demo'
                      ? `Demo · ${profile.educationStage}`
                      : 'Guest'}
                </span>
              </Link>

              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={async () => {
                    await signOut();
                    showToast('Signed out of your account.');
                    navigate('/auth');
                  }}
                  aria-label="Sign out"
                  title="Sign out"
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-op-border bg-op-surface px-2.5 text-xs font-medium text-op-muted transition-colors hover:border-op-danger/50 hover:text-op-danger"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden md:inline">Sign Out</span>
                </button>
              ) : authMode === 'demo' ? (
                <div className="hidden sm:flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      exitDemoMode();
                      showToast('Exited Demo Mode.');
                      navigate('/auth');
                    }}
                    className="inline-flex h-9 items-center rounded-xl border border-op-warning/40 bg-op-warning/10 px-2.5 text-xs font-medium text-op-warning transition-colors hover:bg-op-warning/20"
                  >
                    Exit Demo
                  </button>
                  <Link
                    to="/auth"
                    className="inline-flex h-9 items-center rounded-xl border border-op-border bg-op-surface px-2.5 text-xs font-medium text-op-muted transition-colors hover:border-op-primary/45 hover:text-op-text"
                  >
                    Sign In
                  </Link>
                </div>
              ) : (
                <Link
                  to="/auth"
                  className="hidden sm:inline-flex h-9 items-center rounded-xl border border-op-border bg-op-surface px-2.5 text-xs font-medium text-op-muted transition-colors hover:border-op-primary/45 hover:text-op-text"
                >
                  Sign In
                </Link>
              )}

              {actions ? <div className="hidden sm:flex items-center gap-2">{actions}</div> : null}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>

      {toast ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 right-4 z-50 flex items-center gap-2.5 rounded-xl border border-op-success/40 bg-op-surface px-4 py-3 text-sm text-op-text shadow-xl"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-op-success" aria-hidden="true" />
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={dismissToast}
            aria-label="Dismiss notification"
            className="ml-1 rounded p-0.5 text-op-muted hover:text-op-text"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </div>
  );
}
