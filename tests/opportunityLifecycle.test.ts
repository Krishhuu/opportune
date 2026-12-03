import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { OPPORTUNITIES_CATALOGUE } from '../src/data/opportunities.ts';
import { DEMO_PROFILE } from '../src/data/demoProfile.ts';
import { evaluateOpportunityForProfile } from '../src/lib/matching/matchingEngine.ts';
import {
  computeOpportunityLifecycle,
  getTodayIstIso,
} from '../src/lib/lifecycle/opportunityLifecycle.ts';
import {
  computeOpportunityCompleteness,
  computeVerificationFreshness,
  evaluateOpportunityDataQuality,
} from '../src/lib/lifecycle/opportunityQuality.ts';

describe('Phase 2F.3.2 — Opportunity Lifecycle Engine & Data Quality', () => {
  it('computes monthly_window (1st–10th) across day 1, day 10, day 11, and year rollover', () => {
    const monthlyNiti = {
      ...OPPORTUNITIES_CATALOGUE.find((o) => o.id === 'niti-aayog-internship')!,
      isRecurring: true,
      recurrencePattern: 'monthly_window' as const,
      recurrenceConfig: { openDay: 1, closeDay: 10 },
      deadlineConfidence: 'recurring_window' as const,
    };

    const day1 = computeOpportunityLifecycle(monthlyNiti, '2026-12-01');
    assert.equal(day1.cycleStatus, 'closing_soon');
    assert.equal(day1.activeWindowStart, '2026-12-01');
    assert.equal(day1.activeWindowEnd, '2026-12-10');
    assert.equal(day1.daysRemaining, 9);
    assert.equal(day1.isRecurringWindowEstimate, true);

    const day10 = computeOpportunityLifecycle(monthlyNiti, '2026-12-10');
    assert.equal(day10.cycleStatus, 'closing_soon');
    assert.equal(day10.daysRemaining, 0);

    const day11 = computeOpportunityLifecycle(monthlyNiti, '2026-12-11');
    assert.equal(day11.cycleStatus, 'upcoming');
    assert.equal(day11.activeWindowStart, '2027-01-01');
    assert.equal(day11.activeWindowEnd, '2027-01-10');
    assert.equal(day11.isRecurringWindowEstimate, true);

    const dec31 = computeOpportunityLifecycle(monthlyNiti, '2026-12-31');
    assert.equal(dec31.cycleStatus, 'upcoming');
    assert.equal(dec31.activeWindowStart, '2027-01-01');
    assert.equal(dec31.daysRemaining, 1);
  });

  it('keeps closed IASc SRFP cycle closed without archiving programme or inventing future dates', () => {
    const srfp2027 = {
      ...OPPORTUNITIES_CATALOGUE.find((o) => o.id === 'iasc-insa-nasi-srfp-2027')!,
      isRecurring: true,
      recurrencePattern: 'annual' as const,
    };

    const afterClose = computeOpportunityLifecycle(srfp2027, '2026-12-03');
    assert.equal(afterClose.programmeStatus, 'active');
    assert.equal(afterClose.cycleStatus, 'cycle_closed');
    assert.equal(afterClose.deadlineConfidence, 'cycle_closed_awaiting_next');
    assert.equal(afterClose.activeWindowEnd, '2026-11-30');
  });

  it('handles upcoming, open, closing_soon, rolling, unknown, and annual-unconfirmed states', () => {
    const base = {
      ...OPPORTUNITIES_CATALOGUE[0],
      deadlineConfidence: undefined,
    };

    const upcoming = computeOpportunityLifecycle(
      { ...base, cycleOpenDate: '2027-01-15', deadline: '2027-02-28' },
      '2027-01-01',
    );
    assert.equal(upcoming.cycleStatus, 'upcoming');
    assert.equal(upcoming.daysRemaining, 14);

    const open = computeOpportunityLifecycle(
      { ...base, cycleOpenDate: '2027-01-15', deadline: '2027-02-28' },
      '2027-01-20',
    );
    assert.equal(open.cycleStatus, 'open');
    assert.equal(open.daysRemaining, 39);

    const closingSoon = computeOpportunityLifecycle(
      { ...base, deadline: '2027-02-28' },
      '2027-02-20',
    );
    assert.equal(closingSoon.cycleStatus, 'closing_soon');
    assert.equal(closingSoon.daysRemaining, 8);

    const rolling = computeOpportunityLifecycle(
      { ...base, deadline: null, recurrencePattern: 'rolling' },
      '2026-12-03',
    );
    assert.equal(rolling.cycleStatus, 'rolling');
    assert.equal(rolling.deadlineConfidence, 'rolling');

    const unknown = computeOpportunityLifecycle(
      { ...base, deadline: null, recurrencePattern: 'none' },
      '2026-12-03',
    );
    assert.equal(unknown.cycleStatus, 'unknown');
    assert.equal(unknown.deadlineConfidence, 'unknown');

    const annualNoDates = computeOpportunityLifecycle(
      { ...base, deadline: null, isRecurring: true, recurrencePattern: 'annual' },
      '2026-12-03',
    );
    assert.equal(annualNoDates.cycleStatus, 'unknown');
    assert.equal(annualNoDates.activeWindowStart, null);
    assert.equal(annualNoDates.activeWindowEnd, null);
  });

  it('respects Asia/Kolkata midnight boundaries and safely handles invalid recurrence metadata', () => {
    // 18:29:59 UTC is 23:59:59 IST on Dec 10; 18:30:01 UTC is 00:00:01 IST on Dec 11
    assert.equal(getTodayIstIso(new Date('2026-12-10T18:29:59Z')), '2026-12-10');
    assert.equal(getTodayIstIso(new Date('2026-12-10T18:30:01Z')), '2026-12-11');

    const monthlyBase = {
      ...OPPORTUNITIES_CATALOGUE[0],
      deadlineConfidence: undefined,
      recurrencePattern: 'monthly_window' as const,
    };

    assert.equal(
      computeOpportunityLifecycle({ ...monthlyBase, recurrenceConfig: undefined }, '2026-12-03').cycleStatus,
      'unknown',
    );
    assert.equal(
      computeOpportunityLifecycle({ ...monthlyBase, recurrenceConfig: { openDay: 15, closeDay: 5 } }, '2026-12-03').cycleStatus,
      'unknown',
    );
    assert.equal(
      computeOpportunityLifecycle({ ...monthlyBase, recurrenceConfig: { openDay: 0, closeDay: 35 } }, '2026-12-03').cycleStatus,
      'unknown',
    );
  });

  it('computes independent data completeness, freshness thresholds, and preserves relevance separation', () => {
    const srfp = OPPORTUNITIES_CATALOGUE.find((o) => o.id === 'iasc-insa-nasi-srfp-2027')!;
    const demo = OPPORTUNITIES_CATALOGUE.find((o) => o.id === 'demo-sch-meritbridge')!;

    const srfpQuality = evaluateOpportunityDataQuality(srfp, '2026-12-03');
    assert.equal(srfpQuality.completeness.percent, 100);
    assert.equal(srfpQuality.sourceConfidence.status, 'official_source_checked');
    assert.equal(srfpQuality.freshness.status, 'fresh');
    assert.equal(srfpQuality.freshness.daysSinceCheck, 4);

    // Demo records exclude officialUrl as N/A
    const demoComp = computeOpportunityCompleteness(demo);
    assert.equal(demoComp.missingFields.includes('officialUrl'), false);
    assert.equal(demoComp.percent, 100);

    // Freshness thresholds: 0–30 fresh, 31–90 aging, >90 or null stale
    assert.equal(computeVerificationFreshness('2026-11-03', '2026-12-03').status, 'fresh');
    assert.equal(computeVerificationFreshness('2026-11-02', '2026-12-03').status, 'aging');
    assert.equal(computeVerificationFreshness('2026-09-04', '2026-12-03').status, 'aging');
    assert.equal(computeVerificationFreshness('2026-09-03', '2026-12-03').status, 'stale');
    assert.equal(computeVerificationFreshness(null, '2026-12-03').status, 'stale');

    // Backward compatibility across all 17 legacy records & independent relevance score
    for (const opp of OPPORTUNITIES_CATALOGUE) {
      const lc = computeOpportunityLifecycle(opp, '2026-12-03');
      assert.ok(lc.cycleStatus);
      const q = evaluateOpportunityDataQuality(opp, '2026-12-03');
      assert.ok(q.completeness.percent >= 0 && q.completeness.percent <= 100);
    }

    const relevance = evaluateOpportunityForProfile(srfp, DEMO_PROFILE, '2026-11-29');
    assert.ok(relevance.indicativeRelevanceScore >= 0 && relevance.indicativeRelevanceScore <= 100);
  });
});
