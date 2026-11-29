import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import type { StudentProfile } from '../types/student';
import type {
  ApplicationRecord,
  ApplicationStatus,
  ReadinessPathway,
} from '../types/application';
import type { Opportunity } from '../types/opportunity';
import { DEMO_PROFILE, INITIAL_DEMO_APPLICATIONS } from '../data/demoProfile';
import { INITIAL_READINESS_PATHWAYS } from '../data/readinessPathways';
import { OPPORTUNITIES_CATALOGUE } from '../data/opportunities';
import { sanitizeAndValidateProfile } from '../lib/validation/profileValidation';
import {
  fetchLiveOpportunities,
  loadInitialWorkspaceState,
  persistProfile,
  persistSavedIds,
  persistApplications,
  persistReadinessStepIds,
  clearAllWorkspaceState,
} from '../lib/storage/persistence';

interface ToastFeedback {
  id: number;
  message: string;
}

interface OpportuneContextValue {
  opportunities: Opportunity[];
  refreshOpportunities: () => Promise<void>;
  profile: StudentProfile;
  updateProfile: (next: StudentProfile) => void;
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
  backendMode: 'sqlite-api' | 'browser-local';
  isHydrated: boolean;
  toast: ToastFeedback | null;
  dismissToast: () => void;
  showToast: (message: string) => void;
}

const OpportuneContext = createContext<OpportuneContextValue | null>(null);

const INITIAL_SAVED_IDS = [
  'iasc-insa-nasi-srfp-2027',
  'aicte-national-internship-portal',
  'sih-india-hackathon',
  'nptel-swayam-courses',
];
const INITIAL_COMPLETED_READINESS_IDS = INITIAL_READINESS_PATHWAYS.flatMap((pathway) =>
  pathway.steps.filter((step) => step.completed).map((step) => step.id)
);

function applyCompletedSteps(
  base: ReadinessPathway[],
  completedIds: string[] | null
): ReadinessPathway[] {
  if (!completedIds) return base;
  const set = new Set(completedIds);
  return base.map((pathway) => ({
    ...pathway,
    steps: pathway.steps.map((step) => ({
      ...step,
      completed: set.has(step.id),
    })),
  }));
}

export function OpportuneProvider({ children }: { children: React.ReactNode }) {
  const [opportunities, setOpportunities] = useState<Opportunity[]>(
    OPPORTUNITIES_CATALOGUE
  );
  const [profile, setProfile] = useState<StudentProfile>(DEMO_PROFILE);
  const [savedIds, setSavedIds] = useState<string[]>(INITIAL_SAVED_IDS);
  const [applications, setApplications] = useState<ApplicationRecord[]>(
    INITIAL_DEMO_APPLICATIONS
  );
  const [readinessPathways, setReadinessPathways] = useState<ReadinessPathway[]>(
    INITIAL_READINESS_PATHWAYS
  );
  const [completedReadinessStepIds, setCompletedReadinessStepIds] = useState<string[]>(
    INITIAL_COMPLETED_READINESS_IDS
  );
  const [backendMode, setBackendMode] = useState<'sqlite-api' | 'browser-local'>(
    'browser-local'
  );
  const [isHydrated, setIsHydrated] = useState(false);
  const [toast, setToast] = useState<ToastFeedback | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadInitialWorkspaceState().then((loaded) => {
      if (cancelled) return;
      setBackendMode(loaded.backendMode);
      if (loaded.opportunities && loaded.opportunities.length > 0) {
        setOpportunities(loaded.opportunities);
      }
      if (loaded.profile) setProfile(loaded.profile);
      if (loaded.savedIds) setSavedIds(loaded.savedIds);
      if (loaded.applications) setApplications(loaded.applications);
      if (loaded.completedReadinessStepIds) {
        setCompletedReadinessStepIds(loaded.completedReadinessStepIds);
        setReadinessPathways(
          applyCompletedSteps(
            INITIAL_READINESS_PATHWAYS,
            loaded.completedReadinessStepIds
          )
        );
      }
      setIsHydrated(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const refreshOpportunities = useCallback(async () => {
    const live = await fetchLiveOpportunities();
    if (live) {
      setOpportunities(live);
    }
  }, []);

  const showToast = useCallback((message: string) => {
    setToast({ id: Date.now(), message });
  }, []);

  const dismissToast = useCallback(() => {
    setToast(null);
  }, []);

  const updateProfile = useCallback(
    (next: StudentProfile) => {
      const { sanitized } = sanitizeAndValidateProfile(next);
      setProfile(sanitized);
      void persistProfile(sanitized);
      showToast('Student profile saved.');
    },
    [showToast]
  );

  const toggleSaveOpportunity = useCallback(
    (id: string) => {
      setSavedIds((prev) => {
        const exists = prev.includes(id);
        const next = exists ? prev.filter((item) => item !== id) : [...prev, id];
        void persistSavedIds(next);
        showToast(
          exists
            ? 'Removed from My Opportunities.'
            : 'Saved to My Opportunities.'
        );
        return next;
      });
    },
    [showToast]
  );

  const updateApplicationStatus = useCallback(
    (opportunityId: string, status: ApplicationStatus) => {
      const today = new Date().toISOString().slice(0, 10);
      const opp = opportunities.find((o) => o.id === opportunityId);
      setApplications((prev) => {
        const existing = prev.find((record) => record.opportunityId === opportunityId);
        const next = existing
          ? prev.map((record) =>
              record.opportunityId === opportunityId
                ? { ...record, status, updatedAt: today }
                : record
            )
          : [
              ...prev,
              {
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
              },
            ];
        void persistApplications(next);
        return next;
      });
      showToast(`Tracker status updated to "${status}".`);
    },
    [opportunities, showToast]
  );

  const toggleChecklistItem = useCallback((opportunityId: string, itemId: string) => {
    setApplications((prev) => {
      const next = prev.map((record) => {
        if (record.opportunityId !== opportunityId) return record;
        return {
          ...record,
          checklistItems: record.checklistItems.map((item) =>
            item.id === itemId ? { ...item, completed: !item.completed } : item
          ),
        };
      });
      void persistApplications(next);
      return next;
    });
  }, []);

  const addChecklistItem = useCallback((opportunityId: string, label: string) => {
    const trimmed = label.trim().slice(0, 160);
    if (!trimmed) return;
    setApplications((prev) => {
      const next = prev.map((record) => {
        if (record.opportunityId !== opportunityId) return record;
        return {
          ...record,
          checklistItems: [
            ...record.checklistItems,
            {
              id: `chk-${opportunityId}-${Date.now()}`,
              label: trimmed,
              completed: false,
            },
          ],
        };
      });
      void persistApplications(next);
      return next;
    });
  }, []);

  const updateApplicationNotes = useCallback((opportunityId: string, notes: string) => {
    const today = new Date().toISOString().slice(0, 10);
    setApplications((prev) => {
      const next = prev.map((record) =>
        record.opportunityId === opportunityId
          ? { ...record, personalNotes: notes.slice(0, 1000), updatedAt: today }
          : record
      );
      void persistApplications(next);
      return next;
    });
  }, []);

  const toggleReadinessStep = useCallback((pathwayId: string, stepId: string) => {
    setCompletedReadinessStepIds((prev) => {
      const nextIds = prev.includes(stepId)
        ? prev.filter((id) => id !== stepId)
        : [...prev, stepId];
      void persistReadinessStepIds(nextIds);
      return nextIds;
    });
    setReadinessPathways((prev) => {
      const next = prev.map((pathway) => {
        if (pathway.id !== pathwayId) return pathway;
        return {
          ...pathway,
          steps: pathway.steps.map((step) =>
            step.id === stepId ? { ...step, completed: !step.completed } : step
          ),
        };
      });
      return next;
    });
  }, []);

  const resetDemoState = useCallback(() => {
    setProfile(DEMO_PROFILE);
    setSavedIds(INITIAL_SAVED_IDS);
    setApplications(INITIAL_DEMO_APPLICATIONS);
    setReadinessPathways(INITIAL_READINESS_PATHWAYS);
    setCompletedReadinessStepIds(INITIAL_COMPLETED_READINESS_IDS);
    void clearAllWorkspaceState();
    showToast('Workspace reset to initial sample defaults.');
  }, [showToast]);

  return (
    <OpportuneContext.Provider
      value={{
        opportunities,
        refreshOpportunities,
        profile,
        updateProfile,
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
