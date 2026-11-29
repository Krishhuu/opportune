import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { OPPORTUNITIES_CATALOGUE } from '../src/data/opportunities.ts';
import { DEMO_PROFILE } from '../src/data/demoProfile.ts';
import { evaluateOpportunityForProfile } from '../src/lib/matching/matchingEngine.ts';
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
