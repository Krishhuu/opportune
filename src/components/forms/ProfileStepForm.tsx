import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Info, ShieldCheck } from 'lucide-react';
import type {
  AcademicScoreType,
  EducationStage,
  ParticipationMode,
  StudentProfile,
} from '../../types/student';
import type { OpportunityCategory } from '../../types/opportunity';
import { SelectInput } from './SelectInput';
import { SmartSelect } from './SmartSelect';
import { SmartCreatableSelect } from './SmartCreatableSelect';
import { SmartMultiSelect } from './SmartMultiSelect';
import {
  EDUCATION_STAGE_OPTIONS,
  getContextualCareerGoalOptions,
  getContextualCourseOptions,
  getContextualInterestOptions,
  getContextualSkillOptions,
  getContextualStreamOptions,
  getYearOptionsForStage,
  inferDisciplineDomain,
} from '../../data/studentOptions';
import { sanitizeAndValidateProfile } from '../../lib/validation/profileValidation';

interface ProfileStepFormProps {
  initialProfile: StudentProfile;
  onComplete: (profile: StudentProfile) => void;
  onSkipDemo?: () => void;
}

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

  const disciplineDomain = useMemo(
    () =>
      inferDisciplineDomain(
        draft.classOrCourse,
        draft.specialization,
        draft.educationStage,
      ),
    [draft.classOrCourse, draft.educationStage, draft.specialization],
  );

  const courseOptions = useMemo(
    () =>
      getContextualCourseOptions({
        stage: draft.educationStage,
        domain: disciplineDomain,
        existingValues: draft.classOrCourse ? [draft.classOrCourse] : [],
      }),
    [disciplineDomain, draft.classOrCourse, draft.educationStage],
  );

  const streamOptions = useMemo(
    () =>
      getContextualStreamOptions({
        stage: draft.educationStage,
        domain: disciplineDomain,
        existingValues: draft.specialization ? [draft.specialization] : [],
      }),
    [disciplineDomain, draft.educationStage, draft.specialization],
  );

  const skillOptions = useMemo(
    () =>
      getContextualSkillOptions({
        stage: draft.educationStage,
        domain: disciplineDomain,
        existingValues: draft.skills,
      }),
    [disciplineDomain, draft.educationStage, draft.skills],
  );

  const interestOptions = useMemo(
    () =>
      getContextualInterestOptions({
        stage: draft.educationStage,
        domain: disciplineDomain,
        existingValues: draft.interests,
      }),
    [disciplineDomain, draft.educationStage, draft.interests],
  );

  const goalOptions = useMemo(
    () =>
      getContextualCareerGoalOptions({
        stage: draft.educationStage,
        domain: disciplineDomain,
        existingValues: draft.goals,
      }),
    [disciplineDomain, draft.educationStage, draft.goals],
  );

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

          <div className="grid gap-4 sm:grid-cols-2">
            <SmartSelect
              id="onb-stage"
              label="Education level"
              value={draft.educationStage}
              onChange={(nextStage) =>
                setDraft({
                  ...draft,
                  educationStage: nextStage as EducationStage,
                })
              }
              options={EDUCATION_STAGE_OPTIONS}
              placeholder="Select education stage"
              searchPlaceholder="Search education stage..."
            />

            <SmartCreatableSelect
              id="onb-year-of-study"
              label="Class / current year"
              value={draft.yearOfStudy}
              onChange={(yearOfStudy) =>
                setDraft({ ...draft, yearOfStudy })
              }
              options={getYearOptionsForStage(draft.educationStage)}
              placeholder="Select or enter class / year"
              searchPlaceholder="Search or type custom year..."
              createPrefix="Use custom year:"
              clearable
              maxLength={40}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <SmartCreatableSelect
              id="onb-course"
              label="Course / class"
              value={draft.classOrCourse}
              onChange={(classOrCourse) =>
                setDraft({ ...draft, classOrCourse })
              }
              options={courseOptions}
              placeholder="Select or enter course / class"
              searchPlaceholder="Search courses (e.g., B.Tech, MBBS, B.Com, Class 11)..."
              createPrefix="Use custom course:"
              clearable
              maxLength={100}
            />

            <SmartCreatableSelect
              id="onb-specialization"
              label="Specialization / stream"
              value={draft.specialization}
              onChange={(specialization) =>
                setDraft({
                  ...draft,
                  specialization,
                  fieldOfStudy: specialization,
                })
              }
              options={streamOptions}
              placeholder="Select or enter stream / discipline"
              searchPlaceholder="Search streams (e.g., Science PCM, Commerce, Computer Science)..."
              createPrefix="Use custom stream:"
              clearable
              maxLength={100}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">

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

          <SmartMultiSelect
            id="onb-skills"
            label="Current skills"
            values={draft.skills}
            onChange={(skills) => setDraft({ ...draft, skills })}
            options={skillOptions}
            placeholder="Select or add skills..."
            searchPlaceholder="Search skills (e.g., Python, Financial Accounting, Clinical Research)..."
            createPrefix="Add custom skill:"
            chipTone="secondary"
          />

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

          <SmartMultiSelect
            id="onb-interests"
            label="Areas of interest"
            values={draft.interests}
            onChange={(interests) => setDraft({ ...draft, interests })}
            options={interestOptions}
            placeholder="Select or add interests..."
            searchPlaceholder="Search interests or type custom..."
            createPrefix="Add custom interest:"
            chipTone="primary"
          />

          <SmartMultiSelect
            id="onb-goals"
            label="Career goals"
            values={draft.goals}
            onChange={(goals) => setDraft({ ...draft, goals })}
            options={goalOptions}
            placeholder="Select or add career goals..."
            searchPlaceholder="Search career goals or type custom..."
            createPrefix="Add custom goal:"
            chipTone="success"
          />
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
