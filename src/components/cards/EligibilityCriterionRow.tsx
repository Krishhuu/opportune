import { CheckCircle2, XCircle, HelpCircle } from 'lucide-react';
import type { EvaluatedCriterion } from '../../lib/matching/matchingEngine';

interface EligibilityCriterionRowProps {
  criterion: EvaluatedCriterion;
}

const MATCH_STYLES = {
  matched: {
    label: 'Matched',
    badgeClass: 'bg-op-success/12 text-op-success border-op-success/30',
    Icon: CheckCircle2,
  },
  not_matched: {
    label: 'Not matched',
    badgeClass: 'bg-op-danger/12 text-op-danger border-op-danger/30',
    Icon: XCircle,
  },
  unknown: {
    label: 'Unknown / needs confirmation',
    badgeClass: 'bg-op-warning/12 text-op-warning border-op-warning/30',
    Icon: HelpCircle,
  },
};

export function EligibilityCriterionRow({
  criterion,
}: EligibilityCriterionRowProps) {
  const meta = MATCH_STYLES[criterion.status];
  const Icon = meta.Icon;

  return (
    <div className="rounded-xl border border-op-border bg-op-elevated/60 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h4 className="text-sm font-semibold text-op-text">
            {criterion.label}
          </h4>
          <p className="mt-0.5 text-xs text-op-muted">
            Reference: {criterion.sourceReference}
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${meta.badgeClass}`}
        >
          <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{meta.label}</span>
        </span>
      </div>

      <div className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
        <div className="rounded-lg bg-op-surface px-3 py-2">
          <span className="block text-[11px] uppercase tracking-wide text-op-muted">
            Stated requirement
          </span>
          <span className="mt-0.5 block font-medium text-op-text">
            {criterion.expectedValue}
          </span>
        </div>
        <div className="rounded-lg bg-op-surface px-3 py-2">
          <span className="block text-[11px] uppercase tracking-wide text-op-muted">
            Your profile value
          </span>
          <span className="mt-0.5 block font-medium text-op-text">
            {criterion.profileValue}
          </span>
        </div>
      </div>

      <p className="mt-2.5 text-xs leading-relaxed text-op-muted">
        {criterion.explanation}
      </p>
    </div>
  );
}
