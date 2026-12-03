import type {
  CycleStatus,
  DeadlineConfidence,
  Opportunity,
  RecurrenceConfig,
  RecurrencePattern,
} from '../../types/opportunity.ts';

export interface OpportunityLifecycleResult {
  programmeStatus: 'active' | 'archived';
  cycleStatus: CycleStatus;
  deadlineConfidence: DeadlineConfidence;
  activeWindowStart: string | null;
  activeWindowEnd: string | null;
  daysRemaining: number | null;
  isRecurringWindowEstimate: boolean;
  summaryLabel: string;
}

const CLOSING_SOON_THRESHOLD_DAYS = 14;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoCalendarDate(value: string | null | undefined): value is string {
  if (!value || typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) {
    return false;
  }
  const [y, m, d] = value.trim().split('-').map(Number);
  if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Formats a Date (or returns a validated YYYY-MM-DD string) in Asia/Kolkata (IST).
 */
export function getTodayIstIso(referenceDate: Date | string = new Date()): string {
  if (typeof referenceDate === 'string') {
    if (isValidIsoCalendarDate(referenceDate)) return referenceDate.trim();
    const parsed = new Date(referenceDate);
    if (!Number.isNaN(parsed.getTime())) {
      return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kolkata',
      }).format(parsed);
    }
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
    }).format(new Date());
  }

  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
  }).format(referenceDate);
}

/**
 * Whole calendar-day difference (toIso - fromIso).
 */
export function diffCalendarDays(fromIso: string, toIso: string): number {
  const [fy, fm, fd] = fromIso.split('-').map(Number);
  const [ty, tm, td] = toIso.split('-').map(Number);
  const fromUtc = Date.UTC(fy, fm - 1, fd);
  const toUtc = Date.UTC(ty, tm - 1, td);
  return Math.round((toUtc - fromUtc) / (1000 * 60 * 60 * 24));
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function daysInMonth(year: number, month1To12: number): number {
  return new Date(Date.UTC(year, month1To12, 0)).getUTCDate();
}

function buildClampedMonthDate(year: number, month1To12: number, day: number): string {
  const clampedDay = Math.min(Math.max(1, day), daysInMonth(year, month1To12));
  return `${year}-${pad2(month1To12)}-${pad2(clampedDay)}`;
}

function validateMonthlyConfig(
  config: RecurrenceConfig | undefined,
): { openDay: number; closeDay: number } | null {
  if (!config || typeof config !== 'object') return null;
  const { openDay, closeDay } = config;
  if (
    typeof openDay !== 'number' ||
    typeof closeDay !== 'number' ||
    !Number.isInteger(openDay) ||
    !Number.isInteger(closeDay) ||
    openDay < 1 ||
    openDay > 31 ||
    closeDay < 1 ||
    closeDay > 31 ||
    openDay > closeDay
  ) {
    return null;
  }
  return { openDay, closeDay };
}

function resolveDefaultConfidence(
  opportunity: Pick<Opportunity, 'deadline' | 'verificationStatus' | 'deadlineConfidence' | 'recurrencePattern'>,
): DeadlineConfidence {
  if (opportunity.deadlineConfidence) return opportunity.deadlineConfidence;
  if (opportunity.verificationStatus === 'expired') return 'cycle_closed_awaiting_next';
  if (opportunity.recurrencePattern === 'rolling') return 'rolling';
  if (opportunity.recurrencePattern === 'monthly_window') return 'recurring_window';
  if (isValidIsoCalendarDate(opportunity.deadline)) return 'verified_fixed_date';
  return 'unknown';
}

export function computeOpportunityLifecycle(
  opportunity: Pick<
    Opportunity,
    | 'deadline'
    | 'verificationStatus'
    | 'isArchived'
    | 'cycleOpenDate'
    | 'cycleLabel'
    | 'isRecurring'
    | 'recurrencePattern'
    | 'recurrenceConfig'
    | 'deadlineConfidence'
  >,
  referenceDate: Date | string = new Date(),
): OpportunityLifecycleResult {
  const todayIst = getTodayIstIso(referenceDate);
  const programmeStatus = opportunity.isArchived ? 'archived' : 'active';
  const recurrencePattern: RecurrencePattern = opportunity.recurrencePattern ?? 'none';
  const deadlineConfidence = resolveDefaultConfidence(opportunity);

  // 1. Explicit closed/expired historical cycle (never invents next-cycle dates)
  if (
    opportunity.verificationStatus === 'expired' ||
    deadlineConfidence === 'cycle_closed_awaiting_next'
  ) {
    const validDeadline = isValidIsoCalendarDate(opportunity.deadline)
      ? opportunity.deadline
      : null;
    return {
      programmeStatus,
      cycleStatus: 'cycle_closed',
      deadlineConfidence: 'cycle_closed_awaiting_next',
      activeWindowStart: isValidIsoCalendarDate(opportunity.cycleOpenDate)
        ? opportunity.cycleOpenDate
        : null,
      activeWindowEnd: validDeadline,
      daysRemaining: validDeadline ? diffCalendarDays(todayIst, validDeadline) : null,
      isRecurringWindowEstimate: false,
      summaryLabel: validDeadline
        ? `Cycle closed (${validDeadline})`
        : 'Cycle closed — awaiting next announcement',
    };
  }

  // 2. Rolling programmes
  if (recurrencePattern === 'rolling' || deadlineConfidence === 'rolling') {
    return {
      programmeStatus,
      cycleStatus: 'rolling',
      deadlineConfidence: 'rolling',
      activeWindowStart: null,
      activeWindowEnd: null,
      daysRemaining: null,
      isRecurringWindowEstimate: false,
      summaryLabel: 'Rolling applications',
    };
  }

  // 3. Configurable monthly recurring window (e.g. { openDay: 1, closeDay: 10 })
  if (recurrencePattern === 'monthly_window') {
    const validCfg = validateMonthlyConfig(opportunity.recurrenceConfig);
    if (!validCfg) {
      return {
        programmeStatus,
        cycleStatus: 'unknown',
        deadlineConfidence: 'unknown',
        activeWindowStart: null,
        activeWindowEnd: null,
        daysRemaining: null,
        isRecurringWindowEstimate: false,
        summaryLabel: 'Recurring window metadata incomplete',
      };
    }

    const [curY, curM] = todayIst.split('-').map(Number);
    const curStart = buildClampedMonthDate(curY, curM, validCfg.openDay);
    const curEnd = buildClampedMonthDate(curY, curM, validCfg.closeDay);

    if (todayIst < curStart) {
      return {
        programmeStatus,
        cycleStatus: 'upcoming',
        deadlineConfidence: 'recurring_window',
        activeWindowStart: curStart,
        activeWindowEnd: curEnd,
        daysRemaining: diffCalendarDays(todayIst, curStart),
        isRecurringWindowEstimate: true,
        summaryLabel: `Recurring monthly window opens ${curStart}`,
      };
    }

    if (todayIst <= curEnd) {
      const daysLeft = diffCalendarDays(todayIst, curEnd);
      return {
        programmeStatus,
        cycleStatus: daysLeft <= CLOSING_SOON_THRESHOLD_DAYS ? 'closing_soon' : 'open',
        deadlineConfidence: 'recurring_window',
        activeWindowStart: curStart,
        activeWindowEnd: curEnd,
        daysRemaining: daysLeft,
        isRecurringWindowEstimate: true,
        summaryLabel: `Recurring monthly window (${curStart} to ${curEnd})`,
      };
    }

    // Current month's window has closed -> next month's recurring rule estimate
    const nextY = curM === 12 ? curY + 1 : curY;
    const nextM = curM === 12 ? 1 : curM + 1;
    const nextStart = buildClampedMonthDate(nextY, nextM, validCfg.openDay);
    const nextEnd = buildClampedMonthDate(nextY, nextM, validCfg.closeDay);

    return {
      programmeStatus,
      cycleStatus: 'upcoming',
      deadlineConfidence: 'recurring_window',
      activeWindowStart: nextStart,
      activeWindowEnd: nextEnd,
      daysRemaining: diffCalendarDays(todayIst, nextStart),
      isRecurringWindowEstimate: true,
      summaryLabel: `Next recurring monthly window opens ${nextStart}`,
    };
  }

  // 4. Fixed, annual, or quarterly dates (only from explicit stored metadata; never invented)
  const validOpen = isValidIsoCalendarDate(opportunity.cycleOpenDate)
    ? opportunity.cycleOpenDate
    : null;
  const validDeadline = isValidIsoCalendarDate(opportunity.deadline)
    ? opportunity.deadline
    : null;

  if (validOpen && todayIst < validOpen) {
    return {
      programmeStatus,
      cycleStatus: 'upcoming',
      deadlineConfidence,
      activeWindowStart: validOpen,
      activeWindowEnd: validDeadline,
      daysRemaining: diffCalendarDays(todayIst, validOpen),
      isRecurringWindowEstimate: false,
      summaryLabel: `Opens ${validOpen}`,
    };
  }

  if (validDeadline) {
    const daysLeft = diffCalendarDays(todayIst, validDeadline);
    if (daysLeft < 0) {
      return {
        programmeStatus,
        cycleStatus: 'cycle_closed',
        deadlineConfidence: opportunity.isRecurring
          ? 'cycle_closed_awaiting_next'
          : deadlineConfidence,
        activeWindowStart: validOpen,
        activeWindowEnd: validDeadline,
        daysRemaining: daysLeft,
        isRecurringWindowEstimate: false,
        summaryLabel: `Cycle closed (${validDeadline})`,
      };
    }

    return {
      programmeStatus,
      cycleStatus: daysLeft <= CLOSING_SOON_THRESHOLD_DAYS ? 'closing_soon' : 'open',
      deadlineConfidence:
        deadlineConfidence === 'unknown' ? 'verified_fixed_date' : deadlineConfidence,
      activeWindowStart: validOpen,
      activeWindowEnd: validDeadline,
      daysRemaining: daysLeft,
      isRecurringWindowEstimate: false,
      summaryLabel:
        daysLeft <= CLOSING_SOON_THRESHOLD_DAYS
          ? `Closing soon (${daysLeft}d left)`
          : `Open until ${validDeadline}`,
    };
  }

  return {
    programmeStatus,
    cycleStatus: 'unknown',
    deadlineConfidence: 'unknown',
    activeWindowStart: validOpen,
    activeWindowEnd: null,
    daysRemaining: null,
    isRecurringWindowEstimate: false,
    summaryLabel: 'Cycle dates unconfirmed',
  };
}
