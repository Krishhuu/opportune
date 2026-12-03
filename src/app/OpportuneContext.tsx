import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useRef,
} from 'react';
import type { EducationStage, StudentProfile } from '../types/student';
import type {
  ApplicationRecord,
  ApplicationStatus,
  ReadinessPathway,
} from '../types/application';
import type { Opportunity } from '../types/opportunity';
import type { PersonalLearningData, SkillLevel } from '../types/personalLearning';
import { DEMO_PROFILE, INITIAL_DEMO_APPLICATIONS } from '../data/demoProfile';
import { INITIAL_READINESS_PATHWAYS } from '../data/readinessPathways';
import { sanitizeAndValidateProfile } from '../lib/validation/profileValidation';
import { normalizeSkillKey } from '../lib/storage/personalLearning';
import { useAuth } from './AuthContext';
import { useTheme } from './ThemeContext';
import { supabase } from '../lib/supabase';
import {
  persistProfile,
  persistSavedIds,
  persistApplications,
  persistReadinessStepIds,
  clearAllWorkspaceState,
} from '../lib/storage/persistence';
import {
  INITIAL_DEMO_COMPLETED_READINESS_IDS,
  INITIAL_DEMO_SAVED_IDS,
  applyCompletedReadinessSteps,
  createNeutralWorkspaceSnapshot,
  hydrateWorkspaceForMode,
  resolvePublicCatalogueForMode,
  shouldPersistToDemoStorage,
} from '../lib/storage/workspaceIsolation';
import {
  createLearningGoalInSupabase,
  createLearningTaskInSupabase,
  createStudentProfileInSupabase,
  deleteLearningGoalInSupabase,
  deleteLearningTaskInSupabase,
  deleteStudentProfileInSupabase,
  deleteStudentSkill,
  flushPendingNoteEntries,
  loadAccountProfiles,
  loadSupabaseWorkspace,
  renameStudentSkill,
  saveStudentProfile,
  setReadinessStepInSupabase,
  switchDefaultStudentProfileInSupabase,
  toggleLearningTaskInSupabase,
  toggleSavedOpportunityInSupabase,
  upsertApplicationInSupabase,
  upsertStudentSkill,
  type StudentProfileSummary,
  type SupabaseResult,
} from '../lib/storage/supabaseWorkspace';

interface ToastFeedback {
  id: number;
  message: string;
}

interface OpportuneContextValue {
  opportunities: Opportunity[];
  refreshOpportunities: () => Promise<void>;
  activeProfileId: string | null;
  profiles: StudentProfileSummary[];
  isSwitchingProfile: boolean;
  switchProfile: (profileId: string) => Promise<boolean>;
  createProfile: (
    displayName: string,
    educationStage?: EducationStage,
  ) => Promise<SupabaseResult<StudentProfileSummary>>;
  deleteProfile: (profileId: string) => Promise<SupabaseResult<void>>;
  profile: StudentProfile;
  updateProfile: (next: StudentProfile) => void;
  saveAuthenticatedSkill: (
    skillName: string,
    level: SkillLevel,
    previousName?: string,
  ) => Promise<boolean>;
  removeAuthenticatedSkill: (skillName: string) => Promise<boolean>;
  authenticatedPersonalLearning: PersonalLearningData;
  addAuthenticatedLearningGoal: (title: string) => Promise<void>;
  deleteAuthenticatedLearningGoal: (goalId: string) => Promise<void>;
  addAuthenticatedLearningTask: (goalId: string, title: string) => Promise<void>;
  toggleAuthenticatedLearningTask: (goalId: string, taskId: string) => Promise<void>;
  deleteAuthenticatedLearningTask: (goalId: string, taskId: string) => Promise<void>;
  resetDemoState: () => void;
  savedIds: string[];
  toggleSaveOpportunity: (id: string) => void;
  applications: ApplicationRecord[];
  updateApplicationStatus: (opportunityId: string, status: ApplicationStatus) => void;
  toggleChecklistItem: (opportunityId: string, itemId: string) => void;
  addChecklistItem: (opportunityId: string, label: string) => void;
  updateApplicationNotes: (opportunityId: string, notes: string) => void;
  readinessPathways: ReadinessPathway[];
  completedReadinessStepIds: string[];
  toggleReadinessStep: (pathwayId: string, stepId: string) => void;
  backendMode: 'sqlite-api' | 'browser-local' | 'supabase-pending' | 'supabase';
  catalogueSource: 'supabase' | 'sqlite-api' | 'local-fallback';
  catalogueError: string | null;
  workspaceError: string | null;
  isHydrated: boolean;
  toast: ToastFeedback | null;
  dismissToast: () => void;
  showToast: (message: string) => void;
}

const OpportuneContext = createContext<OpportuneContextValue | null>(null);

export function OpportuneProvider({ children }: { children: React.ReactNode }) {
  const { authMode, loading: authLoading, user, registerBeforeSignOut } = useAuth();
  const { setAccountScope } = useTheme();

  useEffect(() => {
    setAccountScope(authMode === 'authenticated' ? (user?.id ?? null) : null);
  }, [authMode, setAccountScope, user?.id]);
  const [initialNeutral] = useState(() => createNeutralWorkspaceSnapshot());
  const hydrationSeqRef = useRef(0);
  const pendingNotesRef = useRef<
    Map<
      string,
      {
        timer: ReturnType<typeof setTimeout>;
        accountId: string;
        profileId: string;
        record: ApplicationRecord;
      }
    >
  >(new Map());
  const isSwitchingProfileRef = useRef(false);

  const [activeProfileId, setActiveProfileId] = useState<string | null>(
    initialNeutral.activeProfileId,
  );
  const [profiles, setProfiles] = useState<StudentProfileSummary[]>(
    initialNeutral.profiles,
  );
  const [isSwitchingProfile, setIsSwitchingProfile] = useState(false);
  const [opportunities, setOpportunities] = useState<Opportunity[]>(
    initialNeutral.opportunities,
  );
  const [profile, setProfile] = useState<StudentProfile>(initialNeutral.profile);
  const [savedIds, setSavedIds] = useState<string[]>(initialNeutral.savedIds);
  const [applications, setApplications] = useState<ApplicationRecord[]>(
    initialNeutral.applications,
  );
  const [readinessPathways, setReadinessPathways] = useState<ReadinessPathway[]>(
    initialNeutral.readinessPathways,
  );
  const [completedReadinessStepIds, setCompletedReadinessStepIds] = useState<
    string[]
  >(initialNeutral.completedReadinessStepIds);
  const [authenticatedPersonalLearning, setAuthenticatedPersonalLearning] =
    useState<PersonalLearningData>(initialNeutral.personalLearning);

  const savedIdsRef = useRef(savedIds);
  savedIdsRef.current = savedIds;
  const applicationsRef = useRef(applications);
  applicationsRef.current = applications;
  const completedReadinessRef = useRef(completedReadinessStepIds);
  completedReadinessRef.current = completedReadinessStepIds;
  const [backendMode, setBackendMode] = useState<
    'sqlite-api' | 'browser-local' | 'supabase-pending' | 'supabase'
  >(initialNeutral.backendMode);
  const [catalogueSource, setCatalogueSource] = useState<
    'supabase' | 'sqlite-api' | 'local-fallback'
  >(initialNeutral.catalogueSource);
  const [catalogueError, setCatalogueError] = useState<string | null>(null);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [isHydrated, setIsHydrated] = useState(false);
  const [toast, setToast] = useState<ToastFeedback | null>(null);

  useEffect(() => {
    let cancelled = false;
    const seq = ++hydrationSeqRef.current;

    for (const entry of pendingNotesRef.current.values()) {
      clearTimeout(entry.timer);
    }
    pendingNotesRef.current.clear();

    if (authLoading) {
      const neutral = createNeutralWorkspaceSnapshot();
      savedIdsRef.current = neutral.savedIds;
      applicationsRef.current = neutral.applications;
      completedReadinessRef.current = neutral.completedReadinessStepIds;
      setActiveProfileId(neutral.activeProfileId);
      setProfiles(neutral.profiles);
      setOpportunities(neutral.opportunities);
      setProfile(neutral.profile);
      setSavedIds(neutral.savedIds);
      setApplications(neutral.applications);
      setCompletedReadinessStepIds(neutral.completedReadinessStepIds);
      setReadinessPathways(neutral.readinessPathways);
      setAuthenticatedPersonalLearning(neutral.personalLearning);
      setBackendMode(neutral.backendMode);
      setCatalogueSource(neutral.catalogueSource);
      setCatalogueError(neutral.catalogueError);
      setWorkspaceError(neutral.workspaceError);
      setIsHydrated(false);
      return () => {
        cancelled = true;
      };
    }

    // Clear previous session/mode workspace immediately before hydrating next mode
    setIsHydrated(false);
    setWorkspaceError(null);
    if (authMode !== 'demo') {
      const neutral = createNeutralWorkspaceSnapshot(
        authMode === 'authenticated' ? (user?.email ?? '') : '',
        authMode === 'authenticated' ? 'supabase-pending' : 'browser-local',
      );
      savedIdsRef.current = neutral.savedIds;
      applicationsRef.current = neutral.applications;
      completedReadinessRef.current = neutral.completedReadinessStepIds;
      setActiveProfileId(neutral.activeProfileId);
      setProfiles(neutral.profiles);
      setOpportunities(neutral.opportunities);
      setProfile(neutral.profile);
      setSavedIds(neutral.savedIds);
      setApplications(neutral.applications);
      setCompletedReadinessStepIds(neutral.completedReadinessStepIds);
      setReadinessPathways(neutral.readinessPathways);
      setAuthenticatedPersonalLearning(neutral.personalLearning);
      setBackendMode(neutral.backendMode);
      setCatalogueSource(neutral.catalogueSource);
      setCatalogueError(neutral.catalogueError);
    }

    void hydrateWorkspaceForMode(authMode, {
      userId: user?.id,
      userEmail: user?.email ?? '',
      supabaseClient: supabase,
    }).then((snapshot) => {
      if (cancelled || hydrationSeqRef.current !== seq) return;
      savedIdsRef.current = snapshot.savedIds;
      applicationsRef.current = snapshot.applications;
      completedReadinessRef.current = snapshot.completedReadinessStepIds;
      setActiveProfileId(snapshot.activeProfileId);
      setProfiles(snapshot.profiles);
      setBackendMode(snapshot.backendMode);
      setCatalogueSource(snapshot.catalogueSource);
      setCatalogueError(snapshot.catalogueError);
      setWorkspaceError(snapshot.workspaceError);
      setOpportunities(snapshot.opportunities);
      setProfile(snapshot.profile);
      setSavedIds(snapshot.savedIds);
      setApplications(snapshot.applications);
      setCompletedReadinessStepIds(snapshot.completedReadinessStepIds);
      setReadinessPathways(snapshot.readinessPathways);
      setAuthenticatedPersonalLearning(snapshot.personalLearning);
      setIsHydrated(true);
    });

    return () => {
      cancelled = true;
    };
  }, [authLoading, authMode, user?.id, user?.email]);

  const refreshOpportunities = useCallback(async () => {
    const seq = hydrationSeqRef.current;
    const refreshed = await resolvePublicCatalogueForMode(authMode, supabase);
    if (hydrationSeqRef.current !== seq) return;
    setOpportunities(refreshed.opportunities);
    setCatalogueSource(refreshed.catalogueSource);
    setCatalogueError(refreshed.catalogueError);
  }, [authMode]);

  const showToast = useCallback((message: string) => {
    setToast({ id: Date.now(), message });
  }, []);

  const dismissToast = useCallback(() => {
    setToast(null);
  }, []);

  const updateProfile = useCallback(
    (next: StudentProfile) => {
      const { sanitized } = sanitizeAndValidateProfile(next);

      if (shouldPersistToDemoStorage(authMode)) {
        setProfile(sanitized);
        void persistProfile(sanitized);
        setProfiles((curr) =>
          curr.map((p) =>
            p.id === activeProfileId
              ? {
                  ...p,
                  displayName: sanitized.displayName,
                  educationStage: sanitized.educationStage,
                  onboarded: sanitized.onboarded,
                }
              : p,
          ),
        );
        showToast('Student profile saved.');
        return;
      }

      if (authMode !== 'authenticated') {
        setProfile(sanitized);
        showToast('Profile updated for this session.');
        return;
      }

      if (!supabase || !user?.id || !activeProfileId) {
        showToast('Unable to save: active student profile is not loaded.');
        return;
      }

      const seq = hydrationSeqRef.current;
      const previousProfile = profile;
      const previousLearning = authenticatedPersonalLearning;

      // Keep authenticated skillLevels in sync with profile.skills without losing existing levels
      const nextSkillLevels: Record<string, SkillLevel> = {};
      for (const skill of sanitized.skills) {
        const key = normalizeSkillKey(skill);
        if (key) {
          nextSkillLevels[key] = previousLearning.skillLevels[key] ?? 'Beginner';
        }
      }

      setProfile(sanitized);
      setAuthenticatedPersonalLearning((curr) => ({
        ...curr,
        skillLevels: nextSkillLevels,
      }));
      setWorkspaceError(null);

      void saveStudentProfile(
        supabase,
        user.id,
        activeProfileId,
        sanitized,
        previousLearning.skillLevels,
        previousProfile,
      ).then((res) => {
        if (hydrationSeqRef.current !== seq) return;
        if (!res.ok) {
          setProfile(previousProfile);
          setAuthenticatedPersonalLearning(previousLearning);
          const msg =
            res.errorMessage || 'Failed to save student profile to Supabase.';
          setWorkspaceError(msg);
          showToast(msg);
          return;
        }
        setProfiles((curr) =>
          curr.map((p) =>
            p.id === activeProfileId
              ? {
                  ...p,
                  displayName: sanitized.displayName,
                  educationStage: sanitized.educationStage,
                  onboarded: sanitized.onboarded,
                }
              : p,
          ),
        );
        showToast('Student profile saved.');
      });
    },
    [
      activeProfileId,
      authMode,
      authenticatedPersonalLearning,
      profile,
      showToast,
      user?.id,
    ],
  );

  const saveAuthenticatedSkill = useCallback(
    async (
      skillName: string,
      level: SkillLevel,
      previousName?: string,
    ): Promise<boolean> => {
      const cleaned = skillName.trim().slice(0, 100);
      const newKey = normalizeSkillKey(cleaned);
      if (!cleaned || !newKey) return false;
      if (authMode !== 'authenticated' || !supabase || !user?.id || !activeProfileId) {
        return false;
      }

      const seq = hydrationSeqRef.current;
      const previousProfile = profile;
      const previousLearning = authenticatedPersonalLearning;

      const nextSkills = previousName
        ? previousProfile.skills.map((s) => (s === previousName ? cleaned : s))
        : [...previousProfile.skills, cleaned];

      const nextSkillLevels = { ...previousLearning.skillLevels };
      if (previousName) {
        const oldKey = normalizeSkillKey(previousName);
        if (oldKey && oldKey !== newKey) delete nextSkillLevels[oldKey];
      }
      nextSkillLevels[newKey] = level;

      setProfile({ ...previousProfile, skills: nextSkills });
      setAuthenticatedPersonalLearning({
        ...previousLearning,
        skillLevels: nextSkillLevels,
      });
      setWorkspaceError(null);

      const res = previousName
        ? await renameStudentSkill(
            supabase,
            user.id,
            activeProfileId,
            previousName,
            cleaned,
            level,
          )
        : await upsertStudentSkill(
            supabase,
            user.id,
            activeProfileId,
            cleaned,
            level,
          );

      if (hydrationSeqRef.current !== seq) return false;
      if (!res.ok) {
        setProfile(previousProfile);
        setAuthenticatedPersonalLearning(previousLearning);
        const msg = res.errorMessage || 'Failed to save skill to Supabase.';
        setWorkspaceError(msg);
        showToast(msg);
        return false;
      }

      showToast(previousName ? `Updated ${cleaned}.` : `Added ${cleaned}.`);
      return true;
    },
    [
      activeProfileId,
      authMode,
      authenticatedPersonalLearning,
      profile,
      showToast,
      user?.id,
    ],
  );

  const removeAuthenticatedSkill = useCallback(
    async (skillName: string): Promise<boolean> => {
      if (authMode !== 'authenticated' || !supabase || !user?.id || !activeProfileId) {
        return false;
      }

      const seq = hydrationSeqRef.current;
      const previousProfile = profile;
      const previousLearning = authenticatedPersonalLearning;
      const key = normalizeSkillKey(skillName);

      const nextSkills = previousProfile.skills.filter((s) => s !== skillName);
      const nextSkillLevels = { ...previousLearning.skillLevels };
      if (key) delete nextSkillLevels[key];

      setProfile({ ...previousProfile, skills: nextSkills });
      setAuthenticatedPersonalLearning({
        ...previousLearning,
        skillLevels: nextSkillLevels,
      });
      setWorkspaceError(null);

      const res = await deleteStudentSkill(
        supabase,
        user.id,
        activeProfileId,
        skillName,
      );

      if (hydrationSeqRef.current !== seq) return false;
      if (!res.ok) {
        setProfile(previousProfile);
        setAuthenticatedPersonalLearning(previousLearning);
        const msg = res.errorMessage || 'Failed to remove skill from Supabase.';
        setWorkspaceError(msg);
        showToast(msg);
        return false;
      }

      showToast(`Removed ${skillName} from My Skills.`);
      return true;
    },
    [
      activeProfileId,
      authMode,
      authenticatedPersonalLearning,
      profile,
      showToast,
      user?.id,
    ],
  );

  const toggleSaveOpportunity = useCallback(
    (id: string) => {
      const previousIds = savedIdsRef.current;
      const exists = previousIds.includes(id);
      const next = exists
        ? previousIds.filter((item) => item !== id)
        : Array.from(new Set([...previousIds, id]));

      savedIdsRef.current = next;
      setSavedIds(next);

      if (shouldPersistToDemoStorage(authMode)) {
        void persistSavedIds(next);
        showToast(
          exists
            ? 'Removed from My Opportunities.'
            : 'Saved to My Opportunities.',
        );
        return;
      }

      if (authMode !== 'authenticated') {
        showToast(
          exists
            ? 'Removed from My Opportunities.'
            : 'Saved to My Opportunities.',
        );
        return;
      }

      if (!supabase || !user?.id || !activeProfileId) {
        savedIdsRef.current = previousIds;
        setSavedIds(previousIds);
        showToast('Unable to save: active student profile is not loaded.');
        return;
      }

      const seq = hydrationSeqRef.current;
      setWorkspaceError(null);
      showToast(
        exists
          ? 'Removed from My Opportunities.'
          : 'Saved to My Opportunities.',
      );

      void toggleSavedOpportunityInSupabase(
        supabase,
        user.id,
        activeProfileId,
        id,
        !exists,
      ).then((res) => {
        if (hydrationSeqRef.current !== seq) return;
        if (!res.ok) {
          savedIdsRef.current = previousIds;
          setSavedIds(previousIds);
          const msg =
            res.errorMessage || 'Failed to update saved opportunity in Supabase.';
          setWorkspaceError(msg);
          showToast(msg);
        }
      });
    },
    [activeProfileId, authMode, showToast, user?.id],
  );

  const persistAuthenticatedApplication = useCallback(
    (
      targetRecord: ApplicationRecord,
      previousRecord: ApplicationRecord | undefined,
    ) => {
      if (!supabase || !user?.id || !activeProfileId) {
        showToast('Unable to save application: active student profile is not loaded.');
        return;
      }

      const seq = hydrationSeqRef.current;
      setWorkspaceError(null);

      void upsertApplicationInSupabase(
        supabase,
        user.id,
        activeProfileId,
        targetRecord,
      ).then((res) => {
        if (hydrationSeqRef.current !== seq) return;
        if (!res.ok) {
          setApplications((curr) => {
            const rolledBack = previousRecord
              ? curr.map((r) =>
                  r.opportunityId === targetRecord.opportunityId
                    ? previousRecord
                    : r,
                )
              : curr.filter(
                  (r) => r.opportunityId !== targetRecord.opportunityId,
                );
            applicationsRef.current = rolledBack;
            return rolledBack;
          });
          const msg =
            res.errorMessage || 'Failed to save application changes to Supabase.';
          setWorkspaceError(msg);
          showToast(msg);
        }
      });
    },
    [activeProfileId, showToast, user?.id],
  );

  const updateApplicationStatus = useCallback(
    (opportunityId: string, status: ApplicationStatus) => {
      const today = new Date().toISOString().slice(0, 10);
      const opp = opportunities.find((o) => o.id === opportunityId);
      const previous = applicationsRef.current;
      const existing = previous.find(
        (record) => record.opportunityId === opportunityId,
      );
      const updatedRecord: ApplicationRecord = existing
        ? { ...existing, status, updatedAt: today }
        : {
            opportunityId,
            status,
            checklistItems: [
              {
                id: `chk-${opportunityId}-1`,
                label: `Confirm eligibility & dates on ${opp?.sourceName ?? 'official provider site'}`,
                completed: false,
              },
              {
                id: `chk-${opportunityId}-2`,
                label: 'Prepare required academic records on your device',
                completed: false,
              },
            ],
            personalNotes: '',
            updatedAt: today,
          };

      const next = existing
        ? previous.map((record) =>
            record.opportunityId === opportunityId ? updatedRecord : record,
          )
        : [...previous, updatedRecord];

      applicationsRef.current = next;
      setApplications(next);

      if (shouldPersistToDemoStorage(authMode)) {
        void persistApplications(next);
      } else if (authMode === 'authenticated') {
        persistAuthenticatedApplication(updatedRecord, existing);
      }

      showToast(`Tracker status updated to "${status}".`);
    },
    [authMode, opportunities, persistAuthenticatedApplication, showToast],
  );

  const toggleChecklistItem = useCallback(
    (opportunityId: string, itemId: string) => {
      const previous = applicationsRef.current;
      const existing = previous.find((r) => r.opportunityId === opportunityId);
      if (!existing) return;

      const updatedRecord: ApplicationRecord = {
        ...existing,
        checklistItems: existing.checklistItems.map((item) =>
          item.id === itemId ? { ...item, completed: !item.completed } : item,
        ),
      };
      const next = previous.map((record) =>
        record.opportunityId === opportunityId ? updatedRecord : record,
      );

      applicationsRef.current = next;
      setApplications(next);

      if (shouldPersistToDemoStorage(authMode)) {
        void persistApplications(next);
      } else if (authMode === 'authenticated') {
        persistAuthenticatedApplication(updatedRecord, existing);
      }
    },
    [authMode, persistAuthenticatedApplication],
  );

  const addChecklistItem = useCallback(
    (opportunityId: string, label: string) => {
      const trimmed = label.trim().slice(0, 160);
      if (!trimmed) return;
      const previous = applicationsRef.current;
      const existing = previous.find((r) => r.opportunityId === opportunityId);
      if (!existing) return;

      const updatedRecord: ApplicationRecord = {
        ...existing,
        checklistItems: [
          ...existing.checklistItems,
          {
            id: `chk-${opportunityId}-${Date.now()}`,
            label: trimmed,
            completed: false,
          },
        ],
      };
      const next = previous.map((record) =>
        record.opportunityId === opportunityId ? updatedRecord : record,
      );

      applicationsRef.current = next;
      setApplications(next);

      if (shouldPersistToDemoStorage(authMode)) {
        void persistApplications(next);
      } else if (authMode === 'authenticated') {
        persistAuthenticatedApplication(updatedRecord, existing);
      }
    },
    [authMode, persistAuthenticatedApplication],
  );

  const updateApplicationNotes = useCallback(
    (opportunityId: string, notes: string) => {
      const today = new Date().toISOString().slice(0, 10);
      const previous = applicationsRef.current;
      const existing = previous.find((r) => r.opportunityId === opportunityId);
      if (!existing) return;

      const updatedRecord: ApplicationRecord = {
        ...existing,
        personalNotes: notes.slice(0, 1000),
        updatedAt: today,
      };
      const next = previous.map((record) =>
        record.opportunityId === opportunityId ? updatedRecord : record,
      );

      applicationsRef.current = next;
      setApplications(next);

      if (shouldPersistToDemoStorage(authMode)) {
        void persistApplications(next);
        return;
      }

      if (authMode === 'authenticated' && supabase && user?.id && activeProfileId) {
        const prevEntry = pendingNotesRef.current.get(opportunityId);
        if (prevEntry) clearTimeout(prevEntry.timer);
        const seq = hydrationSeqRef.current;
        const client = supabase;
        const accountId = user.id;
        const profileId = activeProfileId;

        const timer = setTimeout(() => {
          pendingNotesRef.current.delete(opportunityId);
          if (hydrationSeqRef.current !== seq) return;
          const latestRecord = applicationsRef.current.find(
            (r) => r.opportunityId === opportunityId,
          );
          if (!latestRecord) return;
          void upsertApplicationInSupabase(
            client,
            accountId,
            profileId,
            latestRecord,
          ).then((res) => {
            if (hydrationSeqRef.current !== seq) return;
            if (!res.ok) {
              const msg =
                res.errorMessage || 'Failed to save application notes to Supabase.';
              setWorkspaceError(msg);
              showToast(msg);
            }
          });
        }, 400);
        pendingNotesRef.current.set(opportunityId, {
          timer,
          accountId,
          profileId,
          record: updatedRecord,
        });
      }
    },
    [activeProfileId, authMode, showToast, user?.id],
  );

  const toggleReadinessStep = useCallback(
    (pathwayId: string, stepId: string) => {
      const previousIds = completedReadinessRef.current;
      const wasCompleted = previousIds.includes(stepId);
      const nextCompleted = !wasCompleted;
      const nextIds = wasCompleted
        ? previousIds.filter((id) => id !== stepId)
        : [...previousIds, stepId];

      const stepTitle =
        readinessPathways
          .find((p) => p.id === pathwayId)
          ?.steps.find((s) => s.id === stepId)?.title ?? stepId;

      completedReadinessRef.current = nextIds;
      setCompletedReadinessStepIds(nextIds);
      setReadinessPathways(
        applyCompletedReadinessSteps(INITIAL_READINESS_PATHWAYS, nextIds),
      );

      if (shouldPersistToDemoStorage(authMode)) {
        void persistReadinessStepIds(nextIds);
        return;
      }

      if (authMode !== 'authenticated') return;

      if (!supabase || !user?.id || !activeProfileId) {
        completedReadinessRef.current = previousIds;
        setCompletedReadinessStepIds(previousIds);
        setReadinessPathways(
          applyCompletedReadinessSteps(INITIAL_READINESS_PATHWAYS, previousIds),
        );
        showToast('Unable to save readiness step: active student profile is not loaded.');
        return;
      }

      const seq = hydrationSeqRef.current;
      setWorkspaceError(null);
      void setReadinessStepInSupabase(
        supabase,
        user.id,
        activeProfileId,
        stepId,
        stepTitle,
        nextCompleted,
      ).then((res) => {
        if (hydrationSeqRef.current !== seq) return;
        if (!res.ok) {
          completedReadinessRef.current = previousIds;
          setCompletedReadinessStepIds(previousIds);
          setReadinessPathways(
            applyCompletedReadinessSteps(INITIAL_READINESS_PATHWAYS, previousIds),
          );
          const msg =
            res.errorMessage || 'Failed to save readiness progress to Supabase.';
          setWorkspaceError(msg);
          showToast(msg);
        }
      });
    },
    [activeProfileId, authMode, readinessPathways, showToast, user?.id],
  );

  const addAuthenticatedLearningGoal = useCallback(
    async (title: string) => {
      if (authMode !== 'authenticated' || !supabase || !user?.id || !activeProfileId) {
        return;
      }
      const seq = hydrationSeqRef.current;
      setWorkspaceError(null);
      const res = await createLearningGoalInSupabase(
        supabase,
        user.id,
        activeProfileId,
        title,
      );
      if (hydrationSeqRef.current !== seq) return;
      if (!res.ok || !res.data) {
        const msg = res.errorMessage || 'Failed to create learning goal.';
        setWorkspaceError(msg);
        showToast(msg);
        return;
      }
      const createdGoal = res.data;
      setAuthenticatedPersonalLearning((curr) => ({
        ...curr,
        goals: [...curr.goals, createdGoal],
      }));
    },
    [activeProfileId, authMode, showToast, user?.id],
  );

  const deleteAuthenticatedLearningGoal = useCallback(
    async (goalId: string) => {
      if (authMode !== 'authenticated' || !supabase || !user?.id || !activeProfileId) {
        return;
      }
      const seq = hydrationSeqRef.current;
      const previous = authenticatedPersonalLearning;
      setAuthenticatedPersonalLearning((curr) => ({
        ...curr,
        goals: curr.goals.filter((g) => g.id !== goalId),
      }));
      setWorkspaceError(null);

      const res = await deleteLearningGoalInSupabase(
        supabase,
        user.id,
        activeProfileId,
        goalId,
      );
      if (hydrationSeqRef.current !== seq) return;
      if (!res.ok) {
        setAuthenticatedPersonalLearning(previous);
        const msg = res.errorMessage || 'Failed to delete learning goal.';
        setWorkspaceError(msg);
        showToast(msg);
      }
    },
    [activeProfileId, authMode, authenticatedPersonalLearning, showToast, user?.id],
  );

  const addAuthenticatedLearningTask = useCallback(
    async (goalId: string, title: string) => {
      if (authMode !== 'authenticated' || !supabase || !user?.id || !activeProfileId) {
        return;
      }
      const seq = hydrationSeqRef.current;
      setWorkspaceError(null);
      const res = await createLearningTaskInSupabase(
        supabase,
        user.id,
        activeProfileId,
        goalId,
        title,
      );
      if (hydrationSeqRef.current !== seq) return;
      if (!res.ok || !res.data) {
        const msg = res.errorMessage || 'Failed to create learning task.';
        setWorkspaceError(msg);
        showToast(msg);
        return;
      }
      const createdTask = res.data;
      setAuthenticatedPersonalLearning((curr) => ({
        ...curr,
        goals: curr.goals.map((g) =>
          g.id === goalId ? { ...g, tasks: [...g.tasks, createdTask] } : g,
        ),
      }));
    },
    [activeProfileId, authMode, showToast, user?.id],
  );

  const toggleAuthenticatedLearningTask = useCallback(
    async (goalId: string, taskId: string) => {
      if (authMode !== 'authenticated' || !supabase || !user?.id || !activeProfileId) {
        return;
      }
      const seq = hydrationSeqRef.current;
      const previous = authenticatedPersonalLearning;
      const targetTask = previous.goals
        .find((g) => g.id === goalId)
        ?.tasks.find((t) => t.id === taskId);
      if (!targetTask) return;

      const nextCompleted = !targetTask.completed;
      setAuthenticatedPersonalLearning((curr) => ({
        ...curr,
        goals: curr.goals.map((g) =>
          g.id === goalId
            ? {
                ...g,
                tasks: g.tasks.map((t) =>
                  t.id === taskId ? { ...t, completed: nextCompleted } : t,
                ),
              }
            : g,
        ),
      }));
      setWorkspaceError(null);

      const res = await toggleLearningTaskInSupabase(
        supabase,
        user.id,
        activeProfileId,
        taskId,
        nextCompleted,
      );
      if (hydrationSeqRef.current !== seq) return;
      if (!res.ok) {
        setAuthenticatedPersonalLearning(previous);
        const msg = res.errorMessage || 'Failed to update learning task.';
        setWorkspaceError(msg);
        showToast(msg);
      }
    },
    [activeProfileId, authMode, authenticatedPersonalLearning, showToast, user?.id],
  );

  const deleteAuthenticatedLearningTask = useCallback(
    async (goalId: string, taskId: string) => {
      if (authMode !== 'authenticated' || !supabase || !user?.id || !activeProfileId) {
        return;
      }
      const seq = hydrationSeqRef.current;
      const previous = authenticatedPersonalLearning;
      setAuthenticatedPersonalLearning((curr) => ({
        ...curr,
        goals: curr.goals.map((g) =>
          g.id === goalId
            ? { ...g, tasks: g.tasks.filter((t) => t.id !== taskId) }
            : g,
        ),
      }));
      setWorkspaceError(null);

      const res = await deleteLearningTaskInSupabase(
        supabase,
        user.id,
        activeProfileId,
        taskId,
      );
      if (hydrationSeqRef.current !== seq) return;
      if (!res.ok) {
        setAuthenticatedPersonalLearning(previous);
        const msg = res.errorMessage || 'Failed to delete learning task.';
        setWorkspaceError(msg);
        showToast(msg);
      }
    },
    [activeProfileId, authMode, authenticatedPersonalLearning, showToast, user?.id],
  );

  const flushPendingNoteWrites = useCallback(async () => {
    if (!supabase || pendingNotesRef.current.size === 0) return;
    const entries = Array.from(pendingNotesRef.current.values());
    pendingNotesRef.current.clear();

    for (const entry of entries) {
      clearTimeout(entry.timer);
    }

    const res = await flushPendingNoteEntries(supabase, entries);
    if (!res.ok) {
      const msg =
        res.errorMessage || 'Failed to save pending application notes.';
      setWorkspaceError(msg);
      showToast(msg);
    }
  }, [showToast]);

  useEffect(() => {
    return registerBeforeSignOut(flushPendingNoteWrites);
  }, [flushPendingNoteWrites, registerBeforeSignOut]);

  const applyNeutralProfileWorkspace = useCallback(
    (userEmail: string) => {
      const neutral = createNeutralWorkspaceSnapshot(userEmail, 'supabase');
      savedIdsRef.current = neutral.savedIds;
      applicationsRef.current = neutral.applications;
      completedReadinessRef.current = neutral.completedReadinessStepIds;
      setProfile(neutral.profile);
      setSavedIds(neutral.savedIds);
      setApplications(neutral.applications);
      setCompletedReadinessStepIds(neutral.completedReadinessStepIds);
      setReadinessPathways(neutral.readinessPathways);
      setAuthenticatedPersonalLearning(neutral.personalLearning);
    },
    [],
  );

  const switchProfile = useCallback(
    async (targetProfileId: string): Promise<boolean> => {
      if (
        isSwitchingProfileRef.current ||
        authMode !== 'authenticated' ||
        !supabase ||
        !user?.id
      ) {
        return false;
      }
      if (targetProfileId === activeProfileId) {
        return true;
      }

      const previousProfileId = activeProfileId;
      isSwitchingProfileRef.current = true;
      setIsSwitchingProfile(true);
      setWorkspaceError(null);

      try {
        // 1-2. Flush pending debounced note writes for the outgoing profile
        await flushPendingNoteWrites();

        // 3-5. Invalidate outstanding async requests, set hydrated=false, clear state & refs
        const seq = ++hydrationSeqRef.current;
        setIsHydrated(false);
        applyNeutralProfileWorkspace(user.email ?? '');

        // 6. Atomic default profile switch RPC
        const switchRes = await switchDefaultStudentProfileInSupabase(
          supabase,
          targetProfileId,
        );
        if (hydrationSeqRef.current !== seq) return false;

        if (!switchRes.ok) {
          const msg = switchRes.errorMessage || 'Unable to switch student profile.';
          setWorkspaceError(msg);
          showToast(msg);
          // Restore consistent workspace for previous active profile
          if (previousProfileId) {
            const restoreRes = await loadSupabaseWorkspace(supabase, user.id, {
              profileId: previousProfileId,
              userEmail: user.email ?? '',
            });
            if (hydrationSeqRef.current === seq && restoreRes.ok && restoreRes.data) {
              const restored = restoreRes.data;
              savedIdsRef.current = restored.savedIds;
              applicationsRef.current = restored.applications;
              completedReadinessRef.current = restored.completedReadinessStepIds;
              setActiveProfileId(restored.profileId);
              setProfiles(restored.profiles);
              setProfile(restored.profile);
              setSavedIds(restored.savedIds);
              setApplications(restored.applications);
              setCompletedReadinessStepIds(restored.completedReadinessStepIds);
              setReadinessPathways(
                applyCompletedReadinessSteps(
                  INITIAL_READINESS_PATHWAYS,
                  restored.completedReadinessStepIds,
                ),
              );
              setAuthenticatedPersonalLearning(restored.personalLearning);
              setIsHydrated(true);
            }
          }
          return false;
        }

        // 7-8. Reload entire workspace for the new active profile before publishing
        const loadedRes = await loadSupabaseWorkspace(supabase, user.id, {
          profileId: targetProfileId,
          userEmail: user.email ?? '',
        });
        if (hydrationSeqRef.current !== seq) return false;

        if (!loadedRes.ok || !loadedRes.data) {
          const msg =
            loadedRes.errorMessage || 'Failed to load switched student profile.';
          setWorkspaceError(msg);
          showToast(msg);
          setActiveProfileId(targetProfileId);
          setIsHydrated(true);
          return false;
        }

        const loaded = loadedRes.data;
        savedIdsRef.current = loaded.savedIds;
        applicationsRef.current = loaded.applications;
        completedReadinessRef.current = loaded.completedReadinessStepIds;
        setActiveProfileId(loaded.profileId);
        setProfiles(loaded.profiles);
        setProfile(loaded.profile);
        setSavedIds(loaded.savedIds);
        setApplications(loaded.applications);
        setCompletedReadinessStepIds(loaded.completedReadinessStepIds);
        setReadinessPathways(
          applyCompletedReadinessSteps(
            INITIAL_READINESS_PATHWAYS,
            loaded.completedReadinessStepIds,
          ),
        );
        setAuthenticatedPersonalLearning(loaded.personalLearning);
        setIsHydrated(true);
        showToast(
          `Switched to ${loaded.profile.displayName || 'selected student profile'}.`,
        );
        return true;
      } finally {
        isSwitchingProfileRef.current = false;
        setIsSwitchingProfile(false);
      }
    },
    [
      activeProfileId,
      applyNeutralProfileWorkspace,
      authMode,
      flushPendingNoteWrites,
      showToast,
      user?.email,
      user?.id,
    ],
  );

  const createProfile = useCallback(
    async (
      displayName: string,
      educationStage?: EducationStage,
    ): Promise<SupabaseResult<StudentProfileSummary>> => {
      if (
        isSwitchingProfileRef.current ||
        authMode !== 'authenticated' ||
        !supabase ||
        !user?.id
      ) {
        return { ok: false, errorMessage: 'Authentication required.' };
      }

      isSwitchingProfileRef.current = true;
      setIsSwitchingProfile(true);
      setWorkspaceError(null);

      try {
        await flushPendingNoteWrites();
        const seq = ++hydrationSeqRef.current;

        const createRes = await createStudentProfileInSupabase(
          supabase,
          user.id,
          { displayName, educationStage },
        );
        if (hydrationSeqRef.current !== seq) {
          return { ok: false, errorMessage: 'Session changed.' };
        }
        if (!createRes.ok || !createRes.data) {
          const msg =
            createRes.errorMessage || 'Unable to create student profile.';
          setWorkspaceError(msg);
          showToast(msg);
          return createRes;
        }

        const newProfile = createRes.data;
        setIsHydrated(false);
        applyNeutralProfileWorkspace(user.email ?? '');

        const switchRes = await switchDefaultStudentProfileInSupabase(
          supabase,
          newProfile.id,
        );
        if (hydrationSeqRef.current !== seq) {
          return { ok: false, errorMessage: 'Session changed.' };
        }
        if (!switchRes.ok) {
          const profilesRes = await loadAccountProfiles(supabase, user.id);
          if (hydrationSeqRef.current === seq && profilesRes.ok && profilesRes.data) {
            setProfiles(profilesRes.data);
          }
          setIsHydrated(true);
          const msg =
            switchRes.errorMessage ||
            'Profile created, but switching to it failed.';
          setWorkspaceError(msg);
          showToast(msg);
          return { ok: false, errorMessage: msg };
        }

        const loadedRes = await loadSupabaseWorkspace(supabase, user.id, {
          profileId: newProfile.id,
          userEmail: user.email ?? '',
        });
        if (hydrationSeqRef.current !== seq) {
          return { ok: false, errorMessage: 'Session changed.' };
        }

        if (loadedRes.ok && loadedRes.data) {
          const loaded = loadedRes.data;
          savedIdsRef.current = loaded.savedIds;
          applicationsRef.current = loaded.applications;
          completedReadinessRef.current = loaded.completedReadinessStepIds;
          setActiveProfileId(loaded.profileId);
          setProfiles(loaded.profiles);
          setProfile(loaded.profile);
          setSavedIds(loaded.savedIds);
          setApplications(loaded.applications);
          setCompletedReadinessStepIds(loaded.completedReadinessStepIds);
          setReadinessPathways(
            applyCompletedReadinessSteps(
              INITIAL_READINESS_PATHWAYS,
              loaded.completedReadinessStepIds,
            ),
          );
          setAuthenticatedPersonalLearning(loaded.personalLearning);
        }
        setIsHydrated(true);
        showToast(`Created and switched to "${newProfile.displayName}".`);
        return { ok: true, data: newProfile };
      } finally {
        isSwitchingProfileRef.current = false;
        setIsSwitchingProfile(false);
      }
    },
    [
      applyNeutralProfileWorkspace,
      authMode,
      flushPendingNoteWrites,
      showToast,
      user?.email,
      user?.id,
    ],
  );

  const deleteProfile = useCallback(
    async (profileId: string): Promise<SupabaseResult<void>> => {
      if (
        isSwitchingProfileRef.current ||
        authMode !== 'authenticated' ||
        !supabase ||
        !user?.id
      ) {
        return { ok: false, errorMessage: 'Authentication required.' };
      }
      if (profileId === activeProfileId) {
        const msg =
          'Cannot delete the active default profile. Switch to another profile first.';
        showToast(msg);
        return { ok: false, errorMessage: msg };
      }

      const seq = hydrationSeqRef.current;
      setWorkspaceError(null);

      const delRes = await deleteStudentProfileInSupabase(
        supabase,
        user.id,
        profileId,
      );
      if (hydrationSeqRef.current !== seq) {
        return { ok: false, errorMessage: 'Session changed.' };
      }
      if (!delRes.ok) {
        const msg = delRes.errorMessage || 'Unable to delete student profile.';
        setWorkspaceError(msg);
        showToast(msg);
        return delRes;
      }

      const profilesRes = await loadAccountProfiles(supabase, user.id);
      if (hydrationSeqRef.current === seq && profilesRes.ok && profilesRes.data) {
        setProfiles(profilesRes.data);
      }
      showToast('Student profile deleted.');
      return { ok: true };
    },
    [activeProfileId, authMode, showToast, user?.id],
  );

  const resetDemoState = useCallback(() => {
    if (!shouldPersistToDemoStorage(authMode)) {
      return;
    }

    setProfile(DEMO_PROFILE);
    setSavedIds(INITIAL_DEMO_SAVED_IDS);
    setApplications(INITIAL_DEMO_APPLICATIONS);
    setReadinessPathways(INITIAL_READINESS_PATHWAYS);
    setCompletedReadinessStepIds(INITIAL_DEMO_COMPLETED_READINESS_IDS);
    void clearAllWorkspaceState();
    showToast('Workspace reset to initial sample defaults.');
  }, [authMode, showToast]);

  return (
    <OpportuneContext.Provider
      value={{
        opportunities,
        refreshOpportunities,
        activeProfileId,
        profiles,
        isSwitchingProfile,
        switchProfile,
        createProfile,
        deleteProfile,
        profile,
        updateProfile,
        saveAuthenticatedSkill,
        removeAuthenticatedSkill,
        authenticatedPersonalLearning,
        addAuthenticatedLearningGoal,
        deleteAuthenticatedLearningGoal,
        addAuthenticatedLearningTask,
        toggleAuthenticatedLearningTask,
        deleteAuthenticatedLearningTask,
        resetDemoState,
        savedIds,
        toggleSaveOpportunity,
        applications,
        updateApplicationStatus,
        toggleChecklistItem,
        addChecklistItem,
        updateApplicationNotes,
        readinessPathways,
        completedReadinessStepIds,
        toggleReadinessStep,
        backendMode,
        catalogueSource,
        catalogueError,
        workspaceError,
        isHydrated,
        toast,
        dismissToast,
        showToast,
      }}
    >
      {children}
    </OpportuneContext.Provider>
  );
}

export function useOpportune() {
  const ctx = useContext(OpportuneContext);
  if (!ctx) {
    throw new Error('useOpportune must be used inside OpportuneProvider');
  }
  return ctx;
}
