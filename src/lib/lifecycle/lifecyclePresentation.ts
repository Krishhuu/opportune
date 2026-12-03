import { formatDisplayDate } from '../formatters.ts';
import type { Opportunity } from '../../types/opportunity.ts';
import {
  computeOpportunityLifecycle,
  type OpportunityLifecycleResult,
} from './opportunityLifecycle.ts';

export type LifecycleTone = 'neutral' | 'success' | 'warning' | 'danger';

export interface LifecycleStateBadgeMeta {
  key: 'active' | 'upcoming' | 'closing_soon' | 'rolling' | 'cycle_closed' | 'unknown';
  label: string;
  tone: LifecycleTone;
  description: string;
}

export interface LifecycleDeadlinePresentation {
  label: string;
  tone: LifecycleTone;
  title: string;
  isEstimated: boolean;
}

export function getLifecycleStateBadgeMeta(
  lifecycle: OpportunityLifecycleResult,
  isExpired = false,
): LifecycleStateBadgeMeta {
  if (isExpired || lifecycle.cycleStatus === 'cycle_closed') {
    return {
      key: 'cycle_closed',
      label: 'Cycle Closed',
      tone: 'danger',
      description: isExpired
        ? 'This historical cycle has expired.'
        : 'Current cycle closed; awaiting next official cycle announcement.',
    };
  }

  switch (lifecycle.cycleStatus) {
    case 'open':
      return {
        key: 'active',
        label: 'Active',
        tone: 'success',
        description: lifecycle.isRecurringWindowEstimate
          ? 'Estimated recurring application window is currently open.'
          : 'Applications are currently open.',
      };
    case 'upcoming':
      return {
        key: 'upcoming',
        label: 'Upcoming',
        tone: 'neutral',
        description: lifecycle.isRecurringWindowEstimate
          ? 'Estimated next recurring window has not opened yet.'
          : 'Upcoming cycle with confirmed opening date.',
      };
    case 'closing_soon':
      return {
        key: 'closing_soon',
        label: 'Closing Soon',
        tone: 'warning',
        description: lifecycle.isRecurringWindowEstimate
          ? 'Estimated recurring window closes within 14 days.'
          : 'Confirmed deadline is within 14 days.',
      };
    case 'rolling':
      return {
        key: 'rolling',
        label: 'Rolling',
        tone: 'success',
        description: 'Applications are accepted on a rolling basis.',
      };
    case 'unknown':
    default:
      return {
        key: 'unknown',
        label: 'Dates Unconfirmed',
        tone: 'neutral',
        description: 'Cycle dates have not been confirmed from an official source.',
      };
  }
}

export function getLifecycleDeadlinePresentation(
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
  lifecycleInput?: OpportunityLifecycleResult,
  referenceDate: Date | string = new Date(),
): LifecycleDeadlinePresentation {
  const lifecycle =
    lifecycleInput ?? computeOpportunityLifecycle(opportunity, referenceDate);

  if (
    opportunity.verificationStatus === 'expired' ||
    lifecycle.cycleStatus === 'cycle_closed'
  ) {
    return {
      label: lifecycle.activeWindowEnd
        ? `Current cycle closed · ${formatDisplayDate(lifecycle.activeWindowEnd)}`
        : 'Current cycle closed',
      tone: 'danger',
      title:
        opportunity.verificationStatus === 'expired'
          ? 'This listing is marked expired.'
          : 'Current cycle closed; awaiting next official announcement.',
      isEstimated: false,
    };
  }

  if (lifecycle.cycleStatus === 'rolling') {
    return {
      label: 'Rolling applications',
      tone: 'success',
      title: 'Applications accepted on a rolling basis without a fixed cutoff.',
      isEstimated: false,
    };
  }

  if (lifecycle.cycleStatus === 'upcoming') {
    if (lifecycle.activeWindowStart) {
      return {
        label: lifecycle.isRecurringWindowEstimate
          ? `Opens next cycle · ${formatDisplayDate(lifecycle.activeWindowStart)} (est.)`
          : `Opens ${formatDisplayDate(lifecycle.activeWindowStart)}`,
        tone: 'neutral',
        title: lifecycle.isRecurringWindowEstimate
          ? 'Estimated next recurring window — confirm exact dates on official portal.'
          : 'Confirmed opening date for the upcoming cycle.',
        isEstimated: lifecycle.isRecurringWindowEstimate,
      };
    }
    return {
      label: 'Opens next cycle',
      tone: 'neutral',
      title: 'Upcoming cycle; exact opening date pending.',
      isEstimated: lifecycle.isRecurringWindowEstimate,
    };
  }

  if (lifecycle.cycleStatus === 'closing_soon') {
    if (lifecycle.activeWindowEnd) {
      const daysText =
        lifecycle.daysRemaining !== null ? ` (${lifecycle.daysRemaining}d left)` : '';
      return {
        label: lifecycle.isRecurringWindowEstimate
          ? `Closes soon · ${formatDisplayDate(lifecycle.activeWindowEnd)}${daysText} est.`
          : `Closes soon · ${formatDisplayDate(lifecycle.activeWindowEnd)}${daysText}`,
        tone: 'warning',
        title: lifecycle.isRecurringWindowEstimate
          ? 'Estimated recurring window closing date — verify on official portal.'
          : 'Verified deadline approaching within 14 days.',
        isEstimated: lifecycle.isRecurringWindowEstimate,
      };
    }
    return {
      label: 'Closes soon',
      tone: 'warning',
      title: 'Application window closes soon.',
      isEstimated: lifecycle.isRecurringWindowEstimate,
    };
  }

  if (lifecycle.cycleStatus === 'open') {
    if (lifecycle.activeWindowEnd) {
      return {
        label: lifecycle.isRecurringWindowEstimate
          ? `Applications open · ${formatDisplayDate(lifecycle.activeWindowEnd)} (est.)`
          : `Applications open · ${formatDisplayDate(lifecycle.activeWindowEnd)}`,
        tone: 'success',
        title: lifecycle.isRecurringWindowEstimate
          ? 'Estimated recurring window — confirm exact dates on official portal.'
          : 'Verified fixed application deadline.',
        isEstimated: lifecycle.isRecurringWindowEstimate,
      };
    }
    return {
      label: 'Applications open',
      tone: 'success',
      title: 'Applications are currently open.',
      isEstimated: lifecycle.isRecurringWindowEstimate,
    };
  }

  return {
    label: 'Deadline unverified',
    tone: 'neutral',
    title: 'Deadline could not be confirmed from an official source.',
    isEstimated: false,
  };
}
