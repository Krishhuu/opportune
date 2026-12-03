import type { StudentProfile } from '../../types/student';
import type {
  EligibilityCriterion,
  EligibilityMatchState,
  Opportunity,
} from '../../types/opportunity';
import { inferDisciplineDomain } from '../../data/studentOptions.ts';
import {
  computeOpportunityLifecycle,
  getTodayIstIso,
  type OpportunityLifecycleResult,
} from '../lifecycle/opportunityLifecycle.ts';
import {
  evaluateOpportunityDataQuality,
  type OpportunityDataQualityReport,
} from '../lifecycle/opportunityQuality.ts';
import {
  areSkillsEquivalent,
  doesOpportunityAlignWithDomain,
  expandStreamTokens,
  matchesStreamKeyword,
  matchesYearOfStudyHint,
} from './domainSynonyms.ts';

export interface EvaluatedCriterion {
  id: string;
  label: string;
  field: string;
  status: EligibilityMatchState;
  profileValue: string;
  expectedValue: string;
  sourceReference: string;
  explanation: string;
}

export type OverallEligibilityStatus =
  | 'likely_aligned'
  | 'needs_confirmation'
  | 'not_aligned'
  | 'expired';

export interface OpportunityEvaluation {
  opportunityId: string;
  isExpired: boolean;
  lifecycle: OpportunityLifecycleResult;
  dataQuality: OpportunityDataQualityReport;
  eligibilityStatus: OverallEligibilityStatus;
  allCriteria: EvaluatedCriterion[];
  matchedCriteria: EvaluatedCriterion[];
  unmatchedCriteria: EvaluatedCriterion[];
  unknownCriteria: EvaluatedCriterion[];
  indicativeRelevanceScore: number;
  relevanceLabel: string;
  relevanceExplanation: string;
  matchedSkills: string[];
  missingSkills: string[];
  suggestedNextSteps: string[];
}

function isOpportunityExpired(
  opportunity: Opportunity,
  lifecycle: OpportunityLifecycleResult,
): boolean {
  if (opportunity.verificationStatus === 'expired') return true;
  if (lifecycle.cycleStatus === 'cycle_closed') {
    // Annual/recurring programmes with a closed cycle remain distinct from permanently expired listings.
    return !opportunity.isRecurring;
  }
  return false;
}

function evaluateCriterion(
  criterion: EligibilityCriterion,
  profile: StudentProfile,
  opportunity: Opportunity,
  isExpired: boolean,
  referenceIst: string,
): EvaluatedCriterion {
  // 1. Deadline / Expired check
  if (criterion.field === 'deadline' || isExpired) {
    if (isExpired) {
      return {
        id: criterion.id,
        label: criterion.label,
        field: criterion.field,
        status: 'not_matched',
        profileValue: `Checked date: ${referenceIst}`,
        expectedValue: criterion.expectedValue,
        sourceReference: criterion.sourceReference,
        explanation:
          'This opportunity deadline has passed or the listing is marked expired.',
      };
    }
  }

  // 2. Education stage check
  if (criterion.field === 'educationStage') {
    const stageMatched = opportunity.educationStages.includes(
      profile.educationStage
    );
    return {
      id: criterion.id,
      label: criterion.label,
      field: criterion.field,
      status: stageMatched ? 'matched' : 'not_matched',
      profileValue: profile.educationStage || 'Not specified',
      expectedValue: criterion.expectedValue,
      sourceReference: criterion.sourceReference,
      explanation: stageMatched
        ? `Your education stage (${profile.educationStage}) is included in the stated eligible stages.`
        : `Your current stage (${profile.educationStage}) is outside the listed eligible stages (${opportunity.educationStages.join(', ')}).`,
    };
  }

  // 3. Stream / Course check
  if (criterion.field === 'streamOrCourse') {
    const combinedCourse = `${profile.classOrCourse} ${profile.specialization} ${profile.fieldOfStudy}`
      .trim()
      .toLowerCase();

    if (!combinedCourse) {
      return {
        id: criterion.id,
        label: criterion.label,
        field: criterion.field,
        status: 'unknown',
        profileValue: 'Not specified in profile',
        expectedValue: criterion.expectedValue,
        sourceReference: criterion.sourceReference,
        explanation:
          'Course or specialization is missing from your profile. Add it or confirm with the provider.',
      };
    }

    const expandedStreamTokens = expandStreamTokens(combinedCourse);

    if (
      criterion.excludedStreamKeywords?.some((kw) =>
        matchesStreamKeyword(expandedStreamTokens, combinedCourse, kw)
      )
    ) {
      return {
        id: criterion.id,
        label: criterion.label,
        field: criterion.field,
        status: 'not_matched',
        profileValue: `${profile.classOrCourse} ${profile.specialization}`.trim(),
        expectedValue: criterion.expectedValue,
        sourceReference: criterion.sourceReference,
        explanation:
          'Your listed course appears to belong to a stream excluded by the stated guidelines. Confirm directly with the provider.',
      };
    }

    if (
      criterion.allowedStreamKeywords &&
      criterion.allowedStreamKeywords.length > 0
    ) {
      const matchedKw = criterion.allowedStreamKeywords.some((kw) =>
        matchesStreamKeyword(expandedStreamTokens, combinedCourse, kw)
      );
      return {
        id: criterion.id,
        label: criterion.label,
        field: criterion.field,
        status: matchedKw ? 'matched' : 'not_matched',
        profileValue: `${profile.classOrCourse} ${profile.specialization}`.trim(),
        expectedValue: criterion.expectedValue,
        sourceReference: criterion.sourceReference,
        explanation: matchedKw
          ? 'Your listed course/specialization aligns with the eligible disciplines.'
          : 'Your listed course/specialization does not match the stated discipline keywords.',
      };
    }
  }

  // 4. Academic marks / percentage check
  if (criterion.field === 'academicPercentage') {
    if (
      profile.academicScoreType === 'none' ||
      profile.academicScoreValue === null
    ) {
      return {
        id: criterion.id,
        label: criterion.label,
        field: criterion.field,
        status: 'unknown',
        profileValue: 'Not specified in profile',
        expectedValue: criterion.expectedValue,
        sourceReference: criterion.sourceReference,
        explanation:
          'Academic marks/CGPA are not filled in your profile. Missing information is marked Unknown rather than failing.',
      };
    }

    if (profile.academicScoreType === 'cgpa_10') {
      return {
        id: criterion.id,
        label: criterion.label,
        field: criterion.field,
        status: 'unknown',
        profileValue: `${profile.academicScoreValue} CGPA (10-point)`,
        expectedValue: criterion.expectedValue,
        sourceReference: criterion.sourceReference,
        explanation:
          'University CGPA-to-percentage conversion rules differ across institutions; confirm your equivalent percentage with your registrar and the provider.',
      };
    }

    const minPct = criterion.minPercentage ?? 0;
    const meetsPct = profile.academicScoreValue >= minPct;
    return {
      id: criterion.id,
      label: criterion.label,
      field: criterion.field,
      status: meetsPct ? 'matched' : 'not_matched',
      profileValue: `${profile.academicScoreValue}%`,
      expectedValue: criterion.expectedValue,
      sourceReference: criterion.sourceReference,
      explanation: meetsPct
        ? `Your stated academic score (${profile.academicScoreValue}%) meets the ${minPct}% baseline.`
        : `Your stated academic score (${profile.academicScoreValue}%) is below the ${minPct}% threshold stated in guidelines.`,
    };
  }

  // 5. Skills criterion check
  if (criterion.field === 'skills') {
    if (profile.skills.length === 0) {
      return {
        id: criterion.id,
        label: criterion.label,
        field: criterion.field,
        status: 'unknown',
        profileValue: 'No skills listed yet',
        expectedValue: criterion.expectedValue,
        sourceReference: criterion.sourceReference,
        explanation:
          'Add your current skills in My Profile to check alignment, or start from Readiness Pathways.',
      };
    }

    const matching = opportunity.skills.filter((req) =>
      profile.skills.some((ps) => areSkillsEquivalent(ps, req))
    );

    return {
      id: criterion.id,
      label: criterion.label,
      field: criterion.field,
      status: matching.length > 0 ? 'matched' : 'unknown',
      profileValue: profile.skills.join(', '),
      expectedValue: criterion.expectedValue,
      sourceReference: criterion.sourceReference,
      explanation:
        matching.length > 0
          ? `Your profile includes relevant skills: ${matching.join(', ')}.`
          : 'None of the listed sample skills are on your profile yet — check specific role requirements or Readiness Pathways.',
    };
  }

  // 6. Income, age, citizenship, SPOC, or external rules (never auto-claimed!)
  return {
    id: criterion.id,
    label: criterion.label,
    field: criterion.field,
    status: 'unknown',
    profileValue: 'Not collected (privacy-minimized)',
    expectedValue: criterion.expectedValue,
    sourceReference: criterion.sourceReference,
    explanation:
      'Opportune does not collect government IDs, exact birth dates, or family income details. Confirm this requirement directly on the official source.',
  };
}

export function evaluateOpportunityForProfile(
  opportunity: Opportunity,
  profile: StudentProfile,
  referenceDate: Date | string = getTodayIstIso(),
): OpportunityEvaluation {
  const referenceIst = getTodayIstIso(referenceDate);
  const lifecycle = computeOpportunityLifecycle(opportunity, referenceIst);
  const dataQuality = evaluateOpportunityDataQuality(opportunity, referenceIst);
  const isExpired = isOpportunityExpired(opportunity, lifecycle);

  const allCriteria: EvaluatedCriterion[] = opportunity.eligibilityCriteria.map(
    (criterion) =>
      evaluateCriterion(criterion, profile, opportunity, isExpired, referenceIst),
  );

  // Additional transparent location/mode evaluation row
  const modePref = profile.preferences.mode;
  const modeMatches =
    modePref === 'Any' ||
    !opportunity.mode ||
    opportunity.mode === modePref ||
    opportunity.mode === 'Hybrid';

  const locationExplanation =
    !profile.location.trim() && modePref === 'Any'
      ? 'No location/mode restriction set in profile.'
      : modeMatches
        ? `Mode (${opportunity.mode ?? 'Not specified'}) aligns with your preference (${modePref}).`
        : `Opportunity is ${opportunity.mode} (${opportunity.location ?? 'location listed'}), whereas your profile prefers ${modePref}.`;

  // Skills comparison (separate from hard academic eligibility unless listed as required criterion)
  const matchedSkills = opportunity.skills.filter((skill) =>
    profile.skills.some((ps) => areSkillsEquivalent(ps, skill))
  );
  const missingSkills = opportunity.skills.filter(
    (skill) => !matchedSkills.includes(skill)
  );

  // Experience signal
  const hasExperienceOrProjects = profile.experienceAndProjects.length > 0;

  // Compute deterministic eligibility buckets
  const matchedCriteria = allCriteria.filter((c) => c.status === 'matched');
  const unmatchedCriteria = allCriteria.filter((c) => c.status === 'not_matched');
  const unknownCriteria = allCriteria.filter((c) => c.status === 'unknown');

  let eligibilityStatus: OverallEligibilityStatus = 'needs_confirmation';
  if (isExpired) {
    eligibilityStatus = 'expired';
  } else if (unmatchedCriteria.length > 0) {
    eligibilityStatus = 'not_aligned';
  } else if (matchedCriteria.length > 0 && unknownCriteria.length === 0) {
    eligibilityStatus = 'likely_aligned';
  } else {
    eligibilityStatus = 'needs_confirmation';
  }

  // Indicative Relevance Score (0–100) — strictly separated from eligibility!
  let relevance = 25;
  const reasons: string[] = [];

  if (opportunity.educationStages.includes(profile.educationStage)) {
    relevance += 22;
    reasons.push(`matches your ${profile.educationStage} stage`);
  }

  if (profile.preferredCategories.includes(opportunity.category)) {
    relevance += 18;
    reasons.push(`is in your preferred ${opportunity.category} category`);
  }

  const profileInterestText = [
    ...profile.interests,
    ...profile.goals,
    profile.specialization,
  ]
    .join(' ')
    .toLowerCase();

  const matchingInterests = opportunity.interestTags.filter((tag) =>
    profileInterestText.includes(tag.toLowerCase())
  );
  if (matchingInterests.length > 0) {
    relevance += Math.min(20, matchingInterests.length * 10);
    reasons.push(`aligns with interests (${matchingInterests.join(', ')})`);
  } else {
    const inferredDomain = inferDisciplineDomain(
      profile.classOrCourse,
      profile.specialization,
      profile.educationStage,
    );
    const domainSearchText = [
      opportunity.category,
      opportunity.summary,
      ...opportunity.interestTags,
    ].join(' ');
    if (
      inferredDomain !== 'general' &&
      doesOpportunityAlignWithDomain(inferredDomain, domainSearchText)
    ) {
      relevance += 8;
      reasons.push('aligns with your academic discipline');
    }
  }

  const expectedTexts = opportunity.eligibilityCriteria.map((c) => c.expectedValue);
  if (
    matchesYearOfStudyHint(profile.yearOfStudy, expectedTexts) ||
    (profile.educationStage === 'Fresh Graduate' &&
      Boolean(profile.graduationYear) &&
      expectedTexts.some((t) => /recent graduate|fresher/i.test(t)))
  ) {
    relevance += 5;
    reasons.push('fits your current year/graduate stage');
  }

  if (matchedSkills.length > 0) {
    relevance += Math.min(15, matchedSkills.length * 5);
    reasons.push(`uses ${matchedSkills.length} skill(s) from your profile`);
  }

  if (modeMatches) {
    relevance += 5;
  }

  if (isExpired) {
    relevance = Math.min(relevance, 15);
  }

  const indicativeRelevanceScore = Math.max(0, Math.min(100, relevance));

  const relevanceLabel =
    indicativeRelevanceScore >= 75
      ? 'High indicative fit'
      : indicativeRelevanceScore >= 50
        ? 'Moderate indicative fit'
        : 'Exploratory fit';

  const relevanceExplanation = isExpired
    ? 'Marked expired — view the active cycle or similar open categories instead.'
    : reasons.length > 0
      ? `Indicative recommendation (${indicativeRelevanceScore}%): ${reasons.join('; ')}. ${locationExplanation}`
      : `Indicative recommendation (${indicativeRelevanceScore}%): Exploratory option outside your primary tags. ${locationExplanation}`;

  // Suggested Next Steps (Readiness — never alters eligibility)
  const suggestedNextSteps: string[] = [];
  if (isExpired) {
    suggestedNextSteps.push(
      'This cycle is closed. Check the official portal for upcoming announcements.'
    );
  } else {
    if (unknownCriteria.length > 0) {
      suggestedNextSteps.push(
        `Confirm ${unknownCriteria.length} unverified requirement(s) directly on ${opportunity.sourceName}.`
      );
    }
    if (missingSkills.length > 0) {
      suggestedNextSteps.push(
        `Build foundational familiarity with: ${missingSkills.slice(0, 3).join(', ')}.`
      );
    }
    if (opportunity.experienceRecommended && !hasExperienceOrProjects) {
      suggestedNextSteps.push(
        'Add a coursework project or volunteering activity to My Profile before applying.'
      );
    }
    if (opportunity.readinessTags.length > 0) {
      suggestedNextSteps.push(opportunity.readinessTags[0]);
    }
  }

  return {
    opportunityId: opportunity.id,
    isExpired,
    lifecycle,
    dataQuality,
    eligibilityStatus,
    allCriteria,
    matchedCriteria,
    unmatchedCriteria,
    unknownCriteria,
    indicativeRelevanceScore,
    relevanceLabel,
    relevanceExplanation,
    matchedSkills,
    missingSkills,
    suggestedNextSteps,
  };
}
