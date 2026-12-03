import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { OPPORTUNITIES_CATALOGUE } from '../src/data/opportunities.ts';
import { computeOpportunityLifecycle } from '../src/lib/lifecycle/opportunityLifecycle.ts';
import { evaluateOpportunityDataQuality } from '../src/lib/lifecycle/opportunityQuality.ts';
import {
  getLifecycleDeadlinePresentation,
  getLifecycleStateBadgeMeta,
} from '../src/lib/lifecycle/lifecyclePresentation.ts';

describe('Phase 2F.3.4C — Lifecycle Presentation & Data Quality Indicators', () => {
  const cleanBase = {
    ...OPPORTUNITIES_CATALOGUE[0],
    deadlineConfidence: undefined,
    isRecurring: false,
    recurrencePattern: 'none' as const,
    recurrenceConfig: {},
    cycleOpenDate: null,
    cycleLabel: '',
  };

  it('presents active fixed-deadline and closing-soon opportunities accurately', () => {
    const activeOpp = { ...cleanBase, deadline: '2027-03-15' };
    const activeLifecycle = computeOpportunityLifecycle(activeOpp, '2026-12-03');
    const activeState = getLifecycleStateBadgeMeta(activeLifecycle, false);
    const activeDeadline = getLifecycleDeadlinePresentation(activeOpp, activeLifecycle, '2026-12-03');

    assert.equal(activeState.label, 'Active');
    assert.equal(activeState.tone, 'success');
    assert.match(activeDeadline.label, /^Applications open · /);
    assert.equal(activeDeadline.isEstimated, false);

    const closingOpp = { ...cleanBase, deadline: '2026-12-10' };
    const closingLifecycle = computeOpportunityLifecycle(closingOpp, '2026-12-03');
    const closingState = getLifecycleStateBadgeMeta(closingLifecycle, false);
    const closingDeadline = getLifecycleDeadlinePresentation(closingOpp, closingLifecycle, '2026-12-03');

    assert.equal(closingState.label, 'Closing Soon');
    assert.equal(closingState.tone, 'warning');
    assert.match(closingDeadline.label, /^Closes soon · /);
    assert.match(closingDeadline.label, /7d left/);
    assert.equal(closingDeadline.isEstimated, false);
  });

  it('distinguishes estimated upcoming monthly windows from confirmed upcoming dates', () => {
    const niti = OPPORTUNITIES_CATALOGUE.find((o) => o.id === 'niti-aayog-internship')!;
    const estimatedLifecycle = computeOpportunityLifecycle(niti, '2026-12-11');
    const estimatedState = getLifecycleStateBadgeMeta(estimatedLifecycle, false);
    const estimatedDeadline = getLifecycleDeadlinePresentation(niti, estimatedLifecycle, '2026-12-11');

    assert.equal(estimatedState.label, 'Upcoming');
    assert.match(estimatedDeadline.label, /^Opens next cycle · /);
    assert.match(estimatedDeadline.label, /\(est\.\)$/);
    assert.equal(estimatedDeadline.isEstimated, true);

    const confirmedOpp = {
      ...cleanBase,
      cycleOpenDate: '2027-01-15',
      deadline: '2027-02-28',
    };
    const confirmedLifecycle = computeOpportunityLifecycle(confirmedOpp, '2027-01-01');
    const confirmedDeadline = getLifecycleDeadlinePresentation(
      confirmedOpp,
      confirmedLifecycle,
      '2027-01-01',
    );

    assert.match(confirmedDeadline.label, /^Opens /);
    assert.equal(confirmedDeadline.label.includes('est.'), false);
    assert.equal(confirmedDeadline.isEstimated, false);
  });

  it('presents rolling, annual cycle-closed, and permanently expired listings cleanly', () => {
    const rollingOpp = { ...cleanBase, deadline: null, recurrencePattern: 'rolling' as const };
    const rollingLifecycle = computeOpportunityLifecycle(rollingOpp, '2026-12-03');
    assert.equal(getLifecycleStateBadgeMeta(rollingLifecycle, false).label, 'Rolling');
    assert.equal(
      getLifecycleDeadlinePresentation(rollingOpp, rollingLifecycle, '2026-12-03').label,
      'Rolling applications',
    );

    const srfp2027 = OPPORTUNITIES_CATALOGUE.find((o) => o.id === 'iasc-insa-nasi-srfp-2027')!;
    const annualClosedLifecycle = computeOpportunityLifecycle(srfp2027, '2026-12-03');
    const annualClosedState = getLifecycleStateBadgeMeta(annualClosedLifecycle, false);
    const annualClosedDeadline = getLifecycleDeadlinePresentation(
      srfp2027,
      annualClosedLifecycle,
      '2026-12-03',
    );

    assert.equal(annualClosedState.label, 'Cycle Closed');
    assert.equal(annualClosedState.tone, 'danger');
    assert.match(annualClosedDeadline.label, /^Current cycle closed/);

    const expired2026 = OPPORTUNITIES_CATALOGUE.find((o) => o.id === 'iasc-srfp-2026-closed')!;
    const expiredLifecycle = computeOpportunityLifecycle(expired2026, '2026-12-03');
    const expiredState = getLifecycleStateBadgeMeta(expiredLifecycle, true);
    const expiredDeadline = getLifecycleDeadlinePresentation(
      expired2026,
      expiredLifecycle,
      '2026-12-03',
    );

    assert.equal(expiredState.label, 'Cycle Closed');
    assert.match(expiredDeadline.label, /^Current cycle closed/);
  });

  it('handles legacy records and unknown source/deadline confidence without inventing dates', () => {
    const legacyOpp = {
      ...cleanBase,
      deadline: null,
      isRecurring: undefined,
      recurrencePattern: undefined,
      recurrenceConfig: undefined,
      deadlineConfidence: undefined,
      verificationStatus: 'official_source_unverified' as const,
      lastCheckedAt: null,
    };

    const lifecycle = computeOpportunityLifecycle(legacyOpp, '2026-12-03');
    const state = getLifecycleStateBadgeMeta(lifecycle, false);
    const deadlinePres = getLifecycleDeadlinePresentation(legacyOpp, lifecycle, '2026-12-03');
    const quality = evaluateOpportunityDataQuality(legacyOpp, '2026-12-03');

    assert.equal(state.label, 'Dates Unconfirmed');
    assert.equal(deadlinePres.label, 'Deadline unverified');
    assert.equal(quality.sourceConfidence.status, 'official_source_unverified');
    assert.equal(quality.deadlineConfidence.status, 'unknown');
    assert.equal(quality.freshness.label, 'Never verified');

    const secondaryQuality = evaluateOpportunityDataQuality(
      { ...legacyOpp, verificationStatus: 'secondary_source_only' },
      '2026-12-03',
    );
    assert.equal(secondaryQuality.sourceConfidence.status, 'secondary_source_only');
  });
});
