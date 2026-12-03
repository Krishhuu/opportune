import {
  BadgeCheck,
  Clock,
  FlaskConical,
  AlertOctagon,
} from 'lucide-react';
import type { VerificationStatus } from '../../types/opportunity';

interface VerificationBadgeProps {
  status: VerificationStatus;
  isDemo?: boolean;
  compact?: boolean;
}

const STATUS_META: Record<
  VerificationStatus,
  {
    label: string;
    shortLabel: string;
    className: string;
    Icon: typeof FlaskConical;
  }
> = {
  official_source_checked: {
    label: 'Official source checked',
    shortLabel: 'Source checked',
    className: 'bg-op-success/12 text-op-success border-op-success/30',
    Icon: BadgeCheck,
  },
  official_source_unverified: {
    label: 'Official source (unverified)',
    shortLabel: 'Unverified source',
    className: 'bg-op-secondary/12 text-op-secondary border-op-secondary/30',
    Icon: Clock,
  },
  secondary_source_only: {
    label: 'Secondary source only',
    shortLabel: 'Secondary source',
    className: 'bg-op-warning/12 text-op-warning border-op-warning/30',
    Icon: Clock,
  },
  curated_pending: {
    label: 'Curated / pending verification',
    shortLabel: 'Pending check',
    className: 'bg-op-secondary/12 text-op-secondary border-op-secondary/30',
    Icon: Clock,
  },
  demo_data: {
    label: 'Demo data — not a real opportunity',
    shortLabel: 'Demo data — not a real opportunity',
    className: 'bg-op-warning/12 text-op-warning border-op-warning/30',
    Icon: FlaskConical,
  },
  expired: {
    label: 'Expired cycle',
    shortLabel: 'Expired',
    className: 'bg-op-danger/12 text-op-danger border-op-danger/30',
    Icon: AlertOctagon,
  },
};

export function VerificationBadge({
  status,
  isDemo = true,
  compact = false,
}: VerificationBadgeProps) {
  const effectiveStatus: VerificationStatus =
    isDemo && status !== 'expired' ? 'demo_data' : status;
  const meta = STATUS_META[effectiveStatus];
  const Icon = meta.Icon;
  const displayLabel = compact ? meta.shortLabel : meta.label;

  return (
    <span
      title={`Source verification: ${meta.label} (independent of deadline confidence and eligibility)`}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium leading-tight ${meta.className}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{displayLabel}</span>
    </span>
  );
}
