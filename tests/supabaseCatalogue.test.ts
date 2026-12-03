import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  fetchSupabaseOpportunities,
  mapSupabaseRowToOpportunity,
  type SupabaseOpportunityRow,
} from '../src/lib/storage/supabaseCatalogue.ts';
import {
  createNeutralWorkspaceSnapshot,
  hydrateWorkspaceForMode,
  resolvePublicCatalogueForMode,
} from '../src/lib/storage/workspaceIsolation.ts';

function makeMockRow(
  overrides: Partial<SupabaseOpportunityRow> = {},
): SupabaseOpportunityRow {
  return {
    id: 'iasc-insa-nasi-srfp-2027',
    title: 'SRFP 2027',
    organization: 'IASc, INSA & NASI',
    category: 'Research',
    summary: 'Eight-week mentored summer research fellowship across India.',
    description: 'Full description here.',
    education_stages: ['Undergraduate', 'Postgraduate'],
    eligibility_criteria: [
      {
        id: 'c1',
        label: 'Min 65%',
        field: 'academicPercentage',
        operator: 'gte',
        expectedValue: '>= 65%',
        sourceReference: 'IASc',
        required: true,
        minPercentage: 65,
      },
    ],
    required_skills: ['Research', 'Technical Writing'],
    experience_recommended: false,
    benefits: ['8-week research attachment'],
    deadline: '2026-11-30',
    deadline_note: 'Closes 30 Nov 2026',
    location: 'Across India',
    mode: 'In-person',
    official_url: 'https://webjapps.ias.ac.in/fellowship2027/',
    source_name: 'IASc',
    source_url: 'https://webjapps.ias.ac.in/fellowship2027/',
    verification_status: 'official_source_checked',
    last_checked_at: '2026-11-29',
    is_demo: false,
    funding_type: 'Funded / Stipend',
    readiness_tags: ['research'],
    interest_tags: ['science'],
    is_archived: false,
    archived_at: null,
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
    ...overrides,
  };
}

function makeQueryMockClient(response: {
  data: unknown;
  error: { message: string } | null;
  throws?: Error;
}): SupabaseClient {
  const builder = {
    select: () => builder,
    eq: () => builder,
    order: () => builder,
    then: (resolve: (val: unknown) => void, reject?: (err: unknown) => void) => {
      if (response.throws) {
        return Promise.reject(response.throws).then(resolve, reject);
      }
      return Promise.resolve({ data: response.data, error: response.error }).then(
        resolve,
        reject,
      );
    },
  };
  return {
    from: () => builder,
  } as unknown as SupabaseClient;
}

describe('Phase 2B — Supabase Opportunity Catalogue Loader & Mapper', () => {
  it('maps snake_case database rows including nullable and JSONB fields to Opportunity', () => {
    const mapped = mapSupabaseRowToOpportunity(
      makeMockRow({
        deadline: null,
        location: null,
        mode: null,
        official_url: null,
        source_url: null,
        last_checked_at: null,
        eligibility_criteria: JSON.stringify([
          {
            id: 'c-json',
            label: 'JSON string criterion',
            field: 'educationStage',
            operator: 'in',
            expectedValue: 'Undergraduate',
            sourceReference: 'Official',
            required: true,
          },
        ]),
      }),
    );

    assert.equal(mapped.id, 'iasc-insa-nasi-srfp-2027');
    assert.equal(mapped.deadline, null);
    assert.equal(mapped.location, null);
    assert.equal(mapped.mode, null);
    assert.equal(mapped.officialUrl, null);
    assert.equal(mapped.sourceUrl, null);
    assert.equal(mapped.lastCheckedAt, null);
    assert.equal(mapped.eligibilityCriteria.length, 1);
    assert.equal(mapped.eligibilityCriteria[0]?.id, 'c-json');
    assert.deepEqual(mapped.skills, ['Research', 'Technical Writing']);
    assert.equal(mapped.isDemo, false);
  });

  it('returns status "success" with non-demo records when Supabase returns rows', async () => {
    const client = makeQueryMockClient({
      data: [
        makeMockRow({ id: 'real-opp-1', is_demo: false }),
        makeMockRow({ id: 'demo-sch-meritbridge', is_demo: true }),
      ],
      error: null,
    });

    const res = await fetchSupabaseOpportunities(client);
    assert.equal(res.status, 'success');
    assert.equal(res.source, 'supabase');
    assert.equal(res.opportunities.length, 1);
    assert.equal(res.opportunities[0]?.id, 'real-opp-1');
  });

  it('returns status "empty" without substituting local data when Supabase returns 0 rows', async () => {
    const client = makeQueryMockClient({ data: [], error: null });
    const res = await fetchSupabaseOpportunities(client);

    assert.equal(res.status, 'empty');
    assert.equal(res.source, 'supabase');
    assert.deepEqual(res.opportunities, []);

    const resolved = await resolvePublicCatalogueForMode('authenticated', client);
    assert.equal(resolved.catalogueSource, 'supabase');
    assert.equal(resolved.catalogueError, null);
    assert.deepEqual(resolved.opportunities, []);
  });

  it('returns explicit non-demo fallback and errorMessage when Supabase request fails', async () => {
    const client = makeQueryMockClient({
      data: null,
      error: { message: 'connection timeout' },
    });

    const resolved = await resolvePublicCatalogueForMode('guest', client, {
      loadPublicOpportunities: async () => null,
    });

    assert.equal(resolved.catalogueSource, 'local-fallback');
    assert.equal(resolved.catalogueError, 'connection timeout');
    assert.ok(resolved.opportunities.length > 0);
    assert.ok(resolved.opportunities.every((o) => !o.isDemo));
  });

  it('handles unconfigured Supabase client cleanly without exposing demo listings', async () => {
    const res = await fetchSupabaseOpportunities(null);
    assert.equal(res.status, 'unconfigured');

    const snapshot = await hydrateWorkspaceForMode('authenticated', {
      userEmail: 'student@example.com',
      supabaseClient: null,
      deps: { loadPublicOpportunities: async () => null },
    });

    assert.equal(snapshot.catalogueSource, 'local-fallback');
    assert.equal(snapshot.catalogueError, null);
    assert.ok(snapshot.opportunities.length > 0);
    assert.ok(snapshot.opportunities.every((o) => !o.isDemo));
  });

  it('pre-hydration neutral snapshot initializes opportunities to [] with zero demo listings', () => {
    const preHydration = createNeutralWorkspaceSnapshot();
    assert.deepEqual(preHydration.opportunities, []);
    assert.equal(
      preHydration.opportunities.some((o) => o.isDemo || o.id === 'demo-sch-meritbridge'),
      false,
    );
  });

  it('preserves demo mode SQLite/local catalogue behaviour', async () => {
    const demoOpp = mapSupabaseRowToOpportunity(
      makeMockRow({ id: 'demo-sch-meritbridge', is_demo: true }),
    );
    const snapshot = await hydrateWorkspaceForMode('demo', {
      deps: {
        loadDemoWorkspace: async () => ({
          profile: null,
          savedIds: null,
          applications: null,
          completedReadinessStepIds: null,
          opportunities: [demoOpp],
          backendMode: 'sqlite-api',
        }),
      },
    });

    assert.equal(snapshot.catalogueSource, 'sqlite-api');
    assert.equal(snapshot.opportunities.length, 1);
    assert.equal(snapshot.opportunities[0]?.id, 'demo-sch-meritbridge');
  });

  it('maps all 7 lifecycle fields and both new verification statuses accurately', () => {
    const unverified = mapSupabaseRowToOpportunity(
      makeMockRow({
        id: 'niti-aayog-internship',
        verification_status: 'official_source_unverified',
        cycle_open_date: '2026-12-01',
        cycle_label: 'Monthly Window (1st–10th)',
        is_recurring: true,
        recurrence_pattern: 'monthly_window',
        recurrence_config: { openDay: 1, closeDay: 10 },
        deadline_confidence: 'recurring_window',
        verification_notes: 'Official portal accepts applications 1st to 10th.',
      }),
    );

    assert.equal(unverified.verificationStatus, 'official_source_unverified');
    assert.equal(unverified.cycleOpenDate, '2026-12-01');
    assert.equal(unverified.cycleLabel, 'Monthly Window (1st–10th)');
    assert.equal(unverified.isRecurring, true);
    assert.equal(unverified.recurrencePattern, 'monthly_window');
    assert.deepEqual(unverified.recurrenceConfig, { openDay: 1, closeDay: 10 });
    assert.equal(unverified.deadlineConfidence, 'recurring_window');
    assert.equal(
      unverified.verificationNotes,
      'Official portal accepts applications 1st to 10th.',
    );

    const secondary = mapSupabaseRowToOpportunity(
      makeMockRow({
        verification_status: 'secondary_source_only',
        recurrence_config: JSON.stringify({ openDay: 5, closeDay: 20 }),
      }),
    );
    assert.equal(secondary.verificationStatus, 'secondary_source_only');
    assert.deepEqual(secondary.recurrenceConfig, { openDay: 5, closeDay: 20 });
  });

  it('applies safe defaults for null or missing legacy lifecycle fields', () => {
    const legacy = mapSupabaseRowToOpportunity(
      makeMockRow({
        cycle_open_date: null,
        cycle_label: null,
        is_recurring: null,
        recurrence_pattern: null,
        recurrence_config: null,
        deadline_confidence: null,
        verification_notes: null,
      }),
    );

    assert.equal(legacy.cycleOpenDate, null);
    assert.equal(legacy.cycleLabel, '');
    assert.equal(legacy.isRecurring, false);
    assert.equal(legacy.recurrencePattern, 'none');
    assert.deepEqual(legacy.recurrenceConfig, {});
    assert.equal(legacy.deadlineConfidence, 'unknown');
    assert.equal(legacy.verificationNotes, '');
  });

  it('sanitizes invalid recurrence_config and never upgrades invalid metadata as verified', () => {
    const invalidShape = mapSupabaseRowToOpportunity(
      makeMockRow({
        verification_status: 'unexpected_status',
        recurrence_pattern: 'weekly_invalid',
        deadline_confidence: 'guessed',
        recurrence_config: ['not-an-object'],
      }),
    );

    assert.equal(invalidShape.verificationStatus, 'curated_pending');
    assert.equal(invalidShape.recurrencePattern, 'none');
    assert.equal(invalidShape.deadlineConfidence, 'unknown');
    assert.deepEqual(invalidShape.recurrenceConfig, {});

    const outOfRangeDays = mapSupabaseRowToOpportunity(
      makeMockRow({
        recurrence_config: { openDay: 0, closeDay: 35 },
      }),
    );
    assert.deepEqual(outOfRangeDays.recurrenceConfig, {});

    const malformedJson = mapSupabaseRowToOpportunity(
      makeMockRow({
        recurrence_config: '{bad-json',
      }),
    );
    assert.deepEqual(malformedJson.recurrenceConfig, {});
  });

  it('retries once with legacy columns when Supabase returns missing-column error 42703', async () => {
    const selectCalls: string[] = [];
    const client = {
      from: () => {
        const builder = {
          select: (cols: string) => {
            selectCalls.push(cols);
            return builder;
          },
          eq: () => builder,
          order: () => builder,
          then: (resolve: (val: unknown) => void) => {
            if (selectCalls.length === 1) {
              return Promise.resolve({
                data: null,
                error: {
                  code: '42703',
                  message: 'column opportunities.cycle_open_date does not exist',
                },
              }).then(resolve);
            }
            return Promise.resolve({
              data: [makeMockRow({ id: 'prod-legacy-row' })],
              error: null,
            }).then(resolve);
          },
        };
        return builder;
      },
    } as unknown as SupabaseClient;

    const res = await fetchSupabaseOpportunities(client);

    assert.equal(selectCalls.length, 2);
    assert.ok(selectCalls[0].includes('cycle_open_date'));
    assert.equal(selectCalls[1].includes('cycle_open_date'), false);
    assert.equal(res.status, 'success');
    assert.equal(res.source, 'supabase');
    assert.equal(res.opportunities.length, 1);
    assert.equal(res.opportunities[0]?.id, 'prod-legacy-row');
    assert.equal(res.opportunities[0]?.recurrencePattern, 'none');
    assert.equal(res.opportunities[0]?.deadlineConfidence, 'unknown');
  });

  it('surfaces genuine Supabase errors without retrying or falling back to demo data', async () => {
    let calls = 0;
    const client = {
      from: () => {
        const builder = {
          select: () => {
            calls++;
            return builder;
          },
          eq: () => builder,
          order: () => builder,
          then: (resolve: (val: unknown) => void) =>
            Promise.resolve({
              data: null,
              error: {
                code: '42501',
                message: 'permission denied for table opportunities',
              },
            }).then(resolve),
        };
        return builder;
      },
    } as unknown as SupabaseClient;

    const res = await fetchSupabaseOpportunities(client);

    assert.equal(calls, 1);
    assert.equal(res.status, 'error');
    assert.equal(res.source, 'local-fallback');
    assert.equal(res.errorMessage, 'permission denied for table opportunities');
    assert.deepEqual(res.opportunities, []);
  });

  it('surfaces core-column 42703 errors immediately without retrying legacy SELECT', async () => {
    let calls = 0;
    const client = {
      from: () => {
        const builder = {
          select: () => {
            calls++;
            return builder;
          },
          eq: () => builder,
          order: () => builder,
          then: (resolve: (val: unknown) => void) =>
            Promise.resolve({
              data: null,
              error: {
                code: '42703',
                message: 'column opportunities.is_archived does not exist',
              },
            }).then(resolve),
        };
        return builder;
      },
    } as unknown as SupabaseClient;

    const res = await fetchSupabaseOpportunities(client);

    assert.equal(calls, 1);
    assert.equal(res.status, 'error');
    assert.equal(res.source, 'local-fallback');
    assert.equal(
      res.errorMessage,
      'column opportunities.is_archived does not exist',
    );
    assert.deepEqual(res.opportunities, []);
  });

  it('preserves saved/application snapshot compatibility on mapped opportunities', () => {
    const opp = mapSupabaseRowToOpportunity(
      makeMockRow({
        id: 'niti-aayog-internship',
        cycle_label: 'Monthly Window (1st–10th)',
        is_recurring: true,
        recurrence_pattern: 'monthly_window',
        recurrence_config: { openDay: 1, closeDay: 10 },
        deadline_confidence: 'recurring_window',
      }),
    );

    const snapshot = JSON.parse(
      JSON.stringify({
        opportunityId: opp.id,
        title: opp.title,
        organization: opp.organization,
        category: opp.category,
        deadline: opp.deadline,
        officialUrl: opp.officialUrl,
        verificationStatus: opp.verificationStatus,
      }),
    );

    assert.equal(snapshot.opportunityId, 'niti-aayog-internship');
    assert.equal(snapshot.verificationStatus, 'official_source_checked');
    assert.equal(opp.cycleLabel, 'Monthly Window (1st–10th)');
  });
});
