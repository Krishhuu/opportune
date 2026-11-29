import { Compass } from 'lucide-react';
import { Link } from 'react-router-dom';

interface BrandMarkProps {
  to?: string;
  compact?: boolean;
}

export function BrandMark({ to = '/', compact = false }: BrandMarkProps) {
  return (
    <Link
      to={to}
      className="group inline-flex items-center gap-2.5 rounded-lg focus-visible:outline-none"
      aria-label="Opportune home"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-op-primary to-op-secondary text-op-primary-fg shadow-sm transition-transform group-hover:scale-105">
        <Compass className="h-5 w-5 stroke-[2.2]" aria-hidden="true" />
      </span>
      {!compact ? (
        <span className="flex flex-col leading-none">
          <span className="text-base font-bold tracking-tight text-op-text">
            Opportune
          </span>
          <span className="mt-0.5 hidden text-[11px] font-medium text-op-muted sm:block">
            Opportunity Navigator
          </span>
        </span>
      ) : null}
    </Link>
  );
}
