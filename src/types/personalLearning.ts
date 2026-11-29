export type SkillLevel = 'Beginner' | 'Intermediate' | 'Advanced';

export interface PersonalLearningTask {
  id: string;
  title: string;
  completed: boolean;
}

export interface PersonalLearningGoal {
  id: string;
  title: string;
  tasks: PersonalLearningTask[];
}

export interface PersonalLearningData {
  skillLevels: Record<string, SkillLevel>;
  goals: PersonalLearningGoal[];
}
