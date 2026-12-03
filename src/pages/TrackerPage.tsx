import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Bookmark,
  KanbanSquare,
  RotateCcw,
  ArrowRight,
  Info,
  Bell,
  Plus,
} from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { ApplicationStatusBadge } from '../components/badges/ApplicationStatusBadge';
import { DeadlineBadge } from '../components/badges/DeadlineBadge';
import { VerificationBadge } from '../components/badges/VerificationBadge';
import { ChecklistItem } from '../components/cards/ChecklistItem';
import { EmptyState } from '../components/feedback/EmptyState';
import { OpportunityCard } from '../components/cards/OpportunityCard';
import { SelectInput } from '../components/forms/SelectInput';
import { useAuth } from '../app/AuthContext';
import { useOpportune } from '../app/OpportuneContext';
import { evaluateOpportunityForProfile } from '../lib/matching/matchingEngine';
import { describePersistenceMode } from '../lib/storage/workspaceIsolation';
import { formatDisplayDate } from '../lib/formatters';
import type { ApplicationStatus } from '../types/application';

const ALL_STATUSES: ApplicationStatus[] = [
  'Interested',
  'Preparing',
  'Applied',
  'Selected',
  'Rejected',
];

export function TrackerPage() {
  const { authMode } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') === 'saved' ? 'saved' : 'tracker';

  const {
    opportunities,
    activeProfileId,
    profile,
    savedIds,
    toggleSaveOpportunity,
    applications,
    updateApplicationStatus,
    toggleChecklistItem,
    addChecklistItem,
    updateApplicationNotes,
    resetDemoState,
    backendMode,
  } = useOpportune();

  const [statusFilter, setStatusFilter] = useState<ApplicationStatus | 'All'>('All');
  const [newTaskInputs, setNewTaskInputs] = useState<Record<string, string>>({});

  useEffect(() => {
    setNewTaskInputs({});
  }, [activeProfileId]);

  const savedOpportunities = opportunities.filter((opp) =>
    savedIds.includes(opp.id)
  );

  const trackedEntries = applications
    .map((record) => ({
      record,
      opportunity: opportunities.find((o) => o.id === record.opportunityId),
    }))
    .filter(
      (entry): entry is {
        record: typeof applications[number];
        opportunity: NonNullable<typeof entry.opportunity>;
      } => Boolean(entry.opportunity)
    )
    .filter((entry) =>
      statusFilter === 'All' ? true : entry.record.status === statusFilter
    )
    .sort((a, b) => {
      const da = a.opportunity.deadline;
      const db = b.opportunity.deadline;
      if (!da && !db) return 0;
      if (!da) return 1;
      if (!db) return -1;
      return da.localeCompare(db);
    });

  // In-app deadline reminders for tracked items with known active deadlines
  const trackedReminders = applications
    .map((record) => ({
      record,
      opportunity: opportunities.find((o) => o.id === record.opportunityId),
    }))
    .filter(
      (entry): entry is {
        record: typeof applications[number];
        opportunity: NonNullable<typeof entry.opportunity>;
      } =>
        Boolean(entry.opportunity) &&
        Boolean(entry.opportunity?.deadline) &&
        entry.opportunity?.verificationStatus !== 'expired' &&
        entry.record.status !== 'Rejected' &&
        entry.record.status !== 'Selected'
    )
    .sort((a, b) =>
      (a.opportunity.deadline ?? '').localeCompare(b.opportunity.deadline ?? '')
    );

  const statusCounts = ALL_STATUSES.reduce<Record<ApplicationStatus, number>>(
    (acc, status) => {
      acc[status] = applications.filter((a) => a.status === status).length;
      return acc;
    },
    {
      Interested: 0,
      Preparing: 0,
      Applied: 0,
      Selected: 0,
      Rejected: 0,
    }
  );

  const handleAddChecklist = (e: FormEvent, oppId: string) => {
    e.preventDefault();
    const val = (newTaskInputs[oppId] || '').trim();
    if (!val) return;
    addChecklistItem(oppId, val);
    setNewTaskInputs((prev) => ({ ...prev, [oppId]: '' }));
  };

  return (
    <AppShell
      title={activeTab === 'saved' ? 'My Opportunities' : 'Application Tracker'}
      breadcrumbs={[
        { label: 'Overview', to: '/dashboard' },
        { label: activeTab === 'saved' ? 'My Opportunities' : 'Application Tracker' },
      ]}
    >
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-2xl font-bold text-op-text">
              {activeTab === 'saved'
                ? 'My Saved Opportunities'
                : 'Application Tracker'}
            </h2>
            <p className="mt-1 text-sm text-op-muted">
              Track your real saved opportunities, statuses, checklists, deadline
              reminders, and private notes.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              role="tablist"
              aria-label="Opportunity tracker views"
              className="inline-flex rounded-xl border border-op-border bg-op-surface p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'tracker'}
                onClick={() => setSearchParams({})}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'tracker'
                    ? 'bg-op-primary text-op-primary-fg'
                    : 'text-op-muted hover:text-op-text'
                }`}
              >
                <KanbanSquare className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tracker ({applications.length})</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'saved'}
                onClick={() => setSearchParams({ tab: 'saved' })}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'saved'
                    ? 'bg-op-primary text-op-primary-fg'
                    : 'text-op-muted hover:text-op-text'
                }`}
              >
                <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Saved ({savedOpportunities.length})</span>
              </button>
            </div>

            {authMode === 'demo' ? (
              <button
                type="button"
                onClick={resetDemoState}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-op-border bg-op-surface px-3 text-xs font-medium text-op-muted hover:border-op-warning/45 hover:text-op-text"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset Workspace</span>
              </button>
            ) : null}
          </div>
        </div>

        {/* In-app Deadline Reminders Banner */}
        {trackedReminders.length > 0 ? (
          <section
            aria-label="Deadline reminders"
            className="rounded-2xl border border-op-warning/35 bg-op-warning/10 p-4"
          >
            <div className="flex items-center gap-2 text-xs font-bold text-op-warning">
              <Bell className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Upcoming Tracked Deadline Reminders</span>
            </div>
            <ul className="mt-2.5 grid gap-2 sm:grid-cols-2">
              {trackedReminders.map(({ opportunity, record }) => (
                <li key={opportunity.id}>
                  <Link
                    to={`/opportunity/${opportunity.id}`}
                    className="flex items-center justify-between gap-2 rounded-xl border border-op-border bg-op-surface px-3 py-2 text-xs hover:border-op-primary/45"
                  >
                    <span className="truncate font-semibold text-op-text">
                      {opportunity.title} ({record.status})
                    </span>
                    <span className="shrink-0 font-semibold text-op-warning">
                      {formatDisplayDate(opportunity.deadline)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <div className="rounded-2xl border border-op-secondary/25 bg-op-secondary/10 p-4 text-xs leading-relaxed text-op-muted">
          <div className="flex items-start gap-2.5">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-op-secondary" aria-hidden="true" />
            <p>
              <strong className="text-op-text">Persistence status:</strong>{' '}
              {describePersistenceMode(authMode, backendMode)}
            </p>
          </div>
        </div>

        {activeTab === 'saved' ? (
          savedOpportunities.length === 0 ? (
            <EmptyState
              title="No saved opportunities yet"
              description="Bookmark opportunities from Discover or Dashboard to keep a shortlist here."
              icon={<Bookmark className="h-6 w-6" aria-hidden="true" />}
              action={
                <Link
                  to="/discover"
                  className="inline-flex items-center gap-2 rounded-xl bg-op-primary px-4 py-2 text-sm font-semibold text-op-primary-fg"
                >
                  <span>Browse Discover</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              }
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {savedOpportunities.map((opp) => (
                <OpportunityCard
                  key={opp.id}
                  opportunity={opp}
                  isSaved={true}
                  onToggleSave={toggleSaveOpportunity}
                  evaluation={evaluateOpportunityForProfile(opp, profile)}
                  showRecommendationNote
                />
              ))}
            </div>
          )
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <button
                type="button"
                onClick={() => setStatusFilter('All')}
                aria-pressed={statusFilter === 'All'}
                className={`rounded-2xl border p-3.5 text-left transition-colors ${
                  statusFilter === 'All'
                    ? 'border-op-primary bg-op-primary/14'
                    : 'border-op-border bg-op-surface hover:border-op-primary/35'
                }`}
              >
                <span className="block text-xs text-op-muted">All Tracked</span>
                <span className="mt-1 block text-xl font-bold text-op-text">
                  {applications.length}
                </span>
              </button>

              {ALL_STATUSES.map((status) => {
                const active = statusFilter === status;
                return (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setStatusFilter(status)}
                    aria-pressed={active}
                    className={`rounded-2xl border p-3.5 text-left transition-colors ${
                      active
                        ? 'border-op-primary bg-op-primary/14'
                        : 'border-op-border bg-op-surface hover:border-op-primary/35'
                    }`}
                  >
                    <span className="block text-xs text-op-muted">{status}</span>
                    <span className="mt-1 block text-xl font-bold text-op-text">
                      {statusCounts[status]}
                    </span>
                  </button>
                );
              })}
            </div>

            {trackedEntries.length === 0 ? (
              <EmptyState
                title={`No applications in "${statusFilter}"`}
                description="Update an opportunity status from Discover or Detail pages to start tracking your preparation."
                icon={<KanbanSquare className="h-6 w-6" aria-hidden="true" />}
                action={
                  statusFilter !== 'All' ? (
                    <button
                      type="button"
                      onClick={() => setStatusFilter('All')}
                      className="rounded-xl bg-op-primary px-4 py-2 text-sm font-semibold text-op-primary-fg"
                    >
                      Show All Tracked
                    </button>
                  ) : (
                    <Link
                      to="/discover"
                      className="rounded-xl bg-op-primary px-4 py-2 text-sm font-semibold text-op-primary-fg"
                    >
                      Discover Opportunities
                    </Link>
                  )
                }
              />
            ) : (
              <div className="space-y-4">
                {trackedEntries.map(({ record, opportunity }) => {
                  const doneCount = record.checklistItems.filter(
                    (c) => c.completed
                  ).length;

                  return (
                    <article
                      key={opportunity.id}
                      className="rounded-2xl border border-op-border bg-op-surface p-5 sm:p-6"
                    >
                      <div className="flex flex-col gap-4 border-b border-op-border pb-4 lg:flex-row lg:items-start lg:justify-between">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <ApplicationStatusBadge status={record.status} />
                            <DeadlineBadge
                              deadline={opportunity.deadline}
                              verificationStatus={opportunity.verificationStatus}
                            />
                            <VerificationBadge
                              status={opportunity.verificationStatus}
                              isDemo={opportunity.isDemo}
                              compact
                            />
                          </div>

                          <h3 className="mt-3 text-lg font-bold text-op-text">
                            <Link
                              to={`/opportunity/${opportunity.id}`}
                              className="hover:underline"
                            >
                              {opportunity.title}
                            </Link>
                          </h3>
                          <p className="mt-0.5 text-xs text-op-muted">
                            {opportunity.organization} · {opportunity.category}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                          <label
                            htmlFor={`status-${opportunity.id}`}
                            className="text-xs text-op-muted"
                          >
                            Status:
                          </label>
                          <SelectInput
                            id={`status-${opportunity.id}`}
                            value={record.status}
                            onChange={(e) =>
                              updateApplicationStatus(
                                opportunity.id,
                                e.target.value as ApplicationStatus
                              )
                            }
                            className="!bg-op-elevated !py-2 !text-xs font-medium"
                          >
                            {ALL_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </SelectInput>

                          <Link
                            to={`/opportunity/${opportunity.id}`}
                            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-op-border bg-op-elevated px-3 text-xs font-semibold text-op-primary hover:border-op-primary/45"
                          >
                            <span>View Details</span>
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        </div>
                      </div>

                      <div className="mt-4 grid gap-5 lg:grid-cols-12">
                        <div className="lg:col-span-7">
                          <div className="flex items-center justify-between text-xs font-semibold text-op-text">
                            <span>Preparation Checklist</span>
                            <span className="text-op-muted">
                              {doneCount} / {record.checklistItems.length} done
                            </span>
                          </div>
                          <div className="mt-2.5 space-y-2">
                            {record.checklistItems.map((item) => (
                              <ChecklistItem
                                key={item.id}
                                item={item}
                                onToggle={() =>
                                  toggleChecklistItem(opportunity.id, item.id)
                                }
                              />
                            ))}
                          </div>

                          <form
                            onSubmit={(e) => handleAddChecklist(e, opportunity.id)}
                            className="mt-3 flex gap-2"
                          >
                            <label
                              htmlFor={`add-task-${opportunity.id}`}
                              className="sr-only"
                            >
                              Add checklist item
                            </label>
                            <input
                              id={`add-task-${opportunity.id}`}
                              type="text"
                              maxLength={160}
                              value={newTaskInputs[opportunity.id] ?? ''}
                              onChange={(e) =>
                                setNewTaskInputs((prev) => ({
                                  ...prev,
                                  [opportunity.id]: e.target.value,
                                }))
                              }
                              placeholder="Add a custom checklist task..."
                              className="h-9 flex-1 rounded-xl border border-op-border bg-op-bg px-3 text-xs text-op-text placeholder:text-op-muted focus:border-op-primary focus:outline-none"
                            />
                            <button
                              type="submit"
                              className="inline-flex h-9 items-center gap-1 rounded-xl border border-op-border bg-op-elevated px-3 text-xs font-semibold text-op-text hover:border-op-primary/50"
                            >
                              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Add</span>
                            </button>
                          </form>
                        </div>

                        <div className="lg:col-span-5">
                          <label
                            htmlFor={`notes-${opportunity.id}`}
                            className="block text-xs font-semibold text-op-text"
                          >
                            Personal notes (persisted locally)
                          </label>
                          <textarea
                            id={`notes-${opportunity.id}`}
                            rows={5}
                            maxLength={1000}
                            value={record.personalNotes}
                            onChange={(e) =>
                              updateApplicationNotes(opportunity.id, e.target.value)
                            }
                            placeholder="Add reminders or questions to verify on the official site..."
                            className="mt-2 w-full rounded-xl border border-op-border bg-op-bg p-3 text-xs leading-relaxed text-op-text placeholder:text-op-muted focus:border-op-primary focus:outline-none"
                          />
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
