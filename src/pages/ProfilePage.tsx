import { useEffect, useMemo, useState } from 'react';
import {
  Pencil,
  Check,
  X,
  RotateCcw,
  ShieldCheck,
  UserCircle,
  LockKeyhole,
  Database,
} from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { LoadingState } from '../components/feedback/LoadingState';
import { MySkillsManager } from '../components/profile/MySkillsManager';
import { ProfileSwitcherManager } from '../components/profile/ProfileSwitcherManager';
import { SelectInput } from '../components/forms/SelectInput';
import { SmartSelect } from '../components/forms/SmartSelect';
import { SmartCreatableSelect } from '../components/forms/SmartCreatableSelect';
import { SmartMultiSelect } from '../components/forms/SmartMultiSelect';
import {
  EDUCATION_STAGE_OPTIONS,
  getContextualCareerGoalOptions,
  getContextualCourseOptions,
  getContextualInterestOptions,
  getContextualSkillOptions,
  getContextualStreamOptions,
  getYearOptionsForStage,
  inferDisciplineDomain,
} from '../data/studentOptions';
import { useAuth } from '../app/AuthContext';
import { useOpportune } from '../app/OpportuneContext';
import {
  computeProfileCompletion,
  sanitizeAndValidateProfile,
} from '../lib/validation/profileValidation';
import type {
  AcademicScoreType,
  EducationStage,
  ParticipationMode,
  StudentProfile,
} from '../types/student';
import type { OpportunityCategory } from '../types/opportunity';

const MODES: ParticipationMode[] = ['Remote', 'Hybrid', 'In-person', 'Any'];

const ALL_CATS: OpportunityCategory[] = [
  'Scholarship',
  'Internship',
  'Hackathon',
  'Competition',
  'Fellowship',
  'Research',
  'Learning Program',
];

export function ProfilePage() {
  const { authMode, loading: authLoading } = useAuth();
  const {
    activeProfileId,
    profile,
    updateProfile,
    resetDemoState,
    backendMode,
    workspaceError,
    isHydrated,
  } = useOpportune();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<StudentProfile>(profile);
  const [projectsInput, setProjectsInput] = useState(
    profile.experienceAndProjects.join('\n')
  );
  const [scoreInput, setScoreInput] = useState(
    profile.academicScoreValue !== null ? String(profile.academicScoreValue) : ''
  );
  const [errors, setErrors] = useState<Record<string, string>>({});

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

  useEffect(() => {
    setEditing(false);
    setDraft(profile);
    setProjectsInput(profile.experienceAndProjects.join('\n'));
    setScoreInput(
      profile.academicScoreValue !== null
        ? String(profile.academicScoreValue)
        : '',
    );
    setErrors({});
  }, [activeProfileId, profile]);

  const completion = computeProfileCompletion(profile);

  const startEdit = () => {
    setDraft(profile);
    setProjectsInput(profile.experienceAndProjects.join('\n'));
    setScoreInput(
      profile.academicScoreValue !== null
        ? String(profile.academicScoreValue)
        : ''
    );
    setErrors({});
    setEditing(true);
  };

  const toggleCategory = (cat: OpportunityCategory) => {
    setDraft((prev) => {
      const exists = prev.preferredCategories.includes(cat);
      return {
        ...prev,
        preferredCategories: exists
          ? prev.preferredCategories.filter((c) => c !== cat)
          : [...prev.preferredCategories, cat],
      };
    });
  };

  const handleSave = () => {
    const parsedScore =
      scoreInput.trim() !== '' && !Number.isNaN(Number(scoreInput))
        ? Number(scoreInput)
        : null;

    const candidate: StudentProfile = {
      ...draft,
      fieldOfStudy: draft.specialization || draft.fieldOfStudy,
      academicScoreValue:
        draft.academicScoreType === 'none' ? null : parsedScore,
      experienceAndProjects: projectsInput
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 15),
      onboarded: true,
    };

    const result = sanitizeAndValidateProfile(candidate);
    if (!result.valid) {
      setErrors(result.errors as Record<string, string>);
      return;
    }

    setErrors({});
    updateProfile(result.sanitized);
    setEditing(false);
  };

  const handleReset = () => {
    resetDemoState();
    setErrors({});
    setEditing(false);
  };

  if (authLoading || !isHydrated) {
    return (
      <AppShell
        title="My Profile"
        breadcrumbs={[{ label: 'Overview', to: '/dashboard' }, { label: 'My Profile' }]}
      >
        <LoadingState label="Loading student profile..." />
      </AppShell>
    );
  }

  return (
    <AppShell
      title="My Profile"
      breadcrumbs={[{ label: 'Overview', to: '/dashboard' }, { label: 'My Profile' }]}
    >
      <div className="space-y-6">
        <div className="flex flex-col gap-4 rounded-2xl border border-op-border bg-op-surface p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-op-primary/18 text-op-primary">
              <UserCircle className="h-8 w-8" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-op-text">
                {profile.displayName || 'Student Profile'}
              </h2>
              <p className="mt-0.5 text-sm text-op-muted">
                {profile.educationStage} ·{' '}
                {profile.classOrCourse || 'Course not set'}
                {profile.specialization ? ` (${profile.specialization})` : ''}
              </p>
              <p className="mt-1 text-xs text-op-muted">
                Profile completion:{' '}
                <strong className="text-op-primary">{completion.percent}%</strong>{' '}
                ({completion.completedCount}/{completion.totalCount} fields)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            {!editing ? (
              <button
                type="button"
                onClick={startEdit}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-op-primary px-4 text-sm font-semibold text-op-primary-fg hover:opacity-90"
              >
                <Pencil className="h-4 w-4" aria-hidden="true" />
                <span>Edit Profile</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-op-border bg-op-elevated px-4 text-sm font-medium text-op-text"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                  <span>Cancel</span>
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-op-primary px-4 text-sm font-semibold text-op-primary-fg hover:opacity-90"
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                  <span>Save Changes</span>
                </button>
              </>
            )}

            {authMode === 'demo' ? (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-op-border bg-op-elevated px-3.5 text-xs font-medium text-op-muted hover:border-op-warning/45 hover:text-op-text"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset Profile</span>
              </button>
            ) : null}
          </div>
        </div>

        {workspaceError ? (
          <div
            role="alert"
            className="rounded-2xl border border-op-danger/35 bg-op-danger/10 px-4 py-3 text-xs text-op-danger"
          >
            {workspaceError}
          </div>
        ) : null}

        <ProfileSwitcherManager />

        <MySkillsManager />

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-8">
            {/* Identity & Education */}
            <section className="rounded-2xl border border-op-border bg-op-surface p-6">
              <h3 className="text-base font-bold text-op-text">
                Identity &amp; Academic Background
              </h3>

              {editing ? (
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="prof-name" className="block text-xs font-medium text-op-muted">
                      Name
                    </label>
                    <input
                      id="prof-name"
                      type="text"
                      maxLength={80}
                      value={draft.displayName}
                      onChange={(e) => setDraft({ ...draft, displayName: e.target.value })}
                      className="mt-1.5 h-10 w-full rounded-xl border border-op-border bg-op-bg px-3 text-sm text-op-text focus:border-op-primary focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="prof-email" className="block text-xs font-medium text-op-muted">
                      Email (optional)
                    </label>
                    <input
                      id="prof-email"
                      type="email"
                      maxLength={120}
                      value={draft.email}
                      onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                      className="mt-1.5 h-10 w-full rounded-xl border border-op-border bg-op-bg px-3 text-sm text-op-text focus:border-op-primary focus:outline-none"
                    />
                    {errors.email ? (
                      <p role="alert" className="mt-1 text-xs text-op-danger">
                        {errors.email}
                      </p>
                    ) : null}
                  </div>

                  <SmartSelect
                    id="prof-stage"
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
                    id="prof-year-of-study"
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

                  <SmartCreatableSelect
                    id="prof-course"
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
                    id="prof-spec"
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

                  <div>
                    <label htmlFor="prof-inst" className="block text-xs font-medium text-op-muted">
                      Institution
                    </label>
                    <input
                      id="prof-inst"
                      type="text"
                      maxLength={120}
                      value={draft.institution}
                      onChange={(e) => setDraft({ ...draft, institution: e.target.value })}
                      className="mt-1.5 h-10 w-full rounded-xl border border-op-border bg-op-bg px-3 text-sm text-op-text focus:border-op-primary focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="prof-gradyear" className="block text-xs font-medium text-op-muted">
                      Graduation year
                    </label>
                    <input
                      id="prof-gradyear"
                      type="text"
                      maxLength={10}
                      value={draft.graduationYear}
                      onChange={(e) => setDraft({ ...draft, graduationYear: e.target.value })}
                      className="mt-1.5 h-10 w-full rounded-xl border border-op-border bg-op-bg px-3 text-sm text-op-text focus:border-op-primary focus:outline-none"
                    />
                    {errors.graduationYear ? (
                      <p role="alert" className="mt-1 text-xs text-op-danger">
                        {errors.graduationYear}
                      </p>
                    ) : null}
                  </div>

                  <div>
                    <label htmlFor="prof-scoretype" className="block text-xs font-medium text-op-muted">
                      Academic score format
                    </label>
                    <SelectInput
                      id="prof-scoretype"
                      wrapperClassName="mt-1.5"
                      value={draft.academicScoreType}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          academicScoreType: e.target.value as AcademicScoreType,
                        })
                      }
                      className="!py-2"
                    >
                      <option value="none">Not specified</option>
                      <option value="percentage">Percentage (%)</option>
                      <option value="cgpa_10">CGPA (10-point)</option>
                    </SelectInput>
                  </div>

                  {draft.academicScoreType !== 'none' ? (
                    <div className="sm:col-span-2">
                      <label htmlFor="prof-scoreval" className="block text-xs font-medium text-op-muted">
                        Marks / CGPA value
                      </label>
                      <input
                        id="prof-scoreval"
                        type="number"
                        step="0.1"
                        value={scoreInput}
                        onChange={(e) => setScoreInput(e.target.value)}
                        className="mt-1.5 h-10 w-full rounded-xl border border-op-border bg-op-bg px-3 text-sm text-op-text focus:border-op-primary focus:outline-none"
                      />
                      {errors.academicScoreValue ? (
                        <p role="alert" className="mt-1 text-xs text-op-danger">
                          {errors.academicScoreValue}
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ) : (
                <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
                  <div className="rounded-xl bg-op-elevated/60 p-3.5">
                    <dt className="text-xs text-op-muted">Email (optional)</dt>
                    <dd className="mt-1 font-semibold text-op-text">
                      {profile.email || 'Not provided'}
                    </dd>
                  </div>
                  <div className="rounded-xl bg-op-elevated/60 p-3.5">
                    <dt className="text-xs text-op-muted">Education level</dt>
                    <dd className="mt-1 font-semibold text-op-text">
                      {profile.educationStage}
                    </dd>
                  </div>
                  <div className="rounded-xl bg-op-elevated/60 p-3.5">
                    <dt className="text-xs text-op-muted">Course &amp; Specialization</dt>
                    <dd className="mt-1 font-semibold text-op-text">
                      {[profile.classOrCourse, profile.specialization]
                        .filter(Boolean)
                        .join(' · ') || 'Not specified'}
                    </dd>
                  </div>
                  <div className="rounded-xl bg-op-elevated/60 p-3.5">
                    <dt className="text-xs text-op-muted">Institution</dt>
                    <dd className="mt-1 font-semibold text-op-text">
                      {profile.institution || 'Not specified'}
                    </dd>
                  </div>
                  <div className="rounded-xl bg-op-elevated/60 p-3.5">
                    <dt className="text-xs text-op-muted">Graduation year</dt>
                    <dd className="mt-1 font-semibold text-op-text">
                      {profile.graduationYear || profile.yearOfStudy || 'Not specified'}
                    </dd>
                  </div>
                  <div className="rounded-xl bg-op-elevated/60 p-3.5">
                    <dt className="text-xs text-op-muted">Academic score</dt>
                    <dd className="mt-1 font-semibold text-op-text">
                      {profile.academicScoreType === 'percentage' &&
                      profile.academicScoreValue !== null
                        ? `${profile.academicScoreValue}%`
                        : profile.academicScoreType === 'cgpa_10' &&
                            profile.academicScoreValue !== null
                          ? `${profile.academicScoreValue} CGPA`
                          : 'Not specified'}
                    </dd>
                  </div>
                </dl>
              )}
            </section>

            {/* Skills, Experience & Projects, Interests, Goals */}
            <section className="rounded-2xl border border-op-border bg-op-surface p-6">
              <h3 className="text-base font-bold text-op-text">
                Skills, Experience, Interests &amp; Career Goals
              </h3>

              {editing ? (
                <div className="mt-4 space-y-5">
                  <SmartMultiSelect
                    id="prof-skills"
                    label="Skills"
                    values={draft.skills}
                    onChange={(skills) => setDraft({ ...draft, skills })}
                    options={skillOptions}
                    placeholder="Select or add skills..."
                    searchPlaceholder="Search skills or type custom..."
                    createPrefix="Add custom skill:"
                    chipTone="secondary"
                  />
                  <div>
                    <label htmlFor="prof-projects" className="block text-xs font-medium text-op-muted">
                      Experience &amp; projects (one per line)
                    </label>
                    <textarea
                      id="prof-projects"
                      rows={3}
                      value={projectsInput}
                      onChange={(e) => setProjectsInput(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-op-border bg-op-bg p-3 text-sm text-op-text focus:border-op-primary focus:outline-none"
                    />
                  </div>
                  <SmartMultiSelect
                    id="prof-interests"
                    label="Interests"
                    values={draft.interests}
                    onChange={(interests) => setDraft({ ...draft, interests })}
                    options={interestOptions}
                    placeholder="Select or add interests..."
                    searchPlaceholder="Search interests or type custom..."
                    createPrefix="Add custom interest:"
                    chipTone="primary"
                  />
                  <SmartMultiSelect
                    id="prof-goals"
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
              ) : (
                <div className="mt-4 space-y-4">
                  <div>
                    <span className="text-xs text-op-muted">Skills</span>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {profile.skills.length > 0 ? (
                        profile.skills.map((skill) => (
                          <span
                            key={skill}
                            className="rounded-full border border-op-secondary/35 bg-op-secondary/12 px-3 py-1 text-xs font-medium text-op-secondary"
                          >
                            {skill}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-op-muted">None added</span>
                      )}
                    </div>
                  </div>

                  <div>
                    <span className="text-xs text-op-muted">Experience &amp; projects</span>
                    {profile.experienceAndProjects.length > 0 ? (
                      <ul className="mt-2 space-y-1.5 text-xs text-op-text">
                        {profile.experienceAndProjects.map((proj, i) => (
                          <li
                            key={i}
                            className="rounded-lg border border-op-border bg-op-elevated/50 px-3 py-2"
                          >
                            {proj}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-1 text-xs text-op-muted">None added yet</p>
                    )}
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <span className="text-xs text-op-muted">Interests</span>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {profile.interests.length > 0 ? (
                          profile.interests.map((interest) => (
                            <span
                              key={interest}
                              className="rounded-full border border-op-primary/35 bg-op-primary/12 px-3 py-1 text-xs font-medium text-op-primary"
                            >
                              {interest}
                            </span>
                          ))
                        ) : (
                          <span className="text-xs text-op-muted">None added</span>
                        )}
                      </div>
                    </div>

                    <div>
                      <span className="text-xs text-op-muted">Career goals</span>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {profile.goals.length > 0 ? (
                          profile.goals.map((goal) => (
                            <span
                              key={goal}
                              className="rounded-full border border-op-success/35 bg-op-success/12 px-3 py-1 text-xs font-medium text-op-success"
                            >
                              {goal}
                            </span>
                          ))
                        ) : (
                          <span className="text-xs text-op-muted">None added</span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </section>

            {/* Category & Location Preferences */}
            <section className="rounded-2xl border border-op-border bg-op-surface p-6">
              <h3 className="text-base font-bold text-op-text">
                Preferred Categories &amp; Location
              </h3>

              {editing ? (
                <div className="mt-4 space-y-4">
                  <div>
                    <span className="block text-xs font-medium text-op-muted">
                      Preferred opportunity categories
                    </span>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {ALL_CATS.map((cat) => {
                        const active = draft.preferredCategories.includes(cat);
                        return (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => toggleCategory(cat)}
                            aria-pressed={active}
                            className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                              active
                                ? 'border-op-primary bg-op-primary text-op-primary-fg'
                                : 'border-op-border bg-op-elevated text-op-muted'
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
                      <label htmlFor="prof-location" className="block text-xs font-medium text-op-muted">
                        Broad location preference
                      </label>
                      <input
                        id="prof-location"
                        type="text"
                        maxLength={60}
                        value={draft.location}
                        onChange={(e) => setDraft({ ...draft, location: e.target.value })}
                        className="mt-1.5 h-10 w-full rounded-xl border border-op-border bg-op-bg px-3 text-sm text-op-text focus:border-op-primary focus:outline-none"
                      />
                    </div>

                    <div>
                      <label htmlFor="prof-mode" className="block text-xs font-medium text-op-muted">
                        Preferred mode
                      </label>
                      <SelectInput
                        id="prof-mode"
                        wrapperClassName="mt-1.5"
                        value={draft.preferences.mode}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            preferences: {
                              ...draft.preferences,
                              mode: e.target.value as ParticipationMode,
                            },
                          })
                        }
                        className="!py-2"
                      >
                        {MODES.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </SelectInput>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="mt-4 space-y-4">
                  <div className="flex flex-wrap gap-2">
                    {profile.preferredCategories.length > 0 ? (
                      profile.preferredCategories.map((cat) => (
                        <span
                          key={cat}
                          className="rounded-lg bg-op-primary/14 px-2.5 py-1 text-xs font-semibold text-op-primary"
                        >
                          {cat}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-op-muted">All categories</span>
                    )}
                  </div>

                  <dl className="grid gap-4 text-sm sm:grid-cols-2">
                    <div className="rounded-xl bg-op-elevated/60 p-3.5">
                      <dt className="text-xs text-op-muted">Location preference</dt>
                      <dd className="mt-1 font-semibold text-op-text">
                        {profile.location || 'Not specified'}
                      </dd>
                    </div>
                    <div className="rounded-xl bg-op-elevated/60 p-3.5">
                      <dt className="text-xs text-op-muted">Preferred mode</dt>
                      <dd className="mt-1 font-semibold text-op-text">
                        {profile.preferences.mode}
                      </dd>
                    </div>
                  </dl>
                </div>
              )}
            </section>
          </div>

          {/* Storage & Privacy Sidebar */}
          <aside className="space-y-4 lg:col-span-4">
            <div className="rounded-2xl border border-op-secondary/25 bg-op-surface p-5">
              <div className="flex items-center gap-2 text-sm font-bold text-op-text">
                <Database className="h-4 w-4 text-op-secondary" aria-hidden="true" />
                <span>Active Persistence Mode</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-op-muted">
                {backendMode === 'supabase' ? (
                  <>
                    Connected to your <strong className="text-op-text">authenticated Supabase account</strong>{' '}
                    (profile, skills, interests, and career goals synced).
                  </>
                ) : authMode === 'authenticated' || backendMode === 'supabase-pending' ? (
                  <>
                    Connecting to your <strong className="text-op-text">authenticated Supabase account</strong>...
                  </>
                ) : authMode === 'guest' ? (
                  <>
                    <strong className="text-op-text">Guest browsing mode</strong>{' '}
                    — sign in or enter Demo Mode to persist profile changes.
                  </>
                ) : backendMode === 'sqlite-api' ? (
                  <>
                    Connected to <strong className="text-op-text">local SQLite dev database</strong>{' '}
                    (<code>/api/*</code>) mirrored to browser <code>localStorage</code>.
                  </>
                ) : (
                  <>
                    Using validated <strong className="text-op-text">browser localStorage</strong>{' '}
                    persistence (local API offline).
                  </>
                )}
              </p>
            </div>

            <div className="rounded-2xl border border-op-secondary/25 bg-op-surface p-5">
              <div className="flex items-center gap-2 text-sm font-bold text-op-text">
                <ShieldCheck className="h-5 w-5 text-op-secondary" aria-hidden="true" />
                <span>Data Minimization &amp; Minors</span>
              </div>
              <ul className="mt-3 space-y-2 text-xs leading-relaxed text-op-muted">
                <li>• Profiles are private locally and never published.</li>
                <li>• No government IDs, bank details, passwords, or exact birth dates are collected.</li>
                <li>• Academic scores and email are optional.</li>
              </ul>
            </div>

            <div className="rounded-2xl border border-op-warning/30 bg-op-warning/10 p-5">
              <div className="flex items-center gap-2 text-sm font-bold text-op-warning">
                <LockKeyhole className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Prototype Security Notice</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-op-muted">
                Neither browser <code>localStorage</code> nor an unauthenticated
                local dev database provides multi-user production account
                security. Do not store sensitive credentials here.
              </p>
            </div>
          </aside>
        </div>
      </div>
    </AppShell>
  );
}
