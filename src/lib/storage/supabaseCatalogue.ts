import type { SupabaseClient } from '@supabase/supabase-js';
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

export interface SupabaseOpportunityRow {
  id: string;
  title: string;
  organization: string;
  category: string;
  summary: string;
  description: string;
  education_stages: string[] | null;
  eligibility_criteria: unknown;
  required_skills: string[] | null;
  experience_recommended: boolean | null;
  benefits: string[] | null;
  deadline: string | null;
  deadline_note: string | null;
  location: string | null;
  mode: string | null;
  official_url: string | null;
  source_name: string | null;
  source_url: string | null;
  verification_status: string;
  last_checked_at: string | null;
  is_demo: boolean | null;
  funding_type: string | null;
  readiness_tags: string[] | null;
  interest_tags: string[] | null;
  is_archived: boolean | null;
  archived_at: string | null;
  cycle_open_date?: string | null;
  cycle_label?: string | null;
  is_recurring?: boolean | null;
  recurrence_pattern?: string | null;
  recurrence_config?: unknown;
  deadline_confidence?: string | null;
  verification_notes?: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface CatalogueLoadResult {
  status: 'success' | 'empty' | 'error' | 'unconfigured';
  opportunities: Opportunity[];
  source: 'supabase' | 'sqlite-api' | 'local-fallback';
  errorMessage?: string;
}

function normalizeStringArray(val: unknown, fallback: string[] = []): string[] {
  if (!Array.isArray(val)) return fallback;
  return val.filter((item): item is string => typeof item === 'string');
}

const VALID_VERIFICATION_STATUSES = new Set<VerificationStatus>([
  'official_source_checked',
  'official_source_unverified',
  'secondary_source_only',
  'curated_pending',
  'demo_data',
  'expired',
]);

const VALID_RECURRENCE_PATTERNS = new Set<RecurrencePattern>([
  'none',
  'monthly_window',
  'quarterly',
  'annual',
  'rolling',
]);

const VALID_DEADLINE_CONFIDENCES = new Set<DeadlineConfidence>([
  'verified_fixed_date',
  'recurring_window',
  'rolling',
  'cycle_closed_awaiting_next',
  'unknown',
]);

function parseVerificationStatus(raw: unknown): VerificationStatus {
  if (
    typeof raw === 'string' &&
    VALID_VERIFICATION_STATUSES.has(raw as VerificationStatus)
  ) {
    return raw as VerificationStatus;
  }
  return 'curated_pending';
}

function parseRecurrencePattern(raw: unknown): RecurrencePattern {
  if (
    typeof raw === 'string' &&
    VALID_RECURRENCE_PATTERNS.has(raw as RecurrencePattern)
  ) {
    return raw as RecurrencePattern;
  }
  return 'none';
}

function parseDeadlineConfidence(raw: unknown): DeadlineConfidence {
  if (
    typeof raw === 'string' &&
    VALID_DEADLINE_CONFIDENCES.has(raw as DeadlineConfidence)
  ) {
    return raw as DeadlineConfidence;
  }
  return 'unknown';
}

function isValidMonthDay(val: unknown): val is number {
  return (
    typeof val === 'number' &&
    Number.isInteger(val) &&
    val >= 1 &&
    val <= 31
  );
}

function parseRecurrenceConfig(raw: unknown): RecurrenceConfig {
  let candidate: unknown = raw;
  if (typeof raw === 'string') {
    try {
      candidate = JSON.parse(raw);
    } catch {
      return {};
    }
  }
  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
    return {};
  }
  const obj = candidate as Record<string, unknown>;
  const config: RecurrenceConfig = {};
  if (isValidMonthDay(obj.openDay)) {
    config.openDay = obj.openDay;
  }
  if (isValidMonthDay(obj.closeDay)) {
    config.closeDay = obj.closeDay;
  }
  return config;
}

const LIFECYCLE_COLUMN_NAME_RE =
  /(?:^|[^a-z0-9_])(cycle_open_date|cycle_label|is_recurring|recurrence_pattern|recurrence_config|deadline_confidence|verification_notes)(?:$|[^a-z0-9_])/i;

export function isMissingLifecycleColumnError(
  error: { code?: string | null; message?: string | null } | null | undefined,
): boolean {
  if (!error) return false;
  const message = error.message ?? '';
  const isUndefinedColumn =
    error.code === '42703' || /column .* does not exist/i.test(message);
  if (!isUndefinedColumn) return false;
  return LIFECYCLE_COLUMN_NAME_RE.test(message);
}

function parseEligibilityCriteria(raw: unknown): EligibilityCriterion[] {
  if (Array.isArray(raw)) {
    return raw.filter(
      (item): item is EligibilityCriterion =>
        Boolean(item) && typeof item === 'object',
    );
  }
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.filter(
            (item): item is EligibilityCriterion =>
              Boolean(item) && typeof item === 'object',
          )
        : [];
    } catch {
      return [];
    }
  }
  return [];
}

export function mapSupabaseRowToOpportunity(
  row: SupabaseOpportunityRow,
): Opportunity {
  const educationStages = normalizeStringArray(row.education_stages, [
    'Undergraduate',
  ]) as EducationStage[];

  return {
    id: String(row.id),
    title: String(row.title),
    organization: String(row.organization),
    category: String(row.category) as OpportunityCategory,
    summary: String(row.summary),
    description: String(row.description ?? ''),
    educationStages:
      educationStages.length > 0 ? educationStages : ['Undergraduate'],
    eligibilityCriteria: parseEligibilityCriteria(row.eligibility_criteria),
    skills: normalizeStringArray(row.required_skills),
    experienceRecommended: Boolean(row.experience_recommended),
    benefits: normalizeStringArray(row.benefits),
    deadline: row.deadline ? String(row.deadline) : null,
    deadlineNote: row.deadline_note ? String(row.deadline_note) : undefined,
    location: row.location ? String(row.location) : null,
    mode: (row.mode ? String(row.mode) : null) as Opportunity['mode'],
    officialUrl: row.official_url ? String(row.official_url) : null,
    sourceName: String(row.source_name || 'Not specified'),
    sourceUrl: row.source_url ? String(row.source_url) : null,
    verificationStatus: parseVerificationStatus(row.verification_status),
    lastCheckedAt: row.last_checked_at ? String(row.last_checked_at) : null,
    isDemo: Boolean(row.is_demo),
    fundingType: String(
      row.funding_type || 'Not specified',
    ) as Opportunity['fundingType'],
    readinessTags: normalizeStringArray(row.readiness_tags),
    interestTags: normalizeStringArray(row.interest_tags),
    isArchived: Boolean(row.is_archived),
    archivedAt: row.archived_at ? String(row.archived_at) : null,
    cycleOpenDate:
      typeof row.cycle_open_date === 'string' && row.cycle_open_date.trim()
        ? row.cycle_open_date
        : null,
    cycleLabel: typeof row.cycle_label === 'string' ? row.cycle_label : '',
    isRecurring:
      typeof row.is_recurring === 'boolean' ? row.is_recurring : false,
    recurrencePattern: parseRecurrencePattern(row.recurrence_pattern),
    recurrenceConfig: parseRecurrenceConfig(row.recurrence_config),
    deadlineConfidence: parseDeadlineConfidence(row.deadline_confidence),
    verificationNotes:
      typeof row.verification_notes === 'string' ? row.verification_notes : '',
    createdAt: row.created_at ? String(row.created_at) : undefined,
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  };
}

export const OPPORTUNITY_LEGACY_SELECT_COLUMNS = [
  'id',
  'title',
  'organization',
  'category',
  'summary',
  'description',
  'education_stages',
  'eligibility_criteria',
  'required_skills',
  'experience_recommended',
  'benefits',
  'deadline',
  'deadline_note',
  'location',
  'mode',
  'official_url',
  'source_name',
  'source_url',
  'verification_status',
  'last_checked_at',
  'is_demo',
  'funding_type',
  'readiness_tags',
  'interest_tags',
  'is_archived',
  'archived_at',
  'created_at',
  'updated_at',
].join(', ');

export const OPPORTUNITY_SELECT_COLUMNS = [
  OPPORTUNITY_LEGACY_SELECT_COLUMNS,
  'cycle_open_date',
  'cycle_label',
  'is_recurring',
  'recurrence_pattern',
  'recurrence_config',
  'deadline_confidence',
  'verification_notes',
].join(', ');

export async function fetchSupabaseOpportunities(
  client: SupabaseClient | null,
): Promise<CatalogueLoadResult> {
  if (!client) {
    return {
      status: 'unconfigured',
      opportunities: [],
      source: 'local-fallback',
    };
  }

  try {
    let { data, error } = await client
      .from('opportunities')
      .select(OPPORTUNITY_SELECT_COLUMNS)
      .eq('is_archived', false)
      .eq('is_demo', false)
      .order('updated_at', { ascending: false })
      .order('id', { ascending: true });

    if (error && isMissingLifecycleColumnError(error)) {
      const legacyResult = await client
        .from('opportunities')
        .select(OPPORTUNITY_LEGACY_SELECT_COLUMNS)
        .eq('is_archived', false)
        .eq('is_demo', false)
        .order('updated_at', { ascending: false })
        .order('id', { ascending: true });
      data = legacyResult.data;
      error = legacyResult.error;
    }

    if (error) {
      return {
        status: 'error',
        opportunities: [],
        source: 'local-fallback',
        errorMessage: error.message || 'Failed to load opportunities from Supabase.',
      };
    }

    const rows = Array.isArray(data)
      ? (data as unknown as SupabaseOpportunityRow[])
      : [];

    if (rows.length === 0) {
      return {
        status: 'empty',
        opportunities: [],
        source: 'supabase',
      };
    }

    const mapped = rows
      .map(mapSupabaseRowToOpportunity)
      .filter((opp) => !opp.isDemo && !opp.isArchived);

    return {
      status: mapped.length > 0 ? 'success' : 'empty',
      opportunities: mapped,
      source: 'supabase',
    };
  } catch (err) {
    return {
      status: 'error',
      opportunities: [],
      source: 'local-fallback',
      errorMessage:
        err instanceof Error
          ? err.message
          : 'Network error while loading opportunities.',
    };
  }
}
