import { Link } from 'react-router-dom';
import {
  Bookmark,
  MapPin,
  ArrowRight,
  GraduationCap,
  CheckCircle2,
  HelpCircle,
  AlertCircle,
} from 'lucide-react';
import type { Opportunity } from '../../types/opportunity';
import type { OpportunityEvaluation } from '../../lib/matching/matchingEngine';
import { computeOpportunityLifecycle } from '../../lib/lifecycle/opportunityLifecycle';
import { evaluateOpportunityDataQuality } from '../../lib/lifecycle/opportunityQuality';
import { getLifecycleStateBadgeMeta } from '../../lib/lifecycle/lifecyclePresentation';
import { VerificationBadge } from '../badges/VerificationBadge';
import { DeadlineBadge } from '../badges/DeadlineBadge';

interface OpportunityCardProps {
  opportunity: Opportunity;
  isSaved: boolean;
  onToggleSave: (id: string) => void;
  evaluation?: OpportunityEvaluation;
  showRecommendationNote?: boolean;
}

export function OpportunityCard({
  opportunity,
  isSaved,
  onToggleSave,
  evaluation,
  showRecommendationNote = false,
}: OpportunityCardProps) {
  const lifecycle =
    evaluation?.lifecycle ?? computeOpportunityLifecycle(opportunity);
  const dataQuality =
    evaluation?.dataQuality ?? evaluateOpportunityDataQuality(opportunity);
  const isExpired =
    evaluation?.isExpired ?? opportunity.verificationStatus === 'expired';
  const lifecycleMeta = getLifecycleStateBadgeMeta(lifecycle, isExpired);
  const lifecycleToneClasses = {
    neutral: 'border-op-border bg-op-elevated text-op-muted',
    success: 'border-op-success/30 bg-op-success/12 text-op-success',
    warning: 'border-op-warning/30 bg-op-warning/12 text-op-warning',
    danger: 'border-op-danger/30 bg-op-danger/12 text-op-danger',
  }[lifecycleMeta.tone];

  const eligBadge = evaluation
    ? {
        likely_aligned: {
          label: 'Criteria aligned',
          cls: 'text-op-success',
          Icon: CheckCircle2,
        },
        needs_confirmation: {
          label: 'Confirm rules',
          cls: 'text-op-warning',
          Icon: HelpCircle,
        },
        not_aligned: {
          label: 'Requirement mismatch',
          cls: 'text-op-danger',
          Icon: AlertCircle,
        },
        expired: {
          label: 'Expired',
          cls: 'text-op-danger',
          Icon: AlertCircle,
        },
      }[evaluation.eligibilityStatus]
    : null;

  return (
    <article className="group flex flex-col justify-between rounded-2xl border border-op-border bg-op-surface p-5 shadow-xs transition-all hover:border-op-primary/45 hover:bg-op-elevated/60">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg bg-op-primary/14 px-2.5 py-1 text-xs font-semibold text-op-primary">
              {opportunity.category}
            </span>
            <span
              title={lifecycleMeta.description}
              className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${lifecycleToneClasses}`}
            >
              {lifecycleMeta.label}
            </span>
            {showRecommendationNote &&
            evaluation &&
            !evaluation.isExpired &&
            lifecycle.cycleStatus !== 'cycle_closed' ? (
              <span
                title="Indicative recommendation score based on profile alignment — not official eligibility"
                className="rounded-lg bg-op-secondary/14 px-2.5 py-1 text-xs font-medium text-op-secondary"
              >
                {evaluation.indicativeRelevanceScore}% Indicative Fit
              </span>
            ) : null}
          </div>

          <button
            type="button"
            onClick={() => onToggleSave(opportunity.id)}
            aria-label={
              isSaved
                ? `Unsave ${opportunity.title}`
                : `Save ${opportunity.title}`
            }
            aria-pressed={isSaved}
            className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors ${
              isSaved
                ? 'border-op-primary/50 bg-op-primary/15 text-op-primary'
                : 'border-op-border bg-op-elevated text-op-muted hover:text-op-text'
            }`}
          >
            <Bookmark
              className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`}
              aria-hidden="true"
            />
          </button>
        </div>

        <h3 className="mt-3.5 text-base font-semibold leading-snug text-op-text">
          <Link
            to={`/opportunity/${opportunity.id}`}
            className="hover:underline focus-visible:underline"
          >
            {opportunity.title}
          </Link>
        </h3>
        <p className="mt-1 text-sm font-medium text-op-muted">
          {opportunity.organization}
        </p>

        <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-op-muted">
          {opportunity.summary}
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          <DeadlineBadge
            deadline={opportunity.deadline}
            verificationStatus={opportunity.verificationStatus}
            opportunity={opportunity}
            lifecycle={lifecycle}
          />
          <span className="inline-flex items-center gap-1.5 rounded-md border border-op-border bg-op-elevated px-2.5 py-1 text-xs text-op-muted">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-op-secondary" aria-hidden="true" />
            <span>
              {opportunity.mode ?? 'Mode not specified'}
              {opportunity.location ? ` · ${opportunity.location}` : ''}
            </span>
          </span>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-op-muted">
          {opportunity.cycleLabel ? (
            <span className="font-medium text-op-text/85">
              {opportunity.cycleLabel}
            </span>
          ) : null}
          <span title="Deadline confidence — separate from source verification and eligibility">
            {dataQuality.deadlineConfidence.label}
          </span>
          <span title="Verification freshness — how recently this listing was checked">
            {dataQuality.freshness.label}
          </span>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-op-muted">
          <span className="inline-flex items-center gap-1.5">
            <GraduationCap className="h-3.5 w-3.5 shrink-0 text-op-primary" aria-hidden="true" />
            <span>{opportunity.educationStages.join(', ')}</span>
          </span>

          {eligBadge ? (
            <span className={`inline-flex items-center gap-1 font-medium ${eligBadge.cls}`}>
              <eligBadge.Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{eligBadge.label}</span>
            </span>
          ) : null}
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-op-border pt-4">
        <VerificationBadge
          status={opportunity.verificationStatus}
          isDemo={opportunity.isDemo}
          compact
        />

        <Link
          to={`/opportunity/${opportunity.id}`}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-op-primary transition-colors hover:underline"
        >
          <span>View Details</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
