import type { OpportunityCategory } from './opportunity';

export type ApplicationStatus =
  | 'Interested'
  | 'Preparing'
  | 'Applied'
  | 'Selected'
  | 'Rejected';

export interface ChecklistItemData {
  id: string;
  label: string;
  completed: boolean;
}

export interface ApplicationRecord {
  opportunityId: string;
  status: ApplicationStatus;
  checklistItems: ChecklistItemData[];
  personalNotes: string;
  updatedAt: string;
}

export interface ReadinessStep {
  id: string;
  title: string;
  detail: string;
  actionType: 'learn' | 'project' | 'document' | 'practice';
  estimatedTime: string;
  completed: boolean;
}

export interface ReadinessPathway {
  id: string;
  title: string;
  summary: string;
  gapNotice: string;
  relatedCategories: OpportunityCategory[];
  steps: ReadinessStep[];
}
