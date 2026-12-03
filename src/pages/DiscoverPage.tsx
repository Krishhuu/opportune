import { useMemo, useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BadgeCheck, Sparkles } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import {
  OpportunityFilters,
  ALL_CATEGORIES,
  type FilterState,
} from '../components/forms/OpportunityFilters';
import { OpportunityCard } from '../components/cards/OpportunityCard';
import { EmptyState } from '../components/feedback/EmptyState';
import { LoadingState } from '../components/feedback/LoadingState';
import { useAuth } from '../app/AuthContext';
import { useOpportune } from '../app/OpportuneContext';
import { evaluateOpportunityForProfile } from '../lib/matching/matchingEngine';
import { matchesDiscoverStatusFilter } from '../lib/matching/discoverFilters';
import type { OpportunityCategory } from '../types/opportunity';

const DEFAULT_FILTERS: FilterState = {
  query: '',
  category: 'All',
  stage: 'All',
  locationQuery: '',
  skill: 'All',
  mode: 'All',
  status: 'active',
  sortBy: 'recommended',
};

function parseCategoryParam(raw: string | null): OpportunityCategory | 'All' {
  if (!raw) return 'All';
  return ALL_CATEGORIES.includes(raw as OpportunityCategory | 'All')
    ? (raw as OpportunityCategory | 'All')
    : 'All';
}

export function DiscoverPage() {
  const [searchParams] = useSearchParams();
  const { loading: authLoading } = useAuth();
  const { opportunities, profile, savedIds, toggleSaveOpportunity, isHydrated } =
    useOpportune();
  const [filters, setFilters] = useState<FilterState>(() => ({
    ...DEFAULT_FILTERS,
    query: searchParams.get('q') ?? '',
    category: parseCategoryParam(searchParams.get('category')),
  }));

  useEffect(() => {
    const qParam = searchParams.get('q');
    const catParam = searchParams.get('category');
    if (qParam !== null || catParam !== null) {
      setFilters((prev) => ({
        ...prev,
        query: qParam ?? prev.query,
        category: catParam !== null ? parseCategoryParam(catParam) : prev.category,
      }));
    }
  }, [searchParams]);

  const availableSkills = useMemo(() => {
    const set = new Set<string>();
    opportunities.forEach((opp) =>
      opp.skills.forEach((s) => set.add(s))
    );
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [opportunities]);

  const evaluatedList = useMemo(() => {
    return opportunities.map((opp) => ({
      opportunity: opp,
      evaluation: evaluateOpportunityForProfile(opp, profile),
    }));
  }, [opportunities, profile]);

  const filteredEntries = useMemo(() => {
    const q = filters.query.trim().toLowerCase();
    const locQ = filters.locationQuery.trim().toLowerCase();

    const matched = evaluatedList.filter(({ opportunity: opp, evaluation }) => {
      if (!matchesDiscoverStatusFilter(evaluation, filters.status)) {
        return false;
      }
      if (filters.category !== 'All' && opp.category !== filters.category) {
        return false;
      }
      if (
        filters.stage !== 'All' &&
        !opp.educationStages.includes(filters.stage)
      ) {
        return false;
      }
      if (filters.mode !== 'All' && opp.mode !== filters.mode) {
        return false;
      }
      if (
        filters.skill !== 'All' &&
        !opp.skills.some((s) => s.toLowerCase() === filters.skill.toLowerCase())
      ) {
        return false;
      }
      if (locQ) {
        const locText = `${opp.location ?? ''} ${opp.mode ?? ''}`.toLowerCase();
        if (!locText.includes(locQ)) return false;
      }
      if (q) {
        const haystack = [
          opp.title,
          opp.organization,
          opp.category,
          opp.summary,
          opp.location ?? '',
          ...opp.skills,
          ...opp.educationStages,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    return [...matched].sort((a, b) => {
      if (filters.sortBy === 'title_asc') {
        return a.opportunity.title.localeCompare(b.opportunity.title);
      }
      if (filters.sortBy === 'deadline_asc') {
        const da = a.evaluation.lifecycle.activeWindowEnd ?? a.opportunity.deadline;
        const db = b.evaluation.lifecycle.activeWindowEnd ?? b.opportunity.deadline;
        if (!da && !db) return 0;
        if (!da) return 1;
        if (!db) return -1;
        return da.localeCompare(db);
      }
      // Indicative relevance sort (keeping verified active records ahead of demo records)
      if (a.opportunity.isDemo !== b.opportunity.isDemo) {
        return a.opportunity.isDemo ? 1 : -1;
      }
      if (b.evaluation.indicativeRelevanceScore !== a.evaluation.indicativeRelevanceScore) {
        return (
          b.evaluation.indicativeRelevanceScore -
          a.evaluation.indicativeRelevanceScore
        );
      }
      return a.opportunity.title.localeCompare(b.opportunity.title);
    });
  }, [evaluatedList, filters]);

  if (authLoading || !isHydrated) {
    return (
      <AppShell
        title="Discover Opportunities"
        breadcrumbs={[{ label: 'Overview', to: '/dashboard' }, { label: 'Discover' }]}
      >
        <LoadingState label="Loading opportunities..." />
      </AppShell>
    );
  }

  return (
    <AppShell
      title="Discover Opportunities"
      breadcrumbs={[{ label: 'Overview', to: '/dashboard' }, { label: 'Discover' }]}
    >
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl font-bold text-op-text">
              Discover Opportunities
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm text-op-muted">
              Browse curated official opportunities and inspect live eligibility
              comparisons against your profile—no sign-in required.
            </p>
          </div>

          <div className="inline-flex items-center gap-2 self-start rounded-xl border border-op-success/30 bg-op-success/10 px-3 py-2 text-xs font-medium text-op-success">
            <BadgeCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Official sources checked · Demo records clearly labelled</span>
          </div>
        </div>

        <OpportunityFilters
          filters={filters}
          onChange={setFilters}
          onReset={() => setFilters(DEFAULT_FILTERS)}
          availableSkills={availableSkills}
          resultCount={filteredEntries.length}
          totalCount={opportunities.length}
        />

        {filteredEntries.length === 0 ? (
          <EmptyState
            title="No opportunities match your current filters"
            description="Try clearing a keyword, switching the education level or skill filter, or resetting your active filters."
            action={
              <button
                type="button"
                onClick={() => setFilters(DEFAULT_FILTERS)}
                className="rounded-xl bg-op-primary px-4 py-2 text-sm font-semibold text-op-primary-fg hover:opacity-90"
              >
                Reset All Filters
              </button>
            }
          />
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-op-muted">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-op-secondary" aria-hidden="true" />
                <span>
                  <strong className="text-op-text">Indicative Fit %</strong> reflects
                  goal/skill alignment only — open any listing to inspect deterministic
                  eligibility criteria.
                </span>
              </div>
              {filters.status === 'active' ? (
                <button
                  type="button"
                  onClick={() => setFilters((f) => ({ ...f, status: 'all' }))}
                  className="text-xs font-medium text-op-primary hover:underline"
                >
                  Show expired cycles too
                </button>
              ) : null}
            </div>

            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filteredEntries.map(({ opportunity, evaluation }) => (
                <OpportunityCard
                  key={opportunity.id}
                  opportunity={opportunity}
                  isSaved={savedIds.includes(opportunity.id)}
                  onToggleSave={toggleSaveOpportunity}
                  evaluation={evaluation}
                  showRecommendationNote
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
