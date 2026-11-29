import type { StudentProfile, EducationStage, AcademicScoreType, ParticipationMode } from '../../types/student';
import type { OpportunityCategory } from '../../types/opportunity';

export interface ProfileValidationResult {
  valid: boolean;
  errors: Partial<Record<keyof StudentProfile | 'academicScoreValue', string>>;
  sanitized: StudentProfile;
}

const VALID_STAGES = new Set<EducationStage>([
  'Class 9–10',
  'Class 11–12',
  'Undergraduate',
  'Postgraduate',
  'Fresh Graduate',
]);

const VALID_MODES = new Set<ParticipationMode>([
  'Remote',
  'In-person',
  'Hybrid',
  'Any',
]);

const VALID_SCORE_TYPES = new Set<AcademicScoreType>([
  'none',
  'percentage',
  'cgpa_10',
]);

const VALID_CATEGORIES = new Set<OpportunityCategory>([
  'Scholarship',
  'Internship',
  'Hackathon',
  'Competition',
  'Fellowship',
  'Research',
  'Learning Program',
  'Mentorship',
]);

function cleanText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().slice(0, maxLen);
}

function cleanArray(raw: unknown, maxItems = 20, maxLen = 100): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const cleaned = item.trim().slice(0, maxLen);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
    if (out.length >= maxItems) break;
  }
  return out;
}

export function sanitizeAndValidateProfile(
  input: Partial<StudentProfile>
): ProfileValidationResult {
  const errors: ProfileValidationResult['errors'] = {};

  const displayName = cleanText(input.displayName, 80);
  const email = cleanText(input.email, 120);

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'Enter a valid email address or leave it blank.';
  }

  const educationStage: EducationStage = VALID_STAGES.has(
    input.educationStage as EducationStage
  )
    ? (input.educationStage as EducationStage)
    : 'Undergraduate';

  const classOrCourse = cleanText(input.classOrCourse, 100);
  const specialization = cleanText(
    input.specialization || input.fieldOfStudy,
    100
  );
  const yearOfStudy = cleanText(input.yearOfStudy, 40);
  const institution = cleanText(input.institution, 120);
  const graduationYear = cleanText(input.graduationYear, 20);

  if (graduationYear && !/^(19|20)\d{2}$/.test(graduationYear)) {
    errors.graduationYear = 'Graduation year should be a 4-digit year (e.g., 2027).';
  }

  const academicScoreType: AcademicScoreType = VALID_SCORE_TYPES.has(
    input.academicScoreType as AcademicScoreType
  )
    ? (input.academicScoreType as AcademicScoreType)
    : 'none';

  let academicScoreValue: number | null =
    typeof input.academicScoreValue === 'number' &&
    Number.isFinite(input.academicScoreValue)
      ? input.academicScoreValue
      : null;

  if (academicScoreType === 'none') {
    academicScoreValue = null;
  } else if (academicScoreValue !== null) {
    if (
      academicScoreType === 'percentage' &&
      (academicScoreValue < 0 || academicScoreValue > 100)
    ) {
      errors.academicScoreValue = 'Percentage must be between 0 and 100.';
    } else if (
      academicScoreType === 'cgpa_10' &&
      (academicScoreValue < 0 || academicScoreValue > 10)
    ) {
      errors.academicScoreValue = 'CGPA (10-point scale) must be between 0 and 10.';
    }
  }

  const preferredCategories = cleanArray(input.preferredCategories).filter(
    (c): c is OpportunityCategory => VALID_CATEGORIES.has(c as OpportunityCategory)
  );

  const prefs = input.preferences ?? {
    mode: 'Any',
    fundingFocus: 'Any',
    availability: '',
  };

  const sanitized: StudentProfile = {
    displayName,
    email,
    educationStage,
    classOrCourse,
    specialization,
    fieldOfStudy: specialization,
    yearOfStudy: yearOfStudy || (graduationYear ? `Class of ${graduationYear}` : ''),
    institution,
    graduationYear,
    academicScoreType,
    academicScoreValue,
    skills: cleanArray(input.skills, 25, 60),
    experienceAndProjects: cleanArray(input.experienceAndProjects, 15, 140),
    interests: cleanArray(input.interests, 20, 60),
    goals: cleanArray(input.goals, 15, 80),
    preferredCategories,
    location: cleanText(input.location, 80),
    preferences: {
      mode: VALID_MODES.has(prefs.mode) ? prefs.mode : 'Any',
      fundingFocus:
        prefs.fundingFocus === 'Funded / Stipend' ||
        prefs.fundingFocus === 'Free to Apply'
          ? prefs.fundingFocus
          : 'Any',
      availability: cleanText(prefs.availability, 100),
    },
    onboarded: Boolean(input.onboarded),
  };

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    sanitized,
  };
}

export interface ProfileCompletionReport {
  percent: number;
  completedCount: number;
  totalCount: number;
  missingFields: string[];
}

export function computeProfileCompletion(
  profile: StudentProfile
): ProfileCompletionReport {
  const checks: Array<{ label: string; filled: boolean }> = [
    { label: 'Name', filled: Boolean(profile.displayName.trim()) },
    { label: 'Education stage', filled: Boolean(profile.educationStage) },
    { label: 'Course / class', filled: Boolean(profile.classOrCourse.trim()) },
    {
      label: 'Specialization / stream',
      filled: Boolean((profile.specialization || profile.fieldOfStudy).trim()),
    },
    { label: 'Institution', filled: Boolean(profile.institution.trim()) },
    {
      label: 'Graduation year / study year',
      filled: Boolean((profile.graduationYear || profile.yearOfStudy).trim()),
    },
    {
      label: 'Academic marks / CGPA',
      filled:
        profile.academicScoreType !== 'none' &&
        profile.academicScoreValue !== null,
    },
    { label: 'Skills', filled: profile.skills.length > 0 },
    {
      label: 'Experience or projects',
      filled: profile.experienceAndProjects.length > 0,
    },
    { label: 'Interests', filled: profile.interests.length > 0 },
    { label: 'Career goals', filled: profile.goals.length > 0 },
    {
      label: 'Preferred categories',
      filled: profile.preferredCategories.length > 0,
    },
    { label: 'Location preference', filled: Boolean(profile.location.trim()) },
  ];

  const completedCount = checks.filter((c) => c.filled).length;
  const totalCount = checks.length;
  const percent = Math.round((completedCount / totalCount) * 100);
  const missingFields = checks.filter((c) => !c.filled).map((c) => c.label);

  return { percent, completedCount, totalCount, missingFields };
}
