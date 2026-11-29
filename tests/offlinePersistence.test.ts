import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  loadInitialWorkspaceState,
  fetchLiveOpportunities,
  persistProfile,
  persistSavedIds,
  persistApplications,
  persistReadinessStepIds,
  clearAllWorkspaceState,
} from '../src/lib/storage/persistence.ts';
import { DEMO_PROFILE } from '../src/data/demoProfile.ts';
import { PERSONAL_LEARNING_STORAGE_KEY } from '../src/lib/storage/personalLearning.ts';

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
    removeItem(key: string) {
      store.delete(key);
    },
    clear() {
      store.clear();
    },
  };
}

describe('Offline Persistence Fallback (browser-local mode)', () => {
  const originalWindow = (globalThis as Record<string, unknown>).window;
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    const localStorage = createMemoryStorage();
    (globalThis as Record<string, unknown>).window = { localStorage };
  });

  afterEach(() => {
    if (originalWindow === undefined) {
      delete (globalThis as Record<string, unknown>).window;
    } else {
      (globalThis as Record<string, unknown>).window = originalWindow;
    }
    globalThis.fetch = originalFetch;
  });

  it('activates browser-local mode and loads existing localStorage data when /api/state throws network error', async () => {
    const savedProfile = {
      ...DEMO_PROFILE,
      displayName: 'Offline Student',
      skills: ['Python', 'React'],
    };
    const savedApps = [
      {
        opportunityId: 'dst-inspire-she',
        status: 'Preparing',
        checklistItems: [
          { id: 'c1', label: 'Verify Class 12 marksheet', completed: true },
        ],
        personalNotes: 'Saved offline note',
        updatedAt: '2026-11-29',
      },
    ];

    const ls = (globalThis as unknown as { window: { localStorage: ReturnType<typeof createMemoryStorage> } }).window.localStorage;
    ls.setItem('opportune_profile_v2', JSON.stringify(savedProfile));
    ls.setItem('opportune_saved_v2', JSON.stringify([
      'dst-inspire-she',
      'opp-opportune-test-hackathon-cdj1h',
    ]));
    ls.setItem('opportune_applications_v2', JSON.stringify(savedApps));
    ls.setItem('opportune_readiness_v2', JSON.stringify(['step-1']));

    globalThis.fetch = (async () => {
      throw new TypeError('Failed to fetch: backend unavailable');
    }) as typeof fetch;

    const state = await loadInitialWorkspaceState();
    assert.equal(state.backendMode, 'browser-local');
    assert.equal(state.profile?.displayName, 'Offline Student');
    assert.deepEqual(state.profile?.skills, ['Python', 'React']);
    assert.deepEqual(state.savedIds, ['dst-inspire-she']);
    assert.deepEqual(JSON.parse(ls.getItem('opportune_saved_v2') ?? '[]'), ['dst-inspire-she']);
    assert.equal(state.applications?.[0]?.personalNotes, 'Saved offline note');
    assert.deepEqual(state.completedReadinessStepIds, ['step-1']);
  });

  it('activates browser-local mode when /api/state returns HTTP 503 and preserves local writes', async () => {
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ ok: false }), {
        status: 503,
        headers: { 'Content-Type': 'application/json' },
      })) as typeof fetch;

    await persistProfile({
      ...DEMO_PROFILE,
      displayName: 'Local Fallback User',
    });
    await persistApplications([
      {
        opportunityId: 'niti-aayog-internship',
        status: 'Applied',
        checklistItems: [],
        personalNotes: 'Submitted locally',
        updatedAt: '2026-11-29',
      },
    ]);

    const state = await loadInitialWorkspaceState();
    assert.equal(state.backendMode, 'browser-local');
    assert.equal(state.profile?.displayName, 'Local Fallback User');
    assert.equal(state.applications?.[0]?.status, 'Applied');
    assert.equal(state.applications?.[0]?.personalNotes, 'Submitted locally');
  });

  it('falls back to localStorage when static hosting returns 404 for backend APIs', async () => {
    globalThis.fetch = (async () => new Response('Not found', { status: 404 })) as typeof fetch;

    await persistProfile({ ...DEMO_PROFILE, displayName: 'Static Student' });
    await persistSavedIds(['niti-aayog-internship']);
    await persistApplications([{
      opportunityId: 'niti-aayog-internship',
      status: 'Preparing',
      checklistItems: [],
      personalNotes: 'Local application note',
      updatedAt: '2026-11-29',
    }]);
    await persistReadinessStepIds(['rp-1']);

    const state = await loadInitialWorkspaceState();
    assert.equal(state.backendMode, 'browser-local');
    assert.equal(state.profile?.displayName, 'Static Student');
    assert.deepEqual(state.savedIds, ['niti-aayog-internship']);
    assert.equal(state.applications?.[0]?.personalNotes, 'Local application note');
    assert.deepEqual(state.completedReadinessStepIds, ['rp-1']);
    assert.equal(await fetchLiveOpportunities(), null);
  });

  it('handles malformed localStorage gracefully without throwing when offline', async () => {
    const ls = (globalThis as unknown as { window: { localStorage: ReturnType<typeof createMemoryStorage> } }).window.localStorage;
    ls.setItem('opportune_profile_v2', '{bad-json');
    ls.setItem('opportune_applications_v2', 'not-an-array');

    globalThis.fetch = (async () => {
      throw new Error('Network offline');
    }) as typeof fetch;

    const state = await loadInitialWorkspaceState();
    assert.equal(state.backendMode, 'browser-local');
    assert.equal(state.profile, null);
    assert.equal(state.applications, null);
  });

  it('clears personal learning data during workspace reset without clearing unrelated keys', async () => {
    const ls = (globalThis as unknown as { window: { localStorage: ReturnType<typeof createMemoryStorage> } }).window.localStorage;
    ls.setItem(PERSONAL_LEARNING_STORAGE_KEY, JSON.stringify({ goals: [{ id: 'g1', title: 'Learn', tasks: [] }], skillLevels: { python: 'Beginner' } }));
    ls.setItem('unrelated-user-setting', 'keep');
    globalThis.fetch = (async () => new Response('{}', { status: 200 })) as typeof fetch;

    await clearAllWorkspaceState();

    assert.equal(ls.getItem(PERSONAL_LEARNING_STORAGE_KEY), null);
    assert.equal(ls.getItem('opportune_profile_v2'), null);
    assert.equal(ls.getItem('unrelated-user-setting'), 'keep');
  });
});
