import type { OpportunityCategory } from './opportunity';

export type EducationStage =
  | 'Class 9–10'
  | 'Class 11–12'
  | 'Undergraduate'
  | 'Postgraduate'
  | 'Fresh Graduate';

export type ParticipationMode = 'Remote' | 'In-person' | 'Hybrid' | 'Any';

export type AcademicScoreType = 'none' | 'percentage' | 'cgpa_10';

export interface StudentProfile {
  displayName: string;
  email: string;
  educationStage: EducationStage;
  classOrCourse: string;
  specialization: string;
  yearOfStudy: string;
  fieldOfStudy: string;
  institution: string;
  graduationYear: string;
  academicScoreType: AcademicScoreType;
  academicScoreValue: number | null;
  skills: string[];
  experienceAndProjects: string[];
  interests: string[];
  goals: string[];
  preferredCategories: OpportunityCategory[];
  location: string;
  preferences: {
    mode: ParticipationMode;
    fundingFocus: 'Any' | 'Funded / Stipend' | 'Free to Apply';
    availability: string;
  };
  onboarded: boolean;
}
