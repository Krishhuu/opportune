import type {
  DeadlineConfidence,
  Opportunity,
  SourceConfidence,
} from '../../types/opportunity.ts';
import { isSafeExternalUrl } from '../security/url.ts';
import {
  computeOpportunityLifecycle,
  diffCalendarDays,
  getTodayIstIso,
  isValidIsoCalendarDate,
} from './opportunityLifecycle.ts';

export interface CompletenessIndicator {
  percent: number;
  completedCount: number;
  totalCount: number;
  missingFields: string[];
}

export interface SourceConfidenceIndicator {
  status: SourceConfidence;
  label: string;
}

export interface DeadlineConfidenceIndicator {
  status: DeadlineConfidence;
  label: string;
}

export type FreshnessStatus = 'fresh' | 'aging' | 'stale';

export interface VerificationFreshnessIndicator {
  status: FreshnessStatus;
  daysSinceCheck: number | null;
  label: string;
}

export interface OpportunityDataQualityReport {
  completeness: CompletenessIndicator;
  sourceConfidence: SourceConfidenceIndicator;
  deadlineConfidence: DeadlineConfidenceIndicator;
  freshness: VerificationFreshnessIndicator;
}

export function computeOpportunityCompleteness(
  opportunity: Opportunity,
): CompletenessIndicator {
  const checks: Array<{ key: string; ok: boolean; applicable: boolean }> = [
    { key: 'title', ok: Boolean(opportunity.title?.trim()), applicable: true },
    { key: 'organization', ok: Boolean(opportunity.organization?.trim()), applicable: true },
    { key: 'category', ok: Boolean(opportunity.category?.trim()), applicable: true },
    { key: 'summary', ok: (opportunity.summary?.trim().length ?? 0) >= 10, applicable: true },
    { key: 'description', ok: (opportunity.description?.trim().length ?? 0) >= 20, applicable: true },
    { key: 'educationStages', ok: opportunity.educationStages.length > 0, applicable: true },
    { key: 'eligibilityCriteria', ok: opportunity.eligibilityCriteria.length > 0, applicable: true },
    { key: 'sourceName', ok: Boolean(opportunity.sourceName?.trim()) && opportunity.sourceName !== 'Not specified', applicable: true },
    { key: 'locationOrMode', ok: Boolean(opportunity.location?.trim() || opportunity.mode), applicable: true },
    { key: 'benefits', ok: opportunity.benefits.length > 0, applicable: true },
    // Demo records intentionally omit external official URLs
    {
      key: 'officialUrl',
      ok: isSafeExternalUrl(opportunity.officialUrl),
      applicable: !opportunity.isDemo,
    },
  ];

  const applicableChecks = checks.filter((c) => c.applicable);
  const completedCount = applicableChecks.filter((c) => c.ok).length;
  const totalCount = applicableChecks.length;
  const missingFields = applicableChecks.filter((c) => !c.ok).map((c) => c.key);
  const percent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  return {
    percent,
    completedCount,
    totalCount,
    missingFields,
  };
}

export function resolveSourceConfidence(
  opportunity: Pick<Opportunity, 'verificationStatus' | 'isDemo'>,
): SourceConfidenceIndicator {
  if (opportunity.isDemo || opportunity.verificationStatus === 'demo_data') {
    return { status: 'demo_data', label: 'Demo data — not a real opportunity' };
  }
  if (opportunity.verificationStatus === 'official_source_checked') {
    return { status: 'official_source_checked', label: 'Official source checked' };
  }
  if (opportunity.verificationStatus === 'official_source_unverified') {
    return {
      status: 'official_source_unverified',
      label: 'Official source (unverified)',
    };
  }
  if (opportunity.verificationStatus === 'secondary_source_only') {
    return { status: 'secondary_source_only', label: 'Secondary source only' };
  }
  return { status: 'curated_pending', label: 'Curated / pending verification' };
}

export function resolveDeadlineConfidence(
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
): DeadlineConfidenceIndicator {
  const lifecycle = computeOpportunityLifecycle(opportunity, referenceDate);
  const labels: Record<DeadlineConfidence, string> = {
    verified_fixed_date: 'Verified fixed date',
    recurring_window: 'Recurring application window',
    rolling: 'Rolling applications',
    cycle_closed_awaiting_next: 'Cycle closed (awaiting next announcement)',
    unknown: 'Deadline unconfirmed',
  };

  return {
    status: lifecycle.deadlineConfidence,
    label: labels[lifecycle.deadlineConfidence],
  };
}

export function computeVerificationFreshness(
  lastCheckedAt: string | null | undefined,
  referenceDate: Date | string = new Date(),
): VerificationFreshnessIndicator {
  if (!isValidIsoCalendarDate(lastCheckedAt)) {
    return {
      status: 'stale',
      daysSinceCheck: null,
      label: 'Never verified',
    };
  }

  const todayIst = getTodayIstIso(referenceDate);
  const days = Math.max(0, diffCalendarDays(lastCheckedAt, todayIst));

  if (days <= 30) {
    return {
      status: 'fresh',
      daysSinceCheck: days,
      label: `Verified ${days}d ago`,
    };
  }
  if (days <= 90) {
    return {
      status: 'aging',
      daysSinceCheck: days,
      label: `Verified ${days}d ago (aging)`,
    };
  }
  return {
    status: 'stale',
    daysSinceCheck: days,
    label: `Verified ${days}d ago (stale)`,
  };
}

export function evaluateOpportunityDataQuality(
  opportunity: Opportunity,
  referenceDate: Date | string = new Date(),
): OpportunityDataQualityReport {
  return {
    completeness: computeOpportunityCompleteness(opportunity),
    sourceConfidence: resolveSourceConfidence(opportunity),
    deadlineConfidence: resolveDeadlineConfidence(opportunity, referenceDate),
    freshness: computeVerificationFreshness(opportunity.lastCheckedAt, referenceDate),
  };
}
