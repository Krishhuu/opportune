import type {
  PersonalLearningData,
  PersonalLearningGoal,
  PersonalLearningTask,
  SkillLevel,
} from '../../types/personalLearning';

export const PERSONAL_LEARNING_STORAGE_KEY = 'opportune_personal_learning_v1';
const SKILL_LEVELS = new Set<SkillLevel>(['Beginner', 'Intermediate', 'Advanced']);

export const EMPTY_PERSONAL_LEARNING_DATA: PersonalLearningData = {
  skillLevels: {},
  goals: [],
};

export function normalizeSkillKey(skill: string): string {
  return skill.trim().toLocaleLowerCase().slice(0, 100);
}

export function sanitizePersonalLearningData(raw: unknown): PersonalLearningData {
  if (!raw || typeof raw !== 'object') return EMPTY_PERSONAL_LEARNING_DATA;
  const source = raw as Record<string, unknown>;
  const skillLevels: Record<string, SkillLevel> = {};
  if (source.skillLevels && typeof source.skillLevels === 'object') {
    for (const [key, level] of Object.entries(source.skillLevels).slice(0, 100)) {
      const normalizedKey = normalizeSkillKey(key);
      if (normalizedKey && SKILL_LEVELS.has(level as SkillLevel)) {
        skillLevels[normalizedKey] = level as SkillLevel;
      }
    }
  }

  const goals: PersonalLearningGoal[] = Array.isArray(source.goals)
    ? source.goals.slice(0, 50).flatMap((goal, goalIndex) => {
        if (!goal || typeof goal !== 'object') return [];
        const item = goal as Record<string, unknown>;
        const title = typeof item.title === 'string' ? item.title.trim().slice(0, 120) : '';
        if (!title) return [];
        const tasks: PersonalLearningTask[] = Array.isArray(item.tasks)
          ? item.tasks.slice(0, 40).flatMap((task, taskIndex) => {
              if (!task || typeof task !== 'object') return [];
              const taskItem = task as Record<string, unknown>;
              const taskTitle = typeof taskItem.title === 'string' ? taskItem.title.trim().slice(0, 160) : '';
              if (!taskTitle) return [];
              return [{
                id: typeof taskItem.id === 'string' ? taskItem.id.slice(0, 80) : `task-${goalIndex}-${taskIndex}`,
                title: taskTitle,
                completed: taskItem.completed === true,
              }];
            })
          : [];
        return [{
          id: typeof item.id === 'string' ? item.id.slice(0, 80) : `goal-${goalIndex}`,
          title,
          tasks,
        }];
      })
    : [];

  return { skillLevels, goals };
}

export function loadPersonalLearningData(): PersonalLearningData {
  try {
    if (typeof window === 'undefined') return EMPTY_PERSONAL_LEARNING_DATA;
    const raw = window.localStorage.getItem(PERSONAL_LEARNING_STORAGE_KEY);
    return raw ? sanitizePersonalLearningData(JSON.parse(raw)) : EMPTY_PERSONAL_LEARNING_DATA;
  } catch {
    return EMPTY_PERSONAL_LEARNING_DATA;
  }
}

export function savePersonalLearningData(data: PersonalLearningData): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(PERSONAL_LEARNING_STORAGE_KEY, JSON.stringify(data));
    }
  } catch {
    // Keep the UI usable if localStorage is disabled or full.
  }
}
