import { useEffect, useState } from 'react';
import type { PersonalLearningData, SkillLevel } from '../types/personalLearning';
import {
  EMPTY_PERSONAL_LEARNING_DATA,
  normalizeSkillKey,
} from '../lib/storage/personalLearning';
import {
  loadPersonalLearningForMode,
  persistPersonalLearningForMode,
} from '../lib/storage/workspaceIsolation';
import { useAuth } from './AuthContext';
import { useOpportune } from './OpportuneContext';

function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function usePersonalLearning() {
  const { authMode, loading: authLoading, user } = useAuth();
  const {
    authenticatedPersonalLearning,
    addAuthenticatedLearningGoal,
    deleteAuthenticatedLearningGoal,
    addAuthenticatedLearningTask,
    toggleAuthenticatedLearningTask,
    deleteAuthenticatedLearningTask,
  } = useOpportune();
  const modeKey = authLoading ? 'loading' : `${authMode}:${user?.id ?? ''}`;

  const [demoData, setDemoData] = useState<PersonalLearningData>(EMPTY_PERSONAL_LEARNING_DATA);
  const [hydratedKey, setHydratedKey] = useState<string>('loading');

  useEffect(() => {
    if (authLoading) {
      setDemoData(EMPTY_PERSONAL_LEARNING_DATA);
      setHydratedKey('loading');
      return;
    }

    const loaded = loadPersonalLearningForMode(authMode);
    setDemoData(loaded);
    setHydratedKey(modeKey);
  }, [authLoading, authMode, modeKey]);

  useEffect(() => {
    if (authLoading || hydratedKey !== modeKey) return;
    persistPersonalLearningForMode(authMode, demoData);
  }, [authLoading, authMode, demoData, hydratedKey, modeKey]);

  const data =
    authMode === 'authenticated' ? authenticatedPersonalLearning : demoData;
  const setData = setDemoData;

  const setSkillLevel = (skillName: string, level: SkillLevel) => {
    const key = normalizeSkillKey(skillName);
    if (!key) return;
    setData((current) => ({
      ...current,
      skillLevels: { ...current.skillLevels, [key]: level },
    }));
  };

  const renameSkillLevel = (oldName: string, newName: string, level: SkillLevel) => {
    const oldKey = normalizeSkillKey(oldName);
    const newKey = normalizeSkillKey(newName);
    if (!newKey) return;
    setData((current) => {
      const skillLevels = { ...current.skillLevels };
      if (oldKey !== newKey) delete skillLevels[oldKey];
      skillLevels[newKey] = level;
      return { ...current, skillLevels };
    });
  };

  const deleteSkillLevel = (skillName: string) => {
    const key = normalizeSkillKey(skillName);
    setData((current) => {
      const skillLevels = { ...current.skillLevels };
      delete skillLevels[key];
      return { ...current, skillLevels };
    });
  };

  const addGoal = (title: string) => {
    const cleaned = title.trim().slice(0, 120);
    if (!cleaned) return;
    if (authMode === 'authenticated') {
      void addAuthenticatedLearningGoal(cleaned);
      return;
    }
    setData((current) => ({
      ...current,
      goals: [...current.goals, { id: createId('goal'), title: cleaned, tasks: [] }],
    }));
  };

  const deleteGoal = (goalId: string) => {
    if (authMode === 'authenticated') {
      void deleteAuthenticatedLearningGoal(goalId);
      return;
    }
    setData((current) => ({
      ...current,
      goals: current.goals.filter((goal) => goal.id !== goalId),
    }));
  };

  const addTask = (goalId: string, title: string) => {
    const cleaned = title.trim().slice(0, 160);
    if (!cleaned) return;
    if (authMode === 'authenticated') {
      void addAuthenticatedLearningTask(goalId, cleaned);
      return;
    }
    setData((current) => ({
      ...current,
      goals: current.goals.map((goal) =>
        goal.id === goalId
          ? {
              ...goal,
              tasks: [
                ...goal.tasks,
                { id: createId('task'), title: cleaned, completed: false },
              ],
            }
          : goal,
      ),
    }));
  };

  const toggleTask = (goalId: string, taskId: string) => {
    if (authMode === 'authenticated') {
      void toggleAuthenticatedLearningTask(goalId, taskId);
      return;
    }
    setData((current) => ({
      ...current,
      goals: current.goals.map((goal) =>
        goal.id === goalId
          ? {
              ...goal,
              tasks: goal.tasks.map((task) =>
                task.id === taskId ? { ...task, completed: !task.completed } : task,
              ),
            }
          : goal,
      ),
    }));
  };

  const deleteTask = (goalId: string, taskId: string) => {
    if (authMode === 'authenticated') {
      void deleteAuthenticatedLearningTask(goalId, taskId);
      return;
    }
    setData((current) => ({
      ...current,
      goals: current.goals.map((goal) =>
        goal.id === goalId
          ? { ...goal, tasks: goal.tasks.filter((task) => task.id !== taskId) }
          : goal,
      ),
    }));
  };

  const totalTasks = data.goals.reduce((sum, goal) => sum + goal.tasks.length, 0);
  const completedTasks = data.goals.reduce(
    (sum, goal) => sum + goal.tasks.filter((task) => task.completed).length,
    0,
  );

  return {
    data,
    setSkillLevel,
    renameSkillLevel,
    deleteSkillLevel,
    addGoal,
    deleteGoal,
    addTask,
    toggleTask,
    deleteTask,
    totalTasks,
    completedTasks,
    completionPercent: totalTasks ? Math.round((completedTasks / totalTasks) * 100) : 0,
  };
}
