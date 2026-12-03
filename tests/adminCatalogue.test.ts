import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  archiveSupabaseOpportunity,
  checkSupabaseAdminRole,
  createSupabaseOpportunity,
  deleteSupabaseOpportunity,
  fetchSupabaseAdminAuditLogs,
  fetchSupabaseAdminCatalogue,
  getAdminBackendTargetLabel,
  resolveAdminBackendMode,
  restoreSupabaseOpportunity,
  updateSupabaseOpportunity,
} from '../src/lib/storage/adminCatalogue.ts';
import {
  computeAdminReviewSummary,
  evaluateAdminReviewStatus,
} from '../src/lib/lifecycle/adminReview.ts';
import type { Opportunity } from '../src/types/opportunity.ts';

function makeDbRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'opp-supabase-1',
    title: 'Supabase Test Fellowship',
    organization: 'National Science Org',
    category: 'Fellowship',
    summary: 'Valid summary for Supabase admin repository test.',
    description: 'Detailed description for Supabase admin repository test.',
    education_stages: ['Undergraduate'],
    eligibility_criteria: [
      {
        id: 'c1',
        label: 'UG enrolled',
        field: 'educationStage',
        operator: 'in',
        expectedValue: 'Undergraduate',
        sourceReference: 'National Science Org',
        required: true,
      },
    ],
    required_skills: ['Research'],
    experience_recommended: false,
    benefits: ['Stipend'],
    deadline: '2027-02-15',
    deadline_note: '',
    location: 'New Delhi',
    mode: 'In-person',
    official_url: 'https://science.example.gov.in/apply',
    source_name: 'National Science Org',
    source_url: 'https://science.example.gov.in',
    verification_status: 'curated_pending',
    last_checked_at: '2026-12-03',
    is_demo: false,
    funding_type: 'Funded / Stipend',
    readiness_tags: ['Proposal'],
    interest_tags: ['Science'],
    is_archived: false,
    archived_at: null,
    cycle_open_date: '2027-01-01',
    cycle_label: '2027 Cycle',
    is_recurring: true,
    recurrence_pattern: 'annual',
    recurrence_config: {},
    deadline_confidence: 'verified_fixed_date',
    verification_notes: 'Checked official notice.',
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-03T00:00:00Z',
    ...overrides,
  };
}

function makeMockOpportunity(overrides: Partial<Opportunity> = {}): Opportunity {
  return {
    id: 'opp-supabase-1',
    title: 'Supabase Test Fellowship',
    organization: 'National Science Org',
    category: 'Fellowship',
    summary: 'Valid summary for Supabase admin repository test.',
    description: 'Detailed description for Supabase admin repository test.',
    educationStages: ['Undergraduate'],
    eligibilityCriteria: [
      {
        id: 'c1',
        label: 'UG enrolled',
        field: 'educationStage',
        operator: 'in',
        expectedValue: 'Undergraduate',
        sourceReference: 'National Science Org',
        required: true,
      },
    ],
    skills: ['Research'],
    experienceRecommended: false,
    benefits: ['Stipend'],
    deadline: '2027-02-15',
    location: 'New Delhi',
    mode: 'In-person',
    officialUrl: 'https://science.example.gov.in/apply',
    sourceName: 'National Science Org',
    sourceUrl: 'https://science.example.gov.in',
    verificationStatus: 'curated_pending',
    lastCheckedAt: '2026-12-03',
    isDemo: false,
    fundingType: 'Funded / Stipend',
    readinessTags: ['Proposal'],
    interestTags: ['Science'],
    isArchived: false,
    archivedAt: null,
    cycleOpenDate: '2027-01-01',
    cycleLabel: '2027 Cycle',
    isRecurring: true,
    recurrencePattern: 'annual',
    recurrenceConfig: {},
    deadlineConfidence: 'verified_fixed_date',
    verificationNotes: 'Checked official notice.',
    ...overrides,
  };
}

function makeSupabaseMock(
  handler: (table: string, op: string, payload?: unknown) => Promise<{
    data: unknown;
    error: { code?: string; message: string } | null;
  }> | { data: unknown; error: { code?: string; message: string } | null },
): SupabaseClient {
  return {
    from: (table: string) => {
      let currentOp = 'select';
      let currentPayload: unknown;
      const builder = {
        select: () => builder,
        insert: (p: unknown) => {
          currentOp = 'insert';
          currentPayload = p;
          return builder;
        },
        update: (p: unknown) => {
          currentOp = 'update';
          currentPayload = p;
          return builder;
        },
        delete: () => {
          currentOp = 'delete';
          return builder;
        },
        eq: () => builder,
        order: () => builder,
        limit: () => builder,
        maybeSingle: () =>
          Promise.resolve(handler(table, currentOp, currentPayload)),
        single: () => Promise.resolve(handler(table, currentOp, currentPayload)),
        then: (resolve: (val: unknown) => void, reject?: (err: unknown) => void) =>
          Promise.resolve(handler(table, currentOp, currentPayload)).then(
            resolve,
            reject,
          ),
      };
      return builder;
    },
  } as unknown as SupabaseClient;
}

describe('Phase 2F.3.4D Stage 2B — Supabase Admin Repository & Dual-Mode Selection', () => {
  it('resolves backend mode and target labels accurately across admin, curator, student, guest, and dev SQLite', () => {
    assert.equal(
      resolveAdminBackendMode({
        isSupabaseConfigured: true,
        authMode: 'authenticated',
        userId: 'user-1',
        supabaseRole: 'admin',
      }),
      'supabase',
    );
    assert.equal(
      resolveAdminBackendMode({
        isSupabaseConfigured: true,
        authMode: 'authenticated',
        userId: 'user-2',
        supabaseRole: 'curator',
      }),
      'supabase',
    );
    assert.equal(
      resolveAdminBackendMode({
        isSupabaseConfigured: true,
        authMode: 'authenticated',
        userId: 'user-3',
        supabaseRole: 'student',
      }),
      'forbidden',
    );
    assert.equal(
      resolveAdminBackendMode({
        isSupabaseConfigured: true,
        authMode: 'guest',
        userId: null,
      }),
      'unauthenticated',
    );
    assert.equal(
      resolveAdminBackendMode({
        isSupabaseConfigured: false,
        authMode: 'guest',
        userId: null,
      }),
      'sqlite',
    );
    assert.equal(
      resolveAdminBackendMode({
        isSupabaseConfigured: true,
        authMode: 'demo',
        userId: null,
      }),
      'sqlite',
    );

    assert.equal(
      getAdminBackendTargetLabel('supabase', 'https://yuonarhgtdjgqqisglvx.supabase.co'),
      'Supabase — Staging',
    );
    assert.equal(
      getAdminBackendTargetLabel('sqlite'),
      'Local SQLite — Development',
    );
    assert.match(getAdminBackendTargetLabel('forbidden'), /Restricted/i);
  });

  it('verifies admin and curator roles and rejects students, missing sessions, and role query errors', async () => {
    const missing = await checkSupabaseAdminRole(null, null);
    assert.equal(missing.ok, false);

    const adminClient = makeSupabaseMock(() => ({
      data: { role: 'admin' },
      error: null,
    }));
    const adminRes = await checkSupabaseAdminRole(adminClient, 'uid-admin');
    assert.equal(adminRes.ok, true);
    assert.equal(adminRes.role, 'admin');

    const curatorClient = makeSupabaseMock(() => ({
      data: { role: 'curator' },
      error: null,
    }));
    const curatorRes = await checkSupabaseAdminRole(curatorClient, 'uid-curator');
    assert.equal(curatorRes.ok, true);
    assert.equal(curatorRes.role, 'curator');

    const studentClient = makeSupabaseMock(() => ({
      data: { role: 'student' },
      error: null,
    }));
    const studentRes = await checkSupabaseAdminRole(studentClient, 'uid-student');
    assert.equal(studentRes.ok, false);
    assert.equal(studentRes.role, 'student');

    const rlsFailClient = makeSupabaseMock(() => ({
      data: null,
      error: { code: '42501', message: 'permission denied for account_roles' },
    }));
    const rlsRes = await checkSupabaseAdminRole(rlsFailClient, 'uid-any');
    assert.equal(rlsRes.ok, false);
    assert.match(rlsRes.error ?? '', /permission denied/);
  });

  it('performs Supabase admin read, create, update, archive, restore, delete, and audit log fetch', async () => {
    const client = makeSupabaseMock((table, op, payload) => {
      if (table === 'opportunities' && op === 'select') {
        return {
          data: [makeDbRow({ is_archived: true })],
          error: null,
        };
      }
      if (table === 'opportunities' && op === 'insert') {
        return {
          data: makeDbRow({ ...(payload as Record<string, unknown>) }),
          error: null,
        };
      }
      if (table === 'opportunities' && op === 'update') {
        return {
          data: makeDbRow({ ...(payload as Record<string, unknown>) }),
          error: null,
        };
      }
      if (table === 'opportunities' && op === 'delete') {
        return { data: { id: 'opp-supabase-1' }, error: null };
      }
      if (table === 'admin_audit_logs') {
        return {
          data: [
            {
              id: 'audit-uuid-1',
              opportunity_id: 'opp-supabase-1',
              opportunity_title: 'Supabase Test Fellowship',
              action: 'created',
              actor_account_id: '12345678-aaaa-bbbb-cccc-1234567890ab',
              actor_source: 'authenticated_admin',
              details: 'Created (curated_pending)',
              created_at: '2026-12-03T12:00:00Z',
            },
          ],
          error: null,
        };
      }
      return { data: null, error: null };
    });

    const catRes = await fetchSupabaseAdminCatalogue(client);
    assert.equal(catRes.ok, true);
    assert.equal(catRes.opportunities.length, 1);
    assert.equal(catRes.opportunities[0]?.isArchived, true);
    assert.equal(catRes.opportunities[0]?.cycleLabel, '2027 Cycle');

    const createRes = await createSupabaseOpportunity(client, {
      ...makeMockOpportunity(),
      verificationStatus: 'curated_pending',
    });
    assert.equal(createRes.ok, true);
    assert.equal(createRes.data?.cycleLabel, '2027 Cycle');

    const updateRes = await updateSupabaseOpportunity(
      client,
      'opp-supabase-1',
      { cycleLabel: '2027 Updated' },
      makeMockOpportunity(),
    );
    assert.equal(updateRes.ok, true);
    assert.equal(updateRes.data?.cycleLabel, '2027 Updated');

    const archiveRes = await archiveSupabaseOpportunity(client, 'opp-supabase-1');
    assert.equal(archiveRes.ok, true);
    assert.equal(archiveRes.data?.isArchived, true);

    const restoreRes = await restoreSupabaseOpportunity(client, 'opp-supabase-1');
    assert.equal(restoreRes.ok, true);
    assert.equal(restoreRes.data?.isArchived, false);

    const deleteRes = await deleteSupabaseOpportunity(client, 'opp-supabase-1');
    assert.equal(deleteRes.ok, true);
    assert.equal(deleteRes.data?.id, 'opp-supabase-1');

    const logsRes = await fetchSupabaseAdminAuditLogs(client);
    assert.equal(logsRes.ok, true);
    assert.equal(logsRes.logs.length, 1);
    assert.equal(logsRes.logs[0]?.actor, 'authenticated_admin (12345678)');
  });

  it('surfaces RLS permission and network failures cleanly without silent SQLite fallback', async () => {
    const rlsClient = makeSupabaseMock(() => ({
      data: null,
      error: { code: '42501', message: 'new row violates row-level security policy' },
    }));

    const catErr = await fetchSupabaseAdminCatalogue(rlsClient);
    assert.equal(catErr.ok, false);
    assert.match(catErr.error ?? '', /row-level security/);

    const createErr = await createSupabaseOpportunity(rlsClient, makeMockOpportunity());
    assert.equal(createErr.ok, false);
    assert.match(createErr.error ?? '', /row-level security/);

    const logsErr = await fetchSupabaseAdminAuditLogs(rlsClient);
    assert.equal(logsErr.ok, false);
    assert.match(logsErr.error ?? '', /row-level security/);

    const networkClient = makeSupabaseMock(() => {
      throw new Error('Failed to fetch');
    });
    const netArchiveErr = await archiveSupabaseOpportunity(networkClient, 'opp-1');
    assert.equal(netArchiveErr.ok, false);
    assert.equal(netArchiveErr.error, 'Failed to fetch');

    const netDelErr = await deleteSupabaseOpportunity(networkClient, 'opp-1');
    assert.equal(netDelErr.ok, false);
    assert.equal(netDelErr.error, 'Failed to fetch');
  });

  it('fails closed in production and never selects SQLite admin mode', () => {
    assert.equal(
      resolveAdminBackendMode({
        isSupabaseConfigured: false,
        authMode: 'guest',
        isProduction: true,
      }),
      'forbidden',
    );
    assert.equal(
      resolveAdminBackendMode({
        isSupabaseConfigured: true,
        authMode: 'demo',
        hasLocalDevAdminSession: true,
        isProduction: true,
      }),
      'forbidden',
    );
    assert.equal(
      resolveAdminBackendMode({
        isSupabaseConfigured: true,
        authMode: 'guest',
        hasLocalDevAdminSession: true,
        isProduction: true,
      }),
      'unauthenticated',
    );
    assert.equal(
      resolveAdminBackendMode({
        isSupabaseConfigured: true,
        authMode: 'authenticated',
        userId: 'student-1',
        supabaseRole: 'student',
        isProduction: true,
      }),
      'forbidden',
    );
    assert.equal(
      resolveAdminBackendMode({
        isSupabaseConfigured: true,
        authMode: 'authenticated',
        userId: 'admin-1',
        supabaseRole: 'admin',
        isProduction: true,
      }),
      'supabase',
    );
    assert.equal(
      resolveAdminBackendMode({
        isSupabaseConfigured: true,
        authMode: 'authenticated',
        userId: 'curator-1',
        supabaseRole: 'curator',
        isProduction: true,
      }),
      'supabase',
    );
  });

  it('computes fresh, aging, stale, never-verified, past-fixed, and unknown review counts accurately', () => {
    const today = '2026-12-03';
    const freshOpp = makeMockOpportunity({
      id: 'fresh-1',
      lastCheckedAt: '2026-11-29', // 4d ago
      deadline: '2027-02-15',
      deadlineConfidence: 'verified_fixed_date',
    });
    const agingOpp = makeMockOpportunity({
      id: 'aging-1',
      lastCheckedAt: '2026-10-15', // 49d ago
      deadline: '2027-02-15',
      deadlineConfidence: 'verified_fixed_date',
    });
    const staleOpp = makeMockOpportunity({
      id: 'stale-1',
      lastCheckedAt: '2026-08-01', // 124d ago
      deadline: '2027-02-15',
      deadlineConfidence: 'verified_fixed_date',
    });
    const neverVerifiedOpp = makeMockOpportunity({
      id: 'never-1',
      lastCheckedAt: null,
      deadline: null,
      isRecurring: false,
      recurrencePattern: 'none',
      deadlineConfidence: 'unknown',
    });
    const pastFixedOpp = makeMockOpportunity({
      id: 'past-fixed-1',
      lastCheckedAt: '2026-11-29',
      deadline: '2026-11-01',
      isRecurring: false,
      recurrencePattern: 'none',
      deadlineConfidence: 'verified_fixed_date',
    });
    const rollingOpp = makeMockOpportunity({
      id: 'rolling-1',
      lastCheckedAt: '2026-11-29',
      deadline: null,
      isRecurring: false,
      recurrencePattern: 'rolling',
      deadlineConfidence: 'rolling',
    });

    const rollingReview = evaluateAdminReviewStatus(rollingOpp, today);
    assert.equal(rollingReview.isPastFixedDeadline, false);
    assert.equal(rollingReview.isIncompleteLifecycle, false);
    assert.equal(rollingReview.needsReview, false);

    const summary = computeAdminReviewSummary(
      [freshOpp, agingOpp, staleOpp, neverVerifiedOpp, pastFixedOpp, rollingOpp],
      today,
    );
    assert.equal(summary.freshCount, 3);
    assert.equal(summary.agingCount, 1);
    assert.equal(summary.staleCount, 1);
    assert.equal(summary.neverVerifiedCount, 1);
    assert.equal(summary.pastFixedDeadlineCount, 1);
    assert.equal(summary.unknownLifecycleCount, 1);
    assert.equal(summary.needsReviewCount, 4);
  });
});
