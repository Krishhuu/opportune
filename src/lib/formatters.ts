import {
  diffCalendarDays,
  getTodayIstIso,
  isValidIsoCalendarDate,
} from './lifecycle/opportunityLifecycle.ts';

/**
 * Formats an ISO date string (YYYY-MM-DD) into a readable Indian-friendly date,
 * or returns "Not specified" when null/empty/invalid.
 */
export function formatDisplayDate(dateStr: string | null | undefined): string {
  if (!dateStr) return 'Not specified';
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return 'Not specified';
  return parsed.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Computes whole days remaining relative to Asia/Kolkata (IST) calendar date.
 * Returns neutral status if deadline is null/invalid.
 */
export function getDeadlineStatus(
  deadline: string | null | undefined,
  verificationStatus?: string,
  referenceDate: Date | string = new Date(),
): { label: string; tone: 'neutral' | 'warning' | 'danger' | 'success' } {
  if (verificationStatus === 'expired') {
    return { label: 'Expired', tone: 'danger' };
  }
  if (!isValidIsoCalendarDate(deadline)) {
    return { label: 'Deadline not specified', tone: 'neutral' };
  }
  const todayIst = getTodayIstIso(referenceDate);
  const diffDays = diffCalendarDays(todayIst, deadline);
  if (diffDays < 0) {
    return { label: `Closed ${formatDisplayDate(deadline)}`, tone: 'danger' };
  }
  if (diffDays <= 14) {
    return { label: `${formatDisplayDate(deadline)} · ${diffDays}d left`, tone: 'warning' };
  }
  return { label: formatDisplayDate(deadline), tone: 'success' };
}
