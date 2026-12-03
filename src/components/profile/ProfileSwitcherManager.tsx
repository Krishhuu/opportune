import { useState } from 'react';
import { CheckCircle2, Loader2, Plus, Trash2, Users } from 'lucide-react';
import { useAuth } from '../../app/AuthContext';
import { useOpportune } from '../../app/OpportuneContext';
import type { EducationStage } from '../../types/student';

const STAGES: EducationStage[] = [
  'Class 9–10',
  'Class 11–12',
  'Undergraduate',
  'Postgraduate',
  'Fresh Graduate',
];

const MAX_PROFILES = 5;

export function ProfileSwitcherManager() {
  const { authMode, loading: authLoading } = useAuth();
  const {
    profiles,
    activeProfileId,
    isSwitchingProfile,
    isHydrated,
    switchProfile,
    createProfile,
    deleteProfile,
  } = useOpportune();

  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newStage, setNewStage] = useState<EducationStage>('Undergraduate');
  const [formError, setFormError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  if (authMode !== 'authenticated' || authLoading || !isHydrated) {
    return null;
  }

  const atLimit = profiles.length >= MAX_PROFILES;

  const handleCreate = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleaned = newName.trim().slice(0, 80);
    if (!cleaned) {
      setFormError('Enter a profile name (e.g., Research Track or B.Tech Profile).');
      return;
    }
    if (atLimit) {
      setFormError(`Maximum of ${MAX_PROFILES} student profiles per account reached.`);
      return;
    }

    setFormError('');
    const res = await createProfile(cleaned, newStage);
    if (!res.ok) {
      setFormError(res.errorMessage || 'Unable to create student profile.');
      return;
    }
    setNewName('');
    setNewStage('Undergraduate');
    setCreateOpen(false);
  };

  const handleConfirmDelete = async (profileId: string) => {
    const res = await deleteProfile(profileId);
    if (res.ok) {
      setConfirmDeleteId(null);
    }
  };

  return (
    <section
      aria-labelledby="profile-switcher-heading"
      className="rounded-2xl border border-op-border bg-op-surface p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Users className="h-4 w-4 text-op-primary" aria-hidden="true" />
            <h3
              id="profile-switcher-heading"
              className="text-base font-bold text-op-text"
            >
              Student Profiles
            </h3>
            <span className="rounded-full border border-op-border bg-op-elevated px-2.5 py-0.5 text-xs font-semibold text-op-muted">
              {profiles.length} / {MAX_PROFILES} profiles used
            </span>
          </div>
          <p className="mt-1 text-xs text-op-muted">
            Each profile maintains independent academic details, skills, saved opportunities, applications, readiness, and learning goals.
          </p>
        </div>

        {!createOpen ? (
          <button
            type="button"
            disabled={atLimit || isSwitchingProfile}
            onClick={() => {
              setFormError('');
              setCreateOpen(true);
            }}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-op-primary px-3.5 text-sm font-semibold text-op-primary-fg disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>New Profile</span>
          </button>
        ) : null}
      </div>

      {atLimit ? (
        <p className="mt-3 rounded-xl border border-op-warning/35 bg-op-warning/10 px-3.5 py-2 text-xs text-op-warning">
          You have reached the maximum of {MAX_PROFILES} student profiles for this account. Delete an inactive profile to create a new one.
        </p>
      ) : null}

      {createOpen ? (
        <form
          onSubmit={handleCreate}
          className="mt-4 grid gap-3 rounded-xl border border-op-border bg-op-elevated/50 p-4 sm:grid-cols-[1fr_200px_auto] sm:items-end"
        >
          <div>
            <label
              htmlFor="new-profile-name"
              className="block text-xs font-medium text-op-muted"
            >
              Profile Name
            </label>
            <input
              id="new-profile-name"
              autoFocus
              maxLength={80}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g., Research Profile"
              className="mt-1.5 h-10 w-full rounded-xl border border-op-border bg-op-bg px-3 text-sm text-op-text focus:border-op-primary focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="new-profile-stage"
              className="block text-xs font-medium text-op-muted"
            >
              Education Stage
            </label>
            <select
              id="new-profile-stage"
              value={newStage}
              onChange={(e) => setNewStage(e.target.value as EducationStage)}
              className="mt-1.5 h-10 w-full rounded-xl border border-op-border bg-op-bg px-3 text-sm text-op-text focus:border-op-primary focus:outline-none"
            >
              {STAGES.map((stage) => (
                <option key={stage} value={stage}>
                  {stage}
                </option>
              ))}
            </select>
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={isSwitchingProfile}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-op-primary px-4 text-sm font-semibold text-op-primary-fg disabled:opacity-50"
            >
              {isSwitchingProfile ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : null}
              <span>Create</span>
            </button>
            <button
              type="button"
              disabled={isSwitchingProfile}
              onClick={() => {
                setCreateOpen(false);
                setFormError('');
              }}
              className="inline-flex h-10 items-center rounded-xl border border-op-border px-3 text-sm text-op-text"
            >
              Cancel
            </button>
          </div>
          {formError ? (
            <p role="alert" className="text-xs text-op-danger sm:col-span-3">
              {formError}
            </p>
          ) : null}
        </form>
      ) : null}

      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {profiles.map((item) => {
          const isActive = item.id === activeProfileId;
          const canDelete = !isActive && !item.isDefault && profiles.length > 1;
          const isConfirmingDelete = confirmDeleteId === item.id;

          return (
            <li
              key={item.id}
              className={`flex flex-col justify-between gap-3 rounded-xl border p-4 ${
                isActive
                  ? 'border-op-primary/50 bg-op-primary/8'
                  : 'border-op-border bg-op-elevated/40'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-op-text">
                    {item.displayName || 'Untitled Profile'}
                  </p>
                  <p className="mt-0.5 text-xs text-op-muted">
                    {item.educationStage}
                  </p>
                </div>
                {isActive ? (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-op-primary/15 px-2.5 py-0.5 text-[11px] font-semibold text-op-primary">
                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    Active
                  </span>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!isActive ? (
                  <button
                    type="button"
                    disabled={isSwitchingProfile}
                    onClick={() => {
                      setConfirmDeleteId(null);
                      void switchProfile(item.id);
                    }}
                    className="inline-flex h-8 items-center rounded-lg border border-op-border bg-op-surface px-3 text-xs font-semibold text-op-text hover:border-op-primary/50 disabled:opacity-50"
                  >
                    {isSwitchingProfile ? 'Switching...' : 'Switch'}
                  </button>
                ) : null}

                {canDelete ? (
                  isConfirmingDelete ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isSwitchingProfile}
                        onClick={() => void handleConfirmDelete(item.id)}
                        className="inline-flex h-8 items-center rounded-lg bg-op-danger px-2.5 text-xs font-semibold text-white"
                      >
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="inline-flex h-8 items-center rounded-lg border border-op-border px-2.5 text-xs text-op-muted"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={isSwitchingProfile}
                      onClick={() => setConfirmDeleteId(item.id)}
                      aria-label={`Delete profile ${item.displayName || 'Untitled Profile'}`}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-op-border px-2.5 text-xs font-medium text-op-muted hover:border-op-danger/50 hover:text-op-danger disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Delete</span>
                    </button>
                  )
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
