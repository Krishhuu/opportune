import { Link, useSearchParams } from 'react-router-dom';
import { GraduationCap, Info, ArrowRight, CheckCircle2 } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { ReadinessStepCard } from '../components/cards/ReadinessStepCard';
import { useOpportune } from '../app/OpportuneContext';
import { assessSkillReadiness, buildOpportunityReadinessPathway } from '../lib/readiness/readinessEngine';

export function ReadinessPage() {
  const { readinessPathways, completedReadinessStepIds, opportunities, profile, toggleReadinessStep } = useOpportune();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedOpportunityId = searchParams.get('opportunityId') ?? '';
  const selectedOpportunity = opportunities.find((opportunity) => opportunity.id === selectedOpportunityId);
  const skillReadiness = selectedOpportunity ? assessSkillReadiness(selectedOpportunity, profile) : null;
  const opportunityPathway = selectedOpportunity && skillReadiness
    ? buildOpportunityReadinessPathway(selectedOpportunity, skillReadiness.missingSkills, completedReadinessStepIds)
    : null;
  const pathways = (opportunityPathway ? [opportunityPathway, ...readinessPathways] : readinessPathways)
    .map((pathway) => {
      if (pathway.id !== 'path-foundational-programming') return pathway;
      const listedSkills = profile.skills.slice(0, 8);
      const skillsText = listedSkills.length
        ? `${listedSkills.join(', ')}${profile.skills.length > listedSkills.length ? `, and ${profile.skills.length - listedSkills.length} more` : ''}`
        : 'no skills yet';
      return {
        ...pathway,
        gapNotice: `Your profile currently lists ${skillsText}. Select an opportunity above to see preparation gaps based on its listed skills.`,
      };
    });

  const totalSteps = pathways.reduce(
    (sum, p) => sum + p.steps.length,
    0
  );
  const completedSteps = pathways.reduce(
    (sum, p) => sum + p.steps.filter((s) => s.completed).length,
    0
  );
  const overallPercent =
    totalSteps > 0 ? Math.round((completedSteps / totalSteps) * 100) : 0;

  return (
    <AppShell
      title="Readiness Pathways"
      breadcrumbs={[
        { label: 'Overview', to: '/dashboard' },
        { label: 'Readiness Pathways' },
      ]}
    >
      <div className="space-y-6">
        <div className="flex flex-col gap-4 rounded-2xl border border-op-border bg-op-surface p-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-op-success">
              <GraduationCap className="h-4 w-4" aria-hidden="true" />
              <span>Skill &amp; Portfolio Preparation</span>
            </div>
            <h2 className="mt-2 text-2xl font-bold text-op-text">
              Your Readiness Pathways
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-op-muted">
              Practical, low-cost steps to close common preparation gaps—without
              assuming you already have a portfolio, paid courses, or prior
              internships.
            </p>
          </div>

          <div className="shrink-0 rounded-2xl border border-op-success/30 bg-op-elevated px-5 py-4 sm:min-w-[210px]">
            <div className="flex items-center justify-between text-xs text-op-muted">
              <span>Readiness Progress</span>
              <span className="font-semibold text-op-success">
                {overallPercent}%
              </span>
            </div>
            <p className="mt-1 text-lg font-bold text-op-text">
              {completedSteps} of {totalSteps} steps
            </p>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-op-bg">
              <div
                className="h-full rounded-full bg-op-success transition-all duration-300"
                style={{ width: `${overallPercent}%` }}
              />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-op-secondary/25 bg-op-secondary/10 p-4 text-xs leading-relaxed text-op-text/90">
          <div className="flex items-start gap-2.5">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-op-secondary" aria-hidden="true" />
            <p>
              <strong className="text-op-text">Important distinction:</strong>{' '}
              Preparation advice is separate from official eligibility. Completing a
              readiness pathway builds your skills and confidence, but it does not
              alter eligibility rules or guarantee selection or employment.
            </p>
          </div>
        </div>

        <section className="rounded-2xl border border-op-border bg-op-surface p-5" aria-labelledby="readiness-opportunity-heading">
          <label id="readiness-opportunity-heading" htmlFor="readiness-opportunity" className="block text-sm font-bold text-op-text">
            Prepare for a specific opportunity (optional)
          </label>
          <select
            id="readiness-opportunity"
            value={selectedOpportunityId}
            onChange={(event) => {
              const next = new URLSearchParams(searchParams);
              if (event.target.value) next.set('opportunityId', event.target.value);
              else next.delete('opportunityId');
              setSearchParams(next);
            }}
            className="mt-2 min-h-11 w-full rounded-xl border border-op-border bg-op-bg px-3 text-sm text-op-text focus:border-op-primary focus:outline-none sm:max-w-xl"
          >
            <option value="">Choose from the current opportunity catalogue</option>
            {opportunities.filter((opportunity) => !opportunity.isArchived).map((opportunity) => (
              <option key={opportunity.id} value={opportunity.id}>{opportunity.title} — {opportunity.organization}</option>
            ))}
          </select>
          {selectedOpportunity && skillReadiness ? (
            <div className="mt-4 space-y-3" aria-live="polite" aria-atomic="true">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-semibold text-op-text">Skill readiness for {selectedOpportunity.title}</h3>
                <span className="text-sm font-bold text-op-primary">
                  {skillReadiness.coveragePercentage === null ? 'Coverage unknown' : `${skillReadiness.coveragePercentage}% skill coverage`}
                </span>
              </div>
              <p className="text-xs text-op-muted">Based only on listed opportunity skills and skills in your profile. This is preparation guidance, not an eligibility result.</p>
              <div className="grid gap-3 sm:grid-cols-3">
                <SkillGroup title="Matched skills" items={skillReadiness.matchedSkills} empty="No listed skills matched yet." />
                <SkillGroup title="Missing from profile" items={skillReadiness.missingSkills} empty="No listed skill gaps." />
                <SkillGroup title="Unknown requirements" items={skillReadiness.unknownRequirements} empty="No unknown skill requirements." />
              </div>
              {skillReadiness.coveragePercentage !== null ? (
                <div role="progressbar" aria-label="Skill coverage" aria-valuemin={0} aria-valuemax={100} aria-valuenow={skillReadiness.coveragePercentage} className="h-2 overflow-hidden rounded-full bg-op-bg">
                  <div className="h-full rounded-full bg-op-success" style={{ width: `${skillReadiness.coveragePercentage}%` }} />
                </div>
              ) : null}
            </div>
          ) : null}
        </section>

        <div className="space-y-6">
          {pathways.map((pathway) => {
            const doneCount = pathway.steps.filter((s) => s.completed).length;

            return (
              <section
                key={pathway.id}
                className="rounded-2xl border border-op-border bg-op-surface p-6"
              >
                <div className="flex flex-col gap-3 border-b border-op-border pb-5 lg:flex-row lg:items-start lg:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      {pathway.relatedCategories.map((cat) => (
                        <span
                          key={cat}
                          className="rounded-lg bg-op-primary/14 px-2.5 py-1 text-[11px] font-semibold text-op-primary"
                        >
                          {cat}
                        </span>
                      ))}
                    </div>
                    <h3 className="mt-3 text-lg font-bold text-op-text">
                      {pathway.title}
                    </h3>
                    <p className="mt-1 text-sm text-op-muted">
                      {pathway.summary}
                    </p>
                  </div>

                  <div className="inline-flex items-center gap-2 self-start rounded-xl border border-op-border bg-op-elevated px-3.5 py-2 text-xs font-semibold text-op-text">
                    <CheckCircle2 className="h-4 w-4 text-op-success" aria-hidden="true" />
                    <span>
                      {doneCount} / {pathway.steps.length} completed
                    </span>
                  </div>
                </div>

                <div className="mt-4 rounded-xl border border-op-warning/25 bg-op-warning/10 px-4 py-3 text-xs text-op-warning">
                  <strong>Skill-gap context:</strong> {pathway.gapNotice}
                </div>

                <div className="mt-5 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                  {pathway.steps.map((step, index) => (
                    <ReadinessStepCard
                      key={step.id}
                      step={step}
                      stepNumber={index + 1}
                      onToggle={() => toggleReadinessStep(pathway.id, step.id)}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-op-border bg-op-elevated/60 p-5">
          <div>
            <h3 className="text-sm font-bold text-op-text">
              Ready to see matching demo opportunities?
            </h3>
            <p className="mt-1 text-xs text-op-muted">
              Explore scholarships, internships, and learning programs across
              categories.
            </p>
          </div>
          <Link
            to="/discover"
            className="inline-flex items-center gap-2 rounded-xl bg-op-primary px-4 py-2 text-sm font-semibold text-op-primary-fg hover:opacity-90"
          >
            <span>Browse Discover</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </AppShell>
  );
}

function SkillGroup({ title, items, empty }: { title: string; items: string[]; empty: string }) {
  return (
    <div className="rounded-xl border border-op-border bg-op-elevated/60 p-3">
      <h4 className="text-xs font-semibold text-op-text">{title} <span className="text-op-muted">({items.length})</span></h4>
      {items.length ? (
        <ul className="mt-2 space-y-1 text-xs text-op-muted">{items.map((item) => <li key={item}>{item}</li>)}</ul>
      ) : <p className="mt-2 text-xs text-op-muted">{empty}</p>}
    </div>
  );
}
