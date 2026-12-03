import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Compass,
  Bookmark,
  GraduationCap,
  KanbanSquare,
  ArrowRight,
  Calendar,
  Sparkles,
  CheckCircle2,
  UserCircle,
  AlertCircle,
} from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { OpportunityCard } from '../components/cards/OpportunityCard';
import { ApplicationStatusBadge } from '../components/badges/ApplicationStatusBadge';
import { LoadingState } from '../components/feedback/LoadingState';
import { useAuth } from '../app/AuthContext';
import { useOpportune } from '../app/OpportuneContext';
import { usePersonalLearning } from '../app/usePersonalLearning';
import { normalizeSkillKey } from '../lib/storage/personalLearning';
import { evaluateOpportunityForProfile } from '../lib/matching/matchingEngine';
import { computeProfileCompletion } from '../lib/validation/profileValidation';
import { formatDisplayDate } from '../lib/formatters';
import type { ApplicationStatus } from '../types/application';

const JOURNEY_PILLS = [
  { label: '1. Discover', desc: 'Find matched & Explore All listings' },
  { label: '2. Understand', desc: 'Inspect deterministic criteria' },
  { label: '3. Prepare', desc: 'Close gaps via Readiness Pathways' },
  { label: '4. Apply', desc: 'Track checklists & visit official sites' },
];

export function DashboardPage() {
  const { authMode, loading: authLoading, user, enterDemoMode } = useAuth();
  const {
    opportunities,
    profile,
    savedIds,
    toggleSaveOpportunity,
    applications,
    readinessPathways,
    isHydrated,
    showToast,
  } = useOpportune();
  const { data: learningData, totalTasks, completedTasks, completionPercent } = usePersonalLearning();

  const completion = useMemo(() => computeProfileCompletion(profile), [profile]);

  const recommended = useMemo(() => {
    return opportunities
      .filter((opp) => !opp.isDemo && opp.verificationStatus !== 'expired')
      .map((opp) => ({
        opportunity: opp,
        evaluation: evaluateOpportunityForProfile(opp, profile),
      }))
      .filter((entry) => !entry.evaluation.isExpired)
      .sort((a, b) => {
        // Prioritize non-mismatched eligibility, then indicative relevance score
        const aPenalty = a.evaluation.eligibilityStatus === 'not_aligned' ? 1 : 0;
        const bPenalty = b.evaluation.eligibilityStatus === 'not_aligned' ? 1 : 0;
        if (aPenalty !== bPenalty) return aPenalty - bPenalty;
        return (
          b.evaluation.indicativeRelevanceScore -
          a.evaluation.indicativeRelevanceScore
        );
      })
      .slice(0, 3);
  }, [opportunities, profile]);

  const today = new Date();
  const todayIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const upcomingDeadlines = useMemo(() => {
    return opportunities
      .filter((opp) =>
        !opp.isDemo &&
        opp.verificationStatus === 'official_source_checked' &&
        opp.deadline !== null &&
        opp.deadline >= todayIso
      )
      .sort((a, b) => (a.deadline! < b.deadline! ? -1 : 1))
      .slice(0, 4);
  }, [opportunities, todayIso]);

  const savedOpportunities = useMemo(() =>
    savedIds.flatMap((id) => {
      const opportunity = opportunities.find((item) => item.id === id);
      return opportunity ? [opportunity] : [];
    }).slice(0, 4),
  [savedIds, opportunities]);

  const totalSteps = readinessPathways.reduce(
    (acc, p) => acc + p.steps.length,
    0
  );
  const completedSteps = readinessPathways.reduce(
    (acc, p) => acc + p.steps.filter((s) => s.completed).length,
    0
  );

  const statusCounts: Record<ApplicationStatus, number> = {
    Interested: 0,
    Preparing: 0,
    Applied: 0,
    Selected: 0,
    Rejected: 0,
  };
  applications.forEach((app) => {
    statusCounts[app.status] += 1;
  });

  // Real eligibility summary across active catalogue
  const eligibilityTotals = useMemo(() => {
    const active = opportunities
      .filter((opp) => !opp.isDemo && opp.verificationStatus !== 'expired')
      .map((opp) => evaluateOpportunityForProfile(opp, profile));

    return {
      aligned: active.filter((e) => e.eligibilityStatus === 'likely_aligned').length,
      confirm: active.filter((e) => e.eligibilityStatus === 'needs_confirmation').length,
      unmatched: active.filter((e) => e.eligibilityStatus === 'not_aligned').length,
    };
  }, [opportunities, profile]);

  if (authLoading || !isHydrated) {
    return (
      <AppShell
        title="Overview"
        breadcrumbs={[{ label: 'Opportune', to: '/' }, { label: 'Overview' }]}
      >
        <LoadingState label="Restoring session and workspace..." />
      </AppShell>
    );
  }

  if (authMode === 'guest') {
    return (
      <AppShell
        title="Overview"
        breadcrumbs={[{ label: 'Opportune', to: '/' }, { label: 'Overview' }]}
      >
        <section className="rounded-2xl border border-op-primary/25 bg-gradient-to-br from-op-surface via-op-surface to-op-elevated p-6 sm:p-8">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-op-primary/30 bg-op-primary/12 px-3 py-1 text-xs font-medium text-op-primary">
              <UserCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Guest Visitor</span>
            </span>
            <h2 className="mt-3 text-2xl font-bold text-op-text sm:text-3xl">
              Sign in or try Demo Mode
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-op-muted sm:text-base">
              You are browsing as a guest. Sign in to your Opportune account to
              build your personal student workspace, preview the pre-filled Demo
              Mode, or browse the public opportunity catalogue right away.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to="/auth"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-op-primary px-5 text-sm font-semibold text-op-primary-fg transition-opacity hover:opacity-90"
              >
                <span>Sign In / Create Account</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={() => {
                  enterDemoMode();
                  showToast('Entered Demo Mode with sample student workspace.');
                }}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-op-border bg-op-elevated px-5 text-sm font-medium text-op-text transition-colors hover:border-op-primary/45"
              >
                <Sparkles className="h-4 w-4 text-op-primary" aria-hidden="true" />
                <span>Try Demo Mode</span>
              </button>
              <Link
                to="/discover"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-op-border bg-op-surface px-5 text-sm font-medium text-op-muted transition-colors hover:text-op-text"
              >
                <Compass className="h-4 w-4" aria-hidden="true" />
                <span>Browse Public Catalogue</span>
              </Link>
            </div>
          </div>
        </section>
      </AppShell>
    );
  }

  return (
    <AppShell
      title="Overview"
      breadcrumbs={[{ label: 'Opportune', to: '/' }, { label: 'Overview' }]}
    >
      <div className="space-y-8">
        {/* Welcome + Profile Completion Banner */}
        <section className="relative overflow-hidden rounded-2xl border border-op-primary/25 bg-gradient-to-br from-op-surface via-op-surface to-op-elevated p-6 sm:p-7">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-2 rounded-full border border-op-primary/30 bg-op-primary/12 px-3 py-1 text-xs font-medium text-op-primary">
                  <UserCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {profile.educationStage} ·{' '}
                    {profile.specialization || profile.fieldOfStudy || 'General'}
                  </span>
                </div>
                {authMode === 'demo' ? (
                  <span className="inline-flex items-center rounded-full border border-op-warning/35 bg-op-warning/10 px-2.5 py-1 text-[11px] font-semibold text-op-warning">
                    Demo Mode
                  </span>
                ) : null}
              </div>
              <h2 className="mt-3 text-2xl font-bold text-op-text sm:text-3xl">
                Welcome back
                {profile.displayName
                  ? `, ${profile.displayName}`
                  : authMode === 'authenticated' && user?.email
                    ? `, ${user.email}`
                    : ''}
                !
              </h2>
              <p className="mt-1.5 text-sm text-op-muted sm:text-base">
                Recommendations and eligibility checks below are computed live
                from your profile.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:min-w-[260px]">
              <div className="rounded-xl border border-op-border bg-op-bg/60 p-3.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-op-muted">
                    Profile completion
                  </span>
                  <span className="font-bold text-op-primary">
                    {completion.percent}%
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-op-elevated">
                  <div
                    className="h-full rounded-full bg-op-primary transition-all duration-300"
                    style={{ width: `${completion.percent}%` }}
                  />
                </div>
                {completion.missingFields.length > 0 ? (
                  <p className="mt-1.5 text-[11px] text-op-muted">
                    Missing: {completion.missingFields.slice(0, 2).join(', ')}
                    {completion.missingFields.length > 2
                      ? ` +${completion.missingFields.length - 2} more`
                      : ''}
                  </p>
                ) : (
                  <p className="mt-1.5 text-[11px] text-op-success">
                    All core matching fields filled
                  </p>
                )}
              </div>

              <div className="flex flex-wrap gap-2.5">
                <Link
                  to="/discover"
                  className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-op-primary px-4 text-sm font-semibold text-op-primary-fg transition-opacity hover:opacity-90"
                >
                  <Compass className="h-4 w-4" aria-hidden="true" />
                  <span>Explore</span>
                </Link>
                <Link
                  to="/profile"
                  className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl border border-op-border bg-op-elevated px-4 text-sm font-medium text-op-text hover:border-op-primary/45"
                >
                  <span>Edit Profile</span>
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Quick access actions */}
        <section
          aria-label="Quick actions"
          className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4"
        >
          <Link
            to="/discover"
            className="flex min-w-0 items-center justify-between rounded-2xl border border-op-border bg-op-surface p-4 transition-colors hover:border-op-primary/45 hover:bg-op-elevated/70"
          >
            <div>
              <span className="text-xs text-op-muted">
                Catalogue ({opportunities.filter((o) => !o.isDemo && o.verificationStatus !== 'expired').length} verified active)
              </span>
              <p className="mt-0.5 text-sm font-semibold text-op-text">
                Explore opportunities
              </p>
            </div>
            <Compass className="h-5 w-5 text-op-primary" aria-hidden="true" />
          </Link>

          <Link
            to="/tracker?tab=saved"
            className="flex min-w-0 items-center justify-between rounded-2xl border border-op-border bg-op-surface p-4 transition-colors hover:border-op-secondary/45 hover:bg-op-elevated/70"
          >
            <div>
              <span className="text-xs text-op-muted">Saved ({savedIds.length})</span>
              <p className="mt-0.5 text-sm font-semibold text-op-text">
                View saved opportunities
              </p>
            </div>
            <Bookmark className="h-5 w-5 text-op-secondary" aria-hidden="true" />
          </Link>

          <Link
            to="/readiness"
            className="flex min-w-0 items-center justify-between rounded-2xl border border-op-border bg-op-surface p-4 transition-colors hover:border-op-success/45 hover:bg-op-elevated/70"
          >
            <div>
              <span className="text-xs text-op-muted">
                Readiness ({completedSteps}/{totalSteps})
              </span>
              <p className="mt-0.5 text-sm font-semibold text-op-text">
                Continue preparation
              </p>
            </div>
            <GraduationCap className="h-5 w-5 text-op-success" aria-hidden="true" />
          </Link>

          <Link
            to="/tracker"
            className="flex min-w-0 items-center justify-between rounded-2xl border border-op-border bg-op-surface p-4 transition-colors hover:border-op-warning/45 hover:bg-op-elevated/70"
          >
            <div>
              <span className="text-xs text-op-muted">
                Tracked ({applications.length})
              </span>
              <p className="mt-0.5 text-sm font-semibold text-op-text">
                Open application tracker
              </p>
            </div>
            <KanbanSquare className="h-5 w-5 text-op-warning" aria-hidden="true" />
          </Link>
        </section>

        <section aria-label="Personal workspace summary" className="grid gap-5 lg:grid-cols-3">
          <div className="min-w-0 rounded-2xl border border-op-border bg-op-surface p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-bold text-op-text">My Skills</h2>
              <Link to="/profile#my-skills" className="text-xs font-semibold text-op-primary hover:underline">Manage →</Link>
            </div>
            {profile.skills.length ? (
              <ul className="mt-3 flex flex-wrap gap-2">
                {profile.skills.slice(0, 8).map((skill) => (
                  <li key={skill} className="rounded-lg border border-op-border bg-op-elevated/60 px-2.5 py-1.5 text-xs text-op-text">
                    {skill}<span className="ml-1.5 text-op-muted">· {learningData.skillLevels[normalizeSkillKey(skill)] ?? 'Level not set'}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-3 text-sm text-op-muted">Add your skills to your profile.</p>}
          </div>

          <div className="min-w-0 rounded-2xl border border-op-border bg-op-surface p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-bold text-op-text">Saved Opportunities</h2>
              <Link to="/tracker?tab=saved" className="text-xs font-semibold text-op-primary hover:underline">View all →</Link>
            </div>
            {savedOpportunities.length ? (
              <ul className="mt-3 space-y-2">
                {savedOpportunities.map((opportunity) => (
                  <li key={opportunity.id}>
                    <Link to={`/opportunity/${opportunity.id}`} className="block truncate rounded-lg bg-op-elevated/60 px-3 py-2 text-sm font-medium text-op-text hover:text-op-primary">{opportunity.title}</Link>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-3 text-sm text-op-muted">No saved opportunities yet.</p>}
          </div>

          <div className="min-w-0 rounded-2xl border border-op-border bg-op-surface p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-bold text-op-text">Personal Learning</h2>
              <Link to="/learning" className="text-xs font-semibold text-op-primary hover:underline">Open space →</Link>
            </div>
            <p className="mt-3 text-2xl font-bold text-op-success">{completionPercent}%</p>
            <p className="text-xs text-op-muted">{completedTasks} of {totalTasks} tasks complete across {learningData.goals.length} goals</p>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-op-bg" role="progressbar" aria-label="Personal learning task completion" aria-valuemin={0} aria-valuemax={100} aria-valuenow={completionPercent}>
              <div className="h-full rounded-full bg-op-success" style={{ width: `${completionPercent}%` }} />
            </div>
          </div>
        </section>

        {/* Personalized Recommendations (Live Matching Engine) */}
        <section aria-labelledby="recommended-heading">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="recommended-heading" className="text-lg font-bold text-op-text">
                Recommended for your profile
              </h2>
              <p className="mt-1 text-xs text-op-muted">
                Ranked by indicative relevance (goal/skill/stage alignment). Open
                any listing to audit eligibility criteria separately.
              </p>
            </div>
            <Link
              to="/discover"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-op-primary hover:underline"
            >
              <span>Explore All Catalogue</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {recommended.map(({ opportunity, evaluation }) => (
              <OpportunityCard
                key={opportunity.id}
                opportunity={opportunity}
                isSaved={savedIds.includes(opportunity.id)}
                onToggleSave={toggleSaveOpportunity}
                evaluation={evaluation}
                showRecommendationNote
              />
            ))}
          </div>
        </section>

        {/* Balanced grid: Eligibility & Progress, Deadlines, Readiness */}
        <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="min-w-0 rounded-2xl border border-op-border bg-op-surface p-5 lg:col-span-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-op-text">
                Application Progress
              </h2>
              <Link
                to="/tracker"
                className="text-xs font-semibold text-op-primary hover:underline"
              >
                Manage →
              </Link>
            </div>
            <p className="mt-1 text-xs text-op-muted">
              Active eligibility overview: {eligibilityTotals.aligned} aligned ·{' '}
              {eligibilityTotals.confirm} confirm rules ·{' '}
              {eligibilityTotals.unmatched} mismatch.
            </p>

            <div className="mt-4 space-y-2.5">
              {(['Interested', 'Preparing', 'Applied', 'Selected'] as ApplicationStatus[]).map(
                (status) => (
                  <div
                    key={status}
                    className="flex items-center justify-between rounded-xl border border-op-border bg-op-elevated/60 px-3.5 py-2.5"
                  >
                    <ApplicationStatusBadge status={status} />
                    <span className="text-sm font-bold text-op-text">
                      {statusCounts[status]}
                    </span>
                  </div>
                )
              )}
            </div>
          </div>

          <div className="min-w-0 rounded-2xl border border-op-border bg-op-surface p-5 lg:col-span-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-op-text">
                Upcoming Confirmed Deadlines
              </h2>
              <Calendar className="h-4 w-4 text-op-warning" aria-hidden="true" />
            </div>
            <p className="mt-1 text-xs text-op-muted">
                Upcoming dates for non-demo opportunities checked against official sources.
            </p>

            {upcomingDeadlines.length > 0 ? (
              <ul className="mt-4 space-y-2.5">
                {upcomingDeadlines.map((opp) => (
                  <li key={opp.id}>
                    <Link
                      to={`/opportunity/${opp.id}`}
                      className="flex items-center justify-between gap-3 rounded-xl border border-op-border bg-op-elevated/60 p-3 transition-colors hover:border-op-primary/45"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-op-text">
                          {opp.title}
                        </p>
                        <p className="mt-0.5 text-[11px] text-op-muted">
                          {opp.category} · {opp.sourceName}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-md bg-op-warning/15 px-2 py-1 text-[11px] font-semibold text-op-warning">
                        {formatDisplayDate(opp.deadline)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-op-border bg-op-elevated/40 p-4 text-xs text-op-muted">
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>No upcoming confirmed deadlines.</span>
              </div>
            )}
          </div>

          <div className="flex min-w-0 flex-col justify-between rounded-2xl border border-op-success/30 bg-gradient-to-b from-op-surface to-op-elevated/80 p-5 lg:col-span-4">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-op-success/12 px-2.5 py-1 text-xs font-semibold text-op-success">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Readiness Pathways</span>
              </div>
              <h2 className="mt-3 text-base font-bold text-op-text">
                Build the skills that move you forward.
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-op-muted">
                {completedSteps} of {totalSteps} preparation steps marked
                complete. Skill readiness never overrides official eligibility.
              </p>

              <div className="mt-4 rounded-xl border border-op-border bg-op-bg/60 p-3">
                <div className="flex items-center gap-2 text-xs font-medium text-op-text">
                  <CheckCircle2 className="h-4 w-4 text-op-success" aria-hidden="true" />
                  <span>Top recommended next step:</span>
                </div>
                <p className="mt-1 text-xs text-op-muted">
                  {recommended[0]?.evaluation.suggestedNextSteps[0] ??
                    'Explore Readiness Pathways for practical starter projects.'}
                </p>
              </div>
            </div>

            <div className="mt-5">
              <Link
                to="/readiness"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-op-success/18 px-4 py-2.5 text-sm font-semibold text-op-success transition-colors hover:bg-op-success/28"
              >
                <span>Open Readiness Pathways</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>

        {/* Visual Journey Strip */}
        <section
          aria-label="Opportune journey overview"
          className="rounded-2xl border border-op-border bg-op-surface p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-op-text">
              How your journey works in Opportune
            </h2>
            <span className="text-xs text-op-muted">
              Discover → Understand → Prepare → Apply
            </span>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {JOURNEY_PILLS.map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-op-border bg-op-elevated/60 px-4 py-3"
              >
                <p className="text-xs font-bold text-op-primary">{item.label}</p>
                <p className="mt-1 text-xs text-op-muted">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
