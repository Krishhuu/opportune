import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  ApplicationRecord,
  ApplicationStatus,
  ChecklistItemData,
} from '../../types/application.ts';
import type { OpportunityCategory } from '../../types/opportunity.ts';
import type {
  PersonalLearningData,
  PersonalLearningGoal,
  PersonalLearningTask,
  SkillLevel,
} from '../../types/personalLearning.ts';
import type {
  AcademicScoreType,
  EducationStage,
  ParticipationMode,
  StudentProfile,
} from '../../types/student.ts';
import { normalizeSkillKey } from './personalLearning.ts';
import { sanitizeAndValidateProfile } from '../validation/profileValidation.ts';

export const READINESS_STEP_KEY_PREFIX = 'readiness:';
export const LEARNING_TASK_KEY_PREFIX = 'task:';

export interface SupabaseResult<T> {
  ok: boolean;
  data?: T;
  errorMessage?: string;
}

export interface StudentProfileSummary {
  id: string;
  accountId: string;
  displayName: string;
  educationStage: EducationStage;
  isDefault: boolean;
  onboarded: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StudentProfileRow {
  id: string;
  account_id: string;
  display_name: string;
  contact_email: string;
  education_stage: string;
  class_or_course: string;
  specialization: string;
  year_of_study?: string | null;
  institution: string;
  graduation_year: string;
  academic_score_type: string;
  academic_score_value: number | string | null;
  experience_projects: unknown;
  preferred_categories: string[] | null;
  location: string;
  preferred_mode: string;
  funding_focus: string;
  availability: string;
  is_default: boolean;
  onboarded: boolean;
  created_at: string;
  updated_at: string;
}

export interface StudentSkillRow {
  id: string;
  account_id: string;
  student_profile_id: string;
  skill_name: string;
  normalized_key: string;
  level: SkillLevel;
  updated_at: string;
}

export interface StudentInterestRow {
  id: string;
  account_id: string;
  student_profile_id: string;
  interest_label: string;
}

export interface StudentGoalRow {
  id: string;
  account_id: string;
  student_profile_id: string;
  goal_type: 'career' | 'learning';
  title: string;
  created_at: string;
}

export interface SavedOpportunityRow {
  id: string;
  account_id: string;
  student_profile_id: string;
  opportunity_id: string | null;
  opportunity_ref: string;
  created_at: string;
}

export interface ApplicationRow {
  id: string;
  account_id: string;
  student_profile_id: string;
  opportunity_id: string | null;
  opportunity_ref: string;
  status: ApplicationStatus;
  checklist_items: unknown;
  personal_notes: string;
  updated_at: string;
}

export interface LearningProgressRow {
  id: string;
  account_id: string;
  student_profile_id: string;
  goal_id: string | null;
  step_key: string;
  title: string;
  completed: boolean;
  updated_at: string;
}

export interface LoadedSupabaseWorkspace {
  profileId: string;
  profiles: StudentProfileSummary[];
  profile: StudentProfile;
  savedIds: string[];
  applications: ApplicationRecord[];
  completedReadinessStepIds: string[];
  personalLearning: PersonalLearningData;
}

const VALID_SKILL_LEVELS = new Set<SkillLevel>([
  'Beginner',
  'Intermediate',
  'Advanced',
]);

function parseStringArray(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.filter((item): item is string => typeof item === 'string');
  }
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.filter((item): item is string => typeof item === 'string')
        : [];
    } catch {
      return [];
    }
  }
  return [];
}

function parseChecklistItems(raw: unknown): ChecklistItemData[] {
  let list: unknown[] = [];
  if (Array.isArray(raw)) {
    list = raw;
  } else if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) list = parsed;
    } catch {
      return [];
    }
  }

  return list.flatMap((item, index) => {
    if (!item || typeof item !== 'object') return [];
    const obj = item as Record<string, unknown>;
    return [
      {
        id: typeof obj.id === 'string' ? obj.id.slice(0, 80) : `chk-${index}`,
        label:
          typeof obj.label === 'string'
            ? obj.label.slice(0, 180)
            : 'Checklist item',
        completed: Boolean(obj.completed),
      },
    ];
  });
}

export function mapStudentProfileSummary(
  row: StudentProfileRow,
): StudentProfileSummary {
  return {
    id: row.id,
    accountId: row.account_id,
    displayName: row.display_name || '',
    educationStage: (row.education_stage || 'Undergraduate') as EducationStage,
    isDefault: Boolean(row.is_default),
    onboarded: Boolean(row.onboarded),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapRowsToStudentProfile(
  row: StudentProfileRow,
  skills: StudentSkillRow[],
  interests: StudentInterestRow[],
  careerGoals: StudentGoalRow[],
  fallbackEmail = '',
): StudentProfile {
  const scoreValue =
    row.academic_score_value === null || row.academic_score_value === undefined
      ? null
      : Number(row.academic_score_value);

  const rawProfile: Partial<StudentProfile> = {
    displayName: row.display_name ?? '',
    email: row.contact_email || fallbackEmail,
    educationStage: (row.education_stage || 'Undergraduate') as EducationStage,
    classOrCourse: row.class_or_course ?? '',
    specialization: row.specialization ?? '',
    fieldOfStudy: row.specialization ?? '',
    yearOfStudy: row.year_of_study ?? '',
    institution: row.institution ?? '',
    graduationYear: row.graduation_year ?? '',
    academicScoreType: (row.academic_score_type || 'none') as AcademicScoreType,
    academicScoreValue: Number.isFinite(scoreValue) ? scoreValue : null,
    skills: skills.map((s) => s.skill_name),
    experienceAndProjects: parseStringArray(row.experience_projects),
    interests: interests.map((i) => i.interest_label),
    goals: careerGoals
      .filter((g) => g.goal_type === 'career')
      .map((g) => g.title),
    preferredCategories: (row.preferred_categories ?? []) as OpportunityCategory[],
    location: row.location ?? '',
    preferences: {
      mode: (row.preferred_mode || 'Any') as ParticipationMode,
      fundingFocus: (row.funding_focus || 'Any') as StudentProfile['preferences']['fundingFocus'],
      availability: row.availability ?? '',
    },
    onboarded: Boolean(row.onboarded),
  };

  return sanitizeAndValidateProfile(rawProfile).sanitized;
}

export function mapRowsToPersonalLearning(
  skills: StudentSkillRow[],
  goals: StudentGoalRow[],
  progressRows: LearningProgressRow[],
): {
  personalLearning: PersonalLearningData;
  completedReadinessStepIds: string[];
} {
  const skillLevels: Record<string, SkillLevel> = {};
  for (const row of skills) {
    const key = normalizeSkillKey(row.normalized_key || row.skill_name);
    if (key && VALID_SKILL_LEVELS.has(row.level)) {
      skillLevels[key] = row.level;
    }
  }

  const completedReadinessStepIds: string[] = [];
  const tasksByGoalId = new Map<string, PersonalLearningTask[]>();

  for (const row of progressRows) {
    if (row.step_key.startsWith(READINESS_STEP_KEY_PREFIX)) {
      if (row.completed) {
        completedReadinessStepIds.push(
          row.step_key.slice(READINESS_STEP_KEY_PREFIX.length),
        );
      }
      continue;
    }

    if (row.goal_id) {
      const existing = tasksByGoalId.get(row.goal_id) ?? [];
      existing.push({
        id: row.id,
        title: row.title || row.step_key,
        completed: Boolean(row.completed),
      });
      tasksByGoalId.set(row.goal_id, existing);
    }
  }

  const learningGoals: PersonalLearningGoal[] = goals
    .filter((g) => g.goal_type === 'learning')
    .map((g) => ({
      id: g.id,
      title: g.title,
      tasks: tasksByGoalId.get(g.id) ?? [],
    }));

  return {
    personalLearning: {
      skillLevels,
      goals: learningGoals,
    },
    completedReadinessStepIds,
  };
}

export function mapRowToApplicationRecord(row: ApplicationRow): ApplicationRecord {
  return {
    opportunityId: row.opportunity_id || row.opportunity_ref,
    status: row.status,
    checklistItems: parseChecklistItems(row.checklist_items),
    personalNotes: row.personal_notes ?? '',
    updatedAt: row.updated_at ? row.updated_at.slice(0, 10) : '',
  };
}

export async function loadAccountProfiles(
  client: SupabaseClient,
  accountId: string,
): Promise<SupabaseResult<StudentProfileSummary[]>> {
  const { data, error } = await client
    .from('student_profiles')
    .select('*')
    .eq('account_id', accountId)
    .order('is_default', { ascending: false })
    .order('created_at', { ascending: true });

  if (error) {
    return {
      ok: false,
      errorMessage: error.message || 'Unable to load student profiles.',
    };
  }

  const rows = (data ?? []) as StudentProfileRow[];
  return {
    ok: true,
    data: rows.map(mapStudentProfileSummary),
  };
}

/**
 * Loads the active (default) student profile for an authenticated account.
 * Never auto-creates another profile if lookup fails or returns missing.
 */
export async function loadDefaultStudentProfile(
  client: SupabaseClient,
  accountId: string,
): Promise<SupabaseResult<StudentProfileRow>> {
  const { data, error } = await client
    .from('student_profiles')
    .select('*')
    .eq('account_id', accountId)
    .eq('is_default', true)
    .maybeSingle();

  if (error) {
    return {
      ok: false,
      errorMessage: error.message || 'Unable to load active student profile.',
    };
  }

  if (!data) {
    return {
      ok: false,
      errorMessage:
        'No active student profile was found for this account. Please contact support or retry.',
    };
  }

  return { ok: true, data: data as StudentProfileRow };
}

export async function loadSupabaseWorkspace(
  client: SupabaseClient,
  accountId: string,
  options?: { profileId?: string; userEmail?: string },
): Promise<SupabaseResult<LoadedSupabaseWorkspace>> {
  const profilesRes = await loadAccountProfiles(client, accountId);
  if (!profilesRes.ok || !profilesRes.data) {
    return {
      ok: false,
      errorMessage: profilesRes.errorMessage || 'Unable to load account profiles.',
    };
  }

  const profiles = profilesRes.data;
  const targetSummary = options?.profileId
    ? profiles.find((p) => p.id === options.profileId)
    : profiles.find((p) => p.isDefault) ?? profiles[0];

  if (!targetSummary) {
    return {
      ok: false,
      errorMessage:
        'No active student profile found for this account.',
    };
  }

  const profileId = targetSummary.id;

  const [
    profileRowRes,
    skillsRes,
    interestsRes,
    goalsRes,
    savedRes,
    appsRes,
    progressRes,
  ] = await Promise.all([
    client
      .from('student_profiles')
      .select('*')
      .eq('account_id', accountId)
      .eq('id', profileId)
      .single(),
    client
      .from('student_skills')
      .select('*')
      .eq('account_id', accountId)
      .eq('student_profile_id', profileId)
      .order('skill_name', { ascending: true }),
    client
      .from('student_interests')
      .select('*')
      .eq('account_id', accountId)
      .eq('student_profile_id', profileId)
      .order('created_at', { ascending: true }),
    client
      .from('student_goals')
      .select('*')
      .eq('account_id', accountId)
      .eq('student_profile_id', profileId)
      .order('created_at', { ascending: true }),
    client
      .from('saved_opportunities')
      .select('*')
      .eq('account_id', accountId)
      .eq('student_profile_id', profileId)
      .order('created_at', { ascending: false }),
    client
      .from('applications')
      .select('*')
      .eq('account_id', accountId)
      .eq('student_profile_id', profileId)
      .order('updated_at', { ascending: false }),
    client
      .from('learning_progress')
      .select('*')
      .eq('account_id', accountId)
      .eq('student_profile_id', profileId),
  ]);

  const firstError =
    profileRowRes.error ||
    skillsRes.error ||
    interestsRes.error ||
    goalsRes.error ||
    savedRes.error ||
    appsRes.error ||
    progressRes.error;

  if (firstError || !profileRowRes.data) {
    return {
      ok: false,
      errorMessage:
        firstError?.message || 'Failed to load authenticated student workspace.',
    };
  }

  const skillRows = (skillsRes.data ?? []) as StudentSkillRow[];
  const interestRows = (interestsRes.data ?? []) as StudentInterestRow[];
  const goalRows = (goalsRes.data ?? []) as StudentGoalRow[];
  const savedRows = (savedRes.data ?? []) as SavedOpportunityRow[];
  const appRows = (appsRes.data ?? []) as ApplicationRow[];
  const progressRows = (progressRes.data ?? []) as LearningProgressRow[];

  const profile = mapRowsToStudentProfile(
    profileRowRes.data as StudentProfileRow,
    skillRows,
    interestRows,
    goalRows,
    options?.userEmail ?? '',
  );

  const { personalLearning, completedReadinessStepIds } =
    mapRowsToPersonalLearning(skillRows, goalRows, progressRows);

  return {
    ok: true,
    data: {
      profileId,
      profiles,
      profile,
      savedIds: savedRows.map((r) => r.opportunity_id || r.opportunity_ref),
      applications: appRows.map(mapRowToApplicationRecord),
      completedReadinessStepIds,
      personalLearning,
    },
  };
}

/**
 * Updates student_profiles and reconciles student_skills, student_interests, and
 * career student_goals while preserving existing skill proficiency levels and
 * avoiding unnecessary writes to unchanged child tables.
 */
export async function saveStudentProfile(
  client: SupabaseClient,
  accountId: string,
  profileId: string,
  profile: StudentProfile,
  existingSkillLevels: Record<string, SkillLevel> = {},
  previousProfile?: StudentProfile,
): Promise<SupabaseResult<StudentProfile>> {
  const { sanitized } = sanitizeAndValidateProfile(profile);

  const { error: profileError } = await client
    .from('student_profiles')
    .update({
      display_name: sanitized.displayName,
      contact_email: sanitized.email,
      education_stage: sanitized.educationStage,
      class_or_course: sanitized.classOrCourse,
      specialization: sanitized.specialization || sanitized.fieldOfStudy,
      year_of_study: sanitized.yearOfStudy,
      institution: sanitized.institution,
      graduation_year: sanitized.graduationYear,
      academic_score_type: sanitized.academicScoreType,
      academic_score_value: sanitized.academicScoreValue,
      experience_projects: sanitized.experienceAndProjects,
      preferred_categories: sanitized.preferredCategories,
      location: sanitized.location,
      preferred_mode: sanitized.preferences.mode,
      funding_focus: sanitized.preferences.fundingFocus,
      availability: sanitized.preferences.availability,
      onboarded: sanitized.onboarded,
    })
    .eq('account_id', accountId)
    .eq('id', profileId);

  if (profileError) {
    return { ok: false, errorMessage: profileError.message };
  }

  const arraysEqual = (a: string[], b: string[] | undefined) =>
    Boolean(b) && a.length === b!.length && a.every((v, i) => v === b![i]);

  if (!arraysEqual(sanitized.skills, previousProfile?.skills)) {
    // Reconcile skills while preserving existing proficiency levels
    const { data: currentSkillsData, error: fetchSkillsError } = await client
      .from('student_skills')
      .select('normalized_key, level')
      .eq('account_id', accountId)
      .eq('student_profile_id', profileId);

    if (fetchSkillsError) {
      return { ok: false, errorMessage: fetchSkillsError.message };
    }

    const levelMap = new Map<string, SkillLevel>();
    for (const [k, v] of Object.entries(existingSkillLevels)) {
      if (VALID_SKILL_LEVELS.has(v)) levelMap.set(normalizeSkillKey(k), v);
    }
    for (const row of (currentSkillsData ?? []) as Array<{
      normalized_key: string;
      level: SkillLevel;
    }>) {
      if (VALID_SKILL_LEVELS.has(row.level)) {
        levelMap.set(normalizeSkillKey(row.normalized_key), row.level);
      }
    }

    const desiredSkills = sanitized.skills
      .map((name) => ({
        account_id: accountId,
        student_profile_id: profileId,
        skill_name: name,
        normalized_key: normalizeSkillKey(name),
        level: levelMap.get(normalizeSkillKey(name)) ?? ('Beginner' as SkillLevel),
      }))
      .filter((row) => Boolean(row.normalized_key));

    const desiredSkillKeys = new Set(desiredSkills.map((s) => s.normalized_key));
    const keysToDelete = ((currentSkillsData ?? []) as Array<{ normalized_key: string }>)
      .map((r) => normalizeSkillKey(r.normalized_key))
      .filter((k) => !desiredSkillKeys.has(k));

    if (keysToDelete.length > 0) {
      const { error: delSkillErr } = await client
        .from('student_skills')
        .delete()
        .eq('account_id', accountId)
        .eq('student_profile_id', profileId)
        .in('normalized_key', keysToDelete);
      if (delSkillErr) {
        return { ok: false, errorMessage: delSkillErr.message };
      }
    }

    if (desiredSkills.length > 0) {
      const { error: upsertSkillErr } = await client
        .from('student_skills')
        .upsert(desiredSkills, {
          onConflict: 'student_profile_id,normalized_key',
        });
      if (upsertSkillErr) {
        return { ok: false, errorMessage: upsertSkillErr.message };
      }
    }
  }

  if (!arraysEqual(sanitized.interests, previousProfile?.interests)) {
    const { data: currentIntData, error: fetchIntErr } = await client
      .from('student_interests')
      .select('interest_label')
      .eq('account_id', accountId)
      .eq('student_profile_id', profileId);
    if (fetchIntErr) {
      return { ok: false, errorMessage: fetchIntErr.message };
    }

    const existingInterests = new Set(
      ((currentIntData ?? []) as Array<{ interest_label: string }>).map(
        (r) => r.interest_label,
      ),
    );
    const desiredInterests = new Set(sanitized.interests);
    const toRemove = [...existingInterests].filter((x) => !desiredInterests.has(x));
    const toAdd = sanitized.interests.filter((x) => !existingInterests.has(x));

    if (toRemove.length > 0) {
      const { error: delIntErr } = await client
        .from('student_interests')
        .delete()
        .eq('account_id', accountId)
        .eq('student_profile_id', profileId)
        .in('interest_label', toRemove);
      if (delIntErr) {
        return { ok: false, errorMessage: delIntErr.message };
      }
    }
    if (toAdd.length > 0) {
      const { error: insIntErr } = await client.from('student_interests').insert(
        toAdd.map((interest_label) => ({
          account_id: accountId,
          student_profile_id: profileId,
          interest_label,
        })),
      );
      if (insIntErr) {
        return { ok: false, errorMessage: insIntErr.message };
      }
    }
  }

  if (!arraysEqual(sanitized.goals, previousProfile?.goals)) {
    // Reconcile career goals (never touch goal_type = 'learning')
    const { data: currentGoalData, error: fetchGoalErr } = await client
      .from('student_goals')
      .select('id, title')
      .eq('account_id', accountId)
      .eq('student_profile_id', profileId)
      .eq('goal_type', 'career');
    if (fetchGoalErr) {
      return { ok: false, errorMessage: fetchGoalErr.message };
    }

    const existingGoals = (currentGoalData ?? []) as Array<{ id: string; title: string }>;
    const desiredGoalTitles = new Set(sanitized.goals);
    const existingGoalTitles = new Set(existingGoals.map((g) => g.title));

    const goalIdsToRemove = existingGoals
      .filter((g) => !desiredGoalTitles.has(g.title))
      .map((g) => g.id);
    const goalsToAdd = sanitized.goals.filter((t) => !existingGoalTitles.has(t));

    if (goalIdsToRemove.length > 0) {
      const { error: delGoalErr } = await client
        .from('student_goals')
        .delete()
        .eq('account_id', accountId)
        .eq('student_profile_id', profileId)
        .eq('goal_type', 'career')
        .in('id', goalIdsToRemove);
      if (delGoalErr) {
        return { ok: false, errorMessage: delGoalErr.message };
      }
    }
    if (goalsToAdd.length > 0) {
      const { error: insGoalErr } = await client.from('student_goals').insert(
        goalsToAdd.map((title) => ({
          account_id: accountId,
          student_profile_id: profileId,
          goal_type: 'career',
          title,
        })),
      );
      if (insGoalErr) {
        return { ok: false, errorMessage: insGoalErr.message };
      }
    }
  }

  return { ok: true, data: sanitized };
}

export async function renameStudentSkill(
  client: SupabaseClient,
  accountId: string,
  profileId: string,
  oldName: string,
  newName: string,
  level: SkillLevel,
): Promise<SupabaseResult<void>> {
  const oldKey = normalizeSkillKey(oldName);
  const newKey = normalizeSkillKey(newName);
  if (!newKey) return { ok: false, errorMessage: 'Invalid skill name.' };

  if (oldKey && oldKey !== newKey) {
    const { error: delErr } = await client
      .from('student_skills')
      .delete()
      .eq('account_id', accountId)
      .eq('student_profile_id', profileId)
      .eq('normalized_key', oldKey);
    if (delErr) {
      return { ok: false, errorMessage: delErr.message };
    }
  }

  return upsertStudentSkill(client, accountId, profileId, newName, level);
}

export async function upsertStudentSkill(
  client: SupabaseClient,
  accountId: string,
  profileId: string,
  skillName: string,
  level: SkillLevel,
): Promise<SupabaseResult<void>> {
  const normalized_key = normalizeSkillKey(skillName);
  if (!normalized_key) return { ok: false, errorMessage: 'Invalid skill name.' };

  const { error } = await client.from('student_skills').upsert(
    {
      account_id: accountId,
      student_profile_id: profileId,
      skill_name: skillName.trim().slice(0, 100),
      normalized_key,
      level,
    },
    { onConflict: 'student_profile_id,normalized_key' },
  );

  return error ? { ok: false, errorMessage: error.message } : { ok: true };
}

export async function deleteStudentSkill(
  client: SupabaseClient,
  accountId: string,
  profileId: string,
  skillName: string,
): Promise<SupabaseResult<void>> {
  const normalized_key = normalizeSkillKey(skillName);
  if (!normalized_key) return { ok: true };

  const { error } = await client
    .from('student_skills')
    .delete()
    .eq('account_id', accountId)
    .eq('student_profile_id', profileId)
    .eq('normalized_key', normalized_key);

  return error ? { ok: false, errorMessage: error.message } : { ok: true };
}

export async function toggleSavedOpportunityInSupabase(
  client: SupabaseClient,
  accountId: string,
  profileId: string,
  opportunityId: string,
  shouldSave: boolean,
): Promise<SupabaseResult<void>> {
  if (shouldSave) {
    const { error } = await client.from('saved_opportunities').upsert(
      {
        account_id: accountId,
        student_profile_id: profileId,
        opportunity_id: opportunityId,
        opportunity_ref: opportunityId,
      },
      { onConflict: 'student_profile_id,opportunity_ref' },
    );
    return error ? { ok: false, errorMessage: error.message } : { ok: true };
  }

  const { error } = await client
    .from('saved_opportunities')
    .delete()
    .eq('account_id', accountId)
    .eq('student_profile_id', profileId)
    .eq('opportunity_ref', opportunityId);

  return error ? { ok: false, errorMessage: error.message } : { ok: true };
}

export async function upsertApplicationInSupabase(
  client: SupabaseClient,
  accountId: string,
  profileId: string,
  record: ApplicationRecord,
): Promise<SupabaseResult<void>> {
  const { error } = await client.from('applications').upsert(
    {
      account_id: accountId,
      student_profile_id: profileId,
      opportunity_id: record.opportunityId,
      opportunity_ref: record.opportunityId,
      status: record.status,
      checklist_items: record.checklistItems,
      personal_notes: record.personalNotes.slice(0, 1000),
    },
    { onConflict: 'student_profile_id,opportunity_ref' },
  );

  return error ? { ok: false, errorMessage: error.message } : { ok: true };
}

export async function setReadinessStepInSupabase(
  client: SupabaseClient,
  accountId: string,
  profileId: string,
  stepId: string,
  title: string,
  completed: boolean,
): Promise<SupabaseResult<void>> {
  const step_key = `${READINESS_STEP_KEY_PREFIX}${stepId}`;
  const { error } = await client.from('learning_progress').upsert(
    {
      account_id: accountId,
      student_profile_id: profileId,
      goal_id: null,
      step_key,
      title: title.slice(0, 200),
      completed,
    },
    { onConflict: 'student_profile_id,step_key' },
  );

  return error ? { ok: false, errorMessage: error.message } : { ok: true };
}

export async function createLearningGoalInSupabase(
  client: SupabaseClient,
  accountId: string,
  profileId: string,
  title: string,
): Promise<SupabaseResult<PersonalLearningGoal>> {
  const cleaned = title.trim().slice(0, 160);
  if (!cleaned) return { ok: false, errorMessage: 'Goal title cannot be empty.' };

  const { data, error } = await client
    .from('student_goals')
    .insert({
      account_id: accountId,
      student_profile_id: profileId,
      goal_type: 'learning',
      title: cleaned,
    })
    .select('id, title')
    .single();

  if (error || !data) {
    return {
      ok: false,
      errorMessage: error?.message || 'Unable to create learning goal.',
    };
  }

  return {
    ok: true,
    data: { id: (data as { id: string }).id, title: cleaned, tasks: [] },
  };
}

export async function deleteLearningGoalInSupabase(
  client: SupabaseClient,
  accountId: string,
  profileId: string,
  goalId: string,
): Promise<SupabaseResult<void>> {
  const { error } = await client
    .from('student_goals')
    .delete()
    .eq('account_id', accountId)
    .eq('student_profile_id', profileId)
    .eq('goal_type', 'learning')
    .eq('id', goalId);

  return error ? { ok: false, errorMessage: error.message } : { ok: true };
}

export async function createLearningTaskInSupabase(
  client: SupabaseClient,
  accountId: string,
  profileId: string,
  goalId: string,
  title: string,
): Promise<SupabaseResult<PersonalLearningTask>> {
  const cleaned = title.trim().slice(0, 160);
  if (!cleaned) return { ok: false, errorMessage: 'Task title cannot be empty.' };

  const taskUuid =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const step_key = `${LEARNING_TASK_KEY_PREFIX}${taskUuid}`;

  const { data, error } = await client
    .from('learning_progress')
    .insert({
      account_id: accountId,
      student_profile_id: profileId,
      goal_id: goalId,
      step_key,
      title: cleaned,
      completed: false,
    })
    .select('id, title, completed')
    .single();

  if (error || !data) {
    return {
      ok: false,
      errorMessage: error?.message || 'Unable to create learning task.',
    };
  }

  const row = data as { id: string; title: string; completed: boolean };
  return {
    ok: true,
    data: { id: row.id, title: row.title, completed: row.completed },
  };
}

export async function toggleLearningTaskInSupabase(
  client: SupabaseClient,
  accountId: string,
  profileId: string,
  taskId: string,
  completed: boolean,
): Promise<SupabaseResult<void>> {
  const { error } = await client
    .from('learning_progress')
    .update({ completed })
    .eq('account_id', accountId)
    .eq('student_profile_id', profileId)
    .eq('id', taskId);

  return error ? { ok: false, errorMessage: error.message } : { ok: true };
}

export async function deleteLearningTaskInSupabase(
  client: SupabaseClient,
  accountId: string,
  profileId: string,
  taskId: string,
): Promise<SupabaseResult<void>> {
  const { error } = await client
    .from('learning_progress')
    .delete()
    .eq('account_id', accountId)
    .eq('student_profile_id', profileId)
    .eq('id', taskId);

  return error ? { ok: false, errorMessage: error.message } : { ok: true };
}

export async function createStudentProfileInSupabase(
  client: SupabaseClient,
  accountId: string,
  input: { displayName: string; educationStage?: EducationStage },
): Promise<SupabaseResult<StudentProfileSummary>> {
  const displayName = input.displayName.trim().slice(0, 80);
  if (!displayName) {
    return { ok: false, errorMessage: 'Profile name is required.' };
  }

  const { data, error } = await client
    .from('student_profiles')
    .insert({
      account_id: accountId,
      display_name: displayName,
      education_stage: input.educationStage ?? 'Undergraduate',
      is_default: false,
      onboarded: false,
    })
    .select('*')
    .single();

  if (error || !data) {
    return {
      ok: false,
      errorMessage:
        error?.message || 'Unable to create additional student profile.',
    };
  }

  const createdRow = data as StudentProfileRow;

  // Initialize unpublished portfolio_settings for the new profile
  const { error: portfolioError } = await client
    .from('portfolio_settings')
    .insert({
      student_profile_id: createdRow.id,
      account_id: accountId,
      is_published: false,
    });

  if (portfolioError) {
    // Best-effort cleanup of the partially initialized profile row
    await client
      .from('student_profiles')
      .delete()
      .eq('account_id', accountId)
      .eq('id', createdRow.id);

    return {
      ok: false,
      errorMessage:
        portfolioError.message ||
        'Unable to initialize portfolio settings for the new profile.',
    };
  }

  return {
    ok: true,
    data: mapStudentProfileSummary(createdRow),
  };
}

export async function deleteStudentProfileInSupabase(
  client: SupabaseClient,
  accountId: string,
  profileId: string,
): Promise<SupabaseResult<void>> {
  const profilesRes = await loadAccountProfiles(client, accountId);
  if (!profilesRes.ok || !profilesRes.data) {
    return {
      ok: false,
      errorMessage:
        profilesRes.errorMessage || 'Unable to verify student profiles before deletion.',
    };
  }

  const profiles = profilesRes.data;
  if (profiles.length <= 1) {
    return {
      ok: false,
      errorMessage: 'Cannot delete your only remaining student profile.',
    };
  }

  const target = profiles.find((p) => p.id === profileId);
  if (!target) {
    return {
      ok: false,
      errorMessage: 'Student profile not found for this account.',
    };
  }

  if (target.isDefault) {
    return {
      ok: false,
      errorMessage:
        'Cannot delete the active default profile. Switch to another profile first.',
    };
  }

  const { error } = await client
    .from('student_profiles')
    .delete()
    .eq('account_id', accountId)
    .eq('id', profileId)
    .eq('is_default', false);

  return error ? { ok: false, errorMessage: error.message } : { ok: true };
}

export interface PendingNoteEntry {
  accountId: string;
  profileId: string;
  record: ApplicationRecord;
}

/**
 * Flushes pending debounced application-note writes using each entry's original
 * accountId and profileId so sign-out or profile switches never discard or redirect notes.
 */
export async function flushPendingNoteEntries(
  client: SupabaseClient,
  entries: PendingNoteEntry[],
): Promise<SupabaseResult<void>> {
  if (entries.length === 0) return { ok: true };

  const results = await Promise.all(
    entries.map((entry) =>
      upsertApplicationInSupabase(
        client,
        entry.accountId,
        entry.profileId,
        entry.record,
      ),
    ),
  );

  const firstFailure = results.find((r) => !r.ok);
  if (firstFailure) {
    return {
      ok: false,
      errorMessage:
        firstFailure.errorMessage || 'Failed to flush pending application notes.',
    };
  }
  return { ok: true };
}

export async function switchDefaultStudentProfileInSupabase(
  client: SupabaseClient,
  profileId: string,
): Promise<SupabaseResult<string>> {
  const { data, error } = await client.rpc('switch_default_student_profile', {
    p_profile_id: profileId,
  });

  if (error) {
    return {
      ok: false,
      errorMessage: error.message || 'Unable to switch active student profile.',
    };
  }

  return {
    ok: true,
    data: typeof data === 'string' ? data : profileId,
  };
}
