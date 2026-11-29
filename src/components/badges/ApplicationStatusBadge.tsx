import {
  Bookmark,
  Clock,
  Send,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import type { ApplicationStatus } from '../../types/application';

interface ApplicationStatusBadgeProps {
  status: ApplicationStatus;
}

const STATUS_CONFIG: Record<
  ApplicationStatus,
  { className: string; Icon: typeof Bookmark }
> = {
  Interested: {
    className: 'bg-op-secondary/12 text-op-secondary border-op-secondary/30',
    Icon: Bookmark,
  },
  Preparing: {
    className: 'bg-op-warning/12 text-op-warning border-op-warning/30',
    Icon: Clock,
  },
  Applied: {
    className: 'bg-op-primary/14 text-op-primary border-op-primary/35',
    Icon: Send,
  },
  Selected: {
    className: 'bg-op-success/14 text-op-success border-op-success/35',
    Icon: CheckCircle2,
  },
  Rejected: {
    className: 'bg-op-danger/12 text-op-danger border-op-danger/30',
    Icon: XCircle,
  },
};

export function ApplicationStatusBadge({ status }: ApplicationStatusBadgeProps) {
  const { className, Icon } = STATUS_CONFIG[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${className}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}
