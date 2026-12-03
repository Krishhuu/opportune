import { useState } from 'react';
import type { FormEvent } from 'react';
import {
  Plus,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  X,
  ShieldCheck,
} from 'lucide-react';
import type {
  CriterionRuleField,
  DeadlineConfidence,
  EligibilityCriterion,
  Opportunity,
  OpportunityCategory,
  RecurrencePattern,
  VerificationStatus,
} from '../../types/opportunity';
import type { EducationStage } from '../../types/student';
import { getTodayIstIso } from '../../lib/lifecycle/opportunityLifecycle';
import {
  VALID_DEADLINE_CONFIDENCES,
  VALID_FUNDING_TYPES,
  VALID_OPPORTUNITY_CATEGORIES,
  VALID_OPPORTUNITY_MODES,
  VALID_OPPORTUNITY_STAGES,
  VALID_RECURRENCE_PATTERNS,
  VALID_VERIFICATION_STATUSES,
  inspectOpportunityCompleteness,
  sanitizeAndValidateOpportunity,
} from '../../lib/validation/opportunityValidation';

interface AdminOpportunityFormProps {
  initial?: Opportunity | null;
  saving: boolean;
  serverErrors?: Record<string, string>;
  serverMessage?: string | null;
  onCancel: () => void;
  onSave: (
    payload: Record<string, unknown>,
    isEdit: boolean,
    existingId?: string
  ) => Promise<void>;
}

const CRITERION_FIELDS: Array<{ value: CriterionRuleField; label: string }> = [
  { value: 'educationStage', label: 'Education Stage' },
  { value: 'streamOrCourse', label: 'Stream / Course Keywords' },
  { value: 'academicPercentage', label: 'Academic Percentage' },
  { value: 'skills', label: 'Required Skills' },
  { value: 'experience', label: 'Prior Experience' },
  { value: 'location', label: 'Location / Mode' },
  { value: 'ageOrCitizenship', label: 'Age / Citizenship (External Check)' },
  { value: 'incomeOrExternal', label: 'Income / Institution (External Check)' },
];

function createEmptyCriterion(idx: number): EligibilityCriterion {
  return {
    id: `crit-${Date.now()}-${idx}`,
    label: '',
    field: 'educationStage',
    operator: 'in',
    expectedValue: '',
    sourceReference: '',
    required: true,
  };
}

export function AdminOpportunityForm({
  initial,
  saving,
  serverErrors,
  serverMessage,
  onCancel,
  onSave,
}: AdminOpportunityFormProps) {
  const isEdit = Boolean(initial);
  const todayIso = getTodayIstIso();

  const [title, setTitle] = useState(initial?.title ?? '');
  const [organization, setOrganization] = useState(initial?.organization ?? '');
  const [category, setCategory] = useState<OpportunityCategory>(
    initial?.category ?? 'Scholarship'
  );
  const [fundingType, setFundingType] = useState<
    'Funded / Stipend' | 'Free / Unpaid' | 'Not specified'
  >(initial?.fundingType ?? 'Not specified');
  const [summary, setSummary] = useState(initial?.summary ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [educationStages, setEducationStages] = useState<EducationStage[]>(
    initial?.educationStages ?? ['Undergraduate']
  );
  const [skillsText, setSkillsText] = useState(
    initial?.skills?.join(', ') ?? ''
  );
  const [experienceRecommended, setExperienceRecommended] = useState(
    Boolean(initial?.experienceRecommended)
  );
  const [benefitsText, setBenefitsText] = useState(
    initial?.benefits?.join('\n') ?? ''
  );
  const [deadline, setDeadline] = useState(initial?.deadline ?? '');
  const [deadlineNote, setDeadlineNote] = useState(initial?.deadlineNote ?? '');
  const [cycleOpenDate, setCycleOpenDate] = useState(
    initial?.cycleOpenDate ?? ''
  );
  const [cycleLabel, setCycleLabel] = useState(initial?.cycleLabel ?? '');
  const [isRecurring, setIsRecurring] = useState(
    Boolean(initial?.isRecurring)
  );
  const [recurrencePattern, setRecurrencePattern] = useState<RecurrencePattern>(
    initial?.recurrencePattern ?? 'none'
  );
  const [monthlyOpenDay, setMonthlyOpenDay] = useState(
    initial?.recurrenceConfig?.openDay !== undefined
      ? String(initial.recurrenceConfig.openDay)
      : ''
  );
  const [monthlyCloseDay, setMonthlyCloseDay] = useState(
    initial?.recurrenceConfig?.closeDay !== undefined
      ? String(initial.recurrenceConfig.closeDay)
      : ''
  );
  const [deadlineConfidence, setDeadlineConfidence] =
    useState<DeadlineConfidence>(initial?.deadlineConfidence ?? 'unknown');
  const [verificationNotes, setVerificationNotes] = useState(
    initial?.verificationNotes ?? ''
  );
  const [mode, setMode] = useState<string>(initial?.mode ?? '');
  const [location, setLocation] = useState(initial?.location ?? '');
  const [officialUrl, setOfficialUrl] = useState(initial?.officialUrl ?? '');
  const [sourceName, setSourceName] = useState(initial?.sourceName ?? '');
  const [sourceUrl, setSourceUrl] = useState(initial?.sourceUrl ?? '');
  const [verificationStatus, setVerificationStatus] =
    useState<VerificationStatus>(
      initial?.verificationStatus ?? 'curated_pending'
    );
  const [lastCheckedAt, setLastCheckedAt] = useState(
    initial?.lastCheckedAt ?? ''
  );
  const [sourceCheckConfirmed, setSourceCheckConfirmed] = useState(
    initial?.verificationStatus === 'official_source_checked'
  );
  const [interestTagsText, setInterestTagsText] = useState(
    initial?.interestTags?.join(', ') ?? ''
  );
  const [readinessTagsText, setReadinessTagsText] = useState(
    initial?.readinessTags?.join(', ') ?? ''
  );
  const [criteria, setCriteria] = useState<EligibilityCriterion[]>(
    initial?.eligibilityCriteria && initial.eligibilityCriteria.length > 0
      ? initial.eligibilityCriteria
      : [
          {
            id: 'crit-default-1',
            label: 'Confirm target education stage on official source',
            field: 'educationStage',
            operator: 'in',
            expectedValue: 'Undergraduate',
            sourceReference: 'Official provider portal',
            required: true,
          },
        ]
  );
  const [clientErrors, setClientErrors] = useState<Record<string, string>>({});

  const mergedErrors = { ...clientErrors, ...(serverErrors ?? {}) };

  const toggleStage = (stage: EducationStage) => {
    setEducationStages((prev) =>
      prev.includes(stage) ? prev.filter((s) => s !== stage) : [...prev, stage]
    );
  };

  const buildPayload = () => {
    const parseCsv = (text: string) =>
      text
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    const parseLines = (text: string) =>
      text
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);

    return {
      ...(initial ? { id: initial.id } : {}),
      title,
      organization,
      category,
      fundingType,
      summary,
      description,
      educationStages,
      skills: parseCsv(skillsText),
      experienceRecommended,
      benefits: parseLines(benefitsText),
      deadline: deadline.trim() || null,
      deadlineNote: deadlineNote.trim() || undefined,
      cycleOpenDate: cycleOpenDate.trim() || null,
      cycleLabel: cycleLabel.trim(),
      isRecurring,
      recurrencePattern,
      recurrenceConfig:
        recurrencePattern === 'monthly_window'
          ? {
              openDay:
                monthlyOpenDay.trim() !== ''
                  ? Number(monthlyOpenDay.trim())
                  : undefined,
              closeDay:
                monthlyCloseDay.trim() !== ''
                  ? Number(monthlyCloseDay.trim())
                  : undefined,
            }
          : {},
      deadlineConfidence,
      verificationNotes: verificationNotes.trim(),
      mode: (mode || null) as Opportunity['mode'],
      location: location.trim() || null,
      officialUrl: officialUrl.trim() || null,
      sourceName: sourceName.trim() || 'Not specified',
      sourceUrl: sourceUrl.trim() || null,
      verificationStatus,
      lastCheckedAt: lastCheckedAt.trim() || null,
      isDemo: verificationStatus === 'demo_data',
      eligibilityCriteria: criteria.map((c, idx) => ({
        ...c,
        id: c.id || `crit-${idx + 1}`,
        sourceReference: c.sourceReference.trim() || sourceName.trim() || 'Official source',
        allowedStreamKeywords: (c.allowedStreamKeywords ?? [])
          .map((k) => k.trim())
          .filter(Boolean),
        excludedStreamKeywords: (c.excludedStreamKeywords ?? [])
          .map((k) => k.trim())
          .filter(Boolean),
      })),
      interestTags: parseCsv(interestTagsText),
      readinessTags: parseCsv(readinessTagsText),
      sourceCheckConfirmed,
    };
  };

  const previewValidation = sanitizeAndValidateOpportunity(buildPayload(), {
    isNew: !isEdit,
    sourceCheckConfirmed,
  });
  const completenessPreview = inspectOpportunityCompleteness(
    previewValidation.sanitized,
    todayIso
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const payload = buildPayload();

    if (
      verificationStatus === 'official_source_checked' &&
      !sourceCheckConfirmed
    ) {
      setClientErrors({
        verificationStatus:
          'Confirm that you checked the official source URL and date before marking Verified.',
      });
      return;
    }

    const result = sanitizeAndValidateOpportunity(payload, {
      isNew: !isEdit,
      sourceCheckConfirmed,
    });

    if (!result.valid) {
      setClientErrors(result.errors);
      return;
    }

    setClientErrors({});
    await onSave(payload, isEdit, initial?.id);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-6 rounded-2xl border border-op-border bg-op-surface p-6"
    >
      <div className="flex items-start justify-between gap-4 border-b border-op-border pb-4">
        <div>
          <h3 className="text-lg font-bold text-op-text">
            {isEdit ? `Edit Opportunity: ${initial?.title}` : 'Add New Opportunity Record'}
          </h3>
          <p className="mt-1 text-xs text-op-muted">
            New opportunities default to Pending Verification until checked against an official https:// source. Unknown details stay marked Unknown.
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Close opportunity editor"
          className="rounded-lg p-1.5 text-op-muted hover:bg-op-elevated hover:text-op-text"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {serverMessage ? (
        <div
          role="alert"
          className="rounded-xl border border-op-danger/40 bg-op-danger/10 p-3 text-xs text-op-danger"
        >
          {serverMessage}
        </div>
      ) : null}

      {/* Core Metadata */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="admin-opp-title"
            className="block text-xs font-semibold text-op-text"
          >
            Title *
          </label>
          <input
            id="admin-opp-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. INSPIRE Scholarship for Higher Education"
            className="mt-1.5 h-10 w-full rounded-xl border border-op-border bg-op-elevated px-3 text-sm text-op-text focus:border-op-primary focus:outline-none"
          />
          {mergedErrors.title ? (
            <p className="mt-1 text-xs text-op-danger">{mergedErrors.title}</p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="admin-opp-org"
            className="block text-xs font-semibold text-op-text"
          >
            Organization *
          </label>
          <input
            id="admin-opp-org"
            type="text"
            value={organization}
            onChange={(e) => setOrganization(e.target.value)}
            placeholder="e.g. Department of Science & Technology (DST)"
            className="mt-1.5 h-10 w-full rounded-xl border border-op-border bg-op-elevated px-3 text-sm text-op-text focus:border-op-primary focus:outline-none"
          />
          {mergedErrors.organization ? (
            <p className="mt-1 text-xs text-op-danger">
              {mergedErrors.organization}
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="admin-opp-category"
            className="block text-xs font-semibold text-op-text"
          >
            Category *
          </label>
          <select
            id="admin-opp-category"
            value={category}
            onChange={(e) => setCategory(e.target.value as OpportunityCategory)}
            className="mt-1.5 h-10 w-full rounded-xl border border-op-border bg-op-elevated px-3 text-sm text-op-text focus:border-op-primary focus:outline-none"
          >
            {VALID_OPPORTUNITY_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="admin-opp-funding"
            className="block text-xs font-semibold text-op-text"
          >
            Funding Type
          </label>
          <select
            id="admin-opp-funding"
            value={fundingType}
            onChange={(e) =>
              setFundingType(
                e.target.value as
                  | 'Funded / Stipend'
                  | 'Free / Unpaid'
                  | 'Not specified'
              )
            }
            className="mt-1.5 h-10 w-full rounded-xl border border-op-border bg-op-elevated px-3 text-sm text-op-text focus:border-op-primary focus:outline-none"
          >
            {VALID_FUNDING_TYPES.map((ft) => (
              <option key={ft} value={ft}>
                {ft}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Education Stages */}
      <div>
        <span className="block text-xs font-semibold text-op-text">
          Target Education Stages *
        </span>
        <div className="mt-2 flex flex-wrap gap-2">
          {VALID_OPPORTUNITY_STAGES.map((stage) => {
            const active = educationStages.includes(stage);
            return (
              <button
                key={stage}
                type="button"
                onClick={() => toggleStage(stage)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'border-op-primary bg-op-primary/15 text-op-primary'
                    : 'border-op-border bg-op-elevated text-op-muted hover:text-op-text'
                }`}
              >
                {stage}
              </button>
            );
          })}
        </div>
        {mergedErrors.educationStages ? (
          <p className="mt-1 text-xs text-op-danger">
            {mergedErrors.educationStages}
          </p>
        ) : null}
      </div>

      {/* Summary & Description */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="admin-opp-summary"
            className="block text-xs font-semibold text-op-text"
          >
            Summary *
          </label>
          <textarea
            id="admin-opp-summary"
            rows={3}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Concise factual summary (minimum 10 characters)"
            className="mt-1.5 w-full rounded-xl border border-op-border bg-op-elevated p-3 text-sm text-op-text focus:border-op-primary focus:outline-none"
          />
          {mergedErrors.summary ? (
            <p className="mt-1 text-xs text-op-danger">{mergedErrors.summary}</p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="admin-opp-description"
            className="block text-xs font-semibold text-op-text"
          >
            Full Description
          </label>
          <textarea
            id="admin-opp-description"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Detailed program overview based strictly on source material"
            className="mt-1.5 w-full rounded-xl border border-op-border bg-op-elevated p-3 text-sm text-op-text focus:border-op-primary focus:outline-none"
          />
        </div>
      </div>

      {/* Schedule & Location */}
      <div className="grid gap-4 sm:grid-cols-4">
        <div>
          <label
            htmlFor="admin-opp-deadline"
            className="block text-xs font-semibold text-op-text"
          >
            Deadline (YYYY-MM-DD)
          </label>
          <input
            id="admin-opp-deadline"
            type="text"
            value={deadline}
            onChange={(e) => setDeadline(e.target.value)}
            placeholder="Leave blank if unknown"
            className="mt-1.5 h-10 w-full rounded-xl border border-op-border bg-op-elevated px-3 text-sm text-op-text focus:border-op-primary focus:outline-none"
          />
          {mergedErrors.deadline ? (
            <p className="mt-1 text-xs text-op-danger">{mergedErrors.deadline}</p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="admin-opp-deadline-note"
            className="block text-xs font-semibold text-op-text"
          >
            Deadline Note
          </label>
          <input
            id="admin-opp-deadline-note"
            type="text"
            value={deadlineNote}
            onChange={(e) => setDeadlineNote(e.target.value)}
            placeholder="e.g. Rolling / confirm cycle"
            className="mt-1.5 h-10 w-full rounded-xl border border-op-border bg-op-elevated px-3 text-sm text-op-text focus:border-op-primary focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="admin-opp-mode"
            className="block text-xs font-semibold text-op-text"
          >
            Participation Mode
          </label>
          <select
            id="admin-opp-mode"
            value={mode}
            onChange={(e) => setMode(e.target.value)}
            className="mt-1.5 h-10 w-full rounded-xl border border-op-border bg-op-elevated px-3 text-sm text-op-text focus:border-op-primary focus:outline-none"
          >
            <option value="">Not specified</option>
            {VALID_OPPORTUNITY_MODES.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="admin-opp-location"
            className="block text-xs font-semibold text-op-text"
          >
            Location
          </label>
          <input
            id="admin-opp-location"
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="e.g. New Delhi or Pan-India"
            className="mt-1.5 h-10 w-full rounded-xl border border-op-border bg-op-elevated px-3 text-sm text-op-text focus:border-op-primary focus:outline-none"
          />
          {mergedErrors.location ? (
            <p className="mt-1 text-xs text-op-danger">{mergedErrors.location}</p>
          ) : null}
        </div>
      </div>

      {/* Verification & Source Provenance */}
      <div className="rounded-xl border border-op-border bg-op-elevated/50 p-4 space-y-4">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-op-primary">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          <span>Source Provenance &amp; Verification Status</span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label
              htmlFor="admin-opp-source-name"
              className="block text-xs font-semibold text-op-text"
            >
              Official Source Name
            </label>
            <input
              id="admin-opp-source-name"
              type="text"
              value={sourceName}
              onChange={(e) => setSourceName(e.target.value)}
              placeholder="e.g. National Scholarship Portal"
              className="mt-1.5 h-10 w-full rounded-xl border border-op-border bg-op-surface px-3 text-sm text-op-text focus:border-op-primary focus:outline-none"
            />
            {mergedErrors.sourceName ? (
              <p className="mt-1 text-xs text-op-danger">
                {mergedErrors.sourceName}
              </p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="admin-opp-source-url"
              className="block text-xs font-semibold text-op-text"
            >
              Official Source URL (https://)
            </label>
            <input
              id="admin-opp-source-url"
              type="url"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="https://..."
              className="mt-1.5 h-10 w-full rounded-xl border border-op-border bg-op-surface px-3 text-sm text-op-text focus:border-op-primary focus:outline-none"
            />
            {mergedErrors.sourceUrl ? (
              <p className="mt-1 text-xs text-op-danger">
                {mergedErrors.sourceUrl}
              </p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="admin-opp-apply-url"
              className="block text-xs font-semibold text-op-text"
            >
              Application URL (https://, if known)
            </label>
            <input
              id="admin-opp-apply-url"
              type="url"
              value={officialUrl}
              onChange={(e) => setOfficialUrl(e.target.value)}
              placeholder="https://..."
              className="mt-1.5 h-10 w-full rounded-xl border border-op-border bg-op-surface px-3 text-sm text-op-text focus:border-op-primary focus:outline-none"
            />
            {mergedErrors.officialUrl ? (
              <p className="mt-1 text-xs text-op-danger">
                {mergedErrors.officialUrl}
              </p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="admin-opp-status"
              className="block text-xs font-semibold text-op-text"
            >
              Verification Status *
            </label>
            <select
              id="admin-opp-status"
              value={verificationStatus}
              onChange={(e) =>
                setVerificationStatus(e.target.value as VerificationStatus)
              }
              className="mt-1.5 h-10 w-full rounded-xl border border-op-border bg-op-surface px-3 text-sm text-op-text focus:border-op-primary focus:outline-none"
            >
              {VALID_VERIFICATION_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
            {mergedErrors.verificationStatus ? (
              <p className="mt-1 text-xs text-op-danger">
                {mergedErrors.verificationStatus}
              </p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="admin-opp-checked-date"
              className="block text-xs font-semibold text-op-text"
            >
              Verification Date (YYYY-MM-DD)
            </label>
            <input
              id="admin-opp-checked-date"
              type="text"
              value={lastCheckedAt}
              onChange={(e) => setLastCheckedAt(e.target.value)}
              placeholder={todayIso}
              className="mt-1.5 h-10 w-full rounded-xl border border-op-border bg-op-surface px-3 text-sm text-op-text focus:border-op-primary focus:outline-none"
            />
            {mergedErrors.lastCheckedAt ? (
              <p className="mt-1 text-xs text-op-danger">
                {mergedErrors.lastCheckedAt}
              </p>
            ) : null}
          </div>
        </div>

        {verificationStatus === 'official_source_checked' ? (
          <label className="flex items-start gap-2.5 rounded-xl border border-op-success/35 bg-op-success/10 p-3 text-xs text-op-text">
            <input
              type="checkbox"
              checked={sourceCheckConfirmed}
              onChange={(e) => setSourceCheckConfirmed(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded accent-op-success"
            />
            <span>
              I confirm these details were checked against the named official{' '}
              <code>https://</code> source URL on the recorded verification date
              (records are never auto-verified on creation).
            </span>
          </label>
        ) : null}

        <div className="border-t border-op-border pt-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-op-text">
            Cycle &amp; Recurrence Lifecycle
          </h4>
          <p className="mt-0.5 text-[11px] text-op-muted">
            Configure cycle dates, recurring windows, and deadline confidence without inventing unconfirmed dates.
          </p>

          <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label
                htmlFor="admin-opp-cycle-open"
                className="block text-xs font-semibold text-op-text"
              >
                Cycle Opening Date (YYYY-MM-DD)
              </label>
              <input
                id="admin-opp-cycle-open"
                type="text"
                value={cycleOpenDate}
                onChange={(e) => setCycleOpenDate(e.target.value)}
                placeholder="e.g. 2027-01-01"
                className="mt-1.5 h-10 w-full rounded-xl border border-op-border bg-op-surface px-3 text-sm text-op-text focus:border-op-primary focus:outline-none"
              />
              {mergedErrors.cycleOpenDate ? (
                <p className="mt-1 text-xs text-op-danger">
                  {mergedErrors.cycleOpenDate}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="admin-opp-cycle-label"
                className="block text-xs font-semibold text-op-text"
              >
                Cycle Label
              </label>
              <input
                id="admin-opp-cycle-label"
                type="text"
                value={cycleLabel}
                onChange={(e) => setCycleLabel(e.target.value)}
                placeholder="e.g. Monthly Window (1st–10th)"
                maxLength={120}
                className="mt-1.5 h-10 w-full rounded-xl border border-op-border bg-op-surface px-3 text-sm text-op-text focus:border-op-primary focus:outline-none"
              />
              {mergedErrors.cycleLabel ? (
                <p className="mt-1 text-xs text-op-danger">
                  {mergedErrors.cycleLabel}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="admin-opp-deadline-confidence"
                className="block text-xs font-semibold text-op-text"
              >
                Deadline Confidence
              </label>
              <select
                id="admin-opp-deadline-confidence"
                value={deadlineConfidence}
                onChange={(e) =>
                  setDeadlineConfidence(e.target.value as DeadlineConfidence)
                }
                className="mt-1.5 h-10 w-full rounded-xl border border-op-border bg-op-surface px-3 text-sm text-op-text focus:border-op-primary focus:outline-none"
              >
                {VALID_DEADLINE_CONFIDENCES.map((dc) => (
                  <option key={dc} value={dc}>
                    {dc}
                  </option>
                ))}
              </select>
              {mergedErrors.deadlineConfidence ? (
                <p className="mt-1 text-xs text-op-danger">
                  {mergedErrors.deadlineConfidence}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="admin-opp-recurrence-pattern"
                className="block text-xs font-semibold text-op-text"
              >
                Recurrence Pattern
              </label>
              <select
                id="admin-opp-recurrence-pattern"
                value={recurrencePattern}
                onChange={(e) => {
                  const next = e.target.value as RecurrencePattern;
                  setRecurrencePattern(next);
                  if (
                    next === 'monthly_window' ||
                    next === 'quarterly' ||
                    next === 'annual'
                  ) {
                    setIsRecurring(true);
                  }
                }}
                className="mt-1.5 h-10 w-full rounded-xl border border-op-border bg-op-surface px-3 text-sm text-op-text focus:border-op-primary focus:outline-none"
              >
                {VALID_RECURRENCE_PATTERNS.map((pat) => (
                  <option key={pat} value={pat}>
                    {pat}
                  </option>
                ))}
              </select>
              {mergedErrors.recurrencePattern ? (
                <p className="mt-1 text-xs text-op-danger">
                  {mergedErrors.recurrencePattern}
                </p>
              ) : null}
            </div>

            <div className="flex flex-col justify-end">
              <label className="flex h-10 items-center gap-2 rounded-xl border border-op-border bg-op-surface px-3 text-xs font-semibold text-op-text">
                <input
                  id="admin-opp-is-recurring"
                  type="checkbox"
                  checked={isRecurring}
                  onChange={(e) => setIsRecurring(e.target.checked)}
                  className="h-4 w-4 rounded accent-op-primary"
                />
                <span>Recurring Programme</span>
              </label>
              {mergedErrors.isRecurring ? (
                <p className="mt-1 text-xs text-op-danger">
                  {mergedErrors.isRecurring}
                </p>
              ) : null}
            </div>
          </div>

          {recurrencePattern === 'monthly_window' ? (
            <div className="mt-3 grid gap-4 rounded-xl border border-op-border bg-op-surface p-3.5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="admin-opp-open-day"
                  className="block text-xs font-semibold text-op-text"
                >
                  Monthly Opening Day (1–31)
                </label>
                <input
                  id="admin-opp-open-day"
                  type="number"
                  min={1}
                  max={31}
                  value={monthlyOpenDay}
                  onChange={(e) => setMonthlyOpenDay(e.target.value)}
                  placeholder="1"
                  className="mt-1.5 h-10 w-full rounded-xl border border-op-border bg-op-elevated px-3 text-sm text-op-text focus:border-op-primary focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="admin-opp-close-day"
                  className="block text-xs font-semibold text-op-text"
                >
                  Monthly Closing Day (1–31)
                </label>
                <input
                  id="admin-opp-close-day"
                  type="number"
                  min={1}
                  max={31}
                  value={monthlyCloseDay}
                  onChange={(e) => setMonthlyCloseDay(e.target.value)}
                  placeholder="10"
                  className="mt-1.5 h-10 w-full rounded-xl border border-op-border bg-op-elevated px-3 text-sm text-op-text focus:border-op-primary focus:outline-none"
                />
              </div>
              {mergedErrors.recurrenceConfig ? (
                <p className="text-xs text-op-danger sm:col-span-2">
                  {mergedErrors.recurrenceConfig}
                </p>
              ) : null}
            </div>
          ) : null}

          <div className="mt-3">
            <label
              htmlFor="admin-opp-verification-notes"
              className="block text-xs font-semibold text-op-text"
            >
              Verification Notes (max 500 characters)
            </label>
            <textarea
              id="admin-opp-verification-notes"
              rows={2}
              maxLength={500}
              value={verificationNotes}
              onChange={(e) => setVerificationNotes(e.target.value)}
              placeholder="Document source verification details, recurring rules, or cycle status..."
              className="mt-1.5 w-full rounded-xl border border-op-border bg-op-surface p-3 text-sm text-op-text focus:border-op-primary focus:outline-none"
            />
            {mergedErrors.verificationNotes ? (
              <p className="mt-1 text-xs text-op-danger">
                {mergedErrors.verificationNotes}
              </p>
            ) : null}
          </div>
        </div>
      </div>

      {/* Skills, Benefits, Tags */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="admin-opp-skills"
            className="block text-xs font-semibold text-op-text"
          >
            Required / Helpful Skills (comma-separated)
          </label>
          <input
            id="admin-opp-skills"
            type="text"
            value={skillsText}
            onChange={(e) => setSkillsText(e.target.value)}
            placeholder="e.g. Python, Research, Writing"
            className="mt-1.5 h-10 w-full rounded-xl border border-op-border bg-op-elevated px-3 text-sm text-op-text focus:border-op-primary focus:outline-none"
          />

          <label className="mt-3 flex items-center gap-2 text-xs text-op-text">
            <input
              type="checkbox"
              checked={experienceRecommended}
              onChange={(e) => setExperienceRecommended(e.target.checked)}
              className="h-4 w-4 rounded accent-op-primary"
            />
            <span>Prior project or domain experience recommended</span>
          </label>
        </div>

        <div>
          <label
            htmlFor="admin-opp-benefits"
            className="block text-xs font-semibold text-op-text"
          >
            Sourced Benefits (one per line; blank if unconfirmed)
          </label>
          <textarea
            id="admin-opp-benefits"
            rows={3}
            value={benefitsText}
            onChange={(e) => setBenefitsText(e.target.value)}
            placeholder="List only benefits stated on the official source"
            className="mt-1.5 w-full rounded-xl border border-op-border bg-op-elevated p-3 text-sm text-op-text focus:border-op-primary focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="admin-opp-interests"
            className="block text-xs font-semibold text-op-text"
          >
            Interest / Domain Tags (comma-separated)
          </label>
          <input
            id="admin-opp-interests"
            type="text"
            value={interestTagsText}
            onChange={(e) => setInterestTagsText(e.target.value)}
            placeholder="e.g. Research, Science, Policy"
            className="mt-1.5 h-10 w-full rounded-xl border border-op-border bg-op-elevated px-3 text-sm text-op-text focus:border-op-primary focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="admin-opp-readiness"
            className="block text-xs font-semibold text-op-text"
          >
            Readiness Skill Gap Tags (comma-separated)
          </label>
          <input
            id="admin-opp-readiness"
            type="text"
            value={readinessTagsText}
            onChange={(e) => setReadinessTagsText(e.target.value)}
            placeholder="e.g. Research Proposal, Git & GitHub"
            className="mt-1.5 h-10 w-full rounded-xl border border-op-border bg-op-elevated px-3 text-sm text-op-text focus:border-op-primary focus:outline-none"
          />
        </div>
      </div>

      {/* Eligibility Requirements */}
      <div className="space-y-3 rounded-xl border border-op-border bg-op-elevated/40 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-op-text">
              Eligibility Criteria Rules
            </h4>
            <p className="text-[11px] text-op-muted">
              Used by the deterministic matching engine. Ambiguous or external rules stay marked Unknown.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setCriteria((prev) => [
                ...prev,
                createEmptyCriterion(prev.length + 1),
              ])
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-op-border bg-op-surface px-3 py-1.5 text-xs font-medium text-op-text hover:border-op-primary/50"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add Criterion</span>
          </button>
        </div>

        {mergedErrors.eligibilityCriteria ? (
          <p className="text-xs text-op-danger">
            {mergedErrors.eligibilityCriteria}
          </p>
        ) : null}

        <div className="space-y-3">
          {criteria.map((crit, index) => (
            <div
              key={crit.id || index}
              className="grid gap-3 rounded-xl border border-op-border bg-op-surface p-3 sm:grid-cols-12"
            >
              <div className="sm:col-span-4">
                <label className="block text-[11px] font-medium text-op-muted">
                  Requirement Label
                </label>
                <input
                  type="text"
                  value={crit.label}
                  onChange={(e) =>
                    setCriteria((prev) =>
                      prev.map((item, i) =>
                        i === index ? { ...item, label: e.target.value } : item
                      )
                    )
                  }
                  placeholder="e.g. Minimum 65% aggregate"
                  className="mt-1 h-9 w-full rounded-lg border border-op-border bg-op-elevated px-2.5 text-xs text-op-text"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-[11px] font-medium text-op-muted">
                  Rule Field
                </label>
                <select
                  value={crit.field}
                  onChange={(e) =>
                    setCriteria((prev) =>
                      prev.map((item, i) =>
                        i === index ? { ...item, field: e.target.value } : item
                      )
                    )
                  }
                  className="mt-1 h-9 w-full rounded-lg border border-op-border bg-op-elevated px-2 text-xs text-op-text"
                >
                  {CRITERION_FIELDS.map((cf) => (
                    <option key={cf.value} value={cf.value}>
                      {cf.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-4">
                <label className="block text-[11px] font-medium text-op-muted">
                  Expected Value
                </label>
                <input
                  type="text"
                  value={crit.expectedValue}
                  onChange={(e) =>
                    setCriteria((prev) =>
                      prev.map((item, i) =>
                        i === index
                          ? { ...item, expectedValue: e.target.value }
                          : item
                      )
                    )
                  }
                  placeholder="e.g. Undergraduate / 65%"
                  className="mt-1 h-9 w-full rounded-lg border border-op-border bg-op-elevated px-2.5 text-xs text-op-text"
                />
              </div>

              <div className="flex items-end sm:col-span-1">
                <button
                  type="button"
                  onClick={() =>
                    setCriteria((prev) => prev.filter((_, i) => i !== index))
                  }
                  disabled={criteria.length <= 1}
                  aria-label="Remove criterion"
                  className="inline-flex h-9 w-full items-center justify-center rounded-lg border border-op-border bg-op-elevated text-op-muted hover:text-op-danger disabled:opacity-40"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              {crit.field === 'academicPercentage' ? (
                <div className="sm:col-span-6">
                  <label className="block text-[11px] font-medium text-op-muted">
                    Minimum Percentage Threshold (0–100)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.1"
                    value={crit.minPercentage ?? ''}
                    onChange={(e) => {
                      const rawVal = e.target.value.trim();
                      const nextPct = rawVal === '' ? undefined : Number(rawVal);
                      setCriteria((prev) =>
                        prev.map((item, i) =>
                          i === index ? { ...item, minPercentage: nextPct } : item
                        )
                      );
                    }}
                    placeholder="e.g. 65"
                    className="mt-1 h-9 w-full rounded-lg border border-op-border bg-op-elevated px-2.5 text-xs text-op-text"
                  />
                </div>
              ) : null}

              {crit.field === 'streamOrCourse' ? (
                <>
                  <div className="sm:col-span-6">
                    <label className="block text-[11px] font-medium text-op-muted">
                      Allowed Stream Keywords (comma-separated)
                    </label>
                    <input
                      type="text"
                      value={(crit.allowedStreamKeywords ?? []).join(', ')}
                      onChange={(e) => {
                        const list = e.target.value
                          .split(',')
                          .map((s) => s.trimStart());
                        setCriteria((prev) =>
                          prev.map((item, i) =>
                            i === index
                              ? { ...item, allowedStreamKeywords: list }
                              : item
                          )
                        );
                      }}
                      placeholder="e.g. physics, chemistry, mathematics, b.sc"
                      className="mt-1 h-9 w-full rounded-lg border border-op-border bg-op-elevated px-2.5 text-xs text-op-text"
                    />
                  </div>
                  <div className="sm:col-span-6">
                    <label className="block text-[11px] font-medium text-op-muted">
                      Excluded Stream Keywords (comma-separated)
                    </label>
                    <input
                      type="text"
                      value={(crit.excludedStreamKeywords ?? []).join(', ')}
                      onChange={(e) => {
                        const list = e.target.value
                          .split(',')
                          .map((s) => s.trimStart());
                        setCriteria((prev) =>
                          prev.map((item, i) =>
                            i === index
                              ? { ...item, excludedStreamKeywords: list }
                              : item
                          )
                        );
                      }}
                      placeholder="e.g. engineering, b.tech, medicine"
                      className="mt-1 h-9 w-full rounded-lg border border-op-border bg-op-elevated px-2.5 text-xs text-op-text"
                    />
                  </div>
                </>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-12 border-t border-op-border/60 pt-2">
                <label className="inline-flex items-center gap-2 text-[11px] text-op-text">
                  <input
                    type="checkbox"
                    checked={crit.required}
                    onChange={(e) =>
                      setCriteria((prev) =>
                        prev.map((item, i) =>
                          i === index
                            ? { ...item, required: e.target.checked }
                            : item
                        )
                      )
                    }
                    className="h-3.5 w-3.5 rounded accent-op-primary"
                  />
                  <span>Required criterion</span>
                </label>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-op-muted">Source ref:</span>
                  <input
                    type="text"
                    value={crit.sourceReference}
                    onChange={(e) =>
                      setCriteria((prev) =>
                        prev.map((item, i) =>
                          i === index
                            ? { ...item, sourceReference: e.target.value }
                            : item
                        )
                      )
                    }
                    placeholder="Official notice / portal"
                    className="h-8 w-52 rounded-lg border border-op-border bg-op-elevated px-2 text-[11px] text-op-text"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Completeness / Link Health Preview */}
      {completenessPreview.isIncomplete || completenessPreview.linkFlags.length > 0 ? (
        <div className="rounded-xl border border-op-warning/35 bg-op-warning/10 p-3.5 text-xs text-op-text">
          <div className="flex items-center gap-2 font-semibold text-op-warning">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Completeness &amp; Link Diagnostics</span>
          </div>
          {completenessPreview.missingFields.length > 0 ? (
            <p className="mt-1 text-op-muted">
              Missing / Unknown fields:{' '}
              <strong className="text-op-text">
                {completenessPreview.missingFields.join(', ')}
              </strong>
            </p>
          ) : null}
          {completenessPreview.linkFlags.length > 0 ? (
            <p className="mt-1 text-op-warning">
              Link/Status flags: {completenessPreview.linkFlags.join(' · ')}
            </p>
          ) : null}
        </div>
      ) : (
        <div className="flex items-center gap-2 rounded-xl border border-op-success/30 bg-op-success/10 p-3 text-xs text-op-success">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Core fields and link checks look complete.</span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-op-border pt-4">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl border border-op-border bg-op-elevated px-4 py-2 text-sm font-medium text-op-text hover:border-op-primary/45"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-op-primary px-5 py-2 text-sm font-semibold text-op-primary-fg hover:opacity-90 disabled:opacity-50"
        >
          {saving
            ? 'Saving...'
            : isEdit
              ? 'Save Opportunity Updates'
              : 'Create Opportunity'}
        </button>
      </div>
    </form>
  );
}
