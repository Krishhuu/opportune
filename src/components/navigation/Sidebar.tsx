import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Compass,
  Bookmark,
  GraduationCap,
  BookOpen,
  Sparkles,
  KanbanSquare,
  UserCircle,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  FlaskConical,
  ShieldCheck,
} from 'lucide-react';
import { BrandMark } from './BrandMark';

export interface NavItemConfig {
  label: string;
  to: string;
  icon: typeof LayoutDashboard;
  matchKey:
    | 'overview'
    | 'discover'
    | 'saved'
    | 'readiness'
    | 'learning'
    | 'assistant'
    | 'tracker'
    | 'profile'
    | 'appearance'
    | 'admin';
}

export const SIDEBAR_ITEMS: NavItemConfig[] = [
  { label: 'Overview', to: '/dashboard', icon: LayoutDashboard, matchKey: 'overview' },
  { label: 'Discover', to: '/discover', icon: Compass, matchKey: 'discover' },
  { label: 'My Opportunities', to: '/tracker?tab=saved', icon: Bookmark, matchKey: 'saved' },
  { label: 'Readiness Pathways', to: '/readiness', icon: GraduationCap, matchKey: 'readiness' },
  { label: 'Personal Learning Space', to: '/learning', icon: BookOpen, matchKey: 'learning' },
  { label: 'AI Assistant', to: '/assistant', icon: Sparkles, matchKey: 'assistant' },
  { label: 'Application Tracker', to: '/tracker', icon: KanbanSquare, matchKey: 'tracker' },
  { label: 'My Profile', to: '/profile', icon: UserCircle, matchKey: 'profile' },
  { label: 'Appearance', to: '/appearance', icon: Palette, matchKey: 'appearance' },
  { label: 'Admin Console', to: '/admin', icon: ShieldCheck, matchKey: 'admin' },
];

export function isNavItemActive(
  matchKey: NavItemConfig['matchKey'],
  pathname: string,
  search: string
): boolean {
  const params = new URLSearchParams(search);
  const tab = params.get('tab');

  switch (matchKey) {
    case 'overview':
      return pathname === '/dashboard';
    case 'discover':
      return pathname === '/discover' || pathname.startsWith('/opportunity/');
    case 'saved':
      return pathname === '/tracker' && tab === 'saved';
    case 'tracker':
      return pathname === '/tracker' && tab !== 'saved';
    case 'readiness':
      return pathname === '/readiness';
    case 'learning':
      return pathname === '/learning';
    case 'assistant':
      return pathname === '/assistant';
    case 'profile':
      return pathname === '/profile';
    case 'appearance':
      return pathname === '/appearance';
    case 'admin':
      return pathname === '/admin';
    default:
      return false;
  }
}

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  savedCount: number;
  trackerCount: number;
}

export function Sidebar({
  collapsed,
  onToggleCollapse,
  savedCount,
  trackerCount,
}: SidebarProps) {
  const { pathname, search } = useLocation();

  return (
    <aside
      aria-label="Primary navigation"
      className={`hidden md:flex md:flex-col md:shrink-0 border-r border-op-border bg-op-surface transition-all duration-200 ${
        collapsed ? 'md:w-[76px]' : 'md:w-64'
      }`}
    >
      <div className="flex h-16 items-center justify-between border-b border-op-border px-4">
        <BrandMark to="/" compact={collapsed} />
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="rounded-lg p-1.5 text-op-muted transition-colors hover:bg-op-elevated hover:text-op-text"
        >
          {collapsed ? (
            <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
          ) : (
            <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>

      <nav className="flex-1 space-y-1 p-3">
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
              title={collapsed ? item.label : undefined}
              className={`group flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                active
                  ? 'bg-op-primary/14 text-op-text ring-1 ring-op-primary/40'
                  : 'text-op-muted hover:bg-op-elevated hover:text-op-text'
              }`}
            >
              <span className="flex min-w-0 items-center gap-3">
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? 'text-op-primary' : 'text-op-muted group-hover:text-op-text'
                  }`}
                  aria-hidden="true"
                />
                {!collapsed ? <span className="truncate">{item.label}</span> : null}
              </span>
              {!collapsed && badge !== null ? (
                <span
                  className={`ml-2 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    active
                      ? 'bg-op-primary text-op-primary-fg'
                      : 'bg-op-elevated text-op-muted'
                  }`}
                >
                  {badge}
                </span>
              ) : null}
            </NavLink>
          );
        })}
      </nav>

      {!collapsed ? (
        <div className="m-3 rounded-xl border border-op-warning/30 bg-op-warning/10 p-3.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-op-warning">
            <FlaskConical className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Local Dev Engine</span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-op-muted">
            Always confirm final eligibility, dates, and benefits on the
            official provider portal.
          </p>
        </div>
      ) : null}
    </aside>
  );
}
