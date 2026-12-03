import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CAREER_GOAL_CATALOGUE_OPTIONS,
  COURSE_CATALOGUE_OPTIONS,
  DEFAULT_MAX_PROFILE_LIST_ITEMS,
  EDUCATION_STAGE_OPTIONS,
  INTEREST_CATALOGUE_OPTIONS,
  SKILL_CATALOGUE_OPTIONS,
  SKILL_LEVEL_OPTIONS,
  STREAM_CATALOGUE_OPTIONS,
  addUniqueOptionValue,
  canCreateCustomOption,
  filterSmartOptions,
  getContextualCareerGoalOptions,
  getContextualCourseOptions,
  getContextualInterestOptions,
  getContextualSkillOptions,
  getContextualStreamOptions,
  getYearOptionsForStage,
  inferDisciplineDomain,
  mergeWithExistingOptions,
} from '../src/data/studentOptions.ts';

describe('Smart Student Input System — Options & Helpers', () => {
  it('provides all required education stages and stage-dependent year options', () => {
    assert.deepEqual(
      EDUCATION_STAGE_OPTIONS.map((o) => o.value),
      [
        'Class 9–10',
        'Class 11–12',
        'Undergraduate',
        'Postgraduate',
        'Fresh Graduate',
      ],
    );

    const schoolYears = getYearOptionsForStage('Class 11–12').map((o) => o.value);
    assert.ok(schoolYears.includes('Class 9'));
    assert.ok(schoolYears.includes('Class 12'));
    assert.ok(!schoolYears.includes('4th Year'));

    const ugYears = getYearOptionsForStage('Undergraduate').map((o) => o.value);
    assert.ok(ugYears.includes('1st Year'));
    assert.ok(ugYears.includes('5th Year'));
    assert.ok(ugYears.includes('Diploma'));

    const pgYears = getYearOptionsForStage('Postgraduate').map((o) => o.value);
    assert.ok(pgYears.includes('Postgraduate Year 1'));
    assert.ok(pgYears.includes('Postgraduate Year 2'));
  });

  it('includes complete skill, proficiency, interest, and career-goal catalogues', () => {
    const skillValues = SKILL_CATALOGUE_OPTIONS.map((o) => o.value);
    for (const expected of [
      'Python',
      'TypeScript',
      'React',
      'Supabase',
      'PostgreSQL',
      'Data Structures & Algorithms',
      'Figma',
      'Leadership',
    ]) {
      assert.ok(skillValues.includes(expected), `Missing skill: ${expected}`);
    }

    assert.deepEqual(SKILL_LEVEL_OPTIONS, [
      'Beginner',
      'Intermediate',
      'Advanced',
    ]);

    const interestValues = INTEREST_CATALOGUE_OPTIONS.map((o) => o.value);
    assert.ok(interestValues.includes('Artificial Intelligence'));
    assert.ok(interestValues.includes('Open Source'));
    assert.ok(interestValues.includes('Content Creation'));

    const goalValues = CAREER_GOAL_CATALOGUE_OPTIONS.map((o) => o.value);
    assert.ok(goalValues.includes('Software Engineer'));
    assert.ok(goalValues.includes('AI/ML Engineer'));
    assert.ok(goalValues.includes('Government / Public Sector'));
  });

  it('filters options case-insensitively by label, value, and group', () => {
    const dbMatches = filterSmartOptions(SKILL_CATALOGUE_OPTIONS, 'database');
    assert.ok(dbMatches.some((o) => o.value === 'PostgreSQL'));
    assert.ok(dbMatches.some((o) => o.value === 'Supabase'));

    const reactMatches = filterSmartOptions(SKILL_CATALOGUE_OPTIONS, 'rea');
    assert.ok(reactMatches.some((o) => o.value === 'React'));
  });

  it('supports custom option creation and prevents case-insensitive duplicates', () => {
    assert.equal(
      canCreateCustomOption('Rust', SKILL_CATALOGUE_OPTIONS, []),
      false, // Already in catalogue
    );
    assert.equal(
      canCreateCustomOption('  rust  ', SKILL_CATALOGUE_OPTIONS, []),
      false,
    );
    assert.equal(
      canCreateCustomOption('GraphQL', SKILL_CATALOGUE_OPTIONS, []),
      true,
    );
    assert.equal(
      canCreateCustomOption('GraphQL', SKILL_CATALOGUE_OPTIONS, ['graphql']),
      false, // Already selected
    );

    let list = addUniqueOptionValue(['Python'], 'python');
    assert.deepEqual(list, ['Python']); // Duplicate prevented

    list = addUniqueOptionValue(list, '  GraphQL  ');
    assert.deepEqual(list, ['Python', 'GraphQL']);
  });

  it('hydrates existing custom values into selectable options without duplicates', () => {
    const merged = mergeWithExistingOptions(INTEREST_CATALOGUE_OPTIONS, [
      'Artificial Intelligence',
      'Bioinformatics',
    ]);

    const bio = merged.find((o) => o.value === 'Bioinformatics');
    assert.ok(bio);
    assert.equal(bio?.group, 'Custom');

    const aiCount = merged.filter(
      (o) => o.value === 'Artificial Intelligence',
    ).length;
    assert.equal(aiCount, 1);
  });

  it('infers discipline domains accurately across all academic streams', () => {
    assert.equal(inferDisciplineDomain('Class 11', 'Science (PCM)', 'Class 11–12'), 'school_science');
    assert.equal(inferDisciplineDomain('Class 12', 'Commerce', 'Class 11–12'), 'school_commerce');
    assert.equal(inferDisciplineDomain('Class 12', 'Arts / Humanities', 'Class 11–12'), 'school_arts');
    assert.equal(inferDisciplineDomain('B.Tech', 'Computer Science', 'Undergraduate'), 'cs_it');
    assert.equal(inferDisciplineDomain('B.Tech', 'Mechanical Engineering', 'Undergraduate'), 'engineering_core');
    assert.equal(inferDisciplineDomain('MBBS', 'Medicine & Surgery', 'Undergraduate'), 'medical_life_sciences');
    assert.equal(inferDisciplineDomain('B.Com', 'Finance & Accounting', 'Undergraduate'), 'commerce_management');
    assert.equal(inferDisciplineDomain('B.A', 'Psychology', 'Undergraduate'), 'arts_humanities');
    assert.equal(inferDisciplineDomain('BA LLB', 'Corporate Law', 'Undergraduate'), 'law_policy');
    assert.equal(inferDisciplineDomain('B.Des', 'UI/UX & Product Design', 'Undergraduate'), 'design_media');
    assert.equal(inferDisciplineDomain('Polytechnic Diploma', 'Electrical', 'Undergraduate'), 'diploma_vocational');
  });

  it('prioritizes contextual options while keeping the full catalogue and custom entries accessible', () => {
    const medCourses = getContextualCourseOptions({
      stage: 'Undergraduate',
      domain: 'medical_life_sciences',
      existingValues: ['Ayurveda BAMS'],
    });
    assert.equal(medCourses[0].group, 'Recommended for your profile');
    assert.ok(medCourses.some((o) => o.value === 'MBBS' && o.group === 'Recommended for your profile'));
    assert.ok(medCourses.some((o) => o.value === 'B.Tech')); // Full catalogue preserved
    assert.ok(medCourses.some((o) => o.value === 'Ayurveda BAMS' && o.group === 'Custom'));

    const commerceSkills = getContextualSkillOptions({
      domain: 'commerce_management',
    });
    assert.ok(commerceSkills.some((o) => o.value === 'Financial Accounting' && o.group === 'Recommended for your profile'));
    assert.ok(commerceSkills.some((o) => o.value === 'Python')); // Non-restrictive

    const lawGoals = getContextualCareerGoalOptions({
      domain: 'law_policy',
    });
    assert.ok(lawGoals.some((o) => o.value === 'Corporate / Litigation Lawyer' && o.group === 'Recommended for your profile'));

    const schoolStreams = getContextualStreamOptions({
      stage: 'Class 11–12',
      domain: 'school_science',
    });
    assert.ok(schoolStreams.some((o) => o.value === 'Science (PCM)' && o.group === 'Recommended for your profile'));

    const designInterests = getContextualInterestOptions({
      domain: 'design_media',
    });
    assert.ok(designInterests.some((o) => o.value === 'UI/UX Design' && o.group === 'Recommended for your profile'));
  });

  it('supports keyword alias and subtitle search and enforces consistent 20-item limit', () => {
    const cseMatches = filterSmartOptions(STREAM_CATALOGUE_OPTIONS, 'cse');
    assert.ok(cseMatches.some((o) => o.value === 'Computer Science'));

    const neetMatches = filterSmartOptions(COURSE_CATALOGUE_OPTIONS, 'neet');
    assert.ok(neetMatches.some((o) => o.value === 'MBBS'));

    const gstMatches = filterSmartOptions(SKILL_CATALOGUE_OPTIONS, 'gst');
    assert.ok(gstMatches.some((o) => o.value === 'Tally & GST'));

    const ugYears = getYearOptionsForStage('Undergraduate').map((o) => o.value);
    assert.ok(ugYears.includes('Diploma Year 1'));
    const gradYears = getYearOptionsForStage('Fresh Graduate').map((o) => o.value);
    assert.ok(gradYears.includes('Recent Graduate'));
    assert.ok(gradYears.includes('Gap Year / Exam Prep'));

    assert.equal(DEFAULT_MAX_PROFILE_LIST_ITEMS, 20);
    let capped: string[] = [];
    for (let i = 1; i <= 25; i++) {
      capped = addUniqueOptionValue(capped, `Skill ${i}`);
    }
    assert.equal(capped.length, 20);
  });

  it('preserves existing profile values when switching education stages and merging custom entries', () => {
    const legacyCustomYear = 'Integrated M.Sc Year 4';
    const yearOptionsForPg = mergeWithExistingOptions(
      getYearOptionsForStage('Postgraduate'),
      [legacyCustomYear],
    );
    assert.ok(yearOptionsForPg.some((o) => o.value === legacyCustomYear && o.group === 'Custom'));

    const domainAfterStageSwitch = inferDisciplineDomain(
      'B.Com',
      'Finance & Accounting',
      'Fresh Graduate',
    );
    assert.equal(domainAfterStageSwitch, 'commerce_management');

    const freshGradCourses = getContextualCourseOptions({
      stage: 'Fresh Graduate',
      domain: domainAfterStageSwitch,
      existingValues: ['Custom Executive Diploma'],
    });
    assert.ok(freshGradCourses.some((o) => o.value === 'B.Com' && o.group === 'Recommended for your profile'));
    assert.ok(freshGradCourses.some((o) => o.value === 'Custom Executive Diploma' && o.group === 'Custom'));
  });
});
