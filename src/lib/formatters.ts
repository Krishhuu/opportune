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
 * Computes whole days remaining relative to a fixed demo reference or current local date.
 * Returns null if deadline is null/invalid.
 */
export function getDeadlineStatus(
  deadline: string | null | undefined,
  verificationStatus?: string
): { label: string; tone: 'neutral' | 'warning' | 'danger' | 'success' } {
  if (verificationStatus === 'expired') {
    return { label: 'Expired', tone: 'danger' };
  }
  if (!deadline) {
    return { label: 'Deadline not specified', tone: 'neutral' };
  }
  const parsed = new Date(`${deadline}T23:59:59`);
  if (Number.isNaN(parsed.getTime())) {
    return { label: 'Deadline not specified', tone: 'neutral' };
  }
  const now = new Date();
  const diffMs = parsed.getTime() - now.getTime();
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays < 0) {
    return { label: `Closed ${formatDisplayDate(deadline)}`, tone: 'danger' };
  }
  if (diffDays <= 14) {
    return { label: `${formatDisplayDate(deadline)} · ${diffDays}d left`, tone: 'warning' };
  }
  return { label: formatDisplayDate(deadline), tone: 'success' };
}
