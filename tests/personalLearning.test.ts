import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  loadPersonalLearningData,
  normalizeSkillKey,
  PERSONAL_LEARNING_STORAGE_KEY,
  savePersonalLearningData,
  sanitizePersonalLearningData,
} from '../src/lib/storage/personalLearning.ts';

function createMemoryStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  };
}

describe('Personal learning local storage', () => {
  const originalWindow = (globalThis as Record<string, unknown>).window;

  beforeEach(() => {
    (globalThis as Record<string, unknown>).window = { localStorage: createMemoryStorage() };
  });

  afterEach(() => {
    if (originalWindow === undefined) delete (globalThis as Record<string, unknown>).window;
    else (globalThis as Record<string, unknown>).window = originalWindow;
  });

  it('normalizes and validates skill levels, goals, and tasks', () => {
    const sanitized = sanitizePersonalLearningData({
      skillLevels: { ' Python ': 'Advanced', SQL: 'Expert' },
      goals: [{
        id: 'goal-1',
        title: ' Learn analytics ',
        tasks: [
          { id: 'task-1', title: 'Complete a sample exercise', completed: true },
          { id: 'task-2', title: '   ', completed: true },
        ],
      }],
    });

    assert.deepEqual(sanitized.skillLevels, { python: 'Advanced' });
    assert.equal(sanitized.goals[0]?.title, 'Learn analytics');
    assert.deepEqual(sanitized.goals[0]?.tasks, [
      { id: 'task-1', title: 'Complete a sample exercise', completed: true },
    ]);
    assert.equal(normalizeSkillKey('  Python  '), 'python');
  });

  it('round-trips personal learning data in localStorage', () => {
    const data = {
      skillLevels: { python: 'Intermediate' as const },
      goals: [{
        id: 'goal-1',
        title: 'Learn Python',
        tasks: [{ id: 'task-1', title: 'Practice loops', completed: false }],
      }],
    };
    savePersonalLearningData(data);
    const localStorage = (globalThis as unknown as { window: { localStorage: ReturnType<typeof createMemoryStorage> } }).window.localStorage;
    assert.ok(localStorage.getItem(PERSONAL_LEARNING_STORAGE_KEY));
    assert.deepEqual(loadPersonalLearningData(), data);
  });
});
