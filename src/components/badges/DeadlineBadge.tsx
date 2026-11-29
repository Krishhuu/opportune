import { Calendar, AlertCircle, Clock } from 'lucide-react';
import { getDeadlineStatus } from '../../lib/formatters';
import type { VerificationStatus } from '../../types/opportunity';

interface DeadlineBadgeProps {
  deadline: string | null;
  verificationStatus?: VerificationStatus;
}

export function DeadlineBadge({ deadline, verificationStatus }: DeadlineBadgeProps) {
  const { label, tone } = getDeadlineStatus(deadline, verificationStatus);

  const toneClasses = {
    neutral: 'bg-op-elevated text-op-muted border-op-border',
    success: 'bg-op-success/12 text-op-success border-op-success/30',
    warning: 'bg-op-warning/12 text-op-warning border-op-warning/30',
    danger: 'bg-op-danger/12 text-op-danger border-op-danger/30',
  }[tone];

  const Icon =
    tone === 'danger' ? AlertCircle : tone === 'warning' ? Clock : Calendar;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium ${toneClasses}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
