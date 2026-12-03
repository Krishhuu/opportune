import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { OPPORTUNITIES_CATALOGUE } from '../src/data/opportunities.ts';
import { DEMO_PROFILE } from '../src/data/demoProfile.ts';
import { evaluateOpportunityForProfile } from '../src/lib/matching/matchingEngine.ts';
import { matchesDiscoverStatusFilter } from '../src/lib/matching/discoverFilters.ts';
import { getDeadlineStatus } from '../src/lib/formatters.ts';
import {
  sanitizeAndValidateProfile,
  computeProfileCompletion,
} from '../src/lib/validation/profileValidation.ts';
import { isSafeExternalUrl } from '../src/lib/security/url.ts';

describe('Explainable Matching Engine', () => {
  it('marks missing academic marks as unknown rather than failure', () => {
    const srfp = OPPORTUNITIES_CATALOGUE.find(
      (o) => o.id === 'iasc-insa-nasi-srfp-2027'
    )!;
    const missingScoreProfile = {
      ...DEMO_PROFILE,
      academicScoreType: 'none' as const,
      academicScoreValue: null,
    };

    const result = evaluateOpportunityForProfile(
      srfp,
      missingScoreProfile,
      '2026-11-29'
    );
    const marksRow = result.allCriteria.find(
      (c) => c.field === 'academicPercentage'
    )!;

    assert.equal(marksRow.status, 'unknown');
    assert.equal(result.unmatchedCriteria.length, 0);
    assert.equal(result.eligibilityStatus, 'needs_confirmation');
  });

  it('marks percentage below threshold as not_matched', () => {
    const srfp = OPPORTUNITIES_CATALOGUE.find(
      (o) => o.id === 'iasc-insa-nasi-srfp-2027'
    )!;
    const lowScoreProfile = {
      ...DEMO_PROFILE,
      academicScoreType: 'percentage' as const,
      academicScoreValue: 58,
    };

    const result = evaluateOpportunityForProfile(
      srfp,
      lowScoreProfile,
      '2026-11-29'
    );
    const marksRow = result.allCriteria.find(
      (c) => c.field === 'academicPercentage'
    )!;

    assert.equal(marksRow.status, 'not_matched');
    assert.equal(result.eligibilityStatus, 'not_aligned');
  });

  it('marks CGPA as unknown due to institution conversion differences', () => {
    const srfp = OPPORTUNITIES_CATALOGUE.find(
      (o) => o.id === 'iasc-insa-nasi-srfp-2027'
    )!;
    const cgpaProfile = {
      ...DEMO_PROFILE,
      academicScoreType: 'cgpa_10' as const,
      academicScoreValue: 8.5,
    };

    const result = evaluateOpportunityForProfile(srfp, cgpaProfile, '2026-11-29');
    const marksRow = result.allCriteria.find(
      (c) => c.field === 'academicPercentage'
    )!;
    assert.equal(marksRow.status, 'unknown');
  });

  it('excludes Engineering from INSPIRE-SHE and accepts B.Sc Physics', () => {
    const inspire = OPPORTUNITIES_CATALOGUE.find((o) => o.id === 'dst-inspire-she')!;
    const btechResult = evaluateOpportunityForProfile(
      inspire,
      DEMO_PROFILE,
      '2026-11-29'
    );
    assert.equal(btechResult.eligibilityStatus, 'not_aligned');

    const bscProfile = {
      ...DEMO_PROFILE,
      classOrCourse: 'B.Sc',
      specialization: 'Physics',
      fieldOfStudy: 'Physics',
    };
    const bscResult = evaluateOpportunityForProfile(
      inspire,
      bscProfile,
      '2026-11-29'
    );
    assert.equal(bscResult.unmatchedCriteria.length, 0);
  });

  it('flags expired opportunities properly', () => {
    const expiredOpp = OPPORTUNITIES_CATALOGUE.find(
      (o) => o.id === 'iasc-srfp-2026-closed'
    )!;
    const result = evaluateOpportunityForProfile(
      expiredOpp,
      DEMO_PROFILE,
      '2026-11-29'
    );
    assert.equal(result.isExpired, true);
    assert.equal(result.eligibilityStatus, 'expired');
  });

  it('matches academic stream synonyms (CSE, ECE, B.Com, MBBS, CA) accurately', () => {
    const baseOpp = {
      ...OPPORTUNITIES_CATALOGUE[0],
      id: 'synonym-test-opp',
      educationStages: ['Undergraduate' as const],
      skills: ['JavaScript', 'Data Structures & Algorithms'],
      interestTags: [],
      eligibilityCriteria: [
        {
          id: 'syn-stream',
          label: 'Stream check',
          field: 'streamOrCourse',
          operator: 'includes_any',
          expectedValue: 'Computer Science, Electronics & Communication, Commerce, Medicine, Chartered Accountancy',
          allowedStreamKeywords: [
            'computer science',
            'electronics & communication',
            'commerce',
            'medicine',
            'chartered accountancy',
          ],
          sourceReference: 'Test',
          required: true,
        },
      ],
    };

    for (const [course, spec] of [
      ['B.Tech', 'CSE'],
      ['B.E', 'ECE'],
      ['B.Com', 'Accounting'],
      ['MBBS', 'Clinical'],
      ['CA', 'Audit'],
    ]) {
      const res = evaluateOpportunityForProfile(
        baseOpp,
        {
          ...DEMO_PROFILE,
          classOrCourse: course,
          specialization: spec,
          fieldOfStudy: spec,
          skills: ['JS', 'DSA'],
        },
        '2026-11-29',
      );
      assert.equal(
        res.allCriteria[0].status,
        'matched',
        `Expected ${course} / ${spec} to match stream synonym`,
      );
      assert.deepEqual(res.matchedSkills, ['JavaScript', 'Data Structures & Algorithms']);
    }
  });

  it('uses inferred domain & yearOfStudy as relevance hints without altering eligibility and stays deterministic', () => {
    const srfp = OPPORTUNITIES_CATALOGUE.find(
      (o) => o.id === 'iasc-insa-nasi-srfp-2027',
    )!;
    const medOpp = {
      ...srfp,
      id: 'med-relevance-opp',
      category: 'Research' as const,
      summary: 'Clinical medicine and public health research attachment.',
      interestTags: ['Medicine', 'Public Health'],
      eligibilityCriteria: [
        {
          id: 'med-edu',
          label: 'UG 2nd year',
          field: 'educationStage',
          operator: 'in',
          expectedValue: 'Undergraduate (2nd yr)',
          sourceReference: 'Test',
          required: true,
        },
      ],
    };

    const mbbs2nd = {
      ...DEMO_PROFILE,
      classOrCourse: 'MBBS',
      specialization: 'Medicine & Surgery',
      fieldOfStudy: 'Medicine & Surgery',
      yearOfStudy: '2nd Year',
      interests: [],
      goals: [],
      skills: [],
      preferredCategories: [],
    };
    const commerce1st = {
      ...mbbs2nd,
      classOrCourse: 'B.Com',
      specialization: 'Finance & Accounting',
      fieldOfStudy: 'Finance & Accounting',
      yearOfStudy: '1st Year',
    };

    const medEval1 = evaluateOpportunityForProfile(medOpp, mbbs2nd, '2026-11-29');
    const medEval2 = evaluateOpportunityForProfile(medOpp, mbbs2nd, '2026-11-29');
    const comEval = evaluateOpportunityForProfile(medOpp, commerce1st, '2026-11-29');

    // Eligibility remains identical (based on educationStage, not inferred domain/year)
    assert.equal(medEval1.eligibilityStatus, comEval.eligibilityStatus);
    // Relevance reflects inferred domain + yearOfStudy hint deterministically
    assert.equal(medEval1.indicativeRelevanceScore, medEval2.indicativeRelevanceScore);
    assert.ok(medEval1.indicativeRelevanceScore > comEval.indicativeRelevanceScore);

    // Custom specialization & incomplete opportunity metadata degrade gracefully
    const incompleteOpp = {
      ...medOpp,
      skills: [],
      interestTags: [],
      eligibilityCriteria: [],
    };
    const customEval = evaluateOpportunityForProfile(
      incompleteOpp,
      { ...mbbs2nd, specialization: 'Maritime Law', fieldOfStudy: 'Maritime Law' },
      '2026-11-29',
    );
    assert.equal(customEval.eligibilityStatus, 'needs_confirmation');
    assert.ok(customEval.indicativeRelevanceScore >= 0 && customEval.indicativeRelevanceScore <= 100);
  });
});

describe('Profile Validation & Security Helpers', () => {
  it('validates email, graduationYear, and score ranges', () => {
    const bad = sanitizeAndValidateProfile({
      email: 'not-an-email',
      graduationYear: '27',
      academicScoreType: 'percentage',
      academicScoreValue: 120,
    });
    assert.equal(bad.valid, false);
    assert.ok(bad.errors.email);
    assert.ok(bad.errors.graduationYear);
    assert.ok(bad.errors.academicScoreValue);

    const good = sanitizeAndValidateProfile(DEMO_PROFILE);
    assert.equal(good.valid, true);
    assert.equal(computeProfileCompletion(good.sanitized).percent > 75, true);
  });

  it('allows only https URLs and rejects unsafe schemes', () => {
    assert.equal(isSafeExternalUrl('https://scholarships.gov.in'), true);
    assert.equal(isSafeExternalUrl('http://scholarships.gov.in'), false);
    assert.equal(isSafeExternalUrl('javascript:alert(1)'), false);
    assert.equal(isSafeExternalUrl('data:text/html,hi'), false);
    assert.equal(isSafeExternalUrl(null), false);
  });
});

describe('Phase 2F.3.4B — Lifecycle-Aware Matching, Expiry & Discover Filtering', () => {
  it('keeps monthly recurring opportunities non-expired on 1st, 10th, and 11th and discoverable for next month', () => {
    const niti = OPPORTUNITIES_CATALOGUE.find((o) => o.id === 'niti-aayog-internship')!;

    const on1st = evaluateOpportunityForProfile(niti, DEMO_PROFILE, '2026-12-01');
    assert.equal(on1st.isExpired, false);
    assert.equal(on1st.lifecycle.cycleStatus, 'closing_soon');
    assert.equal(on1st.lifecycle.activeWindowEnd, '2026-12-10');
    assert.equal(matchesDiscoverStatusFilter(on1st, 'active'), true);
    assert.equal(matchesDiscoverStatusFilter(on1st, 'closing_soon'), true);

    const on10th = evaluateOpportunityForProfile(niti, DEMO_PROFILE, '2026-12-10');
    assert.equal(on10th.isExpired, false);
    assert.equal(on10th.lifecycle.cycleStatus, 'closing_soon');
    assert.equal(on10th.lifecycle.daysRemaining, 0);

    const on11th = evaluateOpportunityForProfile(niti, DEMO_PROFILE, '2026-12-11');
    assert.equal(on11th.isExpired, false);
    assert.equal(on11th.lifecycle.cycleStatus, 'upcoming');
    assert.equal(on11th.lifecycle.activeWindowStart, '2027-01-01');
    assert.equal(on11th.lifecycle.activeWindowEnd, '2027-01-10');
    assert.equal(matchesDiscoverStatusFilter(on11th, 'active'), true);
    assert.equal(matchesDiscoverStatusFilter(on11th, 'upcoming'), true);
  });

  it('distinguishes annual cycle-closed opportunities from permanently expired opportunities', () => {
    const annualClosed = OPPORTUNITIES_CATALOGUE.find(
      (o) => o.id === 'iasc-insa-nasi-srfp-2027',
    )!;
    const permExpired = OPPORTUNITIES_CATALOGUE.find(
      (o) => o.id === 'iasc-srfp-2026-closed',
    )!;

    const annualEval = evaluateOpportunityForProfile(annualClosed, DEMO_PROFILE, '2026-12-03');
    assert.equal(annualEval.lifecycle.cycleStatus, 'cycle_closed');
    assert.equal(annualEval.isExpired, false);
    assert.notEqual(annualEval.eligibilityStatus, 'expired');
    assert.equal(matchesDiscoverStatusFilter(annualEval, 'active'), false);
    assert.equal(matchesDiscoverStatusFilter(annualEval, 'cycle_closed'), true);
    assert.equal(matchesDiscoverStatusFilter(annualEval, 'expired'), false);
    assert.equal(matchesDiscoverStatusFilter(annualEval, 'all'), true);

    const expiredEval = evaluateOpportunityForProfile(permExpired, DEMO_PROFILE, '2026-12-03');
    assert.equal(expiredEval.lifecycle.cycleStatus, 'cycle_closed');
    assert.equal(expiredEval.isExpired, true);
    assert.equal(expiredEval.eligibilityStatus, 'expired');
    assert.equal(matchesDiscoverStatusFilter(expiredEval, 'cycle_closed'), true);
    assert.equal(matchesDiscoverStatusFilter(expiredEval, 'expired'), true);
  });

  it('handles rolling, unknown, invalid recurrence, and legacy records conservatively', () => {
    const base = {
      ...OPPORTUNITIES_CATALOGUE[0],
      deadlineConfidence: undefined,
      isRecurring: undefined,
      recurrencePattern: undefined,
      recurrenceConfig: undefined,
    };

    const rollingEval = evaluateOpportunityForProfile(
      { ...base, deadline: null, recurrencePattern: 'rolling' },
      DEMO_PROFILE,
      '2026-12-03',
    );
    assert.equal(rollingEval.isExpired, false);
    assert.equal(rollingEval.lifecycle.cycleStatus, 'rolling');
    assert.equal(matchesDiscoverStatusFilter(rollingEval, 'active'), true);
    assert.equal(matchesDiscoverStatusFilter(rollingEval, 'rolling'), true);

    const unknownEval = evaluateOpportunityForProfile(
      { ...base, deadline: null, recurrencePattern: 'none' },
      DEMO_PROFILE,
      '2026-12-03',
    );
    assert.equal(unknownEval.isExpired, false);
    assert.equal(unknownEval.lifecycle.cycleStatus, 'unknown');
    assert.equal(matchesDiscoverStatusFilter(unknownEval, 'active'), true);

    const invalidRecurrenceEval = evaluateOpportunityForProfile(
      {
        ...base,
        deadline: null,
        recurrencePattern: 'monthly_window',
        recurrenceConfig: { openDay: 25, closeDay: 5 },
      },
      DEMO_PROFILE,
      '2026-12-03',
    );
    assert.equal(invalidRecurrenceEval.isExpired, false);
    assert.equal(invalidRecurrenceEval.lifecycle.cycleStatus, 'unknown');

    const legacyOpenEval = evaluateOpportunityForProfile(
      { ...base, deadline: '2027-03-15' },
      DEMO_PROFILE,
      '2026-12-03',
    );
    assert.equal(legacyOpenEval.isExpired, false);
    assert.equal(legacyOpenEval.lifecycle.cycleStatus, 'open');

    const legacyClosedEval = evaluateOpportunityForProfile(
      { ...base, deadline: '2026-11-01' },
      DEMO_PROFILE,
      '2026-12-03',
    );
    assert.equal(legacyClosedEval.isExpired, true);
    assert.equal(legacyClosedEval.eligibilityStatus, 'expired');
  });

  it('respects Asia/Kolkata midnight boundaries in matching and deadline formatting', () => {
    const fixedOpp = {
      ...OPPORTUNITIES_CATALOGUE[0],
      deadlineConfidence: undefined,
      isRecurring: false,
      recurrencePattern: 'none' as const,
      deadline: '2026-12-10',
    };

    // 2026-12-10T18:29:59Z -> 2026-12-10 23:59:59 IST (still open / closing today)
    const beforeIstMidnight = evaluateOpportunityForProfile(
      fixedOpp,
      DEMO_PROFILE,
      new Date('2026-12-10T18:29:59Z'),
    );
    assert.equal(beforeIstMidnight.isExpired, false);
    assert.equal(beforeIstMidnight.lifecycle.daysRemaining, 0);
    assert.equal(
      getDeadlineStatus('2026-12-10', 'official_source_checked', new Date('2026-12-10T18:29:59Z')).tone,
      'warning',
    );

    // 2026-12-10T18:30:01Z -> 2026-12-11 00:00:01 IST (past deadline)
    const afterIstMidnight = evaluateOpportunityForProfile(
      fixedOpp,
      DEMO_PROFILE,
      new Date('2026-12-10T18:30:01Z'),
    );
    assert.equal(afterIstMidnight.isExpired, true);
    assert.equal(afterIstMidnight.lifecycle.daysRemaining, -1);
    assert.equal(
      getDeadlineStatus('2026-12-10', 'official_source_checked', new Date('2026-12-10T18:30:01Z')).tone,
      'danger',
    );
  });
});
