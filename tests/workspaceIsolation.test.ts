import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  createNeutralWorkspaceSnapshot,
  hydrateWorkspaceForMode,
  loadPersonalLearningForMode,
  persistPersonalLearningForMode,
  shouldPersistToDemoStorage,
} from '../src/lib/storage/workspaceIsolation.ts';
import { PERSONAL_LEARNING_STORAGE_KEY } from '../src/lib/storage/personalLearning.ts';
import { DEMO_PROFILE } from '../src/data/demoProfile.ts';

function createTrackedMemoryStorage() {
  const store = new Map<string, string>();
  const reads: string[] = [];
  const writes: string[] = [];
  return {
    reads,
    writes,
    getItem(key: string) {
      reads.push(key);
      return store.has(key) ? store.get(key)! : null;
    },
    setItem(key: string, value: string) {
      writes.push(key);
      store.set(key, String(value));
    },
    removeItem(key: string) {
      store.delete(key);
    },
    seed(key: string, value: unknown) {
      store.set(key, JSON.stringify(value));
    },
    peek(key: string) {
      return store.get(key) ?? null;
    },
  };
}

describe('Phase 2A — Mode-Gated Workspace Isolation', () => {
  const originalWindow = (globalThis as Record<string, unknown>).window;
  const originalFetch = globalThis.fetch;

  let storage: ReturnType<typeof createTrackedMemoryStorage>;
  let fetchUrls: string[];

  beforeEach(() => {
    storage = createTrackedMemoryStorage();
    storage.seed('opportune_profile_v2', {
      ...DEMO_PROFILE,
      displayName: 'Rohan Verma',
      skills: ['Python', 'React'],
    });
    storage.seed('opportune_saved_v2', ['opp-1', 'opp-2', 'opp-3', 'opp-4', 'opp-5']);
    storage.seed('opportune_applications_v2', [
      {
        opportunityId: 'opp-1',
        status: 'Preparing',
        checklistItems: [],
        personalNotes: 'Demo note',
        updatedAt: '2026-11-30',
      },
    ]);
    storage.seed('opportune_readiness_v2', ['rp-1', 'rp-4']);
    storage.seed(PERSONAL_LEARNING_STORAGE_KEY, {
      skillLevels: { python: 'Advanced' },
      goals: [{ id: 'g1', title: 'Demo Goal', tasks: [{ id: 't1', title: 'Task', completed: true }] }],
    });

    (globalThis as Record<string, unknown>).window = { localStorage: storage };

    fetchUrls = [];
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      fetchUrls.push(url);
      if (url === '/api/opportunities') {
        return new Response(JSON.stringify({ opportunities: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url === '/api/state') {
        throw new Error('/api/state must never be called outside demo mode');
      }
      return new Response(null, { status: 404 });
    }) as typeof fetch;
  });

  afterEach(() => {
    if (originalWindow === undefined) {
      delete (globalThis as Record<string, unknown>).window;
    } else {
      (globalThis as Record<string, unknown>).window = originalWindow;
    }
    globalThis.fetch = originalFetch;
  });

  it('authenticated mode never accesses localStorage demo keys or /api/state and starts clean', async () => {
    const snapshot = await hydrateWorkspaceForMode('authenticated', {
      userEmail: 'new.student@example.com',
    });

    assert.equal(storage.reads.length, 0);
    assert.equal(storage.writes.length, 0);
    assert.ok(!fetchUrls.includes('/api/state'));
    assert.ok(fetchUrls.includes('/api/opportunities'));

    assert.equal(snapshot.backendMode, 'supabase-pending');
    assert.equal(snapshot.profile.displayName, '');
    assert.equal(snapshot.profile.email, 'new.student@example.com');
    assert.equal(snapshot.profile.onboarded, false);
    assert.deepEqual(snapshot.profile.skills, []);
    assert.deepEqual(snapshot.savedIds, []);
    assert.deepEqual(snapshot.applications, []);
    assert.deepEqual(snapshot.completedReadinessStepIds, []);
    assert.ok(
      snapshot.readinessPathways.every((p) => p.steps.every((s) => !s.completed)),
    );
    assert.ok(snapshot.opportunities.length > 0);
  });

  it('guest mode never receives demo student data and never reads demo localStorage or /api/state', async () => {
    const snapshot = await hydrateWorkspaceForMode('guest');

    assert.equal(storage.reads.length, 0);
    assert.equal(storage.writes.length, 0);
    assert.ok(!fetchUrls.includes('/api/state'));

    assert.equal(snapshot.profile.displayName, '');
    assert.equal(snapshot.profile.onboarded, false);
    assert.deepEqual(snapshot.savedIds, []);
    assert.deepEqual(snapshot.applications, []);
    assert.deepEqual(snapshot.completedReadinessStepIds, []);
    assert.ok(snapshot.opportunities.length > 0);
  });

  it('demo mode continues loading local demo workspace and personal learning data', async () => {
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      fetchUrls.push(url);
      return new Response(null, { status: 503 });
    }) as typeof fetch;

    const snapshot = await hydrateWorkspaceForMode('demo');
    const learning = loadPersonalLearningForMode('demo');

    assert.ok(fetchUrls.includes('/api/state'));
    assert.equal(snapshot.profile.displayName, 'Rohan Verma');
    assert.equal(snapshot.savedIds.length, 5);
    assert.equal(snapshot.applications.length, 1);
    assert.deepEqual(snapshot.completedReadinessStepIds, ['rp-1', 'rp-4']);
    assert.equal(learning.skillLevels.python, 'Advanced');
    assert.equal(learning.goals.length, 1);
  });

  it('personal learning never reads or writes global demo key in authenticated or guest mode', () => {
    const authLearning = loadPersonalLearningForMode('authenticated');
    const guestLearning = loadPersonalLearningForMode('guest');

    assert.deepEqual(authLearning, { skillLevels: {}, goals: [] });
    assert.deepEqual(guestLearning, { skillLevels: {}, goals: [] });
    assert.equal(storage.reads.length, 0);

    persistPersonalLearningForMode('authenticated', {
      skillLevels: { rust: 'Beginner' },
      goals: [{ id: 'g-auth', title: 'Auth Goal', tasks: [] }],
    });
    persistPersonalLearningForMode('guest', {
      skillLevels: { go: 'Beginner' },
      goals: [],
    });

    assert.equal(storage.writes.length, 0);
    // Existing demo learning data in localStorage remains untouched
    const demoLearningRaw = storage.peek(PERSONAL_LEARNING_STORAGE_KEY);
    assert.ok(demoLearningRaw?.includes('Demo Goal'));
  });

  it('mode transitions and sign-out clear workspace state without leaking or overwriting demo data', async () => {
    assert.equal(shouldPersistToDemoStorage('authenticated'), false);
    assert.equal(shouldPersistToDemoStorage('guest'), false);
    assert.equal(shouldPersistToDemoStorage('demo'), true);

    // Simulate sign-out clearing to neutral guest state
    const postSignOut = createNeutralWorkspaceSnapshot();
    assert.equal(postSignOut.profile.displayName, '');
    assert.deepEqual(postSignOut.savedIds, []);
    assert.deepEqual(postSignOut.applications, []);

    // Transitioning authenticated -> demo preserves demo localStorage intact
    const authSnapshot = await hydrateWorkspaceForMode('authenticated', {
      userEmail: 'student@staging.test',
    });
    assert.equal(authSnapshot.profile.displayName, '');

    globalThis.fetch = (async () => new Response(null, { status: 503 })) as typeof fetch;
    const demoSnapshot = await hydrateWorkspaceForMode('demo');
    assert.equal(demoSnapshot.profile.displayName, 'Rohan Verma');
  });
});
