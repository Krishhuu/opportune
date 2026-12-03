import type { OpportunityEvaluation } from './matchingEngine.ts';

export type StatusFilterOption =
  | 'active'
  | 'upcoming'
  | 'closing_soon'
  | 'rolling'
  | 'cycle_closed'
  | 'expired'
  | 'all';

export const DISCOVER_STATUS_FILTER_OPTIONS: ReadonlyArray<{
  value: StatusFilterOption;
  label: string;
}> = [
  { value: 'active', label: 'Active (Open, Upcoming & Rolling)' },
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'closing_soon', label: 'Closing Soon' },
  { value: 'rolling', label: 'Rolling' },
  { value: 'cycle_closed', label: 'Cycle Closed' },
  { value: 'all', label: 'All (Including Closed)' },
];

/**
 * Evaluates whether an opportunity matches the selected Discover lifecycle filter.
 */
export function matchesDiscoverStatusFilter(
  evaluation: Pick<OpportunityEvaluation, 'isExpired' | 'lifecycle'>,
  statusFilter: StatusFilterOption,
): boolean {
  const { cycleStatus } = evaluation.lifecycle;

  switch (statusFilter) {
    case 'all':
      return true;
    case 'active':
      return !evaluation.isExpired && cycleStatus !== 'cycle_closed';
    case 'upcoming':
      return !evaluation.isExpired && cycleStatus === 'upcoming';
    case 'closing_soon':
      return !evaluation.isExpired && cycleStatus === 'closing_soon';
    case 'rolling':
      return !evaluation.isExpired && cycleStatus === 'rolling';
    case 'cycle_closed':
      return cycleStatus === 'cycle_closed' || evaluation.isExpired;
    case 'expired':
      return evaluation.isExpired;
  }
}
