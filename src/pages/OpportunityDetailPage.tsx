import { useParams, Link } from 'react-router-dom';
import {
  Bookmark,
  MapPin,
  GraduationCap,
  ExternalLink,
  ShieldAlert,
  Sparkles,
  ArrowLeft,
  Info,
  CheckCircle2,
  AlertOctagon,
} from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { VerificationBadge } from '../components/badges/VerificationBadge';
import { DeadlineBadge } from '../components/badges/DeadlineBadge';
import { EligibilityCriterionRow } from '../components/cards/EligibilityCriterionRow';
import { EmptyState } from '../components/feedback/EmptyState';
import { SelectInput } from '../components/forms/SelectInput';
import { useOpportune } from '../app/OpportuneContext';
import { evaluateOpportunityForProfile } from '../lib/matching/matchingEngine';
import { getLifecycleStateBadgeMeta } from '../lib/lifecycle/lifecyclePresentation';
import { assessSkillReadiness } from '../lib/readiness/readinessEngine';
import { formatDisplayDate } from '../lib/formatters';
import { isSafeExternalUrl, getSafeHostname } from '../lib/security/url';
import type { ApplicationStatus } from '../types/application';

const STATUS_OPTIONS: ApplicationStatus[] = [
  'Interested',
  'Preparing',
  'Applied',
  'Selected',
  'Rejected',
];

export function OpportunityDetailPage() {
  const { id } = useParams<{ id: string }>();
  const {
    opportunities,
    profile,
    savedIds,
    toggleSaveOpportunity,
    applications,
    updateApplicationStatus,
  } = useOpportune();

  const opportunity = opportunities.find((item) => item.id === id);

  if (!opportunity) {
    return (
      <AppShell
        title="Opportunity Not Found"
        breadcrumbs={[
          { label: 'Overview', to: '/dashboard' },
          { label: 'Discover', to: '/discover' },
          { label: 'Not Found' },
        ]}
      >
        <EmptyState
          title="We could not find that opportunity"
          description="The listing ID may have changed or does not exist in the current curated catalogue."
          action={
            <Link
              to="/discover"
              className="inline-flex items-center gap-2 rounded-xl bg-op-primary px-4 py-2 text-sm font-semibold text-op-primary-fg hover:opacity-90"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to Discover</span>
            </Link>
          }
        />
      </AppShell>
    );
  }

  const evaluation = evaluateOpportunityForProfile(opportunity, profile);
  const lifecycleMeta = getLifecycleStateBadgeMeta(
    evaluation.lifecycle,
    evaluation.isExpired,
  );
  const lifecycleToneClasses = {
    neutral: 'border-op-border bg-op-elevated text-op-muted',
    success: 'border-op-success/30 bg-op-success/12 text-op-success',
    warning: 'border-op-warning/30 bg-op-warning/12 text-op-warning',
    danger: 'border-op-danger/30 bg-op-danger/12 text-op-danger',
  }[lifecycleMeta.tone];
  const effectiveOpenDate =
    evaluation.lifecycle.activeWindowStart ?? opportunity.cycleOpenDate ?? null;
  const effectiveDeadline =
    evaluation.lifecycle.activeWindowEnd ?? opportunity.deadline ?? null;
  const cycleConfirmationLabel = evaluation.lifecycle.isRecurringWindowEstimate
    ? 'Estimated recurring window (confirm on official portal)'
    : effectiveOpenDate || effectiveDeadline
      ? evaluation.lifecycle.cycleStatus === 'cycle_closed'
        ? 'Closed cycle — awaiting next official announcement'
        : 'Confirmed from official dates'
      : evaluation.lifecycle.cycleStatus === 'rolling'
        ? 'Rolling applications (no fixed cutoff)'
        : evaluation.lifecycle.cycleStatus === 'cycle_closed'
          ? 'Awaiting next official cycle announcement'
          : 'Unconfirmed';
  const skillReadiness = assessSkillReadiness(opportunity, profile);
  const isSaved = savedIds.includes(opportunity.id);
  const trackedRecord = applications.find(
    (app) => app.opportunityId === opportunity.id
  );
  const safeOfficialUrl = isSafeExternalUrl(opportunity.officialUrl)
    ? opportunity.officialUrl
    : null;
  const officialHost = getSafeHostname(safeOfficialUrl);
  const safeSourceUrl = isSafeExternalUrl(opportunity.sourceUrl)
    ? opportunity.sourceUrl
    : null;

  return (
    <AppShell
      title={opportunity.title}
      breadcrumbs={[
        { label: 'Overview', to: '/dashboard' },
        { label: 'Discover', to: '/discover' },
        { label: opportunity.title },
      ]}
    >
      <div className="space-y-6">
        <Link
          to="/discover"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-op-muted hover:text-op-text"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Discover Opportunities</span>
        </Link>

        {evaluation.isExpired ? (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-2xl border border-op-danger/35 bg-op-danger/10 p-4 text-xs text-op-text"
          >
            <AlertOctagon className="mt-0.5 h-5 w-5 shrink-0 text-op-danger" aria-hidden="true" />
            <div>
              <p className="font-bold text-op-danger">
                Expired Opportunity Cycle
              </p>
              <p className="mt-1 text-op-muted">
                This deadline has passed or the listing is closed. Check the
                official source for the next open cycle or browse active listings
                in Discover.
              </p>
            </div>
          </div>
        ) : evaluation.lifecycle.cycleStatus === 'cycle_closed' ? (
          <div
            role="status"
            className="flex items-start gap-3 rounded-2xl border border-op-warning/35 bg-op-warning/10 p-4 text-xs text-op-text"
          >
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-op-warning" aria-hidden="true" />
            <div>
              <p className="font-bold text-op-warning">
                Current Cycle Closed — Recurring Programme
              </p>
              <p className="mt-1 text-op-muted">
                This programme&apos;s most recent cycle has closed and is awaiting
                the next official announcement. Check the official portal for
                upcoming cycle dates.
              </p>
            </div>
          </div>
        ) : null}

        {/* Top header card */}
        <section className="rounded-2xl border border-op-border bg-op-surface p-6 sm:p-7">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded-lg bg-op-primary/14 px-2.5 py-1 text-xs font-semibold text-op-primary">
              {opportunity.category}
            </span>
            <span
              title={lifecycleMeta.description}
              className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${lifecycleToneClasses}`}
            >
              {lifecycleMeta.label}
            </span>
            <VerificationBadge
              status={opportunity.verificationStatus}
              isDemo={opportunity.isDemo}
            />
            <DeadlineBadge
              deadline={opportunity.deadline}
              verificationStatus={opportunity.verificationStatus}
              opportunity={opportunity}
              lifecycle={evaluation.lifecycle}
            />
            {!evaluation.isExpired &&
            evaluation.lifecycle.cycleStatus !== 'cycle_closed' ? (
              <span className="rounded-full border border-op-secondary/35 bg-op-secondary/12 px-2.5 py-1 text-xs font-medium text-op-secondary">
                {evaluation.indicativeRelevanceScore}% Indicative Fit
              </span>
            ) : null}
          </div>

          <h2 className="mt-4 text-2xl font-bold text-op-text sm:text-3xl">
            {opportunity.title}
          </h2>
          <p className="mt-1.5 text-sm font-medium text-op-muted">
            {opportunity.organization}
          </p>

          <p className="mt-4 max-w-3xl text-sm leading-relaxed text-op-text/90">
            {opportunity.summary}
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-op-border pt-5">
            <button
              type="button"
              onClick={() => toggleSaveOpportunity(opportunity.id)}
              aria-pressed={isSaved}
              className={`inline-flex h-10 items-center gap-2 rounded-xl border px-4 text-sm font-semibold transition-colors ${
                isSaved
                  ? 'border-op-primary bg-op-primary/15 text-op-text'
                  : 'border-op-border bg-op-elevated text-op-text hover:border-op-primary/50'
              }`}
            >
              <Bookmark
                className={`h-4 w-4 ${isSaved ? 'fill-current text-op-primary' : ''}`}
                aria-hidden="true"
              />
              <span>{isSaved ? 'Saved Opportunity' : 'Save Opportunity'}</span>
            </button>

            <div className="flex items-center gap-2">
              <label htmlFor="detail-tracker-status" className="text-xs text-op-muted">
                Tracker status:
              </label>
              <SelectInput
                id="detail-tracker-status"
                value={trackedRecord?.status ?? ''}
                onChange={(e) => {
                  const val = e.target.value as ApplicationStatus;
                  if (val) updateApplicationStatus(opportunity.id, val);
                }}
                className="!bg-op-elevated !py-2"
              >
                <option value="" disabled>
                  Add to tracker...
                </option>
                {STATUS_OPTIONS.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </SelectInput>
            </div>
          </div>
        </section>

        {/* Main 2-column content */}
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-8">
            <section className="rounded-2xl border border-op-border bg-op-surface p-6">
              <h3 className="text-lg font-bold text-op-text">
                Opportunity Overview &amp; Relevance
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-op-muted">
                {opportunity.description}
              </p>

              <div className="mt-4 rounded-xl border border-op-border bg-op-elevated/50 p-3.5 text-xs text-op-muted">
                <strong className="text-op-text">Relevance Explanation (Indicative):</strong>{' '}
                {evaluation.relevanceExplanation}
              </div>

              <div className="mt-6 border-t border-op-border pt-5">
                <h4 className="text-sm font-semibold text-op-text">
                  Confirmed Benefits / Support
                </h4>
                {opportunity.benefits.length > 0 ? (
                  <ul className="mt-3 space-y-2">
                    {opportunity.benefits.map((benefit, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2 text-sm text-op-muted"
                      >
                        <CheckCircle2
                          className="mt-0.5 h-4 w-4 shrink-0 text-op-success"
                          aria-hidden="true"
                        />
                        <span>{benefit}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm text-op-muted">
                    Not specified in the verified source summary.
                  </p>
                )}
              </div>
            </section>

            {/* Lifecycle & Data Quality Indicators */}
            <section
              aria-labelledby="lifecycle-section-heading"
              className="rounded-2xl border border-op-border bg-op-surface p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3
                  id="lifecycle-section-heading"
                  className="text-lg font-bold text-op-text"
                >
                  Cycle Timeline &amp; Data Quality
                </h3>
                <span
                  title={lifecycleMeta.description}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${lifecycleToneClasses}`}
                >
                  {lifecycleMeta.label}
                </span>
              </div>
              <p className="mt-1 text-xs text-op-muted">
                Application cycle dates and verification quality are tracked
                independently from profile eligibility and relevance.
              </p>

              <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-op-border bg-op-elevated/50 p-3">
                  <dt className="text-[11px] font-medium text-op-muted">
                    Current cycle label
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-op-text">
                    {opportunity.cycleLabel?.trim() || 'Not specified'}
                  </dd>
                </div>

                <div className="rounded-xl border border-op-border bg-op-elevated/50 p-3">
                  <dt className="text-[11px] font-medium text-op-muted">
                    Application window status
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-op-text">
                    {lifecycleMeta.label} — {evaluation.lifecycle.summaryLabel}
                  </dd>
                </div>

                {effectiveOpenDate ? (
                  <div className="rounded-xl border border-op-border bg-op-elevated/50 p-3">
                    <dt className="text-[11px] font-medium text-op-muted">
                      Cycle opening date
                    </dt>
                    <dd className="mt-1 text-sm font-semibold text-op-text">
                      {formatDisplayDate(effectiveOpenDate)}
                      {evaluation.lifecycle.isRecurringWindowEstimate
                        ? ' (estimated)'
                        : ''}
                    </dd>
                  </div>
                ) : null}

                {effectiveDeadline ? (
                  <div className="rounded-xl border border-op-border bg-op-elevated/50 p-3">
                    <dt className="text-[11px] font-medium text-op-muted">
                      Application deadline
                    </dt>
                    <dd className="mt-1 text-sm font-semibold text-op-text">
                      {formatDisplayDate(effectiveDeadline)}
                      {evaluation.lifecycle.isRecurringWindowEstimate
                        ? ' (estimated)'
                        : ''}
                    </dd>
                  </div>
                ) : null}

                <div className="rounded-xl border border-op-border bg-op-elevated/50 p-3">
                  <dt className="text-[11px] font-medium text-op-muted">
                    Cycle confirmation
                  </dt>
                  <dd className="mt-1 text-xs font-medium text-op-text">
                    {cycleConfirmationLabel}
                  </dd>
                </div>

                <div className="rounded-xl border border-op-border bg-op-elevated/50 p-3">
                  <dt className="text-[11px] font-medium text-op-muted">
                    Source verification
                  </dt>
                  <dd className="mt-1 text-xs font-medium text-op-text">
                    {evaluation.dataQuality.sourceConfidence.label}
                  </dd>
                </div>

                <div className="rounded-xl border border-op-border bg-op-elevated/50 p-3">
                  <dt className="text-[11px] font-medium text-op-muted">
                    Deadline confidence
                  </dt>
                  <dd className="mt-1 text-xs font-medium text-op-text">
                    {evaluation.dataQuality.deadlineConfidence.label}
                  </dd>
                </div>

                <div className="rounded-xl border border-op-border bg-op-elevated/50 p-3">
                  <dt className="text-[11px] font-medium text-op-muted">
                    Last checked &amp; freshness
                  </dt>
                  <dd className="mt-1 text-xs font-medium text-op-text">
                    {opportunity.lastCheckedAt
                      ? `${formatDisplayDate(opportunity.lastCheckedAt)} · ${evaluation.dataQuality.freshness.label}`
                      : evaluation.dataQuality.freshness.label}
                  </dd>
                </div>
              </dl>

              {opportunity.verificationNotes?.trim() ? (
                <div className="mt-4 rounded-xl border border-op-border bg-op-elevated/50 p-3.5 text-xs text-op-muted">
                  <strong className="text-op-text">Verification notes:</strong>{' '}
                  {opportunity.verificationNotes}
                </div>
              ) : null}
            </section>

            {/* Deterministic Explainable Eligibility */}
            <section className="rounded-2xl border border-op-border bg-op-surface p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-lg font-bold text-op-text">
                  Explainable Eligibility Comparison
                </h3>
                <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
                  <span className="rounded-full bg-op-success/12 px-2.5 py-0.5 text-op-success">
                    {evaluation.matchedCriteria.length} Matched
                  </span>
                  <span className="rounded-full bg-op-danger/12 px-2.5 py-0.5 text-op-danger">
                    {evaluation.unmatchedCriteria.length} Unmatched
                  </span>
                  <span className="rounded-full bg-op-warning/12 px-2.5 py-0.5 text-op-warning">
                    {evaluation.unknownCriteria.length} Unknown
                  </span>
                </div>
              </div>

              <div className="mt-3 rounded-xl border border-op-secondary/25 bg-op-secondary/10 p-3.5 text-xs leading-relaxed text-op-text/90">
                <div className="flex items-start gap-2.5">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-op-secondary" aria-hidden="true" />
                  <p>
                    Evaluated deterministically against your profile. This is an
                    informational comparison, not an official eligibility
                    approval. Always confirm final requirements with{' '}
                    <strong>{opportunity.organization}</strong>.
                  </p>
                </div>
              </div>

              <div className="mt-4 space-y-3">
                {evaluation.allCriteria.map((criterion) => (
                  <EligibilityCriterionRow
                    key={criterion.id}
                    criterion={criterion}
                  />
                ))}
              </div>
            </section>

            {/* Separate Readiness & Suggested Next Steps */}
            <section className="rounded-2xl border border-op-success/25 bg-op-surface p-6">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-op-success">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>Readiness &amp; Suggested Next Steps (Separate from Eligibility)</span>
              </div>
              <h3 className="mt-2 text-lg font-bold text-op-text">
                How to prepare for this opportunity
              </h3>
              <p className="mt-1.5 text-xs text-op-muted">
                Readiness reflects preparation steps and missing skills; it does
                not alter official eligibility rules or predict selection.
              </p>

              <div className="mt-4 grid gap-3 sm:grid-cols-3" aria-live="polite" aria-atomic="true">
                <SkillSummary title="Matched skills" skills={skillReadiness.matchedSkills} empty="No matches yet." />
                <SkillSummary title="Missing from profile" skills={skillReadiness.missingSkills} empty="No listed gaps." />
                <SkillSummary title="Unknown requirements" skills={skillReadiness.unknownRequirements} empty="None identified." />
              </div>
              <div className="mt-3 flex items-center justify-between text-xs text-op-muted">
                <span>Skill coverage</span>
                <strong className="text-op-text">{skillReadiness.coveragePercentage === null ? 'Unknown' : `${skillReadiness.coveragePercentage}% (${skillReadiness.matchedSkills.length}/${skillReadiness.knownRequirementCount})`}</strong>
              </div>

              {evaluation.missingSkills.length > 0 ? (
                <div className="mt-4 rounded-xl border border-op-warning/25 bg-op-warning/10 p-3.5 text-xs text-op-warning">
                  <strong>Skills not yet on your profile:</strong>{' '}
                  {evaluation.missingSkills.join(', ')}
                </div>
              ) : null}

              <ul className="mt-4 space-y-2 text-xs text-op-text">
                {evaluation.suggestedNextSteps.map((step, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 rounded-xl border border-op-border bg-op-elevated/60 px-3.5 py-2.5"
                  >
                    <span className="font-bold text-op-success">{i + 1}.</span>
                    <span>{step}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
                <Link
                  to={`/readiness?opportunityId=${encodeURIComponent(opportunity.id)}`}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-op-primary hover:underline"
                >
                  <span>Open Readiness Pathways →</span>
                </Link>
                <Link
                  to={`/assistant?opportunityId=${encodeURIComponent(opportunity.id)}`}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-op-primary hover:underline"
                >
                  <span>Ask assistant about this opportunity →</span>
                </Link>
              </div>
            </section>
          </div>

          <aside className="space-y-5 lg:col-span-4">
            <div className="rounded-2xl border border-op-border bg-op-surface p-5">
              <h3 className="text-sm font-bold uppercase tracking-wider text-op-muted">
                Key Details
              </h3>

              <dl className="mt-4 space-y-4 text-sm">
                <div>
                  <dt className="flex items-center gap-1.5 text-xs text-op-muted">
                    <GraduationCap className="h-3.5 w-3.5 text-op-primary" aria-hidden="true" />
                    <span>Education stages</span>
                  </dt>
                  <dd className="mt-1 font-medium text-op-text">
                    {opportunity.educationStages.join(', ')}
                  </dd>
                </div>

                <div>
                  <dt className="flex items-center gap-1.5 text-xs text-op-muted">
                    <MapPin className="h-3.5 w-3.5 text-op-secondary" aria-hidden="true" />
                    <span>Location &amp; Mode</span>
                  </dt>
                  <dd className="mt-1 font-medium text-op-text">
                    {opportunity.mode ?? 'Not specified'}
                    {opportunity.location ? ` · ${opportunity.location}` : ''}
                  </dd>
                </div>

                <div>
                  <dt className="text-xs text-op-muted">Deadline</dt>
                  <dd className="mt-1 font-medium text-op-text">
                    {effectiveDeadline
                      ? `${formatDisplayDate(effectiveDeadline)}${
                          evaluation.lifecycle.isRecurringWindowEstimate
                            ? ' (est. recurring window)'
                            : ''
                        }`
                      : evaluation.lifecycle.cycleStatus === 'rolling'
                        ? 'Rolling applications'
                        : 'Not specified'}
                  </dd>
                  {opportunity.deadlineNote ? (
                    <p className="mt-1 text-xs text-op-muted">
                      {opportunity.deadlineNote}
                    </p>
                  ) : null}
                </div>

                <div>
                  <dt className="text-xs text-op-muted">Relevant skills</dt>
                  <dd className="mt-2 flex flex-wrap gap-1.5">
                    {opportunity.skills.map((skill) => {
                      const hasSkill = evaluation.matchedSkills.includes(skill);
                      return (
                        <span
                          key={skill}
                          className={`rounded-lg border px-2.5 py-1 text-xs ${
                            hasSkill
                              ? 'border-op-success/40 bg-op-success/12 text-op-success font-medium'
                              : 'border-op-border bg-op-elevated text-op-text'
                          }`}
                        >
                          {skill}
                        </span>
                      );
                    })}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="rounded-2xl border border-op-border bg-op-surface p-5">
              <h3 className="text-sm font-bold uppercase tracking-wider text-op-muted">
                Source &amp; Provenance
              </h3>

              <dl className="mt-4 space-y-3 text-xs">
                <div>
                  <dt className="text-op-muted">Source name</dt>
                  <dd className="mt-0.5 font-medium text-op-text">
                    {opportunity.sourceName}
                  </dd>
                </div>

                <div>
                  <dt className="text-op-muted">Official Source URL</dt>
                  <dd className="mt-0.5 font-medium text-op-text">
                    {safeSourceUrl ? (
                      <a
                        href={safeSourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-op-primary hover:underline"
                      >
                        <span>{getSafeHostname(safeSourceUrl)}</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    ) : (
                      <span className="text-op-muted">
                        Not connected (demo record)
                      </span>
                    )}
                  </dd>
                </div>

                <div>
                  <dt className="text-op-muted">Last verified date</dt>
                  <dd className="mt-0.5 font-medium text-op-text">
                    {opportunity.lastCheckedAt
                      ? `${formatDisplayDate(opportunity.lastCheckedAt)} (${evaluation.dataQuality.freshness.label})`
                      : 'Not verified (demo record)'}
                  </dd>
                </div>

                <div>
                  <dt className="text-op-muted">Record completeness</dt>
                  <dd className="mt-0.5 font-medium text-op-text">
                    {evaluation.dataQuality.completeness.percent}% (
                    {evaluation.dataQuality.completeness.completedCount}/
                    {evaluation.dataQuality.completeness.totalCount} fields)
                  </dd>
                </div>
              </dl>
            </div>

            <div className="rounded-2xl border border-op-primary/25 bg-op-elevated/70 p-5">
              <h3 className="text-base font-bold text-op-text">
                Apply on Provider Website
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-op-muted">
                Opportune never submits applications on your behalf. Official
                applications happen directly on the provider&apos;s website.
              </p>

              {safeOfficialUrl && !evaluation.isExpired ? (
                <>
                  {evaluation.lifecycle.cycleStatus === 'cycle_closed' ? (
                    <div className="mt-3 flex items-start gap-2 rounded-xl border border-op-warning/30 bg-op-warning/10 p-3 text-xs text-op-warning">
                      <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>
                        Current cycle closed — visit the official portal for
                        next-cycle updates.
                      </span>
                    </div>
                  ) : null}
                  <a
                    href={safeOfficialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-op-primary px-4 py-2.5 text-sm font-semibold text-op-primary-fg hover:opacity-90"
                  >
                    <span>
                      {evaluation.lifecycle.cycleStatus === 'cycle_closed'
                        ? `Visit ${officialHost}`
                        : `Apply at ${officialHost}`}
                    </span>
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </a>
                </>
              ) : evaluation.isExpired ? (
                <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-op-danger/30 bg-op-danger/10 p-3 text-xs text-op-danger">
                  <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Application window closed (Expired).</span>
                </div>
              ) : (
                <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-op-warning/30 bg-op-warning/10 p-3 text-xs text-op-warning">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Application link not connected in demo record.</span>
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>
    </AppShell>
  );
}

function SkillSummary({ title, skills, empty }: { title: string; skills: string[]; empty: string }) {
  return (
    <div className="rounded-xl border border-op-border bg-op-elevated/60 p-3">
      <h4 className="text-xs font-semibold text-op-text">{title} ({skills.length})</h4>
      {skills.length ? <ul className="mt-2 space-y-1 text-xs text-op-muted">{skills.map((skill) => <li key={skill}>{skill}</li>)}</ul> : <p className="mt-2 text-xs text-op-muted">{empty}</p>}
    </div>
  );
}
