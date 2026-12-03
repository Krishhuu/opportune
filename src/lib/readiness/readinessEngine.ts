import type { ReadinessPathway, ReadinessStep } from '../../types/application';
import type { Opportunity } from '../../types/opportunity';
import type { StudentProfile } from '../../types/student';
import { areSkillsEquivalent, normalizeSkillToken } from '../matching/domainSynonyms.ts';

export interface SkillReadiness {
  matchedSkills: string[];
  missingSkills: string[];
  unknownRequirements: string[];
  knownRequirementCount: number;
  coveragePercentage: number | null;
}

function normalizeSkill(skill: string): string {
  return normalizeSkillToken(skill);
}

function stableHash(value: string): string {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

export function assessSkillReadiness(
  opportunity: Pick<Opportunity, 'skills'>,
  profile: Pick<StudentProfile, 'skills'>
): SkillReadiness {
  const required = Array.isArray(opportunity.skills)
    ? opportunity.skills
        .filter((skill) => typeof skill === 'string' && skill.trim())
        .filter((skill, index, skills) => skills.findIndex((item) => normalizeSkill(item) === normalizeSkill(skill)) === index)
    : [];
  if (required.length === 0) {
    return {
      matchedSkills: [],
      missingSkills: [],
      unknownRequirements: ['Required skills are not specified for this opportunity.'],
      knownRequirementCount: 0,
      coveragePercentage: null,
    };
  }

  const profileSkills = Array.isArray(profile.skills)
    ? profile.skills.filter((skill) => typeof skill === 'string' && skill.trim())
    : [];
  const matchedSkills: string[] = [];
  const missingSkills: string[] = [];
  for (const skill of required) {
    const isMatched = profileSkills.some((ps) => areSkillsEquivalent(ps, skill));
    (isMatched ? matchedSkills : missingSkills).push(skill.trim());
  }

  return {
    matchedSkills,
    missingSkills,
    unknownRequirements: [],
    knownRequirementCount: required.length,
    coveragePercentage: Math.round((matchedSkills.length / required.length) * 100),
  };
}

export function buildOpportunityReadinessPathway(
  opportunity: Pick<Opportunity, 'id' | 'title' | 'category'>,
  missingSkills: string[],
  completedStepIds: readonly string[] = []
): ReadinessPathway | null {
  if (missingSkills.length === 0) return null;
  const steps: ReadinessStep[] = missingSkills.flatMap((skill) => {
    const key = `${opportunity.id}:${normalizeSkill(skill)}`;
    const id = `dyn-${stableHash(key)}`;
    return [
      {
        id: `${id}-l`,
        title: `Learn the fundamentals of ${skill}`,
        detail: `Use a trusted free learning resource to study ${skill}, then write down three ideas you can explain in your own words.`,
        actionType: 'learn',
        estimatedTime: '2–3 sessions',
        completed: completedStepIds.includes(`${id}-l`),
      },
      {
        id: `${id}-p`,
        title: `Practice ${skill} in a small project`,
        detail: `Build or extend one small project that uses ${skill}, then note what you tried and what you learned.`,
        actionType: 'project',
        estimatedTime: '1 weekend',
        completed: completedStepIds.includes(`${id}-p`),
      },
    ];
  });
  const pathHash = stableHash(opportunity.id);
  return {
    id: `path-opportunity-${pathHash}`,
    title: `Prepare for ${opportunity.title}`,
    summary: `Practical learning and project steps for ${missingSkills.length} listed skill${missingSkills.length === 1 ? '' : 's'} not yet on your profile.`,
    gapNotice: `These listed skills are missing from your profile: ${missingSkills.join(', ')}. This does not confirm whether you have these skills; update your profile when appropriate.`,
    relatedCategories: [opportunity.category],
    steps,
  };
}
