import type { SupabaseClient } from '@supabase/supabase-js';
import type { AuthMode } from '../auth/authClient.ts';
import { sanitizeAndValidateOpportunity } from '../validation/opportunityValidation.ts';
import {
  OPPORTUNITY_LEGACY_SELECT_COLUMNS,
  OPPORTUNITY_SELECT_COLUMNS,
  isMissingLifecycleColumnError,
  mapSupabaseRowToOpportunity,
  type SupabaseOpportunityRow,
} from './supabaseCatalogue.ts';
import type {
  AdminAuditAction,
  AdminAuditLogEntry,
  Opportunity,
} from '../../types/opportunity.ts';

export type AdminRole = 'admin' | 'curator';
export type AccountRole = AdminRole | 'student';

export type AdminBackendMode =
  | 'supabase'
  | 'sqlite'
  | 'forbidden'
  | 'unauthenticated';

export interface AdminRoleCheckResult {
  ok: boolean;
  role: AccountRole | null;
  error?: string;
}

export interface AdminMutationResult<T = Opportunity> {
  ok: boolean;
  data?: T;
  error?: string;
  errors?: Record<string, string>;
}

export interface AdminAuditLogsResult {
  ok: boolean;
  logs: AdminAuditLogEntry[];
  error?: string;
}

export interface AdminCatalogueFetchResult {
  ok: boolean;
  opportunities: Opportunity[];
  error?: string;
}

interface SupabaseAuditLogRow {
  id: string;
  opportunity_id: string;
  opportunity_title: string;
  action: string;
  actor_account_id: string | null;
  actor_source: string;
  details: string;
  created_at: string;
}

export function getSupabaseEnvironmentLabel(supabaseUrl?: string | null): string {
  const url = (supabaseUrl ?? '').toLowerCase();
  if (!url) return 'Supabase';
  if (url.includes('yuonarhgtdjgqqisglvx') || url.includes('staging')) {
    return 'Supabase — Staging';
  }
  if (url.includes('localhost') || url.includes('127.0.0.1')) {
    return 'Supabase — Local';
  }
  return 'Supabase — Production';
}

export function resolveAdminBackendMode(params: {
  isSupabaseConfigured: boolean;
  authMode: AuthMode;
  userId?: string | null;
  supabaseRole?: AccountRole | null;
  hasLocalDevAdminSession?: boolean;
  isProduction?: boolean;
}): AdminBackendMode {
  const {
    isSupabaseConfigured,
    authMode,
    userId,
    supabaseRole,
    hasLocalDevAdminSession = false,
    isProduction = false,
  } = params;

  if (isProduction) {
    if (!isSupabaseConfigured) {
      return 'forbidden';
    }
    if (authMode === 'authenticated' && userId) {
      if (supabaseRole === 'admin' || supabaseRole === 'curator') {
        return 'supabase';
      }
      return 'forbidden';
    }
    if (authMode === 'demo') {
      return 'forbidden';
    }
    return 'unauthenticated';
  }

  if (!isSupabaseConfigured || authMode === 'demo') {
    return 'sqlite';
  }

  if (authMode === 'authenticated' && userId) {
    if (supabaseRole === 'admin' || supabaseRole === 'curator') {
      return 'supabase';
    }
    return 'forbidden';
  }

  if (hasLocalDevAdminSession) {
    return 'sqlite';
  }

  return 'unauthenticated';
}

export function getAdminBackendTargetLabel(
  mode: AdminBackendMode,
  supabaseUrl?: string | null,
): string {
  if (mode === 'supabase') {
    return getSupabaseEnvironmentLabel(supabaseUrl);
  }
  if (mode === 'sqlite') {
    return 'Local SQLite — Development';
  }
  if (mode === 'forbidden') {
    return 'Access Restricted (Admin / Curator Role Required)';
  }
  return 'Sign In Required';
}

export async function checkSupabaseAdminRole(
  client: SupabaseClient | null,
  userId: string | null | undefined,
): Promise<AdminRoleCheckResult> {
  if (!client || !userId) {
    return {
      ok: false,
      role: null,
      error: 'An authenticated Supabase session is required.',
    };
  }

  try {
    const { data, error } = await client
      .from('account_roles')
      .select('role')
      .eq('account_id', userId)
      .maybeSingle();

    if (error) {
      return {
        ok: false,
        role: null,
        error: error.message || 'Unable to verify administrator role.',
      };
    }

    const role = (data as { role?: string } | null)?.role ?? 'student';
    if (role === 'admin' || role === 'curator') {
      return { ok: true, role };
    }

    return {
      ok: false,
      role: 'student',
      error: 'Forbidden: administrator or curator role required.',
    };
  } catch (err) {
    return {
      ok: false,
      role: null,
      error:
        err instanceof Error
          ? err.message
          : 'Network error while verifying administrator role.',
    };
  }
}

export async function fetchSupabaseAdminCatalogue(
  client: SupabaseClient | null,
): Promise<AdminCatalogueFetchResult> {
  if (!client) {
    return {
      ok: false,
      opportunities: [],
      error: 'Supabase client is not configured.',
    };
  }

  try {
    let { data, error } = await client
      .from('opportunities')
      .select(OPPORTUNITY_SELECT_COLUMNS)
      .order('updated_at', { ascending: false })
      .order('id', { ascending: true });

    if (error && isMissingLifecycleColumnError(error)) {
      const legacy = await client
        .from('opportunities')
        .select(OPPORTUNITY_LEGACY_SELECT_COLUMNS)
        .order('updated_at', { ascending: false })
        .order('id', { ascending: true });
      data = legacy.data;
      error = legacy.error;
    }

    if (error) {
      return {
        ok: false,
        opportunities: [],
        error: error.message || 'Failed to load Supabase admin catalogue.',
      };
    }

    const rows = Array.isArray(data)
      ? (data as unknown as SupabaseOpportunityRow[])
      : [];

    return {
      ok: true,
      opportunities: rows.map(mapSupabaseRowToOpportunity),
    };
  } catch (err) {
    return {
      ok: false,
      opportunities: [],
      error:
        err instanceof Error
          ? err.message
          : 'Network error while loading Supabase admin catalogue.',
    };
  }
}

export async function fetchSupabaseAdminAuditLogs(
  client: SupabaseClient | null,
  limit = 100,
): Promise<AdminAuditLogsResult> {
  if (!client) {
    return {
      ok: false,
      logs: [],
      error: 'Supabase client is not configured.',
    };
  }

  try {
    const { data, error } = await client
      .from('admin_audit_logs')
      .select(
        'id, opportunity_id, opportunity_title, action, actor_account_id, actor_source, details, created_at',
      )
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) {
      return {
        ok: false,
        logs: [],
        error: error.message || 'Failed to load Supabase audit logs.',
      };
    }

    const rows = Array.isArray(data)
      ? (data as unknown as SupabaseAuditLogRow[])
      : [];

    const logs: AdminAuditLogEntry[] = rows.map((row) => ({
      id: String(row.id),
      opportunityId: String(row.opportunity_id),
      opportunityTitle: String(row.opportunity_title),
      action: String(row.action) as AdminAuditAction,
      actor: row.actor_account_id
        ? `${row.actor_source} (${String(row.actor_account_id).slice(0, 8)})`
        : String(row.actor_source || 'service_or_migration'),
      details: String(row.details ?? ''),
      createdAt: String(row.created_at),
    }));

    return { ok: true, logs };
  } catch (err) {
    return {
      ok: false,
      logs: [],
      error:
        err instanceof Error
          ? err.message
          : 'Network error while loading Supabase audit logs.',
    };
  }
}

export function opportunityToSupabaseWriteRow(
  opp: Opportunity,
  options: { includeId?: boolean } = {},
): Record<string, unknown> {
  return {
    ...(options.includeId ? { id: opp.id } : {}),
    title: opp.title,
    organization: opp.organization,
    category: opp.category,
    summary: opp.summary,
    description: opp.description,
    education_stages: opp.educationStages,
    eligibility_criteria: opp.eligibilityCriteria,
    required_skills: opp.skills,
    experience_recommended: opp.experienceRecommended,
    benefits: opp.benefits,
    deadline: opp.deadline,
    deadline_note: opp.deadlineNote ?? '',
    location: opp.location,
    mode: opp.mode,
    official_url: opp.officialUrl,
    source_name: opp.sourceName,
    source_url: opp.sourceUrl,
    verification_status: opp.verificationStatus,
    last_checked_at: opp.lastCheckedAt,
    is_demo: opp.isDemo,
    funding_type: opp.fundingType,
    readiness_tags: opp.readinessTags,
    interest_tags: opp.interestTags,
    is_archived: Boolean(opp.isArchived),
    archived_at: opp.archivedAt ?? null,
    cycle_open_date: opp.cycleOpenDate ?? null,
    cycle_label: opp.cycleLabel ?? '',
    is_recurring: Boolean(opp.isRecurring),
    recurrence_pattern: opp.recurrencePattern ?? 'none',
    recurrence_config: opp.recurrenceConfig ?? {},
    deadline_confidence: opp.deadlineConfidence ?? 'unknown',
    verification_notes: opp.verificationNotes ?? '',
  };
}

export async function createSupabaseOpportunity(
  client: SupabaseClient | null,
  rawPayload: Record<string, unknown>,
  options: { sourceCheckConfirmed?: boolean } = {},
): Promise<AdminMutationResult<Opportunity>> {
  if (!client) {
    return { ok: false, error: 'Supabase client is not configured.' };
  }

  const validation = sanitizeAndValidateOpportunity(rawPayload, {
    isNew: true,
    sourceCheckConfirmed: Boolean(
      options.sourceCheckConfirmed ?? rawPayload.sourceCheckConfirmed,
    ),
  });

  if (!validation.valid) {
    return {
      ok: false,
      error: 'Opportunity validation failed.',
      errors: validation.errors,
    };
  }

  try {
    const writeRow = opportunityToSupabaseWriteRow(validation.sanitized, {
      includeId: true,
    });
    const { data, error } = await client
      .from('opportunities')
      .insert(writeRow)
      .select(OPPORTUNITY_SELECT_COLUMNS)
      .single();

    if (error) {
      return {
        ok: false,
        error: error.message || 'Failed to create opportunity in Supabase.',
      };
    }

    return {
      ok: true,
      data: mapSupabaseRowToOpportunity(data as unknown as SupabaseOpportunityRow),
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : 'Network error while creating opportunity.',
    };
  }
}

export async function updateSupabaseOpportunity(
  client: SupabaseClient | null,
  id: string,
  rawPayload: Record<string, unknown>,
  existingOpp: Opportunity,
  options: { sourceCheckConfirmed?: boolean } = {},
): Promise<AdminMutationResult<Opportunity>> {
  if (!client) {
    return { ok: false, error: 'Supabase client is not configured.' };
  }

  const merged = {
    ...existingOpp,
    ...rawPayload,
    id: existingOpp.id,
    createdAt: existingOpp.createdAt,
  };
  const validation = sanitizeAndValidateOpportunity(merged, {
    isNew: false,
    sourceCheckConfirmed: Boolean(
      options.sourceCheckConfirmed ?? rawPayload.sourceCheckConfirmed,
    ),
  });

  if (!validation.valid) {
    return {
      ok: false,
      error: 'Opportunity validation failed.',
      errors: validation.errors,
    };
  }

  try {
    const writeRow = opportunityToSupabaseWriteRow(validation.sanitized, {
      includeId: false,
    });
    const { data, error } = await client
      .from('opportunities')
      .update(writeRow)
      .eq('id', id)
      .select(OPPORTUNITY_SELECT_COLUMNS)
      .single();

    if (error) {
      return {
        ok: false,
        error: error.message || 'Failed to update opportunity in Supabase.',
      };
    }

    return {
      ok: true,
      data: mapSupabaseRowToOpportunity(data as unknown as SupabaseOpportunityRow),
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : 'Network error while updating opportunity.',
    };
  }
}

export async function archiveSupabaseOpportunity(
  client: SupabaseClient | null,
  id: string,
): Promise<AdminMutationResult<Opportunity>> {
  if (!client) {
    return { ok: false, error: 'Supabase client is not configured.' };
  }

  try {
    const { data, error } = await client
      .from('opportunities')
      .update({
        is_archived: true,
        archived_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select(OPPORTUNITY_SELECT_COLUMNS)
      .single();

    if (error) {
      return {
        ok: false,
        error: error.message || 'Failed to archive opportunity in Supabase.',
      };
    }

    return {
      ok: true,
      data: mapSupabaseRowToOpportunity(data as unknown as SupabaseOpportunityRow),
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : 'Network error while archiving opportunity.',
    };
  }
}

export async function restoreSupabaseOpportunity(
  client: SupabaseClient | null,
  id: string,
): Promise<AdminMutationResult<Opportunity>> {
  if (!client) {
    return { ok: false, error: 'Supabase client is not configured.' };
  }

  try {
    const { data, error } = await client
      .from('opportunities')
      .update({
        is_archived: false,
        archived_at: null,
      })
      .eq('id', id)
      .select(OPPORTUNITY_SELECT_COLUMNS)
      .single();

    if (error) {
      return {
        ok: false,
        error: error.message || 'Failed to restore opportunity in Supabase.',
      };
    }

    return {
      ok: true,
      data: mapSupabaseRowToOpportunity(data as unknown as SupabaseOpportunityRow),
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : 'Network error while restoring opportunity.',
    };
  }
}

export async function deleteSupabaseOpportunity(
  client: SupabaseClient | null,
  id: string,
): Promise<AdminMutationResult<{ id: string }>> {
  if (!client) {
    return { ok: false, error: 'Supabase client is not configured.' };
  }

  try {
    // Protected server-side by ON DELETE SET NULL FKs and
    // opportunities_preserve_student_history / opportunities_audit_trail triggers.
    const { data, error } = await client
      .from('opportunities')
      .delete()
      .eq('id', id)
      .select('id')
      .single();

    if (error) {
      return {
        ok: false,
        error: error.message || 'Failed to delete opportunity in Supabase.',
      };
    }

    return {
      ok: true,
      data: { id: String((data as { id?: string } | null)?.id ?? id) },
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : 'Network error while deleting opportunity.',
    };
  }
}
