import type { DisciplineDomain } from '../../data/studentOptions.ts';

/**
 * Bidirectional academic stream/course synonym groups for safe normalized matching.
 * Each group contains lowercase canonical terms and common abbreviations/aliases.
 */
const STREAM_SYNONYM_GROUPS: string[][] = [
  ['cse', 'cs', 'computer science', 'computer science & engineering', 'computer engineering', 'information technology', 'it', 'bca', 'mca'],
  ['ece', 'electronics', 'electronics & communication', 'electronics and communication'],
  ['eee', 'ee', 'electrical', 'electrical engineering'],
  ['mech', 'mechanical', 'mechanical engineering'],
  ['civil', 'civil engineering'],
  ['b.tech', 'btech', 'b.e', 'be', 'm.tech', 'mtech', 'engineering', 'tech'],
  ['b.sc', 'bsc', 'm.sc', 'msc', 'science', 'pcm', 'pcb', 'pcmb'],
  ['b.com', 'bcom', 'm.com', 'mcom', 'commerce', 'finance & accounting'],
  ['ca', 'chartered accountancy', 'chartered accountant', 'ca / cs / cma'],
  ['bba', 'mba', 'pgdm', 'business administration', 'management'],
  ['mbbs', 'bds', 'md', 'ms', 'medicine', 'medicine & surgery', 'medical', 'clinical'],
  ['b.pharm', 'bpharm', 'mpharm', 'pharmacy', 'pharmacology', 'pharm'],
  ['llb', 'ba llb', 'llm', 'law', 'legal', 'legal studies'],
  ['b.des', 'm.des', 'design', 'ui/ux & product design'],
  ['b.arch', 'm.arch', 'arch', 'architecture'],
  ['b.a', 'ba', 'm.a', 'ma', 'arts', 'humanities'],
];

/**
 * Bidirectional skill alias groups for consistent matching across
 * matchingEngine and readinessEngine.
 */
const SKILL_ALIAS_GROUPS: string[][] = [
  ['js', 'javascript'],
  ['ts', 'typescript'],
  ['py', 'python'],
  ['cpp', 'c++'],
  ['dsa', 'data structures & algorithms', 'data structures'],
  ['ml', 'machine learning'],
  ['ai', 'artificial intelligence'],
  ['postgres', 'postgresql'],
  ['excel', 'excel & spreadsheets', 'spreadsheets'],
  ['gst', 'tally & gst', 'tally'],
  ['ui/ux', 'ui/ux design', 'ux design'],
  ['cad', 'autocad', 'solidworks'],
  ['data literacy', 'data analysis', 'analytics'],
];

export function normalizeSkillToken(skill: string): string {
  return skill.toLocaleLowerCase().replace(/[^a-z0-9+#.]/g, '');
}

/**
 * Expands a raw course/specialization string into normalized searchable text
 * plus any matching academic synonym terms.
 */
export function expandStreamTokens(rawText: string): string[] {
  const lower = rawText.trim().toLocaleLowerCase();
  if (!lower) return [];

  const tokens = new Set<string>([lower]);
  const words = lower.split(/[\s,/()&-]+/).filter(Boolean);
  for (const w of words) tokens.add(w);

  for (const group of STREAM_SYNONYM_GROUPS) {
    const matched = group.some((term) => {
      if (term.length <= 3) {
        return words.includes(term) || lower === term;
      }
      return lower.includes(term);
    });
    if (matched) {
      for (const term of group) tokens.add(term);
    }
  }

  return Array.from(tokens);
}

/**
 * Checks whether a student's expanded stream/course tokens match any target keyword.
 */
export function matchesStreamKeyword(
  expandedProfileTokens: string[],
  rawProfileText: string,
  keyword: string,
): boolean {
  const kw = keyword.trim().toLocaleLowerCase();
  if (!kw) return false;
  if (rawProfileText.includes(kw)) return true;

  return expandedProfileTokens.some((tok) => {
    if (tok === kw) return true;
    if (kw.length > 3 && tok.includes(kw)) return true;
    if (tok.length > 3 && kw.includes(tok)) return true;
    return false;
  });
}

function hasWordBoundaryMatch(haystack: string, needle: string): boolean {
  if (needle.length < 4) return false;
  const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`).test(haystack);
}

/**
 * Checks whether two skill strings refer to the same skill (exact normalized match,
 * word-boundary containment for multi-word skills, or explicit alias equivalence).
 */
export function areSkillsEquivalent(skillA: string, skillB: string): boolean {
  const normA = normalizeSkillToken(skillA);
  const normB = normalizeSkillToken(skillB);
  if (!normA || !normB) return false;
  if (normA === normB) return true;

  const lowerA = skillA.trim().toLocaleLowerCase();
  const lowerB = skillB.trim().toLocaleLowerCase();
  if (hasWordBoundaryMatch(lowerB, lowerA) || hasWordBoundaryMatch(lowerA, lowerB)) {
    return true;
  }

  for (const group of SKILL_ALIAS_GROUPS) {
    const hasA = group.some((alias) => normalizeSkillToken(alias) === normA || lowerA === alias);
    const hasB = group.some((alias) => normalizeSkillToken(alias) === normB || lowerB === alias);
    if (hasA && hasB) return true;
  }

  return false;
}

const DOMAIN_RELEVANCE_KEYWORDS: Record<DisciplineDomain, string[]> = {
  general: [],
  school_science: ['science', 'physics', 'chemistry', 'biology', 'math', 'olympiad', 'research', 'stem'],
  school_commerce: ['commerce', 'finance', 'accounting', 'economics', 'business', 'entrepreneurship'],
  school_arts: ['arts', 'humanities', 'law', 'policy', 'literature', 'journalism', 'social'],
  cs_it: ['computer', 'software', 'ai', 'ml', 'data', 'web', 'coding', 'hackathon', 'technology', 'cyber'],
  engineering_core: ['engineering', 'robotics', 'iot', 'hardware', 'mechanical', 'civil', 'electronics', 'technology'],
  medical_life_sciences: ['medicine', 'medical', 'health', 'clinical', 'biology', 'biotech', 'pharmacy', 'nursing'],
  commerce_management: ['commerce', 'finance', 'accounting', 'business', 'management', 'economics', 'startup', 'entrepreneurship'],
  arts_humanities: ['arts', 'humanities', 'psychology', 'literature', 'journalism', 'media', 'social', 'research'],
  law_policy: ['law', 'legal', 'policy', 'governance', 'public', 'civil', 'government', 'rights'],
  design_media: ['design', 'ui/ux', 'ux', 'graphic', 'architecture', 'media', 'creative', 'animation'],
  diploma_vocational: ['diploma', 'polytechnic', 'technical', 'vocational', 'engineering', 'skill'],
};

export function doesOpportunityAlignWithDomain(
  domain: DisciplineDomain,
  opportunityText: string,
): boolean {
  const keywords = DOMAIN_RELEVANCE_KEYWORDS[domain];
  if (!keywords || keywords.length === 0) return false;
  const lower = opportunityText.toLocaleLowerCase();
  return keywords.some((kw) => lower.includes(kw));
}

/**
 * Checks whether a student's yearOfStudy aligns with explicit year expectations
 * stated in an opportunity's eligibility criteria (used ONLY for relevance hints).
 */
export function matchesYearOfStudyHint(
  yearOfStudy: string,
  expectedTexts: string[],
): boolean {
  const y = yearOfStudy.trim().toLocaleLowerCase();
  if (!y) return false;
  const combined = expectedTexts.join(' ').toLocaleLowerCase();
  if (!combined) return false;

  const yearPatterns: Array<{ profile: RegExp; opp: RegExp }> = [
    { profile: /\b(1st year|first year|postgraduate year 1|class 9|class 11|diploma year 1)\b/, opp: /\b(1st yr|1st year|first year|class 9|class 11)\b/ },
    { profile: /\b(2nd year|second year|postgraduate year 2|class 10|class 12|diploma year 2)\b/, opp: /\b(2nd yr|2nd year|second year|class 10|class 12)\b/ },
    { profile: /\b(3rd year|third year|diploma year 3)\b/, opp: /\b(3rd yr|3rd year|third year|after 2nd yr)\b/ },
    { profile: /\b(4th year|fourth year|5th year|fifth year)\b/, opp: /\b(4th yr|4th year|final year|pre-final)\b/ },
    { profile: /\b(recent graduate|fresher)\b/, opp: /\b(recent graduate|fresher)\b/ },
  ];

  return yearPatterns.some(
    (pat) => pat.profile.test(y) && pat.opp.test(combined),
  );
}
