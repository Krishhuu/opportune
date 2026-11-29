import { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Info, Plus, ShieldCheck, X } from 'lucide-react';
import type {
  AcademicScoreType,
  EducationStage,
  ParticipationMode,
  StudentProfile,
} from '../../types/student';
import type { OpportunityCategory } from '../../types/opportunity';
import { SelectInput } from './SelectInput';
import { sanitizeAndValidateProfile } from '../../lib/validation/profileValidation';

interface ProfileStepFormProps {
  initialProfile: StudentProfile;
  onComplete: (profile: StudentProfile) => void;
  onSkipDemo?: () => void;
}

const EDUCATION_STAGES: Array<{
  value: EducationStage;
  subtitle: string;
}> = [
  { value: 'Class 9–10', subtitle: 'Secondary school foundation' },
  { value: 'Class 11–12', subtitle: 'Senior secondary / Junior college' },
  { value: 'Undergraduate', subtitle: 'B.Tech, B.Sc, B.A, B.Com, etc.' },
  { value: 'Postgraduate', subtitle: 'M.Tech, M.Sc, MBA, M.A, etc.' },
  { value: 'Fresh Graduate', subtitle: 'Recent graduate exploring next steps' },
];

const INTEREST_OPTIONS = [
  'Web Development',
  'Open Source',
  'Civic Tech',
  'Research',
  'Mathematics & Logic',
  'Public Policy',
  'Design & Accessibility',
  'Climate & Sustainability',
];

const SKILL_OPTIONS = [
  'Python',
  'HTML & CSS',
  'JavaScript',
  'Problem Solving',
  'Technical Writing',
  'Git',
  'Data Literacy',
  'Communication',
  'Research',
];

const GOAL_OPTIONS = [
  'First Technical Internship',
  'Financial Aid / Scholarship',
  'Build Portfolio Projects',
  'Research Exposure',
  'Competition / Hackathon Experience',
  'Peer & Mentor Guidance',
];

const CATEGORY_OPTIONS: OpportunityCategory[] = [
  'Scholarship',
  'Internship',
  'Hackathon',
  'Competition',
  'Fellowship',
  'Research',
  'Learning Program',
];

const MODE_OPTIONS: ParticipationMode[] = ['Remote', 'Hybrid', 'In-person', 'Any'];

export function ProfileStepForm({
  initialProfile,
  onComplete,
  onSkipDemo,
}: ProfileStepFormProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [draft, setDraft] = useState<StudentProfile>(initialProfile);
  const [projectsText, setProjectsText] = useState(
    initialProfile.experienceAndProjects.join('\n')
  );
  const [scoreInput, setScoreInput] = useState(
    initialProfile.academicScoreValue !== null
      ? String(initialProfile.academicScoreValue)
      : ''
  );
  const [validationErrors, setValidationErrors] = useState<
    Record<string, string>
  >({});
  const [customSkillInput, setCustomSkillInput] = useState('');
  const [customSkillError, setCustomSkillError] = useState<string | null>(null);

  const handleAddCustomSkills = () => {
    const rawParts = customSkillInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (rawParts.length === 0) {
      setCustomSkillError('Enter a skill name (e.g., React, Figma, Excel).');
      return;
    }
    const tooLong = rawParts.find((s) => s.length > 50);
    if (tooLong) {
      setCustomSkillError('Each skill must be 50 characters or fewer.');
      return;
    }
    setDraft((prev) => {
      const existingLower = new Set(prev.skills.map((s) => s.toLowerCase()));
      const additions = rawParts.filter(
        (s) => !existingLower.has(s.toLowerCase())
      );
      const next = [...prev.skills, ...additions].slice(0, 25);
      return { ...prev, skills: next };
    });
    setCustomSkillInput('');
    setCustomSkillError(null);
  };

  const toggleTag = (
    field: 'skills' | 'interests' | 'goals',
    item: string
  ) => {
    setDraft((prev) => {
      const list = prev[field];
      const next = list.includes(item)
        ? list.filter((v) => v !== item)
        : [...list, item];
      return { ...prev, [field]: next };
    });
  };

  const toggleCategory = (cat: OpportunityCategory) => {
    setDraft((prev) => {
      const exists = prev.preferredCategories.includes(cat);
      const next = exists
        ? prev.preferredCategories.filter((c) => c !== cat)
        : [...prev.preferredCategories, cat];
      return { ...prev, preferredCategories: next };
    });
  };

  const buildCandidateProfile = (): StudentProfile => {
    const parsedScore =
      scoreInput.trim() !== '' && !Number.isNaN(Number(scoreInput))
        ? Number(scoreInput)
        : null;
    const experienceAndProjects = projectsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    return {
      ...draft,
      fieldOfStudy: draft.specialization || draft.fieldOfStudy,
      academicScoreValue:
        draft.academicScoreType === 'none' ? null : parsedScore,
      experienceAndProjects,
      onboarded: true,
    };
  };

  const validateCurrentStep = (targetStep: 1 | 2 | 3 | 'submit'): boolean => {
    const candidate = buildCandidateProfile();
    const { valid, errors } = sanitizeAndValidateProfile(candidate);

    if (targetStep === 2 || targetStep === 'submit') {
      const step1Errors: Record<string, string> = {};
      if (errors.email) step1Errors.email = errors.email;
      if (errors.graduationYear) step1Errors.graduationYear = errors.graduationYear;
      if (errors.academicScoreValue) {
        step1Errors.academicScoreValue = errors.academicScoreValue;
      }
      if (Object.keys(step1Errors).length > 0) {
        setValidationErrors(step1Errors);
        setStep(1);
        return false;
      }
    }

    if (targetStep === 'submit' && !valid) {
      setValidationErrors(errors as Record<string, string>);
      return false;
    }

    setValidationErrors({});
    return true;
  };

  const handleSubmit = () => {
    if (!validateCurrentStep('submit')) return;
    const { sanitized } = sanitizeAndValidateProfile(buildCandidateProfile());
    onComplete(sanitized);
  };

  const progressPercent = step === 1 ? 33 : step === 2 ? 66 : 100;

  return (
    <div className="rounded-2xl border border-op-border bg-op-surface p-6 sm:p-8 shadow-sm">
      <div className="mb-6">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-op-muted">
          <span>Step {step} of 3</span>
          <span>
            {step === 1
              ? 'Identity & Education'
              : step === 2
                ? 'Skills, Projects & Goals'
                : 'Categories & Location Preferences'}
          </span>
        </div>
        <div
          className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-op-elevated"
          role="progressbar"
          aria-valuenow={progressPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Onboarding progress"
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-op-primary to-op-secondary transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {step === 1 ? (
        <div className="space-y-6">
          <div>
            <h2 className="text-xl font-bold text-op-text">
              Your education &amp; basic profile
            </h2>
            <p className="mt-1.5 text-sm text-op-muted">
              Used by Opportune&apos;s matching engine to check academic stage,
              course, and marks criteria. Optional fields can be skipped anytime.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="onb-name"
                className="block text-sm font-medium text-op-text"
              >
                Preferred name (optional)
              </label>
              <input
                id="onb-name"
                type="text"
                maxLength={80}
                value={draft.displayName}
                onChange={(e) =>
                  setDraft({ ...draft, displayName: e.target.value })
                }
                placeholder="e.g., Ananya"
                className="mt-1.5 h-11 w-full rounded-xl border border-op-border bg-op-bg px-3.5 text-sm text-op-text placeholder:text-op-muted focus:border-op-primary focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="onb-email"
                className="block text-sm font-medium text-op-text"
              >
                Email (optional — skip if under 18 or testing locally)
              </label>
              <input
                id="onb-email"
                type="email"
                maxLength={120}
                value={draft.email}
                onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                placeholder="e.g., student@example.com"
                className="mt-1.5 h-11 w-full rounded-xl border border-op-border bg-op-bg px-3.5 text-sm text-op-text placeholder:text-op-muted focus:border-op-primary focus:outline-none"
              />
              {validationErrors.email ? (
                <p role="alert" className="mt-1 text-xs text-op-danger">
                  {validationErrors.email}
                </p>
              ) : null}
            </div>
          </div>

          <fieldset>
            <legend className="text-sm font-semibold text-op-text">
              Education level
            </legend>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {EDUCATION_STAGES.map((item) => {
                const selected = draft.educationStage === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() =>
                      setDraft({ ...draft, educationStage: item.value })
                    }
                    aria-pressed={selected}
                    className={`rounded-xl border p-4 text-left transition-all ${
                      selected
                        ? 'border-op-primary bg-op-primary/14 ring-1 ring-op-primary/40'
                        : 'border-op-border bg-op-elevated/60 hover:border-op-primary/35'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-op-text">
                        {item.value}
                      </span>
                      {selected ? (
                        <Check className="h-4 w-4 text-op-primary" aria-hidden="true" />
                      ) : null}
                    </div>
                    <p className="mt-1 text-xs text-op-muted">{item.subtitle}</p>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label
                htmlFor="onb-course"
                className="block text-sm font-medium text-op-text"
              >
                Course / class
              </label>
              <input
                id="onb-course"
                type="text"
                maxLength={100}
                value={draft.classOrCourse}
                onChange={(e) =>
                  setDraft({ ...draft, classOrCourse: e.target.value })
                }
                placeholder="e.g., B.Tech, B.Sc, Class 11"
                className="mt-1.5 h-11 w-full rounded-xl border border-op-border bg-op-bg px-3.5 text-sm text-op-text placeholder:text-op-muted focus:border-op-primary focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="onb-specialization"
                className="block text-sm font-medium text-op-text"
              >
                Specialization / stream
              </label>
              <input
                id="onb-specialization"
                type="text"
                maxLength={100}
                value={draft.specialization}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    specialization: e.target.value,
                    fieldOfStudy: e.target.value,
                  })
                }
                placeholder="e.g., Computer Science, Physics"
                className="mt-1.5 h-11 w-full rounded-xl border border-op-border bg-op-bg px-3.5 text-sm text-op-text placeholder:text-op-muted focus:border-op-primary focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="onb-institution"
                className="block text-sm font-medium text-op-text"
              >
                Institution (optional)
              </label>
              <input
                id="onb-institution"
                type="text"
                maxLength={120}
                value={draft.institution}
                onChange={(e) =>
                  setDraft({ ...draft, institution: e.target.value })
                }
                placeholder="School or college name"
                className="mt-1.5 h-11 w-full rounded-xl border border-op-border bg-op-bg px-3.5 text-sm text-op-text placeholder:text-op-muted focus:border-op-primary focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="onb-gradyear"
                className="block text-sm font-medium text-op-text"
              >
                Graduation year
              </label>
              <input
                id="onb-gradyear"
                type="text"
                maxLength={10}
                value={draft.graduationYear}
                onChange={(e) =>
                  setDraft({ ...draft, graduationYear: e.target.value })
                }
                placeholder="e.g., 2028"
                className="mt-1.5 h-11 w-full rounded-xl border border-op-border bg-op-bg px-3.5 text-sm text-op-text placeholder:text-op-muted focus:border-op-primary focus:outline-none"
              />
              {validationErrors.graduationYear ? (
                <p role="alert" className="mt-1 text-xs text-op-danger">
                  {validationErrors.graduationYear}
                </p>
              ) : null}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="onb-score-type"
                className="block text-sm font-medium text-op-text"
              >
                Academic marks / CGPA (optional — where relevant)
              </label>
              <SelectInput
                id="onb-score-type"
                wrapperClassName="mt-1.5"
                value={draft.academicScoreType}
                onChange={(e) => {
                  const nextType = e.target.value as AcademicScoreType;
                  setDraft({ ...draft, academicScoreType: nextType });
                  if (nextType === 'none') setScoreInput('');
                }}
              >
                <option value="none">Prefer not to enter / Unknown</option>
                <option value="percentage">Percentage (% out of 100)</option>
                <option value="cgpa_10">CGPA (10-point scale)</option>
              </SelectInput>
            </div>

            {draft.academicScoreType !== 'none' ? (
              <div>
                <label
                  htmlFor="onb-score-val"
                  className="block text-sm font-medium text-op-text"
                >
                  {draft.academicScoreType === 'percentage'
                    ? 'Aggregate percentage (%)'
                    : 'CGPA (0 – 10)'}
                </label>
                <input
                  id="onb-score-val"
                  type="number"
                  step="0.1"
                  min={0}
                  max={draft.academicScoreType === 'percentage' ? 100 : 10}
                  value={scoreInput}
                  onChange={(e) => setScoreInput(e.target.value)}
                  placeholder={
                    draft.academicScoreType === 'percentage'
                      ? 'e.g., 86'
                      : 'e.g., 8.5'
                  }
                  className="mt-1.5 h-11 w-full rounded-xl border border-op-border bg-op-bg px-3.5 text-sm text-op-text placeholder:text-op-muted focus:border-op-primary focus:outline-none"
                />
                {validationErrors.academicScoreValue ? (
                  <p role="alert" className="mt-1 text-xs text-op-danger">
                    {validationErrors.academicScoreValue}
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {step === 2 ? (
        <div className="space-y-6">
          <div>
            <h2 className="text-xl font-bold text-op-text">
              Skills, projects &amp; career goals
            </h2>
            <p className="mt-1.5 text-sm text-op-muted">
              Used for indicative relevance matching and Readiness gap suggestions.
              Starting from zero is completely fine.
            </p>
          </div>

          <div>
            <span className="block text-sm font-semibold text-op-text">
              Current skills
            </span>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {SKILL_OPTIONS.map((item) => {
                const selected = draft.skills.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => toggleTag('skills', item)}
                    aria-pressed={selected}
                    className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                      selected
                        ? 'border-op-secondary bg-op-secondary/20 text-op-text'
                        : 'border-op-border bg-op-elevated/60 text-op-muted hover:text-op-text'
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
              {draft.skills
                .filter((skill) => !SKILL_OPTIONS.includes(skill))
                .map((customSkill) => (
                  <button
                    key={customSkill}
                    type="button"
                    onClick={() => toggleTag('skills', customSkill)}
                    aria-pressed={true}
                    aria-label={`Remove custom skill ${customSkill}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-op-secondary bg-op-secondary/20 px-3.5 py-1.5 text-xs font-medium text-op-text transition-colors"
                  >
                    <span>{customSkill}</span>
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                ))}
            </div>

            <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="flex-1">
                <label htmlFor="onb-custom-skill" className="sr-only">
                  Add custom skills (comma-separated)
                </label>
                <input
                  id="onb-custom-skill"
                  type="text"
                  maxLength={120}
                  value={customSkillInput}
                  onChange={(e) => {
                    setCustomSkillInput(e.target.value);
                    if (customSkillError) setCustomSkillError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCustomSkills();
                    }
                  }}
                  placeholder="Add custom skill(s), e.g. React, TypeScript, AutoCAD"
                  className="h-10 w-full rounded-xl border border-op-border bg-op-bg px-3.5 text-sm text-op-text placeholder:text-op-muted focus:border-op-primary focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={handleAddCustomSkills}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-op-border bg-op-elevated px-4 text-xs font-semibold text-op-text hover:border-op-primary/50"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Skill</span>
              </button>
            </div>
            {customSkillError ? (
              <p role="alert" className="mt-1 text-xs text-op-danger">
                {customSkillError}
              </p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="onb-projects"
              className="block text-sm font-semibold text-op-text"
            >
              Experience &amp; projects (optional, one per line)
            </label>
            <textarea
              id="onb-projects"
              rows={3}
              maxLength={600}
              value={projectsText}
              onChange={(e) => setProjectsText(e.target.value)}
              placeholder="e.g., Built a personal study planner website&#10;Volunteered at school science fair"
              className="mt-2 w-full rounded-xl border border-op-border bg-op-bg p-3 text-sm text-op-text placeholder:text-op-muted focus:border-op-primary focus:outline-none"
            />
          </div>

          <div>
            <span className="block text-sm font-semibold text-op-text">
              Areas of interest
            </span>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {INTEREST_OPTIONS.map((item) => {
                const selected = draft.interests.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => toggleTag('interests', item)}
                    aria-pressed={selected}
                    className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                      selected
                        ? 'border-op-primary bg-op-primary text-op-primary-fg'
                        : 'border-op-border bg-op-elevated/60 text-op-muted hover:text-op-text'
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className="block text-sm font-semibold text-op-text">
              Career goals
            </span>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {GOAL_OPTIONS.map((item) => {
                const selected = draft.goals.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => toggleTag('goals', item)}
                    aria-pressed={selected}
                    className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                      selected
                        ? 'border-op-success bg-op-success/20 text-op-text'
                        : 'border-op-border bg-op-elevated/60 text-op-muted hover:text-op-text'
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}

      {step === 3 ? (
        <div className="space-y-6">
          <div>
            <h2 className="text-xl font-bold text-op-text">
              Preferred categories &amp; location
            </h2>
            <p className="mt-1.5 text-sm text-op-muted">
              Choose the categories you want prioritized on your Dashboard and
              optional broad location preferences.
            </p>
          </div>

          <div>
            <span className="block text-sm font-semibold text-op-text">
              Preferred opportunity categories
            </span>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {CATEGORY_OPTIONS.map((cat) => {
                const selected = draft.preferredCategories.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => toggleCategory(cat)}
                    aria-pressed={selected}
                    className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                      selected
                        ? 'border-op-primary bg-op-primary text-op-primary-fg'
                        : 'border-op-border bg-op-elevated/60 text-op-muted hover:text-op-text'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="onb-location"
                className="block text-sm font-medium text-op-text"
              >
                Broad location preference (state or city only)
              </label>
              <input
                id="onb-location"
                type="text"
                maxLength={60}
                value={draft.location}
                onChange={(e) => setDraft({ ...draft, location: e.target.value })}
                placeholder="e.g., Maharashtra, New Delhi, Bengaluru"
                className="mt-1.5 h-11 w-full rounded-xl border border-op-border bg-op-bg px-3.5 text-sm text-op-text placeholder:text-op-muted focus:border-op-primary focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="onb-funding"
                className="block text-sm font-medium text-op-text"
              >
                Funding preference (optional)
              </label>
              <SelectInput
                id="onb-funding"
                wrapperClassName="mt-1.5"
                value={draft.preferences.fundingFocus}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    preferences: {
                      ...draft.preferences,
                      fundingFocus: e.target.value as StudentProfile['preferences']['fundingFocus'],
                    },
                  })
                }
              >
                <option value="Any">Open to all</option>
                <option value="Funded / Stipend">Prefer funded / stipend</option>
                <option value="Free to Apply">Free to apply / zero fee</option>
              </SelectInput>
            </div>
          </div>

          <div>
            <span className="block text-sm font-medium text-op-text">
              Preferred participation mode
            </span>
            <div className="mt-2.5 flex flex-wrap gap-2.5">
              {MODE_OPTIONS.map((mode) => {
                const selected = draft.preferences.mode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        preferences: { ...draft.preferences, mode },
                      })
                    }
                    aria-pressed={selected}
                    className={`rounded-xl border px-4 py-2 text-sm font-medium transition-colors ${
                      selected
                        ? 'border-op-primary bg-op-primary text-op-primary-fg'
                        : 'border-op-border bg-op-elevated/60 text-op-muted hover:text-op-text'
                    }`}
                  >
                    {mode}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}

      <div className="mt-6 rounded-xl border border-op-secondary/25 bg-op-secondary/10 p-3.5 text-xs leading-relaxed text-op-muted">
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-op-secondary" aria-hidden="true" />
          <p>
            <strong className="text-op-text">Privacy-first by design:</strong>{' '}
            Opportune never asks for exact date of birth, Aadhaar/government IDs,
            bank details, passwords, or uploaded documents.
          </p>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-op-border pt-5">
        <div className="flex items-center gap-3">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-op-border bg-op-elevated px-4 text-sm font-medium text-op-text hover:opacity-90"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back</span>
            </button>
          ) : null}
          {onSkipDemo ? (
            <button
              type="button"
              onClick={onSkipDemo}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-medium text-op-muted hover:text-op-text"
            >
              <Info className="h-4 w-4" aria-hidden="true" />
              <span>Skip with sample profile</span>
            </button>
          ) : null}
        </div>

        {step < 3 ? (
          <button
            type="button"
            onClick={() => {
              if (step === 1) {
                if (validateCurrentStep(2)) setStep(2);
              } else {
                setStep(3);
              }
            }}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-op-primary px-5 text-sm font-semibold text-op-primary-fg transition-opacity hover:opacity-90"
          >
            <span>Continue</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            onClick={handleSubmit}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-op-primary px-5 text-sm font-semibold text-op-primary-fg transition-opacity hover:opacity-90"
          >
            <Check className="h-4 w-4" aria-hidden="true" />
            <span>Save &amp; Open Dashboard</span>
          </button>
        )}
      </div>
    </div>
  );
}
