import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  LEARNING_TASK_KEY_PREFIX,
  READINESS_STEP_KEY_PREFIX,
  createLearningGoalInSupabase,
  createLearningTaskInSupabase,
  createStudentProfileInSupabase,
  deleteLearningGoalInSupabase,
  deleteLearningTaskInSupabase,
  deleteStudentProfileInSupabase,
  deleteStudentSkill,
  flushPendingNoteEntries,
  loadDefaultStudentProfile,
  loadSupabaseWorkspace,
  mapRowToApplicationRecord,
  mapRowsToPersonalLearning,
  mapRowsToStudentProfile,
  renameStudentSkill,
  saveStudentProfile,
  setReadinessStepInSupabase,
  switchDefaultStudentProfileInSupabase,
  toggleLearningTaskInSupabase,
  toggleSavedOpportunityInSupabase,
  upsertApplicationInSupabase,
  upsertStudentSkill,
  type StudentProfileRow,
} from '../src/lib/storage/supabaseWorkspace.ts';
import {
  createCleanStudentProfile,
  createNeutralWorkspaceSnapshot,
  describePersistenceMode,
  hydrateWorkspaceForMode,
} from '../src/lib/storage/workspaceIsolation.ts';

interface RecordedOp {
  table: string;
  action: 'select' | 'insert' | 'update' | 'upsert' | 'delete';
  filters: Array<[string, unknown]>;
  payload?: unknown;
}

function makeProfileRow(overrides: Partial<StudentProfileRow> = {}): StudentProfileRow {
  return {
    id: 'profile-1',
    account_id: 'account-1',
    display_name: 'Aarav',
    contact_email: 'aarav@example.com',
    education_stage: 'Undergraduate',
    class_or_course: 'B.Tech',
    specialization: 'Computer Science',
    year_of_study: '2nd Year',
    institution: 'NIT',
    graduation_year: '2028',
    academic_score_type: 'percentage',
    academic_score_value: '88.50',
    experience_projects: ['Built a CLI tool'],
    preferred_categories: ['Internship', 'Research'],
    location: 'Karnataka',
    preferred_mode: 'Remote',
    funding_focus: 'Funded / Stipend',
    availability: 'Summer 2027',
    is_default: true,
    onboarded: true,
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
    ...overrides,
  };
}

function makeMockClient(
  handlers: Record<
    string,
    (op: RecordedOp) => { data: unknown; error: { message: string } | null }
  >,
) {
  const ops: RecordedOp[] = [];
  const client = {
    from(table: string) {
      const op: RecordedOp = { table, action: 'select', filters: [] };
      const builder = {
        select: () => builder,
        insert: (payload: unknown) => {
          op.action = 'insert';
          op.payload = payload;
          return builder;
        },
        update: (payload: unknown) => {
          op.action = 'update';
          op.payload = payload;
          return builder;
        },
        upsert: (payload: unknown) => {
          op.action = 'upsert';
          op.payload = payload;
          return builder;
        },
        delete: () => {
          op.action = 'delete';
          return builder;
        },
        eq: (col: string, val: unknown) => {
          op.filters.push([col, val]);
          return builder;
        },
        in: (col: string, val: unknown) => {
          op.filters.push([`in:${col}`, val]);
          return builder;
        },
        order: () => builder,
        single: () => {
          ops.push(op);
          return Promise.resolve(
            handlers[table]?.(op) ?? { data: null, error: null },
          );
        },
        maybeSingle: () => {
          ops.push(op);
          return Promise.resolve(
            handlers[table]?.(op) ?? { data: null, error: null },
          );
        },
        then: (resolve: (v: unknown) => void, reject?: (e: unknown) => void) => {
          ops.push(op);
          return Promise.resolve(
            handlers[table]?.(op) ?? { data: [], error: null },
          ).then(resolve, reject);
        },
      };
      return builder;
    },
  } as unknown as SupabaseClient;

  return { client, ops };
}

describe('Phase 2C Stage 1 — Supabase Workspace Repository', () => {
  it('maps student_profiles + child rows to StudentProfile including year_of_study', () => {
    const profile = mapRowsToStudentProfile(
      makeProfileRow(),
      [
        {
          id: 'sk-1',
          account_id: 'account-1',
          student_profile_id: 'profile-1',
          skill_name: 'Python',
          normalized_key: 'python',
          level: 'Advanced',
          updated_at: '2026-12-01T00:00:00Z',
        },
      ],
      [{ id: 'in-1', account_id: 'account-1', student_profile_id: 'profile-1', interest_label: 'AI' }],
      [
        {
          id: 'g-1',
          account_id: 'account-1',
          student_profile_id: 'profile-1',
          goal_type: 'career',
          title: 'First Internship',
          created_at: '2026-12-01T00:00:00Z',
        },
        {
          id: 'g-2',
          account_id: 'account-1',
          student_profile_id: 'profile-1',
          goal_type: 'learning',
          title: 'Learn SQL',
          created_at: '2026-12-01T00:00:00Z',
        },
      ],
    );

    assert.equal(profile.displayName, 'Aarav');
    assert.equal(profile.yearOfStudy, '2nd Year');
    assert.equal(profile.academicScoreValue, 88.5);
    assert.deepEqual(profile.skills, ['Python']);
    assert.deepEqual(profile.interests, ['AI']);
    assert.deepEqual(profile.goals, ['First Internship']);
  });

  it('separates readiness steps from learning goal tasks when mapping learning_progress', () => {
    const { personalLearning, completedReadinessStepIds } =
      mapRowsToPersonalLearning(
        [
          {
            id: 'sk-1',
            account_id: 'account-1',
            student_profile_id: 'profile-1',
            skill_name: 'Python',
            normalized_key: 'python',
            level: 'Intermediate',
            updated_at: '2026-12-01T00:00:00Z',
          },
        ],
        [
          {
            id: 'goal-learn-1',
            account_id: 'account-1',
            student_profile_id: 'profile-1',
            goal_type: 'learning',
            title: 'Master Git',
            created_at: '2026-12-01T00:00:00Z',
          },
        ],
        [
          {
            id: 'lp-ready-1',
            account_id: 'account-1',
            student_profile_id: 'profile-1',
            goal_id: null,
            step_key: `${READINESS_STEP_KEY_PREFIX}rp-1`,
            title: 'Practice JS',
            completed: true,
            updated_at: '2026-12-01T00:00:00Z',
          },
          {
            id: 'lp-task-1',
            account_id: 'account-1',
            student_profile_id: 'profile-1',
            goal_id: 'goal-learn-1',
            step_key: 'task:1',
            title: 'Open first PR',
            completed: false,
            updated_at: '2026-12-01T00:00:00Z',
          },
        ],
      );

    assert.deepEqual(completedReadinessStepIds, ['rp-1']);
    assert.equal(personalLearning.skillLevels.python, 'Intermediate');
    assert.equal(personalLearning.goals.length, 1);
    assert.equal(personalLearning.goals[0]?.tasks[0]?.title, 'Open first PR');
  });

  it('loadDefaultStudentProfile returns an error and never auto-creates a profile when missing', async () => {
    const { client, ops } = makeMockClient({
      student_profiles: () => ({ data: null, error: null }),
    });

    const res = await loadDefaultStudentProfile(client, 'account-missing');
    assert.equal(res.ok, false);
    assert.ok(res.errorMessage);
    assert.equal(ops.some((op) => op.action === 'insert'), false);
  });

  it('loadSupabaseWorkspace scopes every query to both account_id and student_profile_id', async () => {
    const profileRow = makeProfileRow();
    const { client, ops } = makeMockClient({
      student_profiles: () => ({ data: [profileRow], error: null }),
      student_skills: () => ({ data: [], error: null }),
      student_interests: () => ({ data: [], error: null }),
      student_goals: () => ({ data: [], error: null }),
      saved_opportunities: () => ({
        data: [
          {
            id: 's1',
            account_id: 'account-1',
            student_profile_id: 'profile-1',
            opportunity_id: 'dst-inspire-she',
            opportunity_ref: 'dst-inspire-she',
            created_at: '2026-12-01T00:00:00Z',
          },
        ],
        error: null,
      }),
      applications: () => ({ data: [], error: null }),
      learning_progress: () => ({ data: [], error: null }),
    });

    // Return single object on .eq('id', ...)
    const singleHandledClient = {
      from(table: string) {
        const base = client.from(table) as unknown as Record<string, unknown>;
        if (table === 'student_profiles') {
          const origSingle = base.single as () => Promise<unknown>;
          base.single = async () => {
            await origSingle();
            return { data: profileRow, error: null };
          };
        }
        return base;
      },
    } as unknown as SupabaseClient;

    const res = await loadSupabaseWorkspace(singleHandledClient, 'account-1');
    assert.equal(res.ok, true);
    assert.equal(res.data?.profileId, 'profile-1');
    assert.deepEqual(res.data?.savedIds, ['dst-inspire-she']);

    const childTables = [
      'student_skills',
      'student_interests',
      'student_goals',
      'saved_opportunities',
      'applications',
      'learning_progress',
    ];
    for (const t of childTables) {
      const op = ops.find((o) => o.table === t);
      assert.ok(op, `Expected query on ${t}`);
      assert.ok(
        op.filters.some(([k, v]) => k === 'account_id' && v === 'account-1'),
        `${t} missing account_id filter`,
      );
      assert.ok(
        op.filters.some(([k, v]) => k === 'student_profile_id' && v === 'profile-1'),
        `${t} missing student_profile_id filter`,
      );
    }
  });

  it('saveStudentProfile preserves existing skill proficiency levels and only reconciles career goals', async () => {
    const { client, ops } = makeMockClient({
      student_skills: (op) => {
        if (op.action === 'select') {
          return {
            data: [{ normalized_key: 'python', level: 'Advanced' }],
            error: null,
          };
        }
        return { data: null, error: null };
      },
      student_goals: (op) => {
        if (op.action === 'select') {
          return {
            data: [{ id: 'g-old', title: 'Old Career Goal' }],
            error: null,
          };
        }
        return { data: null, error: null };
      },
    });

    const profile = {
      ...createCleanStudentProfile('aarav@example.com'),
      displayName: 'Aarav',
      skills: ['Python', 'SQL'],
      interests: ['Research'],
      goals: ['First Internship'],
      onboarded: true,
    };

    const res = await saveStudentProfile(client, 'account-1', 'profile-1', profile);
    assert.equal(res.ok, true);

    const skillUpsert = ops.find(
      (o) => o.table === 'student_skills' && o.action === 'upsert',
    );
    assert.ok(skillUpsert);
    const upsertedRows = skillUpsert.payload as Array<{
      normalized_key: string;
      level: string;
    }>;
    assert.equal(
      upsertedRows.find((r) => r.normalized_key === 'python')?.level,
      'Advanced',
    );
    assert.equal(
      upsertedRows.find((r) => r.normalized_key === 'sql')?.level,
      'Beginner',
    );

    const goalDelete = ops.find(
      (o) => o.table === 'student_goals' && o.action === 'delete',
    );
    assert.ok(
      goalDelete?.filters.some(([k, v]) => k === 'goal_type' && v === 'career'),
    );
  });

  it('scopes saved, application, and readiness writes and surfaces errors cleanly', async () => {
    const { client: okClient, ops } = makeMockClient({});
    const saveRes = await toggleSavedOpportunityInSupabase(
      okClient,
      'account-1',
      'profile-1',
      'dst-inspire-she',
      true,
    );
    assert.equal(saveRes.ok, true);

    const appRes = await upsertApplicationInSupabase(
      okClient,
      'account-1',
      'profile-1',
      mapRowToApplicationRecord({
        id: 'a1',
        account_id: 'account-1',
        student_profile_id: 'profile-1',
        opportunity_id: 'dst-inspire-she',
        opportunity_ref: 'dst-inspire-she',
        status: 'Preparing',
        checklist_items: [],
        personal_notes: 'Drafting SOP',
        updated_at: '2026-12-01T00:00:00Z',
      }),
    );
    assert.equal(appRes.ok, true);

    const { client: errClient } = makeMockClient({
      learning_progress: () => ({
        data: null,
        error: { message: 'RLS policy violation' },
      }),
    });
    const readyRes = await setReadinessStepInSupabase(
      errClient,
      'account-1',
      'profile-1',
      'rp-1',
      'Practice JS',
      true,
    );
    assert.equal(readyRes.ok, false);
    assert.equal(readyRes.errorMessage, 'RLS policy violation');
    assert.equal(ops.length, 2);
  });

  it('hydrates authenticated workspace from Supabase and surfaces workspaceError on failure without demo fallback', async () => {
    const fakeClient = {} as SupabaseClient;
    const hydrated = await hydrateWorkspaceForMode('authenticated', {
      userId: 'account-1',
      userEmail: 'aarav@example.com',
      supabaseClient: fakeClient,
      deps: {
        loadSupabaseCatalogue: async () => ({
          status: 'empty',
          opportunities: [],
          source: 'supabase',
        }),
        loadSupabaseWorkspace: async () => ({
          ok: true,
          data: {
            profileId: 'profile-1',
            profiles: [],
            profile: {
              ...createCleanStudentProfile('aarav@example.com'),
              displayName: 'Aarav',
              yearOfStudy: '3rd Year',
              onboarded: true,
            },
            savedIds: [],
            applications: [],
            completedReadinessStepIds: [],
            personalLearning: { skillLevels: { python: 'Advanced' }, goals: [] },
          },
        }),
      },
    });

    assert.equal(hydrated.backendMode, 'supabase');
    assert.equal(hydrated.activeProfileId, 'profile-1');
    assert.equal(hydrated.profile.displayName, 'Aarav');
    assert.equal(hydrated.profile.yearOfStudy, '3rd Year');
    assert.equal(hydrated.personalLearning.skillLevels.python, 'Advanced');
    assert.equal(hydrated.workspaceError, null);

    const errored = await hydrateWorkspaceForMode('authenticated', {
      userId: 'account-1',
      userEmail: 'aarav@example.com',
      supabaseClient: fakeClient,
      deps: {
        loadSupabaseCatalogue: async () => ({
          status: 'empty',
          opportunities: [],
          source: 'supabase',
        }),
        loadSupabaseWorkspace: async () => ({
          ok: false,
          errorMessage: 'Profile lookup failed',
        }),
      },
    });

    assert.equal(errored.activeProfileId, null);
    assert.equal(errored.profile.displayName, '');
    assert.equal(errored.workspaceError, 'Profile lookup failed');
  });

  it('persists year_of_study, diffs interests and career goals safely, and skips unchanged child tables', async () => {
    const { client, ops } = makeMockClient({
      student_interests: (op) =>
        op.action === 'select'
          ? { data: [{ interest_label: 'AI' }], error: null }
          : { data: null, error: null },
      student_goals: (op) =>
        op.action === 'select'
          ? {
              data: [{ id: 'g-old', title: 'Old Goal' }],
              error: null,
            }
          : { data: null, error: null },
    });

    const previous = {
      ...createCleanStudentProfile('aarav@example.com'),
      displayName: 'Aarav',
      yearOfStudy: '2nd Year',
      skills: ['Python'],
      interests: ['AI'],
      goals: ['Old Goal'],
    };

    // Unrelated update (only displayName and yearOfStudy changed) must not touch skills, interests, or goals
    const resUnchanged = await saveStudentProfile(
      client,
      'account-1',
      'profile-1',
      { ...previous, displayName: 'Aarav Sharma', yearOfStudy: '3rd Year' },
      { python: 'Advanced' },
      previous,
    );
    assert.equal(resUnchanged.ok, true);
    const profileUpdate = ops.find(
      (o) => o.table === 'student_profiles' && o.action === 'update',
    );
    assert.equal(
      (profileUpdate?.payload as Record<string, unknown>)?.year_of_study,
      '3rd Year',
    );
    assert.equal(ops.some((o) => o.table === 'student_skills'), false);
    assert.equal(ops.some((o) => o.table === 'student_interests'), false);
    assert.equal(ops.some((o) => o.table === 'student_goals'), false);

    // Changing interests and career goals diffs cleanly and filters goal_type = 'career'
    const resChanged = await saveStudentProfile(
      client,
      'account-1',
      'profile-1',
      {
        ...previous,
        interests: ['AI', 'Robotics'],
        goals: ['New Career Goal'],
      },
      { python: 'Advanced' },
      previous,
    );
    assert.equal(resChanged.ok, true);
    const interestInsert = ops.find(
      (o) => o.table === 'student_interests' && o.action === 'insert',
    );
    assert.deepEqual(interestInsert?.payload, [
      {
        account_id: 'account-1',
        student_profile_id: 'profile-1',
        interest_label: 'Robotics',
      },
    ]);
    const goalDelete = ops.find(
      (o) => o.table === 'student_goals' && o.action === 'delete',
    );
    assert.ok(
      goalDelete?.filters.some(([k, v]) => k === 'goal_type' && v === 'career'),
    );
  });

  it('supports scoped skill upsert, rename, and delete with error surfacing', async () => {
    const { client, ops } = makeMockClient({});
    const up = await upsertStudentSkill(
      client,
      'account-1',
      'profile-1',
      'TypeScript',
      'Intermediate',
    );
    assert.equal(up.ok, true);

    const ren = await renameStudentSkill(
      client,
      'account-1',
      'profile-1',
      'TypeScript',
      'TS / React',
      'Advanced',
    );
    assert.equal(ren.ok, true);
    assert.ok(
      ops.some(
        (o) =>
          o.table === 'student_skills' &&
          o.action === 'delete' &&
          o.filters.some(([k, v]) => k === 'normalized_key' && v === 'typescript'),
      ),
    );

    const del = await deleteStudentSkill(
      client,
      'account-1',
      'profile-1',
      'TS / React',
    );
    assert.equal(del.ok, true);
    assert.ok(
      ops.every(
        (o) =>
          o.filters.length === 0 ||
          (o.filters.some(([k, v]) => k === 'account_id' && v === 'account-1') &&
            o.filters.some(([k, v]) => k === 'student_profile_id' && v === 'profile-1')),
      ),
    );
  });

  it('persists Stage 3 saved opportunities, applications, readiness steps, and learning goals/tasks scoped to account & profile', async () => {
    const { client, ops } = makeMockClient({
      student_goals: (op) =>
        op.action === 'insert'
          ? { data: { id: 'goal-uuid-1', title: 'Learn TypeScript' }, error: null }
          : { data: null, error: null },
      learning_progress: (op) =>
        op.action === 'insert'
          ? { data: { id: 'task-uuid-1', title: 'Finish handbook', completed: false }, error: null }
          : { data: null, error: null },
    });

    // Save & unsave opportunity
    const saveOk = await toggleSavedOpportunityInSupabase(
      client,
      'account-1',
      'profile-1',
      'dst-inspire-she',
      true,
    );
    const unsaveOk = await toggleSavedOpportunityInSupabase(
      client,
      'account-1',
      'profile-1',
      'dst-inspire-she',
      false,
    );
    assert.equal(saveOk.ok, true);
    assert.equal(unsaveOk.ok, true);

    // Application upsert with checklist & notes
    const appOk = await upsertApplicationInSupabase(client, 'account-1', 'profile-1', {
      opportunityId: 'dst-inspire-she',
      status: 'Applied',
      checklistItems: [{ id: 'c1', label: 'Upload marksheet', completed: true }],
      personalNotes: 'Submitted before deadline',
      updatedAt: '2026-12-02',
    });
    assert.equal(appOk.ok, true);

    // Readiness step uses readiness: prefix and goal_id = null
    const readyOk = await setReadinessStepInSupabase(
      client,
      'account-1',
      'profile-1',
      'rp-2',
      'Learn Git flow',
      true,
    );
    assert.equal(readyOk.ok, true);
    const readyUpsert = ops.find(
      (o) => o.table === 'learning_progress' && o.action === 'upsert',
    );
    assert.equal(
      (readyUpsert?.payload as Record<string, unknown>)?.step_key,
      `${READINESS_STEP_KEY_PREFIX}rp-2`,
    );
    assert.equal((readyUpsert?.payload as Record<string, unknown>)?.goal_id, null);

    // Learning goal & task CRUD (never touches goal_type = 'career')
    const goalRes = await createLearningGoalInSupabase(
      client,
      'account-1',
      'profile-1',
      'Learn TypeScript',
    );
    assert.equal(goalRes.ok, true);
    assert.equal(goalRes.data?.id, 'goal-uuid-1');

    const taskRes = await createLearningTaskInSupabase(
      client,
      'account-1',
      'profile-1',
      'goal-uuid-1',
      'Finish handbook',
    );
    assert.equal(taskRes.ok, true);
    assert.equal(taskRes.data?.id, 'task-uuid-1');
    const taskInsert = ops.find(
      (o) => o.table === 'learning_progress' && o.action === 'insert',
    );
    assert.ok(
      String((taskInsert?.payload as Record<string, unknown>)?.step_key).startsWith(
        LEARNING_TASK_KEY_PREFIX,
      ),
    );

    const toggleTaskOk = await toggleLearningTaskInSupabase(
      client,
      'account-1',
      'profile-1',
      'task-uuid-1',
      true,
    );
    assert.equal(toggleTaskOk.ok, true);

    const delTaskOk = await deleteLearningTaskInSupabase(
      client,
      'account-1',
      'profile-1',
      'task-uuid-1',
    );
    assert.equal(delTaskOk.ok, true);

    const delGoalOk = await deleteLearningGoalInSupabase(
      client,
      'account-1',
      'profile-1',
      'goal-uuid-1',
    );
    assert.equal(delGoalOk.ok, true);
    const delGoalOp = ops.find(
      (o) => o.table === 'student_goals' && o.action === 'delete',
    );
    assert.ok(
      delGoalOp?.filters.some(([k, v]) => k === 'goal_type' && v === 'learning'),
    );
  });

  it('surfaces errors cleanly on failed Stage 3 mutations without silent success', async () => {
    const { client } = makeMockClient({
      saved_opportunities: () => ({ data: null, error: { message: 'FK violation' } }),
      applications: () => ({ data: null, error: { message: 'Network error' } }),
      student_goals: () => ({ data: null, error: { message: 'RLS denied' } }),
    });

    const saveErr = await toggleSavedOpportunityInSupabase(
      client,
      'account-1',
      'profile-1',
      'missing-opp',
      true,
    );
    assert.equal(saveErr.ok, false);
    assert.equal(saveErr.errorMessage, 'FK violation');

    const appErr = await upsertApplicationInSupabase(client, 'account-1', 'profile-1', {
      opportunityId: 'dst-inspire-she',
      status: 'Preparing',
      checklistItems: [],
      personalNotes: '',
      updatedAt: '2026-12-02',
    });
    assert.equal(appErr.ok, false);
    assert.equal(appErr.errorMessage, 'Network error');

    const goalErr = await createLearningGoalInSupabase(
      client,
      'account-1',
      'profile-1',
      'My Goal',
    );
    assert.equal(goalErr.ok, false);
    assert.equal(goalErr.errorMessage, 'RLS denied');
  });

  it('creates a profile with portfolio_settings, cleans up on partial failure, and surfaces 5-profile limit errors', async () => {
    const newRow = makeProfileRow({
      id: 'profile-2',
      display_name: 'Research Track',
      is_default: false,
      onboarded: false,
    });
    const { client: okClient, ops: okOps } = makeMockClient({
      student_profiles: () => ({ data: newRow, error: null }),
      portfolio_settings: () => ({ data: null, error: null }),
    });

    const created = await createStudentProfileInSupabase(okClient, 'account-1', {
      displayName: 'Research Track',
      educationStage: 'Undergraduate',
    });
    assert.equal(created.ok, true);
    assert.equal(created.data?.id, 'profile-2');
    const portInsert = okOps.find((o) => o.table === 'portfolio_settings');
    assert.deepEqual(portInsert?.payload, {
      student_profile_id: 'profile-2',
      account_id: 'account-1',
      is_published: false,
    });

    // Partial failure: portfolio_settings fails -> deletes student_profiles row
    const { client: partialClient, ops: partialOps } = makeMockClient({
      student_profiles: () => ({ data: newRow, error: null }),
      portfolio_settings: () => ({
        data: null,
        error: { message: 'portfolio init failed' },
      }),
    });
    const partialRes = await createStudentProfileInSupabase(
      partialClient,
      'account-1',
      { displayName: 'Research Track' },
    );
    assert.equal(partialRes.ok, false);
    assert.equal(partialRes.errorMessage, 'portfolio init failed');
    assert.ok(
      partialOps.some(
        (o) =>
          o.table === 'student_profiles' &&
          o.action === 'delete' &&
          o.filters.some(([k, v]) => k === 'id' && v === 'profile-2'),
      ),
    );

    // 5-profile DB trigger error
    const { client: limitClient } = makeMockClient({
      student_profiles: () => ({
        data: null,
        error: { message: 'Maximum of 5 student profiles per account reached' },
      }),
    });
    const limitRes = await createStudentProfileInSupabase(
      limitClient,
      'account-1',
      { displayName: 'Profile 6' },
    );
    assert.equal(limitRes.ok, false);
    assert.ok(limitRes.errorMessage?.includes('Maximum of 5'));
  });

  it('prevents deleting active/default or last profile and deletes non-active profiles safely', async () => {
    const p1 = makeProfileRow({ id: 'profile-1', is_default: true });
    const p2 = makeProfileRow({ id: 'profile-2', is_default: false });

    // Last remaining profile blocked
    const { client: singleClient, ops: singleOps } = makeMockClient({
      student_profiles: () => ({ data: [p1], error: null }),
    });
    const lastDel = await deleteStudentProfileInSupabase(
      singleClient,
      'account-1',
      'profile-1',
    );
    assert.equal(lastDel.ok, false);
    assert.ok(lastDel.errorMessage?.includes('only remaining'));
    assert.equal(singleOps.some((o) => o.action === 'delete'), false);

    // Active/default profile blocked even when 2 profiles exist
    const { client: twoClient, ops: twoOps } = makeMockClient({
      student_profiles: () => ({ data: [p1, p2], error: null }),
    });
    const activeDel = await deleteStudentProfileInSupabase(
      twoClient,
      'account-1',
      'profile-1',
    );
    assert.equal(activeDel.ok, false);
    assert.ok(activeDel.errorMessage?.includes('active default'));
    assert.equal(twoOps.some((o) => o.action === 'delete'), false);

    // Non-active profile deletion succeeds scoped to account_id, id, is_default=false
    const nonActiveDel = await deleteStudentProfileInSupabase(
      twoClient,
      'account-1',
      'profile-2',
    );
    assert.equal(nonActiveDel.ok, true);
    const delOp = twoOps.find(
      (o) => o.table === 'student_profiles' && o.action === 'delete',
    );
    assert.ok(
      delOp?.filters.some(([k, v]) => k === 'account_id' && v === 'account-1') &&
        delOp?.filters.some(([k, v]) => k === 'id' && v === 'profile-2') &&
        delOp?.filters.some(([k, v]) => k === 'is_default' && v === false),
    );
  });

  it('switches default profile via atomic RPC and hydrates isolated profile list', async () => {
    let capturedRpc: { fn: string; args: unknown } | null = null;
    const rpcClient = {
      rpc: async (fn: string, args: unknown) => {
        capturedRpc = { fn, args };
        return { data: 'profile-2', error: null };
      },
    } as unknown as SupabaseClient;

    const switchRes = await switchDefaultStudentProfileInSupabase(
      rpcClient,
      'profile-2',
    );
    assert.equal(switchRes.ok, true);
    assert.equal(switchRes.data, 'profile-2');
    assert.deepEqual(capturedRpc, {
      fn: 'switch_default_student_profile',
      args: { p_profile_id: 'profile-2' },
    });

    const hydrated = await hydrateWorkspaceForMode('authenticated', {
      userId: 'account-1',
      userEmail: 'aarav@example.com',
      supabaseClient: rpcClient,
      deps: {
        loadSupabaseCatalogue: async () => ({
          status: 'empty',
          opportunities: [],
          source: 'supabase',
        }),
        loadSupabaseWorkspace: async () => ({
          ok: true,
          data: {
            profileId: 'profile-2',
            profiles: [
              {
                id: 'profile-1',
                accountId: 'account-1',
                displayName: 'Primary',
                educationStage: 'Undergraduate',
                isDefault: false,
                onboarded: true,
                createdAt: '',
                updatedAt: '',
              },
              {
                id: 'profile-2',
                accountId: 'account-1',
                displayName: 'Research',
                educationStage: 'Postgraduate',
                isDefault: true,
                onboarded: false,
                createdAt: '',
                updatedAt: '',
              },
            ],
            profile: createCleanStudentProfile('aarav@example.com'),
            savedIds: [],
            applications: [],
            completedReadinessStepIds: [],
            personalLearning: { skillLevels: {}, goals: [] },
          },
        }),
      },
    });

    assert.equal(hydrated.activeProfileId, 'profile-2');
    assert.equal(hydrated.profiles.length, 2);
    assert.deepEqual(hydrated.savedIds, []);
    assert.deepEqual(hydrated.applications, []);
  });

  it('Stage 5 (mocked): enforces Account A vs Account B scoping, rejects cross-account switch, and clears across sign-out', async () => {
    // 1. Cross-account profile switch rejected by RPC ownership check
    const crossAccountRpc = {
      rpc: async () => ({
        data: null,
        error: { message: 'Student profile not found for authenticated account' },
      }),
    } as unknown as SupabaseClient;

    const denied = await switchDefaultStudentProfileInSupabase(
      crossAccountRpc,
      'account-a-profile-1',
    );
    assert.equal(denied.ok, false);
    assert.ok(denied.errorMessage?.includes('not found for authenticated account'));

    // 2. Account A -> sign-out (guest) -> Account B leaves zero Account A state
    const accountA = await hydrateWorkspaceForMode('authenticated', {
      userId: 'account-a',
      userEmail: 'a@example.com',
      supabaseClient: crossAccountRpc,
      deps: {
        loadSupabaseCatalogue: async () => ({
          status: 'empty',
          opportunities: [],
          source: 'supabase',
        }),
        loadSupabaseWorkspace: async (_c, accountId) => {
          assert.equal(accountId, 'account-a');
          return {
            ok: true,
            data: {
              profileId: 'a-prof-1',
              profiles: [],
              profile: {
                ...createCleanStudentProfile('a@example.com'),
                displayName: 'User A',
              },
              savedIds: ['dst-inspire-she'],
              applications: [],
              completedReadinessStepIds: ['rp-1'],
              personalLearning: { skillLevels: { python: 'Advanced' }, goals: [] },
            },
          };
        },
      },
    });
    assert.equal(accountA.profile.displayName, 'User A');
    assert.deepEqual(accountA.savedIds, ['dst-inspire-she']);

    const signedOutGuest = createNeutralWorkspaceSnapshot('', 'browser-local');
    assert.equal(signedOutGuest.profile.displayName, '');
    assert.deepEqual(signedOutGuest.savedIds, []);
    assert.deepEqual(signedOutGuest.completedReadinessStepIds, []);

    const accountB = await hydrateWorkspaceForMode('authenticated', {
      userId: 'account-b',
      userEmail: 'b@example.com',
      supabaseClient: crossAccountRpc,
      deps: {
        loadSupabaseCatalogue: async () => ({
          status: 'empty',
          opportunities: [],
          source: 'supabase',
        }),
        loadSupabaseWorkspace: async (_c, accountId) => {
          assert.equal(accountId, 'account-b');
          return {
            ok: true,
            data: {
              profileId: 'b-prof-1',
              profiles: [],
              profile: {
                ...createCleanStudentProfile('b@example.com'),
                displayName: 'User B',
              },
              savedIds: [],
              applications: [],
              completedReadinessStepIds: [],
              personalLearning: { skillLevels: {}, goals: [] },
            },
          };
        },
      },
    });
    assert.equal(accountB.profile.displayName, 'User B');
    assert.deepEqual(accountB.savedIds, []);
    assert.deepEqual(accountB.personalLearning.skillLevels, {});
  });

  it('Stage 5 (mocked): flushes pending notes to original account/profile and surfaces flush failures', async () => {
    const { client: okClient, ops } = makeMockClient({});
    const okRes = await flushPendingNoteEntries(okClient, [
      {
        accountId: 'account-a',
        profileId: 'profile-a1',
        record: {
          opportunityId: 'dst-inspire-she',
          status: 'Preparing',
          checklistItems: [],
          personalNotes: 'Unsaved note before sign-out',
          updatedAt: '2026-12-02',
        },
      },
    ]);
    assert.equal(okRes.ok, true);
    assert.equal(ops.length, 1);
    assert.equal(
      (ops[0]?.payload as Record<string, unknown>)?.account_id,
      'account-a',
    );
    assert.equal(
      (ops[0]?.payload as Record<string, unknown>)?.student_profile_id,
      'profile-a1',
    );
    assert.equal(
      (ops[0]?.payload as Record<string, unknown>)?.personal_notes,
      'Unsaved note before sign-out',
    );

    const { client: errClient } = makeMockClient({
      applications: () => ({
        data: null,
        error: { message: 'Note flush network failure' },
      }),
    });
    const errRes = await flushPendingNoteEntries(errClient, [
      {
        accountId: 'account-a',
        profileId: 'profile-a1',
        record: {
          opportunityId: 'dst-inspire-she',
          status: 'Preparing',
          checklistItems: [],
          personalNotes: 'Important note',
          updatedAt: '2026-12-02',
        },
      },
    ]);
    assert.equal(errRes.ok, false);
    assert.equal(errRes.errorMessage, 'Note flush network failure');
  });

  it('Stage 5: describes persistence mode accurately across authenticated, demo, and guest modes', () => {
    assert.ok(
      describePersistenceMode('authenticated', 'supabase').includes('Supabase'),
    );
    assert.ok(
      describePersistenceMode('demo', 'sqlite-api').includes('SQLite'),
    );
    assert.ok(
      describePersistenceMode('demo', 'browser-local').includes('localStorage'),
    );
    assert.ok(
      describePersistenceMode('guest', 'browser-local').includes('Guest'),
    );
  });
});
