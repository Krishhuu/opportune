import type { EducationStage } from '../types/student.ts';
import {
  COURSE_CATALOGUE_OPTIONS,
  EDUCATION_STAGE_OPTIONS,
  STREAM_CATALOGUE_OPTIONS,
  getYearOptionsForStage,
} from './catalogues/academicOptions.ts';
import {
  CAREER_GOAL_CATALOGUE_OPTIONS,
  DEFAULT_MAX_PROFILE_LIST_ITEMS,
  INTEREST_CATALOGUE_OPTIONS,
  SKILL_CATALOGUE_DOMAIN_GROUPS,
  SKILL_CATALOGUE_GROUPS,
  SKILL_CATALOGUE_OPTIONS,
  SKILL_LEVEL_OPTIONS,
} from './catalogues/domainCatalogues.ts';
import type {
  ContextualSmartOption,
  DisciplineDomain,
  SmartOption,
  StudentOptionContext,
} from './catalogues/types.ts';

export type {
  ContextualSmartOption,
  DisciplineDomain,
  SmartOption,
  StudentOptionContext,
};

export {
  CAREER_GOAL_CATALOGUE_OPTIONS,
  COURSE_CATALOGUE_OPTIONS,
  DEFAULT_MAX_PROFILE_LIST_ITEMS,
  EDUCATION_STAGE_OPTIONS,
  INTEREST_CATALOGUE_OPTIONS,
  SKILL_CATALOGUE_DOMAIN_GROUPS,
  SKILL_CATALOGUE_GROUPS,
  SKILL_CATALOGUE_OPTIONS,
  SKILL_LEVEL_OPTIONS,
  STREAM_CATALOGUE_OPTIONS,
  getYearOptionsForStage,
};

export function normalizeOptionKey(value: string): string {
  return value.trim().toLocaleLowerCase();
}

export function inferDisciplineDomain(
  classOrCourse = '',
  specialization = '',
  educationStage?: EducationStage,
): DisciplineDomain {
  const combined = `${classOrCourse} ${specialization}`.toLocaleLowerCase();
  const isSchool =
    educationStage === 'Class 9–10' || educationStage === 'Class 11–12';

  if (/\b(mbbs|bds|b\.?pharm|nursing|md|ms|medicine|clinical|pharma|biology|pcb|biotech|life science|microbiology)\b/.test(combined)) {
    return isSchool && /\b(pcb|science)\b/.test(combined)
      ? 'school_science'
      : 'medical_life_sciences';
  }

  if (/\b(llb|llm|law|legal|clat|policy|governance|upsc|civil service)\b/.test(combined)) {
    return 'law_policy';
  }

  if (/\b(b\.?des|m\.?des|b\.?arch|design|ui\/ux|ux|architecture|animation|visual|graphic|media)\b/.test(combined)) {
    return 'design_media';
  }

  if (/\b(b\.?com|m\.?com|bba|mba|pgdm|ca|cs|cma|commerce|finance|accounting|tax|business|management|marketing|economics)\b/.test(combined)) {
    return isSchool ? 'school_commerce' : 'commerce_management';
  }

  if (/\b(polytechnic|iti|vocational|diploma)\b/.test(combined)) {
    return 'diploma_vocational';
  }

  if (/\b(b\.?a|m\.?a|arts|humanities|history|psychology|sociology|literature|journalism)\b/.test(combined)) {
    return isSchool ? 'school_arts' : 'arts_humanities';
  }

  if (/\b(computer|cse|cs|bca|mca|it|software|ai|ml|data science|cyber)\b/.test(combined)) {
    return 'cs_it';
  }

  if (/\b(mechanical|civil|electrical|electronics|ece|eee|b\.?tech|b\.?e|m\.?tech|engineering|physics|chemistry|pcm)\b/.test(combined)) {
    return isSchool ? 'school_science' : 'engineering_core';
  }

  if (isSchool) {
    if (/science/.test(combined)) return 'school_science';
    if (/commerce/.test(combined)) return 'school_commerce';
    if (/arts|humanit/.test(combined)) return 'school_arts';
  }

  return 'general';
}

function isContextualMatch(
  opt: ContextualSmartOption<string>,
  stage?: EducationStage,
  domain?: DisciplineDomain,
): boolean {
  const stageOk = !stage || !opt.stages || opt.stages.includes(stage);
  const hasDomainFilter = Boolean(domain && domain !== 'general');
  const domainOk =
    !hasDomainFilter ||
    !opt.domains ||
    opt.domains.includes(domain!) ||
    opt.domains.includes('general');

  if (!stage && !hasDomainFilter) return false;
  if (stage && hasDomainFilter) {
    return stageOk && domainOk && Boolean(opt.stages || opt.domains);
  }
  if (stage) {
    return Boolean(opt.stages?.includes(stage));
  }
  return Boolean(opt.domains?.includes(domain!));
}

/**
 * Prioritizes stage- & domain-relevant options first while preserving
 * the entire catalogue and any custom `existingValues` without restriction.
 */
export function resolveContextualOptions(
  catalogue: ContextualSmartOption<string>[],
  context: StudentOptionContext = {},
): SmartOption<string>[] {
  const { stage, domain, existingValues = [] } = context;
  const recommended: SmartOption<string>[] = [];
  const remaining: SmartOption<string>[] = [];

  for (const opt of catalogue) {
    if (isContextualMatch(opt, stage, domain)) {
      recommended.push({
        ...opt,
        group: 'Recommended for your profile',
      });
    } else {
      remaining.push(opt);
    }
  }

  return mergeWithExistingOptions([...recommended, ...remaining], existingValues);
}

export function getContextualCourseOptions(
  context: StudentOptionContext = {},
): SmartOption<string>[] {
  return resolveContextualOptions(COURSE_CATALOGUE_OPTIONS, context);
}

export function getContextualStreamOptions(
  context: StudentOptionContext = {},
): SmartOption<string>[] {
  return resolveContextualOptions(STREAM_CATALOGUE_OPTIONS, context);
}

export function getContextualSkillOptions(
  context: StudentOptionContext = {},
): SmartOption<string>[] {
  return resolveContextualOptions(SKILL_CATALOGUE_OPTIONS, context);
}

export function getContextualInterestOptions(
  context: StudentOptionContext = {},
): SmartOption<string>[] {
  return resolveContextualOptions(INTEREST_CATALOGUE_OPTIONS, context);
}

export function getContextualCareerGoalOptions(
  context: StudentOptionContext = {},
): SmartOption<string>[] {
  return resolveContextualOptions(CAREER_GOAL_CATALOGUE_OPTIONS, context);
}

export function mergeWithExistingOptions<T extends string>(
  catalogue: SmartOption<T>[],
  existingValues: string[],
): SmartOption<string>[] {
  const seen = new Set<string>();
  const merged: SmartOption<string>[] = [];

  for (const opt of catalogue) {
    const key = normalizeOptionKey(opt.value);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    merged.push(opt);
  }

  for (const raw of existingValues) {
    const cleaned = raw.trim();
    const key = normalizeOptionKey(cleaned);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    merged.push({
      value: cleaned,
      label: cleaned,
      subtitle: 'Custom entry',
      group: 'Custom',
    });
  }

  return merged;
}

export function filterSmartOptions(
  options: SmartOption<string>[],
  query: string,
): SmartOption<string>[] {
  const q = normalizeOptionKey(query);
  if (!q) return options;
  return options.filter(
    (opt) =>
      normalizeOptionKey(opt.label).includes(q) ||
      normalizeOptionKey(opt.value).includes(q) ||
      (opt.group ? normalizeOptionKey(opt.group).includes(q) : false) ||
      (opt.subtitle ? normalizeOptionKey(opt.subtitle).includes(q) : false) ||
      (opt.keywords
        ? opt.keywords.some((kw) => normalizeOptionKey(kw).includes(q))
        : false),
  );
}

export function canCreateCustomOption(
  query: string,
  options: SmartOption<string>[],
  selectedValues: string[] = [],
): boolean {
  const cleaned = query.trim();
  const key = normalizeOptionKey(cleaned);
  if (!key) return false;

  const existsInOptions = options.some(
    (opt) => normalizeOptionKey(opt.value) === key || normalizeOptionKey(opt.label) === key,
  );
  const existsInSelected = selectedValues.some(
    (val) => normalizeOptionKey(val) === key,
  );
  return !existsInOptions && !existsInSelected;
}

export function addUniqueOptionValue(
  currentValues: string[],
  rawValue: string,
  maxItems = DEFAULT_MAX_PROFILE_LIST_ITEMS,
): string[] {
  const cleaned = rawValue.trim().slice(0, 100);
  const key = normalizeOptionKey(cleaned);
  if (!key) return currentValues;
  if (currentValues.some((v) => normalizeOptionKey(v) === key)) {
    return currentValues;
  }
  if (currentValues.length >= maxItems) {
    return currentValues;
  }
  return [...currentValues, cleaned];
}
