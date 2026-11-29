import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  XCircle,
  HelpCircle,
  GraduationCap,
  KanbanSquare,
  LayoutDashboard,
  ArrowRight,
  FlaskConical,
  Clock,
} from 'lucide-react';

type ShowcaseTab = 'dashboard' | 'matching' | 'readiness' | 'tracker';

const TABS: Array<{ id: ShowcaseTab; label: string }> = [
  { id: 'dashboard', label: 'Student Dashboard' },
  { id: 'matching', label: 'Opportunity Matching' },
  { id: 'readiness', label: 'Readiness Pathways' },
  { id: 'tracker', label: 'Application Tracker' },
];

export function ProductShowcase() {
  const [activeTab, setActiveTab] = useState<ShowcaseTab>('dashboard');

  return (
    <div className="overflow-hidden rounded-3xl border border-op-border bg-op-surface shadow-sm">
      <div className="flex flex-col gap-3 border-b border-op-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-7">
        <div
          role="tablist"
          aria-label="Product feature showcase"
          className="flex flex-wrap gap-2"
        >
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                  active
                    ? 'bg-op-primary text-op-primary-fg'
                    : 'bg-op-elevated text-op-muted hover:text-op-text'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-op-warning/30 bg-op-warning/12 px-3 py-1 text-xs font-medium text-op-warning sm:self-auto">
          <FlaskConical className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Interactive UI Prototype</span>
        </span>
      </div>

      <div className="grid gap-8 p-6 sm:p-8 lg:grid-cols-12 lg:items-center">
        {activeTab === 'dashboard' ? (
          <>
            <div className="lg:col-span-5">
              <span className="text-xs font-semibold uppercase tracking-wider text-op-primary">
                Implemented UI · Demo State
              </span>
              <h3 className="mt-2 text-2xl font-bold text-op-text">
                One calm workspace for your entire week
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-op-muted">
                The Student Opportunity Dashboard connects your active profile to
                recommended demo listings, upcoming known deadlines, tracker
                counts, and your next suggested readiness action.
              </p>
              <Link
                to="/dashboard"
                className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-op-primary hover:underline"
              >
                <span>Open Student Dashboard</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
              <div className="rounded-2xl border border-op-border bg-op-elevated/80 p-4 sm:col-span-2">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-xs font-semibold text-op-primary">
                    <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                    Overview · Undergraduate Demo Profile
                  </span>
                  <span className="text-[11px] text-op-muted">Session state</span>
                </div>
                <p className="mt-2 text-sm font-bold text-op-text">
                  Welcome back! Your next opportunity could be one step away.
                </p>
              </div>

              <div className="rounded-2xl border border-op-border bg-op-elevated/60 p-4">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-op-secondary">
                  Known Deadlines
                </span>
                <p className="mt-2 text-xs font-semibold text-op-text">
                  Frontend &amp; Accessibility Intern (Demo)
                </p>
                <p className="mt-1 text-[11px] text-op-warning">12 Dec 2026</p>
              </div>

              <div className="rounded-2xl border border-op-border bg-op-elevated/60 p-4">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-op-success">
                  Tracker Snapshot
                </span>
                <p className="mt-2 text-xs font-semibold text-op-text">
                  1 Interested · 1 Preparing · 1 Applied
                </p>
                <p className="mt-1 text-[11px] text-op-muted">Demo records</p>
              </div>
            </div>
          </>
        ) : null}

        {activeTab === 'matching' ? (
          <>
            <div className="lg:col-span-5">
              <span className="text-xs font-semibold uppercase tracking-wider text-op-primary">
                UI Preview · Engine in Phase 3
              </span>
              <h3 className="mt-2 text-2xl font-bold text-op-text">
                Transparent matching without black-box scores
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-op-muted">
                Relevance highlights what fits your interests, while objective
                criteria compare field-by-field and keep missing or sensitive
                requirements marked{' '}
                <strong className="text-op-text">
                  Unknown / needs confirmation
                </strong>
                .
              </p>
              <Link
                to="/opportunity/demo-sch-meritbridge"
                className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-op-primary hover:underline"
              >
                <span>Inspect sample opportunity detail</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="space-y-3 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-op-success/30 bg-op-elevated/70 p-4">
                <div>
                  <p className="text-sm font-semibold text-op-text">
                    Education stage: Undergraduate
                  </p>
                  <p className="mt-0.5 text-xs text-op-muted">
                    Profile: Undergraduate · 2nd Year
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-op-success/35 bg-op-success/12 px-3 py-1 text-xs font-medium text-op-success">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Matched (Demo)
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-op-danger/30 bg-op-elevated/70 p-4">
                <div>
                  <p className="text-sm font-semibold text-op-text">
                    Working knowledge of JavaScript / TypeScript
                  </p>
                  <p className="mt-0.5 text-xs text-op-muted">
                    Profile lists Python &amp; HTML/CSS — see Readiness Pathways
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-op-danger/35 bg-op-danger/12 px-3 py-1 text-xs font-medium text-op-danger">
                  <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  Not matched (Demo)
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-op-warning/30 bg-op-elevated/70 p-4">
                <div>
                  <p className="text-sm font-semibold text-op-text">
                    Annual family income threshold
                  </p>
                  <p className="mt-0.5 text-xs text-op-muted">
                    Not collected for privacy — verify directly with provider
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-op-warning/35 bg-op-warning/12 px-3 py-1 text-xs font-medium text-op-warning">
                  <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  Unknown / confirm
                </span>
              </div>
            </div>
          </>
        ) : null}

        {activeTab === 'readiness' ? (
          <>
            <div className="lg:col-span-5">
              <span className="text-xs font-semibold uppercase tracking-wider text-op-secondary">
                Implemented UI · Interactive Steps
              </span>
              <h3 className="mt-2 text-2xl font-bold text-op-text">
                Practical steps when you are not ready yet
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-op-muted">
                Missing a skill should point to a concrete learning step—not a dead
                end. Readiness assumes zero paid courses or prior internships.
              </p>
              <Link
                to="/readiness"
                className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-op-secondary hover:underline"
              >
                <span>Open Readiness Pathways</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
              <div className="rounded-2xl border border-op-secondary/30 bg-op-elevated/80 p-5">
                <GraduationCap className="h-5 w-5 text-op-secondary" aria-hidden="true" />
                <p className="mt-3 text-sm font-semibold text-op-text">
                  1. Learn Git &amp; PR workflow
                </p>
                <p className="mt-1 text-xs leading-relaxed text-op-muted">
                  Practice commit, branch, and README basics in one weekend.
                </p>
              </div>
              <div className="rounded-2xl border border-op-primary/30 bg-op-elevated/80 p-5">
                <GraduationCap className="h-5 w-5 text-op-primary" aria-hidden="true" />
                <p className="mt-3 text-sm font-semibold text-op-text">
                  2. Ship one accessible mini-project
                </p>
                <p className="mt-1 text-xs leading-relaxed text-op-muted">
                  Document problem, approach, and takeaways clearly.
                </p>
              </div>
              <div className="rounded-2xl border border-op-border bg-op-bg/60 p-4 sm:col-span-2">
                <p className="text-xs text-op-muted">
                  <strong className="text-op-text">Honest boundary:</strong>{' '}
                  Readiness helps you prepare with confidence; it never alters
                  official rules or guarantees selection.
                </p>
              </div>
            </div>
          </>
        ) : null}

        {activeTab === 'tracker' ? (
          <>
            <div className="lg:col-span-5">
              <span className="text-xs font-semibold uppercase tracking-wider text-op-accent">
                Implemented UI · Session Demo
              </span>
              <h3 className="mt-2 text-2xl font-bold text-op-text">
                Track deadlines, checklists, and private notes
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-op-muted">
                Move saved demo opportunities across Interested, Preparing, and
                Applied—with checklists ready before visiting official portals.
              </p>
              <Link
                to="/tracker"
                className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-op-primary hover:underline"
              >
                <span>Open Application Tracker</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="space-y-3 lg:col-span-7">
              <div className="rounded-2xl border border-op-border bg-op-elevated/80 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <KanbanSquare className="h-4 w-4 text-op-warning" aria-hidden="true" />
                    <span className="text-sm font-semibold text-op-text">
                      MeritBridge Undergraduate STEM Grant (Demo)
                    </span>
                  </div>
                  <span className="rounded-full border border-op-warning/35 bg-op-warning/12 px-2.5 py-0.5 text-xs font-medium text-op-warning">
                    Preparing
                  </span>
                </div>
                <p className="mt-2 text-xs text-op-muted">
                  Checklist: 1 / 3 completed · Demo deadline: 20 Dec 2026
                </p>
              </div>

              <div className="rounded-2xl border border-op-border bg-op-elevated/80 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <KanbanSquare className="h-4 w-4 text-op-primary" aria-hidden="true" />
                    <span className="text-sm font-semibold text-op-text">
                      VidyaSetu Foundational Bootcamp (Demo)
                    </span>
                  </div>
                  <span className="rounded-full border border-op-primary/35 bg-op-primary/15 px-2.5 py-0.5 text-xs font-medium text-op-primary">
                    Applied
                  </span>
                </div>
                <p className="mt-2 text-xs text-op-muted">
                  Checklist: 2 / 2 completed · Official submission on provider site
                </p>
              </div>
            </div>
          </>
        ) : null}
      </div>

      {/* Clear Prototype vs Coming Soon Status Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-op-border bg-op-elevated/45 px-5 py-3.5 text-xs sm:px-7">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
          <span className="inline-flex items-center gap-1.5 text-op-success">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              <strong>Available now (Demo):</strong> Profile UI, Discover,
              Readiness, Tracker, 3 Themes
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-op-muted">
            <Clock className="h-3.5 w-3.5 text-op-warning" aria-hidden="true" />
            <span>
              <strong>Coming later (Post-MVP):</strong> Live source checks,
              secure backend auth, server-side AI
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}
