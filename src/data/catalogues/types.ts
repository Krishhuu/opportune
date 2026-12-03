import type { EducationStage } from '../../types/student.ts';

export type DisciplineDomain =
  | 'general'
  | 'school_science'
  | 'school_commerce'
  | 'school_arts'
  | 'cs_it'
  | 'engineering_core'
  | 'medical_life_sciences'
  | 'commerce_management'
  | 'arts_humanities'
  | 'law_policy'
  | 'design_media'
  | 'diploma_vocational';

export interface SmartOption<T extends string = string> {
  value: T;
  label: string;
  subtitle?: string;
  group?: string;
  keywords?: string[];
}

export interface ContextualSmartOption<T extends string = string>
  extends SmartOption<T> {
  stages?: EducationStage[];
  domains?: DisciplineDomain[];
}

export interface StudentOptionContext {
  stage?: EducationStage;
  domain?: DisciplineDomain;
  existingValues?: string[];
}
