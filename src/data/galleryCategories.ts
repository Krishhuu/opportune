import type { OpportunityCategory } from '../types/opportunity';

export type GalleryVisualKind =
  | 'scholarships'
  | 'internships'
  | 'hackathons'
  | 'competitions'
  | 'research'
  | 'fellowships';

export interface GalleryCategorySlide {
  id: GalleryVisualKind;
  categoryFilter: OpportunityCategory;
  title: string;
  eyebrow: string;
  description: string;
  audience: string;
  sampleTitle: string;
  primaryColor: string;
  secondaryColor: string;
  stageTint: string;
}

export const GALLERY_CATEGORIES: GalleryCategorySlide[] = [
  {
    id: 'scholarships',
    categoryFilter: 'Scholarship',
    title: 'Scholarships',
    eyebrow: 'Financial Support & Merit Aid',
    description:
      'Discover need- and merit-based scholarships for school and college students, with clear eligibility criteria and honest provider confirmation checks.',
    audience: 'Classes 9–12 · Undergraduate · Postgraduate',
    sampleTitle: 'MeritBridge Undergraduate STEM Grant (Demo)',
    primaryColor: '#2563EB',
    secondaryColor: '#F59E0B',
    stageTint: '#0F1B3D',
  },
  {
    id: 'internships',
    categoryFilter: 'Internship',
    title: 'Internships',
    eyebrow: 'Hands-On Industry & Lab Roles',
    description:
      'Explore structured remote and hybrid student roles with transparent skill baselines and practical readiness pathways when you are still building fundamentals.',
    audience: 'Undergraduate · Fresh Graduate',
    sampleTitle: 'Frontend & Accessibility Student Intern (Demo)',
    primaryColor: '#FF6B5B',
    secondaryColor: '#F97316',
    stageTint: '#2B1618',
  },
  {
    id: 'hackathons',
    categoryFilter: 'Hackathon',
    title: 'Hackathons',
    eyebrow: 'Collaborative Build Sprints',
    description:
      'Find beginner-friendly civic, web, and product hackathons across India—complete with team checklists, deadlines, and preparation steps.',
    audience: 'Class 11–12 · Undergraduate · Postgraduate',
    sampleTitle: 'BharatBuild Civic Solutions Hackathon (Demo)',
    primaryColor: '#06B6D4',
    secondaryColor: '#8B5CF6',
    stageTint: '#111C33',
  },
  {
    id: 'competitions',
    categoryFilter: 'Competition',
    title: 'Competitions',
    eyebrow: 'Olympiads & Academic Challenges',
    description:
      'Navigate mathematics, science, and policy contests written in plain language—designed for school learners and college problem-solvers alike.',
    audience: 'Classes 9–12 · Undergraduate',
    sampleTitle: 'National School Science & Logic Olympiad (Demo)',
    primaryColor: '#FACC15',
    secondaryColor: '#EF4444',
    stageTint: '#2A1719',
  },
  {
    id: 'research',
    categoryFilter: 'Research',
    title: 'Research',
    eyebrow: 'Scientific & Policy Inquiry',
    description:
      'Uncover mentored undergraduate and postgraduate research tracks across STEM, data literacy, and public policy without opaque jargon.',
    audience: 'Undergraduate · Postgraduate',
    sampleTitle: 'Sankalp Undergraduate Policy & Data Track (Demo)',
    primaryColor: '#10B981',
    secondaryColor: '#14B8A6',
    stageTint: '#0E2421',
  },
  {
    id: 'fellowships',
    categoryFilter: 'Fellowship',
    title: 'Fellowships',
    eyebrow: 'Cohort & Open-Source Programs',
    description:
      'Explore multi-week fellowships in open technology, leadership, and civic impact—with honest deadline tracking and zero manufactured urgency.',
    audience: 'Undergraduate · Postgraduate · Fresh Graduate',
    sampleTitle: 'OpenCode India Public Digital Fellowship (Demo)',
    primaryColor: '#A78BFA',
    secondaryColor: '#CBD5E1',
    stageTint: '#1C1833',
  },
];
