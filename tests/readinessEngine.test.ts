import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { assessSkillReadiness, buildOpportunityReadinessPathway } from '../src/lib/readiness/readinessEngine.ts';
import { DEMO_PROFILE } from '../src/data/demoProfile.ts';
import { OPPORTUNITIES_CATALOGUE } from '../src/data/opportunities.ts';

describe('Smart readiness engine', () => {
  it('separates matched and missing listed skills and computes transparent coverage', () => {
    const result = assessSkillReadiness(
      { skills: ['Python', 'Git', 'JavaScript'] },
      { skills: ['python', 'HTML & CSS'] }
    );
    assert.deepEqual(result.matchedSkills, ['Python']);
    assert.deepEqual(result.missingSkills, ['Git', 'JavaScript']);
    assert.deepEqual(result.unknownRequirements, []);
    assert.equal(result.coveragePercentage, 33);
    assert.equal(result.knownRequirementCount, 3);
  });

  it('reports unknown when the opportunity has not specified required skills', () => {
    const result = assessSkillReadiness({ skills: [] }, { skills: DEMO_PROFILE.skills });
    assert.deepEqual(result.matchedSkills, []);
    assert.deepEqual(result.missingSkills, []);
    assert.equal(result.coveragePercentage, null);
    assert.match(result.unknownRequirements[0], /not specified/i);
  });

  it('generates skill grounded learn and project actions with persistent IDs', () => {
    const opportunity = OPPORTUNITIES_CATALOGUE[0];
    const first = buildOpportunityReadinessPathway(opportunity, ['Python']);
    assert.ok(first);
    assert.equal(first.steps.length, 2);
    assert.match(first.steps[0].title, /Python/);
    assert.match(first.steps[1].title, /Python/);
    assert.equal(first.steps[0].actionType, 'learn');
    assert.equal(first.steps[1].actionType, 'project');
    assert.deepEqual(
      buildOpportunityReadinessPathway(opportunity, ['Python'], [first.steps[1].id])?.steps.map((step) => step.completed),
      [false, true]
    );
    assert.equal(buildOpportunityReadinessPathway(opportunity, []), null);
    assert.equal(first.id, buildOpportunityReadinessPathway(opportunity, ['Python'])?.id);
  });

  it('matches normalized skill aliases (JS, DSA, ML) while preserving custom skills and distinguishing Java vs JavaScript', () => {
    const result = assessSkillReadiness(
      { skills: ['JavaScript', 'Data Structures & Algorithms', 'Bioinformatics'] },
      { skills: ['JS', 'DSA'] },
    );
    assert.deepEqual(result.matchedSkills, ['JavaScript', 'Data Structures & Algorithms']);
    assert.deepEqual(result.missingSkills, ['Bioinformatics']);
    assert.equal(result.coveragePercentage, 67);

    const javaCheck = assessSkillReadiness(
      { skills: ['JavaScript'] },
      { skills: ['Java'] },
    );
    assert.deepEqual(javaCheck.matchedSkills, []);
    assert.deepEqual(javaCheck.missingSkills, ['JavaScript']);
  });
});
