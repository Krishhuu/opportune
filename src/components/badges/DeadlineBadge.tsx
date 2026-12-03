import { Calendar, AlertCircle, Clock } from 'lucide-react';
import { getDeadlineStatus } from '../../lib/formatters';
import { getLifecycleDeadlinePresentation } from '../../lib/lifecycle/lifecyclePresentation';
import type { OpportunityLifecycleResult } from '../../lib/lifecycle/opportunityLifecycle';
import type { Opportunity, VerificationStatus } from '../../types/opportunity';

interface DeadlineBadgeProps {
  deadline: string | null;
  verificationStatus?: VerificationStatus;
  opportunity?: Opportunity;
  lifecycle?: OpportunityLifecycleResult;
}

export function DeadlineBadge({
  deadline,
  verificationStatus,
  opportunity,
  lifecycle,
}: DeadlineBadgeProps) {
  const presentation = opportunity
    ? getLifecycleDeadlinePresentation(opportunity, lifecycle)
    : (() => {
        const legacy = getDeadlineStatus(deadline, verificationStatus);
        return {
          ...legacy,
          title: 'Application deadline status',
          isEstimated: false,
        };
      })();

  const toneClasses = {
    neutral: 'bg-op-elevated text-op-muted border-op-border',
    success: 'bg-op-success/12 text-op-success border-op-success/30',
    warning: 'bg-op-warning/12 text-op-warning border-op-warning/30',
    danger: 'bg-op-danger/12 text-op-danger border-op-danger/30',
  }[presentation.tone];

  const Icon =
    presentation.tone === 'danger'
      ? AlertCircle
      : presentation.tone === 'warning'
        ? Clock
        : Calendar;

  return (
    <span
      title={presentation.title}
      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium ${toneClasses}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{presentation.label}</span>
    </span>
  );
}
