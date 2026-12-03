import type { SupabaseClient } from '@supabase/supabase-js';
import type { AuthMode } from '../auth/authClient.ts';
import type { ApplicationRecord, ReadinessPathway } from '../../types/application.ts';
import type { Opportunity } from '../../types/opportunity.ts';
import type { PersonalLearningData } from '../../types/personalLearning.ts';
import type { StudentProfile } from '../../types/student.ts';
import { DEMO_PROFILE, INITIAL_DEMO_APPLICATIONS } from '../../data/demoProfile.ts';
import { INITIAL_READINESS_PATHWAYS } from '../../data/readinessPathways.ts';
import { OPPORTUNITIES_CATALOGUE } from '../../data/opportunities.ts';
import {
  fetchLiveOpportunities,
  loadInitialWorkspaceState,
} from './persistence.ts';
import {
  EMPTY_PERSONAL_LEARNING_DATA,
  loadPersonalLearningData,
  savePersonalLearningData,
} from './personalLearning.ts';
import {
  fetchSupabaseOpportunities,
  type CatalogueLoadResult,
} from './supabaseCatalogue.ts';
import {
  loadSupabaseWorkspace,
  type LoadedSupabaseWorkspace,
  type StudentProfileSummary,
  type SupabaseResult,
} from './supabaseWorkspace.ts';

export const INITIAL_DEMO_SAVED_IDS = [
  'iasc-insa-nasi-srfp-2027',
  'aicte-national-internship-portal',
  'sih-india-hackathon',
  'nptel-swayam-courses',
];

export const INITIAL_DEMO_COMPLETED_READINESS_IDS =
  INITIAL_READINESS_PATHWAYS.flatMap((pathway) =>
    pathway.steps.filter((step) => step.completed).map((step) => step.id),
  );

export function createCleanStudentProfile(email = ''): StudentProfile {
  return {
    displayName: '',
    email: email.trim(),
    educationStage: 'Undergraduate',
    classOrCourse: '',
    specialization: '',
    yearOfStudy: '',
    fieldOfStudy: '',
    institution: '',
    graduationYear: '',
    academicScoreType: 'none',
    academicScoreValue: null,
    skills: [],
    experienceAndProjects: [],
    interests: [],
    goals: [],
    preferredCategories: [],
    location: '',
    preferences: {
      mode: 'Any',
      fundingFocus: 'Any',
      availability: '',
    },
    onboarded: false,
  };
}

export function applyCompletedReadinessSteps(
  base: ReadinessPathway[],
  completedIds: string[] | null,
): ReadinessPathway[] {
  const set = new Set(completedIds ?? []);
  return base.map((pathway) => ({
    ...pathway,
    steps: pathway.steps.map((step) => ({
      ...step,
      completed: set.has(step.id),
    })),
  }));
}

export interface WorkspaceSnapshot {
  activeProfileId: string | null;
  profiles: StudentProfileSummary[];
  profile: StudentProfile;
  savedIds: string[];
  applications: ApplicationRecord[];
  completedReadinessStepIds: string[];
  readinessPathways: ReadinessPathway[];
  personalLearning: PersonalLearningData;
  opportunities: Opportunity[];
  backendMode: 'sqlite-api' | 'browser-local' | 'supabase-pending' | 'supabase';
  catalogueSource: 'supabase' | 'sqlite-api' | 'local-fallback';
  catalogueError: string | null;
  workspaceError: string | null;
}

export function createNeutralWorkspaceSnapshot(
  userEmail = '',
  backendMode: WorkspaceSnapshot['backendMode'] = 'browser-local',
): WorkspaceSnapshot {
  return {
    activeProfileId: null,
    profiles: [],
    profile: createCleanStudentProfile(userEmail),
    savedIds: [],
    applications: [],
    completedReadinessStepIds: [],
    readinessPathways: applyCompletedReadinessSteps(INITIAL_READINESS_PATHWAYS, []),
    personalLearning: { skillLevels: {}, goals: [] },
    opportunities: [],
    backendMode,
    catalogueSource: 'local-fallback',
    catalogueError: null,
    workspaceError: null,
  };
}

export function shouldPersistToDemoStorage(authMode: AuthMode): boolean {
  return authMode === 'demo';
}

export function describePersistenceMode(
  authMode: AuthMode,
  backendMode: WorkspaceSnapshot['backendMode'],
): string {
  if (authMode === 'authenticated') {
    return 'Synced to your authenticated Supabase account and active student profile.';
  }
  if (authMode === 'guest') {
    return 'Guest browsing mode — no personal account data is stored.';
  }
  return backendMode === 'sqlite-api'
    ? 'Demo mode — synced to local SQLite dev database + browser localStorage across reloads.'
    : 'Demo mode — saved in validated browser localStorage across reloads.';
}

export interface WorkspaceHydrationDeps {
  loadDemoWorkspace?: typeof loadInitialWorkspaceState;
  loadPublicOpportunities?: typeof fetchLiveOpportunities;
  loadSupabaseCatalogue?: (
    client: SupabaseClient | null,
  ) => Promise<CatalogueLoadResult>;
  loadSupabaseWorkspace?: (
    client: SupabaseClient,
    accountId: string,
    options?: { profileId?: string; userEmail?: string },
  ) => Promise<SupabaseResult<LoadedSupabaseWorkspace>>;
}

export async function resolvePublicCatalogueForMode(
  authMode: AuthMode,
  supabaseClient: SupabaseClient | null,
  deps?: WorkspaceHydrationDeps,
): Promise<{
  opportunities: Opportunity[];
  catalogueSource: WorkspaceSnapshot['catalogueSource'];
  catalogueError: string | null;
}> {
  if (authMode === 'demo') {
    const loadPublic = deps?.loadPublicOpportunities ?? fetchLiveOpportunities;
    const live = await loadPublic();
    return {
      opportunities:
        live && live.length > 0 ? live : OPPORTUNITIES_CATALOGUE,
      catalogueSource: live && live.length > 0 ? 'sqlite-api' : 'local-fallback',
      catalogueError: null,
    };
  }

  const loadSupabase =
    deps?.loadSupabaseCatalogue ?? fetchSupabaseOpportunities;
  const result = await loadSupabase(supabaseClient);

  if (result.status === 'success') {
    return {
      opportunities: result.opportunities,
      catalogueSource: 'supabase',
      catalogueError: null,
    };
  }

  if (result.status === 'empty') {
    return {
      opportunities: [],
      catalogueSource: 'supabase',
      catalogueError: null,
    };
  }

  // 'error' or 'unconfigured': explicit fallback excluding demo-only records
  const loadPublic = deps?.loadPublicOpportunities ?? fetchLiveOpportunities;
  const fallbackLive = await loadPublic();
  const nonDemoFallback = (
    fallbackLive && fallbackLive.length > 0
      ? fallbackLive
      : OPPORTUNITIES_CATALOGUE
  ).filter((opp) => !opp.isDemo);

  return {
    opportunities: nonDemoFallback,
    catalogueSource: 'local-fallback',
    catalogueError:
      result.status === 'error'
        ? (result.errorMessage ?? 'Unable to load opportunities from Supabase.')
        : null,
  };
}

/**
 * Loads the initial workspace state strictly according to authMode:
 * - 'authenticated': clean neutral workspace + Supabase public catalogue
 * - 'guest': clean neutral guest state + Supabase public catalogue
 * - 'demo': loads existing SQLite/localStorage demo workspace with DEMO_PROFILE defaults
 */
export async function hydrateWorkspaceForMode(
  authMode: AuthMode,
  options?: {
    userId?: string;
    userEmail?: string;
    supabaseClient?: SupabaseClient | null;
    deps?: WorkspaceHydrationDeps;
  },
): Promise<WorkspaceSnapshot> {
  const loadDemoWorkspace =
    options?.deps?.loadDemoWorkspace ?? loadInitialWorkspaceState;

  if (authMode === 'guest') {
    const neutral = createNeutralWorkspaceSnapshot('', 'browser-local');
    const catalogue = await resolvePublicCatalogueForMode(
      authMode,
      options?.supabaseClient ?? null,
      options?.deps,
    );
    return {
      ...neutral,
      opportunities: catalogue.opportunities,
      catalogueSource: catalogue.catalogueSource,
      catalogueError: catalogue.catalogueError,
    };
  }

  if (authMode === 'authenticated') {
    const supabaseClient = options?.supabaseClient ?? null;
    const userId = options?.userId ?? '';
    const neutral = createNeutralWorkspaceSnapshot(
      options?.userEmail ?? '',
      supabaseClient && userId ? 'supabase' : 'supabase-pending',
    );
    const cataloguePromise = resolvePublicCatalogueForMode(
      authMode,
      supabaseClient,
      options?.deps,
    );

    if (!supabaseClient || !userId) {
      const catalogue = await cataloguePromise;
      return {
        ...neutral,
        opportunities: catalogue.opportunities,
        catalogueSource: catalogue.catalogueSource,
        catalogueError: catalogue.catalogueError,
      };
    }

    const loadWorkspace =
      options?.deps?.loadSupabaseWorkspace ?? loadSupabaseWorkspace;

    const [catalogue, workspaceRes] = await Promise.all([
      cataloguePromise,
      loadWorkspace(supabaseClient, userId, { userEmail: options?.userEmail }),
    ]);

    if (!workspaceRes.ok || !workspaceRes.data) {
      return {
        ...neutral,
        backendMode: 'supabase',
        opportunities: catalogue.opportunities,
        catalogueSource: catalogue.catalogueSource,
        catalogueError: catalogue.catalogueError,
        workspaceError:
          workspaceRes.errorMessage ||
          'Unable to load your authenticated student profile.',
      };
    }

    const loaded = workspaceRes.data;
    return {
      activeProfileId: loaded.profileId,
      profiles: loaded.profiles,
      profile: loaded.profile,
      savedIds: loaded.savedIds,
      applications: loaded.applications,
      completedReadinessStepIds: loaded.completedReadinessStepIds,
      readinessPathways: applyCompletedReadinessSteps(
        INITIAL_READINESS_PATHWAYS,
        loaded.completedReadinessStepIds,
      ),
      personalLearning: loaded.personalLearning,
      opportunities: catalogue.opportunities,
      backendMode: 'supabase',
      catalogueSource: catalogue.catalogueSource,
      catalogueError: catalogue.catalogueError,
      workspaceError: null,
    };
  }

  // authMode === 'demo'
  const loaded = await loadDemoWorkspace();
  const completedIds =
    loaded.completedReadinessStepIds ?? INITIAL_DEMO_COMPLETED_READINESS_IDS;

  return {
    activeProfileId: null,
    profiles: [],
    profile: loaded.profile ?? DEMO_PROFILE,
    savedIds: loaded.savedIds ?? INITIAL_DEMO_SAVED_IDS,
    applications: loaded.applications ?? INITIAL_DEMO_APPLICATIONS,
    completedReadinessStepIds: completedIds,
    readinessPathways: applyCompletedReadinessSteps(
      INITIAL_READINESS_PATHWAYS,
      completedIds,
    ),
    personalLearning: loadPersonalLearningData(),
    opportunities:
      loaded.opportunities && loaded.opportunities.length > 0
        ? loaded.opportunities
        : OPPORTUNITIES_CATALOGUE,
    backendMode: loaded.backendMode,
    catalogueSource:
      loaded.backendMode === 'sqlite-api' ? 'sqlite-api' : 'local-fallback',
    catalogueError: null,
    workspaceError: null,
  };
}

export function loadPersonalLearningForMode(
  authMode: AuthMode,
): PersonalLearningData {
  if (authMode !== 'demo') {
    return {
      skillLevels: {},
      goals: [],
    };
  }
  return loadPersonalLearningData();
}

export function persistPersonalLearningForMode(
  authMode: AuthMode,
  data: PersonalLearningData,
): void {
  if (authMode !== 'demo') return;
  savePersonalLearningData(data);
}

export { EMPTY_PERSONAL_LEARNING_DATA };
