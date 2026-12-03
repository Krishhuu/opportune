import type {
  DeadlineConfidence,
  EligibilityCriterion,
  Opportunity,
  OpportunityCategory,
  RecurrenceConfig,
  RecurrencePattern,
  VerificationStatus,
} from '../../types/opportunity.ts';
import type { EducationStage } from '../../types/student.ts';
import {
  computeOpportunityLifecycle,
  getTodayIstIso,
} from '../lifecycle/opportunityLifecycle.ts';
import { getSafeHostname, isSafeExternalUrl } from '../security/url.ts';

export const VALID_OPPORTUNITY_CATEGORIES: OpportunityCategory[] = [
  'Scholarship',
  'Internship',
  'Hackathon',
  'Competition',
  'Fellowship',
  'Research',
  'Learning Program',
  'Mentorship',
];

export const VALID_VERIFICATION_STATUSES: VerificationStatus[] = [
  'official_source_checked',
  'official_source_unverified',
  'secondary_source_only',
  'curated_pending',
  'expired',
  'demo_data',
];

export const VALID_OPPORTUNITY_STAGES: EducationStage[] = [
  'Class 9–10',
  'Class 11–12',
  'Undergraduate',
  'Postgraduate',
  'Fresh Graduate',
];

export const VALID_OPPORTUNITY_MODES: Array<'Remote' | 'In-person' | 'Hybrid'> = [
  'Remote',
  'In-person',
  'Hybrid',
];

export const VALID_FUNDING_TYPES: Array<
  'Funded / Stipend' | 'Free / Unpaid' | 'Not specified'
> = ['Funded / Stipend', 'Free / Unpaid', 'Not specified'];

export const VALID_RECURRENCE_PATTERNS: RecurrencePattern[] = [
  'none',
  'monthly_window',
  'quarterly',
  'annual',
  'rolling',
];

export const VALID_DEADLINE_CONFIDENCES: DeadlineConfidence[] = [
  'verified_fixed_date',
  'recurring_window',
  'rolling',
  'cycle_closed_awaiting_next',
  'unknown',
];

export interface OpportunityValidationResult {
  valid: boolean;
  errors: Record<string, string>;
  sanitized: Opportunity;
}

export interface OpportunityCompletenessReport {
  isIncomplete: boolean;
  missingFields: string[];
  linkFlags: string[];
  isExpiredByDate: boolean;
}

export function isValidIsoDate(value: string | null | undefined): boolean {
  if (!value || typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return false;
  const [yStr, mStr, dStr] = trimmed.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const date = new Date(Date.UTC(y, m - 1, d));
  return (
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === m - 1 &&
    date.getUTCDate() === d
  );
}

function clampText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function clampList(val: unknown, maxItems = 20, maxLen = 160): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .filter((v): v is string => typeof v === 'string')
    .map((v) => v.trim().slice(0, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

function slugifyId(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const suffix = Math.random().toString(36).slice(2, 7);
  return `opp-${base || 'entry'}-${suffix}`;
}

export function sanitizeAndValidateOpportunity(
  raw: Partial<Opportunity> & Record<string, unknown>,
  options: { isNew?: boolean; sourceCheckConfirmed?: boolean } = {}
): OpportunityValidationResult {
  const errors: Record<string, string> = {};

  const title = clampText(raw.title, 140);
  if (title.length < 3) {
    errors.title = 'Title is required (minimum 3 characters).';
  }

  const organization = clampText(raw.organization, 120);
  if (organization.length < 2) {
    errors.organization = 'Organization name is required (minimum 2 characters).';
  }

  const rawCategory = clampText(raw.category, 40) as OpportunityCategory;
  const category: OpportunityCategory = VALID_OPPORTUNITY_CATEGORIES.includes(rawCategory)
    ? rawCategory
    : 'Scholarship';
  if (!VALID_OPPORTUNITY_CATEGORIES.includes(rawCategory)) {
    errors.category = 'Select a valid opportunity category.';
  }

  const summary = clampText(raw.summary, 320);
  if (summary.length < 10) {
    errors.summary = 'Summary is required (minimum 10 characters).';
  }

  const description = clampText(raw.description, 2500) || summary;

  const rawStages = Array.isArray(raw.educationStages) ? raw.educationStages : [];
  const educationStages = rawStages.filter((stage): stage is EducationStage =>
    VALID_OPPORTUNITY_STAGES.includes(stage as EducationStage)
  );
  if (educationStages.length === 0) {
    errors.educationStages = 'Select at least one target education stage.';
  }

  const rawMode = clampText(raw.mode, 30);
  let mode: 'Remote' | 'In-person' | 'Hybrid' | null = null;
  if (rawMode) {
    if (
      rawMode === 'Remote' ||
      rawMode === 'In-person' ||
      rawMode === 'Hybrid'
    ) {
      mode = rawMode;
    } else {
      errors.mode = 'Mode must be Remote, In-person, Hybrid, or left unspecified.';
    }
  }

  const rawLocation = clampText(raw.location, 100);
  const location = rawLocation || null;
  if (!location && mode !== 'Remote') {
    errors.location =
      'Provide a city/region location or set participation mode to Remote.';
  }

  const rawDeadline = clampText(raw.deadline, 20);
  let deadline: string | null = null;
  if (rawDeadline) {
    if (!isValidIsoDate(rawDeadline)) {
      errors.deadline = 'Deadline must use valid YYYY-MM-DD calendar format.';
    } else {
      deadline = rawDeadline;
    }
  }

  const deadlineNote = clampText(raw.deadlineNote, 180) || undefined;

  const rawCycleOpenDate = clampText(raw.cycleOpenDate, 20);
  let cycleOpenDate: string | null = null;
  if (rawCycleOpenDate) {
    if (!isValidIsoDate(rawCycleOpenDate)) {
      errors.cycleOpenDate =
        'Cycle opening date must use valid YYYY-MM-DD calendar format.';
    } else {
      cycleOpenDate = rawCycleOpenDate;
    }
  }
  if (cycleOpenDate && deadline && cycleOpenDate > deadline) {
    errors.cycleOpenDate =
      'Cycle opening date cannot be later than the deadline.';
  }

  const cycleLabel = clampText(raw.cycleLabel, 120);

  const rawPattern = clampText(raw.recurrencePattern, 30);
  let recurrencePattern: RecurrencePattern = 'none';
  if (rawPattern) {
    if (VALID_RECURRENCE_PATTERNS.includes(rawPattern as RecurrencePattern)) {
      recurrencePattern = rawPattern as RecurrencePattern;
    } else {
      errors.recurrencePattern = 'Select a valid recurrence pattern.';
    }
  }

  const isRecurring = Boolean(raw.isRecurring);
  if (
    (recurrencePattern === 'monthly_window' ||
      recurrencePattern === 'quarterly' ||
      recurrencePattern === 'annual') &&
    !isRecurring
  ) {
    errors.isRecurring =
      'Recurring must be enabled for monthly, quarterly, or annual patterns.';
  }

  let recurrenceConfig: RecurrenceConfig = {};
  if (recurrencePattern === 'monthly_window') {
    const rawCfg =
      raw.recurrenceConfig &&
      typeof raw.recurrenceConfig === 'object' &&
      !Array.isArray(raw.recurrenceConfig)
        ? (raw.recurrenceConfig as Record<string, unknown>)
        : null;
    const openDay = rawCfg?.openDay;
    const closeDay = rawCfg?.closeDay;
    const validDays =
      typeof openDay === 'number' &&
      typeof closeDay === 'number' &&
      Number.isInteger(openDay) &&
      Number.isInteger(closeDay) &&
      openDay >= 1 &&
      openDay <= 31 &&
      closeDay >= 1 &&
      closeDay <= 31 &&
      openDay <= closeDay;
    if (!validDays) {
      errors.recurrenceConfig =
        'Monthly window requires integer openDay and closeDay between 1 and 31 with openDay <= closeDay.';
    } else {
      recurrenceConfig = { openDay, closeDay };
    }
  }

  const rawConfidence = clampText(raw.deadlineConfidence, 40);
  let deadlineConfidence: DeadlineConfidence = 'unknown';
  if (rawConfidence) {
    if (
      VALID_DEADLINE_CONFIDENCES.includes(rawConfidence as DeadlineConfidence)
    ) {
      deadlineConfidence = rawConfidence as DeadlineConfidence;
    } else {
      errors.deadlineConfidence = 'Select a valid deadline confidence.';
    }
  }
  if (deadlineConfidence === 'verified_fixed_date' && !deadline) {
    errors.deadlineConfidence =
      'Verified fixed date confidence requires a valid deadline.';
  }

  const verificationNotes = clampText(raw.verificationNotes, 500);

  const rawOfficialUrl = clampText(raw.officialUrl, 300);
  let officialUrl: string | null = null;
  if (rawOfficialUrl) {
    if (!isSafeExternalUrl(rawOfficialUrl)) {
      errors.officialUrl =
        'Application URL must start with https:// and be a valid URL.';
    } else {
      officialUrl = rawOfficialUrl;
    }
  }

  const sourceName = clampText(raw.sourceName, 120) || 'Not specified';
  const rawSourceUrl = clampText(raw.sourceUrl, 300);
  let sourceUrl: string | null = null;
  if (rawSourceUrl) {
    if (!isSafeExternalUrl(rawSourceUrl)) {
      errors.sourceUrl =
        'Official source URL must start with https:// and be a valid URL.';
    } else {
      sourceUrl = rawSourceUrl;
    }
  }

  const rawStatus = clampText(raw.verificationStatus, 40) as VerificationStatus;
  let verificationStatus: VerificationStatus = VALID_VERIFICATION_STATUSES.includes(
    rawStatus
  )
    ? rawStatus
    : 'curated_pending';

  if (!VALID_VERIFICATION_STATUSES.includes(rawStatus)) {
    errors.verificationStatus = 'Select a valid verification status.';
  }

  const isDemo = Boolean(raw.isDemo) || verificationStatus === 'demo_data';
  if (isDemo && verificationStatus === 'official_source_checked') {
    errors.verificationStatus =
      'Demo records cannot be marked as official_source_checked.';
  }

  const rawLastChecked = clampText(raw.lastCheckedAt, 20);
  let lastCheckedAt: string | null = null;
  if (rawLastChecked) {
    if (!isValidIsoDate(rawLastChecked)) {
      errors.lastCheckedAt =
        'Verification check date must use valid YYYY-MM-DD format.';
    } else {
      lastCheckedAt = rawLastChecked;
    }
  }

  // Never automatically mark newly created admin records as verified unless an explicit source check + URL + date are provided.
  if (options.isNew && verificationStatus === 'official_source_checked' && !options.sourceCheckConfirmed) {
    verificationStatus = 'curated_pending';
  }

  if (verificationStatus === 'official_source_checked') {
    if (!sourceUrl) {
      errors.sourceUrl =
        'An https:// official source URL is required before marking as Official source checked.';
    }
    if (!raw.sourceName || sourceName === 'Not specified') {
      errors.sourceName =
        'Provide the checked official source name before marking verified.';
    }
    if (!lastCheckedAt) {
      errors.lastCheckedAt =
        'Record the last-checked date (YYYY-MM-DD) when marking Official source checked.';
    }
  }

  const rawFunding = clampText(raw.fundingType, 30);
  const fundingType = VALID_FUNDING_TYPES.includes(
    rawFunding as 'Funded / Stipend' | 'Free / Unpaid' | 'Not specified'
  )
    ? (rawFunding as 'Funded / Stipend' | 'Free / Unpaid' | 'Not specified')
    : 'Not specified';

  const rawCriteria = Array.isArray(raw.eligibilityCriteria)
    ? raw.eligibilityCriteria
    : [];
  const eligibilityCriteria: EligibilityCriterion[] = rawCriteria
    .slice(0, 12)
    .map((item, idx) => {
      const c = (item as unknown as Record<string, unknown>) || {};
      const label = clampText(c.label, 140);
      if (!label) {
        errors.eligibilityCriteria =
          'Each eligibility criterion must have a requirement label.';
      }
      let minPctNum: number | undefined;
      if (c.minPercentage !== undefined && c.minPercentage !== null && c.minPercentage !== '') {
        const parsed =
          typeof c.minPercentage === 'number'
            ? c.minPercentage
            : Number(String(c.minPercentage).trim());
        if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) {
          errors.eligibilityCriteria =
            'Academic percentage threshold must be between 0 and 100.';
        } else {
          minPctNum = parsed;
        }
      }
      return {
        id: clampText(c.id, 60) || `crit-${idx + 1}`,
        label: label || 'Stated requirement',
        field: clampText(c.field, 40) || 'incomeOrExternal',
        operator: clampText(c.operator, 30) || 'manual',
        expectedValue: clampText(c.expectedValue, 220) || 'Confirm with official source',
        sourceReference: clampText(c.sourceReference, 140) || sourceName,
        required: c.required !== false,
        minPercentage: minPctNum,
        allowedStreamKeywords: clampList(c.allowedStreamKeywords, 15, 60),
        excludedStreamKeywords: clampList(c.excludedStreamKeywords, 15, 60),
      };
    });

  if (eligibilityCriteria.length === 0) {
    errors.eligibilityCriteria =
      'Include at least one stated eligibility criterion (or an explicit Unknown / Confirm with provider note).';
  }

  const skills = clampList(raw.skills, 20, 60);
  const benefits = clampList(raw.benefits, 12, 180);
  const readinessTags = clampList(raw.readinessTags, 10, 60);
  const interestTags = clampList(raw.interestTags, 12, 60);

  const rawId = clampText(raw.id, 80);
  const id =
    rawId && /^[a-z0-9-]+$/i.test(rawId)
      ? rawId.toLowerCase()
      : slugifyId(title || 'opportunity');

  const nowIso = new Date().toISOString();

  const sanitized: Opportunity = {
    id,
    title,
    organization,
    category,
    summary,
    description,
    educationStages:
      educationStages.length > 0 ? educationStages : ['Undergraduate'],
    eligibilityCriteria,
    skills,
    experienceRecommended: Boolean(raw.experienceRecommended),
    deadline,
    deadlineNote,
    location,
    mode,
    benefits,
    officialUrl,
    sourceName,
    sourceUrl,
    verificationStatus,
    lastCheckedAt,
    isDemo,
    fundingType,
    recommendedForDemo: Boolean(raw.recommendedForDemo),
    readinessTags,
    interestTags,
    isArchived: Boolean(raw.isArchived),
    archivedAt: typeof raw.archivedAt === 'string' ? raw.archivedAt : null,
    cycleOpenDate,
    cycleLabel,
    isRecurring,
    recurrencePattern,
    recurrenceConfig,
    deadlineConfidence,
    verificationNotes,
    createdAt: typeof raw.createdAt === 'string' && raw.createdAt ? raw.createdAt : nowIso,
    updatedAt: nowIso,
  };

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    sanitized,
  };
}

export function inspectOpportunityCompleteness(
  opp: Opportunity,
  referenceDate: Date | string = getTodayIstIso()
): OpportunityCompletenessReport {
  const referenceIst = getTodayIstIso(referenceDate);
  const lifecycle = computeOpportunityLifecycle(opp, referenceIst);
  const missingFields: string[] = [];
  const linkFlags: string[] = [];

  if (!opp.officialUrl) {
    missingFields.push('Application URL');
    if (!opp.isDemo) {
      linkFlags.push('Missing application URL');
    }
  } else if (!isSafeExternalUrl(opp.officialUrl)) {
    linkFlags.push('Invalid/unsafe application URL');
  }

  if (!opp.sourceUrl && !opp.isDemo) {
    missingFields.push('Official source URL');
    linkFlags.push('Missing official source URL');
  } else if (opp.sourceUrl && !isSafeExternalUrl(opp.sourceUrl)) {
    linkFlags.push('Invalid/unsafe source URL');
  }

  if (opp.officialUrl && opp.sourceUrl) {
    const appHost = getSafeHostname(opp.officialUrl);
    const srcHost = getSafeHostname(opp.sourceUrl);
    if (
      appHost &&
      srcHost &&
      !appHost.endsWith(srcHost.replace(/^www\./, '')) &&
      !srcHost.endsWith(appHost.replace(/^www\./, ''))
    ) {
      linkFlags.push(`Cross-domain apply link (${appHost} vs ${srcHost})`);
    }
  }

  const isRolling =
    opp.recurrencePattern === 'rolling' ||
    opp.deadlineConfidence === 'rolling' ||
    lifecycle.cycleStatus === 'rolling';

  if (!opp.deadline && !isRolling) {
    missingFields.push('Confirmed deadline');
  }
  if (!opp.location && opp.mode !== 'Remote') {
    missingFields.push('Location / Remote mode');
  }
  if (!opp.benefits || opp.benefits.length === 0) {
    missingFields.push('Sourced benefits');
  }
  if (!opp.eligibilityCriteria || opp.eligibilityCriteria.length === 0) {
    missingFields.push('Eligibility criteria');
  }
  if (opp.verificationStatus === 'official_source_checked' && !opp.lastCheckedAt) {
    missingFields.push('Verification check date');
  }

  const isExpiredByDate =
    !isRolling &&
    opp.recurrencePattern !== 'monthly_window' &&
    !(opp.isRecurring && lifecycle.cycleStatus === 'cycle_closed') &&
    lifecycle.cycleStatus !== 'unknown' &&
    Boolean(opp.deadline && opp.deadline < referenceIst);
  if (isExpiredByDate && opp.verificationStatus !== 'expired') {
    linkFlags.push('Deadline passed — update status to Expired');
  }

  return {
    isIncomplete: missingFields.length > 0,
    missingFields,
    linkFlags,
    isExpiredByDate,
  };
}
