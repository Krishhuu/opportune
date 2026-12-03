import type { EducationStage } from './student';

export type OpportunityCategory =
  | 'Scholarship'
  | 'Internship'
  | 'Hackathon'
  | 'Competition'
  | 'Fellowship'
  | 'Research'
  | 'Learning Program'
  | 'Mentorship';

export type VerificationStatus =
  | 'official_source_checked'
  | 'official_source_unverified'
  | 'secondary_source_only'
  | 'curated_pending'
  | 'demo_data'
  | 'expired';

export type SourceConfidence =
  | 'official_source_checked'
  | 'official_source_unverified'
  | 'secondary_source_only'
  | 'curated_pending'
  | 'demo_data';

export type RecurrencePattern =
  | 'none'
  | 'monthly_window'
  | 'quarterly'
  | 'annual'
  | 'rolling';

export interface RecurrenceConfig {
  openDay?: number;
  closeDay?: number;
}

export type DeadlineConfidence =
  | 'verified_fixed_date'
  | 'recurring_window'
  | 'rolling'
  | 'cycle_closed_awaiting_next'
  | 'unknown';

export type CycleStatus =
  | 'upcoming'
  | 'open'
  | 'closing_soon'
  | 'rolling'
  | 'cycle_closed'
  | 'unknown';

export type EligibilityMatchState = 'matched' | 'not_matched' | 'unknown';

export type CriterionRuleField =
  | 'educationStage'
  | 'streamOrCourse'
  | 'academicPercentage'
  | 'skills'
  | 'experience'
  | 'location'
  | 'ageOrCitizenship'
  | 'incomeOrExternal'
  | 'deadline';

export interface EligibilityCriterion {
  id: string;
  label: string;
  field: CriterionRuleField | string;
  operator: string;
  expectedValue: string;
  sourceReference: string;
  required: boolean;
  /** Numeric threshold (e.g., 65 or 85 for percentage checks) when rule is objective */
  minPercentage?: number;
  /** Keywords matched against course/specialization for stream-specific opportunities */
  allowedStreamKeywords?: string[];
  /** Keywords that indicate an excluded stream (e.g., Engineering excluded for INSPIRE-SHE) */
  excludedStreamKeywords?: string[];
  /** Static Phase 1 fallback text if deterministic evaluator is bypassed */
  demoStatus?: EligibilityMatchState;
  demoProfileValue?: string;
  demoExplanation?: string;
}

export interface Opportunity {
  id: string;
  title: string;
  organization: string;
  category: OpportunityCategory;
  summary: string;
  description: string;
  educationStages: EducationStage[];
  eligibilityCriteria: EligibilityCriterion[];
  skills: string[];
  experienceRecommended: boolean;
  deadline: string | null;
  deadlineNote?: string;
  location: string | null;
  mode: 'Remote' | 'In-person' | 'Hybrid' | null;
  benefits: string[];
  officialUrl: string | null;
  sourceName: string;
  sourceUrl: string | null;
  verificationStatus: VerificationStatus;
  lastCheckedAt: string | null;
  isDemo: boolean;
  fundingType: 'Funded / Stipend' | 'Free / Unpaid' | 'Not specified';
  recommendedForDemo?: boolean;
  readinessTags: string[];
  interestTags: string[];
  isArchived?: boolean;
  archivedAt?: string | null;
  cycleOpenDate?: string | null;
  cycleLabel?: string;
  isRecurring?: boolean;
  recurrencePattern?: RecurrencePattern;
  recurrenceConfig?: RecurrenceConfig;
  deadlineConfidence?: DeadlineConfidence;
  verificationNotes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type AdminAuditAction =
  | 'created'
  | 'edited'
  | 'archived'
  | 'restored'
  | 'deleted'
  | 'verification_changed'
  | 'deadline_updated';

export interface AdminAuditLogEntry {
  id: string;
  opportunityId: string;
  opportunityTitle: string;
  action: AdminAuditAction;
  actor: string;
  details: string;
  createdAt: string;
}
