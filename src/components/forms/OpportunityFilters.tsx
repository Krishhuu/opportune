import { useState } from 'react';
import { Search, SlidersHorizontal, ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';
import type { OpportunityCategory } from '../../types/opportunity';
import type { EducationStage } from '../../types/student';
import { SelectInput } from './SelectInput';
import {
  DISCOVER_STATUS_FILTER_OPTIONS,
  type StatusFilterOption,
} from '../../lib/matching/discoverFilters';

export type SortOption = 'recommended' | 'deadline_asc' | 'title_asc';
export type { StatusFilterOption };

export interface FilterState {
  query: string;
  category: OpportunityCategory | 'All';
  stage: EducationStage | 'All';
  locationQuery: string;
  skill: string;
  mode: 'All' | 'Remote' | 'In-person' | 'Hybrid';
  status: StatusFilterOption;
  sortBy: SortOption;
}

export const ALL_CATEGORIES: Array<OpportunityCategory | 'All'> = [
  'All',
  'Scholarship',
  'Internship',
  'Hackathon',
  'Competition',
  'Fellowship',
  'Research',
  'Learning Program',
  'Mentorship',
];

export const ALL_STAGES: Array<EducationStage | 'All'> = [
  'All',
  'Class 9–10',
  'Class 11–12',
  'Undergraduate',
  'Postgraduate',
  'Fresh Graduate',
];

interface OpportunityFiltersProps {
  filters: FilterState;
  onChange: (next: FilterState) => void;
  onReset: () => void;
  availableSkills: string[];
  resultCount: number;
  totalCount: number;
}

export function OpportunityFilters({
  filters,
  onChange,
  onReset,
  availableSkills,
  resultCount,
  totalCount,
}: OpportunityFiltersProps) {
  const [expanded, setExpanded] = useState(false);

  const hasActiveFilters =
    filters.query.trim() !== '' ||
    filters.category !== 'All' ||
    filters.stage !== 'All' ||
    filters.locationQuery.trim() !== '' ||
    filters.skill !== 'All' ||
    filters.mode !== 'All' ||
    filters.status !== 'active';

  return (
    <section
      aria-label="Search and filter opportunities"
      className="rounded-2xl border border-op-border bg-op-surface p-4 sm:p-5"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-op-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={filters.query}
            onChange={(e) => onChange({ ...filters, query: e.target.value })}
            placeholder="Search by opportunity title, organization, or skill..."
            aria-label="Search opportunities"
            className="h-11 w-full rounded-xl border border-op-border bg-op-bg pl-10 pr-4 text-sm text-op-text placeholder:text-op-muted transition-colors focus:border-op-primary focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div>
            <label htmlFor="stage-filter" className="sr-only">
              Filter by education stage
            </label>
            <SelectInput
              id="stage-filter"
              value={filters.stage}
              onChange={(e) =>
                onChange({
                  ...filters,
                  stage: e.target.value as EducationStage | 'All',
                })
              }
            >
              {ALL_STAGES.map((stage) => (
                <option key={stage} value={stage}>
                  {stage === 'All' ? 'All Education Levels' : stage}
                </option>
              ))}
            </SelectInput>
          </div>

          <div>
            <label htmlFor="sort-filter" className="sr-only">
              Sort opportunities
            </label>
            <SelectInput
              id="sort-filter"
              value={filters.sortBy}
              onChange={(e) =>
                onChange({ ...filters, sortBy: e.target.value as SortOption })
              }
            >
              <option value="recommended">Sort: Indicative Fit</option>
              <option value="deadline_asc">Sort: Closest Deadline</option>
              <option value="title_asc">Sort: Title (A–Z)</option>
            </SelectInput>
          </div>

          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-op-border bg-op-elevated px-3.5 text-sm font-medium text-op-text transition-colors hover:border-op-primary/45"
          >
            <SlidersHorizontal className="h-4 w-4 text-op-primary" aria-hidden="true" />
            <span>More Filters</span>
            {expanded ? (
              <ChevronUp className="h-4 w-4 text-op-muted" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4 text-op-muted" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      <div
        className="mt-4 flex flex-wrap gap-2"
        role="group"
        aria-label="Category filter chips"
      >
        {ALL_CATEGORIES.map((category) => {
          const active = filters.category === category;
          return (
            <button
              key={category}
              type="button"
              onClick={() => onChange({ ...filters, category })}
              aria-pressed={active}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? 'border-op-primary bg-op-primary text-op-primary-fg'
                  : 'border-op-border bg-op-elevated/60 text-op-muted hover:text-op-text'
              }`}
            >
              {category}
            </button>
          );
        })}
      </div>

      {expanded ? (
        <div className="mt-4 grid gap-4 border-t border-op-border pt-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label
              htmlFor="location-filter"
              className="block text-xs font-medium text-op-muted"
            >
              Location
            </label>
            <input
              id="location-filter"
              type="text"
              value={filters.locationQuery}
              onChange={(e) =>
                onChange({ ...filters, locationQuery: e.target.value })
              }
              placeholder="e.g., New Delhi, Pan-India, Remote"
              className="mt-1.5 h-10 w-full rounded-xl border border-op-border bg-op-bg px-3 text-sm text-op-text placeholder:text-op-muted focus:border-op-primary focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="skill-filter"
              className="block text-xs font-medium text-op-muted"
            >
              Required / relevant skill
            </label>
            <SelectInput
              id="skill-filter"
              wrapperClassName="mt-1.5"
              value={filters.skill}
              onChange={(e) => onChange({ ...filters, skill: e.target.value })}
            >
              <option value="All">All skills</option>
              {availableSkills.map((skill) => (
                <option key={skill} value={skill}>
                  {skill}
                </option>
              ))}
            </SelectInput>
          </div>

          <div>
            <label
              htmlFor="mode-filter"
              className="block text-xs font-medium text-op-muted"
            >
              Participation mode
            </label>
            <SelectInput
              id="mode-filter"
              wrapperClassName="mt-1.5"
              value={filters.mode}
              onChange={(e) =>
                onChange({
                  ...filters,
                  mode: e.target.value as FilterState['mode'],
                })
              }
            >
              <option value="All">Any mode</option>
              <option value="Remote">Remote</option>
              <option value="Hybrid">Hybrid</option>
              <option value="In-person">In-person</option>
            </SelectInput>
          </div>

          <div>
            <label
              htmlFor="status-filter"
              className="block text-xs font-medium text-op-muted"
            >
              Listing status
            </label>
            <SelectInput
              id="status-filter"
              wrapperClassName="mt-1.5"
              value={filters.status}
              onChange={(e) =>
                onChange({
                  ...filters,
                  status: e.target.value as StatusFilterOption,
                })
              }
            >
              {DISCOVER_STATUS_FILTER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </SelectInput>
          </div>
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-op-border pt-3 text-xs text-op-muted">
        <span>
          Showing <strong className="text-op-text">{resultCount}</strong> of{' '}
          <strong className="text-op-text">{totalCount}</strong> catalogue records
          {filters.status === 'active' ? ' (expired listings filtered out)' : ''}
        </span>
        {hasActiveFilters ? (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 font-medium text-op-primary hover:underline"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset filters</span>
          </button>
        ) : null}
      </div>
    </section>
  );
}
