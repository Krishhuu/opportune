import { CheckSquare, Square, Clock } from 'lucide-react';
import type { ReadinessStep } from '../../types/application';

interface ReadinessStepCardProps {
  step: ReadinessStep;
  stepNumber: number;
  onToggle: () => void;
}

const ACTION_LABELS: Record<ReadinessStep['actionType'], string> = {
  learn: 'Learn',
  project: 'Build Project',
  document: 'Prepare Document',
  practice: 'Practice',
};

export function ReadinessStepCard({
  step,
  stepNumber,
  onToggle,
}: ReadinessStepCardProps) {
  return (
    <div
      className={`rounded-xl border p-4 transition-colors ${
        step.completed
          ? 'border-op-success/35 bg-op-success/8'
          : 'border-op-border bg-op-elevated/60'
      }`}
    >
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={onToggle}
          aria-pressed={step.completed}
          aria-label={
            step.completed
              ? `Mark "${step.title}" incomplete`
              : `Mark "${step.title}" complete`
          }
          className="mt-0.5 shrink-0 rounded text-op-primary"
        >
          {step.completed ? (
            <CheckSquare className="h-5 w-5 text-op-success" aria-hidden="true" />
          ) : (
            <Square className="h-5 w-5 text-op-muted" aria-hidden="true" />
          )}
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-op-primary">
              Step {stepNumber} · {ACTION_LABELS[step.actionType]}
            </span>
            <span className="inline-flex items-center gap-1 text-xs text-op-muted">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              {step.estimatedTime}
            </span>
          </div>

          <h4
            className={`mt-1 text-sm font-semibold ${
              step.completed ? 'text-op-muted line-through' : 'text-op-text'
            }`}
          >
            {step.title}
          </h4>
          <p className="mt-1 text-xs leading-relaxed text-op-muted">
            {step.detail}
          </p>
        </div>
      </div>
    </div>
  );
}
