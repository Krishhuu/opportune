import type { StudentProfile } from '../../types/student';
import type { ApplicationRecord, ApplicationStatus } from '../../types/application';
import type { Opportunity } from '../../types/opportunity';
import { sanitizeAndValidateProfile } from '../validation/profileValidation.ts';
import { PERSONAL_LEARNING_STORAGE_KEY } from './personalLearning.ts';

const CONFIRMED_TEST_OPPORTUNITY_IDS = new Set(['opp-opportune-test-hackathon-cdj1h']);

function removeConfirmedTestSavedIds(ids: string[] | null): string[] | null {
  if (!ids) return ids;
  const filtered = ids.filter((id) => !CONFIRMED_TEST_OPPORTUNITY_IDS.has(id));
  if (filtered.length !== ids.length) safeWriteLocal(STORAGE_KEYS.saved, filtered);
  return filtered;
}

const STORAGE_KEYS = {
  profile: 'opportune_profile_v2',
  saved: 'opportune_saved_v2',
  applications: 'opportune_applications_v2',
  readiness: 'opportune_readiness_v2',
} as const;

const ALLOWED_STATUSES = new Set<ApplicationStatus>([
  'Interested',
  'Preparing',
  'Applied',
  'Selected',
  'Rejected',
]);

export interface PersistedWorkspaceState {
  profile: StudentProfile | null;
  savedIds: string[] | null;
  applications: ApplicationRecord[] | null;
  completedReadinessStepIds: string[] | null;
  opportunities: Opportunity[] | null;
  backendMode: 'sqlite-api' | 'browser-local';
}

function safeReadLocal<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function safeWriteLocal(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota / private mode failures gracefully
  }
}

function validateSavedIds(raw: unknown): string[] | null {
  if (!Array.isArray(raw)) return null;
  return raw
    .filter((id): id is string => typeof id === 'string')
    .map((id) => id.trim().slice(0, 80))
    .filter(Boolean)
    .slice(0, 100);
}

function validateApplications(raw: unknown): ApplicationRecord[] | null {
  if (!Array.isArray(raw)) return null;
  const result: ApplicationRecord[] = [];
  for (const item of raw.slice(0, 100)) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const opportunityId =
      typeof obj.opportunityId === 'string'
        ? obj.opportunityId.trim().slice(0, 80)
        : '';
    const status = obj.status as ApplicationStatus;
    if (!opportunityId || !ALLOWED_STATUSES.has(status)) continue;

    const checklistItems = Array.isArray(obj.checklistItems)
      ? obj.checklistItems.slice(0, 30).map((chk, idx) => {
          const c = (chk as Record<string, unknown>) || {};
          return {
            id: typeof c.id === 'string' ? c.id.slice(0, 60) : `chk-${idx}`,
            label: typeof c.label === 'string' ? c.label.slice(0, 180) : 'Checklist item',
            completed: Boolean(c.completed),
          };
        })
      : [];

    result.push({
      opportunityId,
      status,
      checklistItems,
      personalNotes:
        typeof obj.personalNotes === 'string'
          ? obj.personalNotes.slice(0, 1000)
          : '',
      updatedAt:
        typeof obj.updatedAt === 'string'
          ? obj.updatedAt.slice(0, 40)
          : new Date().toISOString().slice(0, 10),
    });
  }
  return result;
}

export function loadLocalWorkspaceState(): Omit<PersistedWorkspaceState, 'backendMode'> {
  const rawProfile = safeReadLocal<Partial<StudentProfile>>(STORAGE_KEYS.profile);
  const profile = rawProfile
    ? sanitizeAndValidateProfile(rawProfile).sanitized
    : null;
  const savedIds = removeConfirmedTestSavedIds(
    validateSavedIds(safeReadLocal(STORAGE_KEYS.saved))
  );
  const applications = validateApplications(safeReadLocal(STORAGE_KEYS.applications));
  const completedReadinessStepIds = validateSavedIds(
    safeReadLocal(STORAGE_KEYS.readiness)
  );

  return {
    profile,
    savedIds,
    applications,
    completedReadinessStepIds,
    opportunities: null,
  };
}

export async function fetchLiveOpportunities(): Promise<Opportunity[] | null> {
  try {
    const res = await fetch('/api/opportunities', { method: 'GET' });
    if (!res.ok) return null;
    const data = (await res.json()) as { opportunities?: unknown };
    return Array.isArray(data.opportunities)
      ? (data.opportunities as Opportunity[])
      : null;
  } catch {
    return null;
  }
}

export async function loadInitialWorkspaceState(): Promise<PersistedWorkspaceState> {
  const local = loadLocalWorkspaceState();
  try {
    const res = await fetch('/api/state', { method: 'GET' });
    if (res.ok) {
      const data = (await res.json()) as {
        profile?: Partial<StudentProfile> | null;
        savedIds?: unknown;
        applications?: unknown;
        completedReadinessStepIds?: unknown;
        opportunities?: unknown;
      };
      const apiProfile = data.profile
        ? sanitizeAndValidateProfile(data.profile).sanitized
        : null;
      const apiSaved = removeConfirmedTestSavedIds(validateSavedIds(data.savedIds));
      const apiApps = validateApplications(data.applications);
      const apiReady = validateSavedIds(data.completedReadinessStepIds);
      const apiOpps = Array.isArray(data.opportunities)
        ? (data.opportunities as Opportunity[])
        : null;

      return {
        profile: apiProfile ?? local.profile,
        savedIds:
          apiSaved && apiSaved.length > 0 ? apiSaved : local.savedIds,
        applications:
          apiApps && apiApps.length > 0 ? apiApps : local.applications,
        completedReadinessStepIds:
          apiReady && apiReady.length > 0
            ? apiReady
            : local.completedReadinessStepIds,
        opportunities: apiOpps,
        backendMode: 'sqlite-api',
      };
    }
  } catch {
    // Fall back silently to validated localStorage when offline / static preview
  }

  return { ...local, backendMode: 'browser-local' };
}

export async function persistProfile(profile: StudentProfile): Promise<void> {
  safeWriteLocal(STORAGE_KEYS.profile, profile);
  try {
    await fetch('/api/profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(profile),
    });
  } catch {
    // Browser localStorage remains synced
  }
}

export async function persistSavedIds(savedIds: string[]): Promise<void> {
  safeWriteLocal(STORAGE_KEYS.saved, savedIds);
  try {
    await fetch('/api/saved', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ savedIds }),
    });
  } catch {
    // Browser localStorage remains synced
  }
}

export async function persistApplications(
  applications: ApplicationRecord[]
): Promise<void> {
  safeWriteLocal(STORAGE_KEYS.applications, applications);
  try {
    await fetch('/api/applications', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ applications }),
    });
  } catch {
    // Browser localStorage remains synced
  }
}

export async function persistReadinessStepIds(
  completedStepIds: string[]
): Promise<void> {
  safeWriteLocal(STORAGE_KEYS.readiness, completedStepIds);
  try {
    await fetch('/api/readiness', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ completedStepIds }),
    });
  } catch {
    // Browser localStorage remains synced
  }
}

export async function clearAllWorkspaceState(): Promise<void> {
  try {
    window.localStorage.removeItem(STORAGE_KEYS.profile);
    window.localStorage.removeItem(STORAGE_KEYS.saved);
    window.localStorage.removeItem(STORAGE_KEYS.applications);
    window.localStorage.removeItem(STORAGE_KEYS.readiness);
    window.localStorage.removeItem(PERSONAL_LEARNING_STORAGE_KEY);
  } catch {
    // Ignore
  }
  try {
    await fetch('/api/reset', { method: 'POST' });
  } catch {
    // Ignore
  }
}
