import type { Opportunity } from '../../types/opportunity.ts';
import { inspectOpportunityCompleteness } from '../validation/opportunityValidation.ts';
import {
  computeOpportunityLifecycle,
  getTodayIstIso,
  isValidIsoCalendarDate,
} from './opportunityLifecycle.ts';
import {
  evaluateOpportunityDataQuality,
  type FreshnessStatus,
} from './opportunityQuality.ts';

export interface AdminOpportunityReviewStatus {
  freshnessStatus: FreshnessStatus;
  daysSinceCheck: number | null;
  neverVerified: boolean;
  isPastFixedDeadline: boolean;
  isIncompleteLifecycle: boolean;
  needsReview: boolean;
  reasons: string[];
}

export interface AdminReviewSummary {
  freshCount: number;
  agingCount: number;
  staleCount: number;
  neverVerifiedCount: number;
  pastFixedDeadlineCount: number;
  unknownLifecycleCount: number;
  needsReviewCount: number;
}

export function evaluateAdminReviewStatus(
  opp: Opportunity,
  referenceDate: Date | string = getTodayIstIso(),
): AdminOpportunityReviewStatus {
  const todayIst = getTodayIstIso(referenceDate);
  const quality = evaluateOpportunityDataQuality(opp, todayIst);
  const lifecycle = computeOpportunityLifecycle(opp, todayIst);
  const completeness = inspectOpportunityCompleteness(opp, todayIst);

  const neverVerified = !isValidIsoCalendarDate(opp.lastCheckedAt);
  const isPastFixedDeadline =
    completeness.isExpiredByDate && opp.verificationStatus !== 'expired';
  const isIncompleteLifecycle =
    lifecycle.cycleStatus === 'unknown' ||
    quality.deadlineConfidence.status === 'unknown';

  const reasons: string[] = [];
  if (neverVerified) {
    reasons.push('Never verified');
  } else if (quality.freshness.status === 'stale') {
    reasons.push(`Stale verification (${quality.freshness.daysSinceCheck}d ago)`);
  } else if (quality.freshness.status === 'aging') {
    reasons.push(`Aging verification (${quality.freshness.daysSinceCheck}d ago)`);
  }

  if (isPastFixedDeadline) {
    reasons.push('Past fixed deadline — update status');
  }
  if (isIncompleteLifecycle) {
    reasons.push('Unknown or unconfirmed lifecycle metadata');
  }
  if (completeness.isIncomplete) {
    reasons.push(`Missing fields (${completeness.missingFields.length})`);
  }
  if (completeness.linkFlags.length > 0) {
    reasons.push(`Link flags (${completeness.linkFlags.length})`);
  }

  return {
    freshnessStatus: quality.freshness.status,
    daysSinceCheck: quality.freshness.daysSinceCheck,
    neverVerified,
    isPastFixedDeadline,
    isIncompleteLifecycle,
    needsReview: reasons.length > 0,
    reasons,
  };
}

export function computeAdminReviewSummary(
  opps: Opportunity[],
  referenceDate: Date | string = getTodayIstIso(),
): AdminReviewSummary {
  const todayIst = getTodayIstIso(referenceDate);
  let freshCount = 0;
  let agingCount = 0;
  let staleCount = 0;
  let neverVerifiedCount = 0;
  let pastFixedDeadlineCount = 0;
  let unknownLifecycleCount = 0;
  let needsReviewCount = 0;

  for (const opp of opps) {
    if (opp.isArchived) continue;
    const review = evaluateAdminReviewStatus(opp, todayIst);
    if (review.neverVerified) {
      neverVerifiedCount++;
    } else if (review.freshnessStatus === 'fresh') {
      freshCount++;
    } else if (review.freshnessStatus === 'aging') {
      agingCount++;
    } else {
      staleCount++;
    }

    if (review.isPastFixedDeadline) pastFixedDeadlineCount++;
    if (review.isIncompleteLifecycle) unknownLifecycleCount++;
    if (review.needsReview) needsReviewCount++;
  }

  return {
    freshCount,
    agingCount,
    staleCount,
    neverVerifiedCount,
    pastFixedDeadlineCount,
    unknownLifecycleCount,
    needsReviewCount,
  };
}
