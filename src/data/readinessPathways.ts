import type { ReadinessPathway } from '../types/application';

export const INITIAL_READINESS_PATHWAYS: ReadinessPathway[] = [
  {
    id: 'path-foundational-programming',
    title: 'Build Foundational Programming & Web Skills',
    summary:
      'Close common technical skill gaps for entry-level internships, hackathons, and open-source fellowships.',
    gapNotice:
      'Your demo profile includes Python and HTML & CSS, while several technical tracks also ask for basic JavaScript and Git.',
    relatedCategories: ['Internship', 'Hackathon', 'Fellowship', 'Learning Program'],
    steps: [
      {
        id: 'rp-1',
        title: 'Practice core JavaScript & DOM basics',
        detail:
          'Work through variables, functions, arrays, and fetch requests using free browser-based exercises.',
        actionType: 'learn',
        estimatedTime: '2–3 evenings',
        completed: true,
      },
      {
        id: 'rp-2',
        title: 'Learn Git add, commit, branch, and pull request flow',
        detail:
          'Practice pushing a small folder to a repository and writing a clear README.',
        actionType: 'practice',
        estimatedTime: '1 weekend',
        completed: false,
      },
      {
        id: 'rp-3',
        title: 'Build one accessible mini-project',
        detail:
          'Create a small utility (e.g., a study timetable or expense tracker) with semantic HTML and keyboard navigation.',
        actionType: 'project',
        estimatedTime: '1 week',
        completed: false,
      },
    ],
  },
  {
    id: 'path-portfolio-resume',
    title: 'Prepare a Clear Student Resume & Project Summary',
    summary:
      'Turn coursework, volunteer work, or small personal projects into concise evidence for scholarships and internships.',
    gapNotice:
      'You do not need prior internships to apply—clear explanations of class projects and problem-solving count.',
    relatedCategories: ['Scholarship', 'Internship', 'Research', 'Mentorship'],
    steps: [
      {
        id: 'rp-4',
        title: 'Draft a one-page student CV without filler',
        detail:
          'List education stage, relevant coursework, 2–3 concrete projects or activities, and skills accurately.',
        actionType: 'document',
        estimatedTime: '2 hours',
        completed: true,
      },
      {
        id: 'rp-5',
        title: 'Write a reusable 250-word personal goal note',
        detail:
          'Explain what you want to learn, why a field interests you, and what problem you hope to work on.',
        actionType: 'document',
        estimatedTime: '90 mins',
        completed: false,
      },
      {
        id: 'rp-6',
        title: 'Document one project with problem, approach, and learning',
        detail:
          'Prepare a 3-bullet summary so you can reference it quickly in application forms.',
        actionType: 'project',
        estimatedTime: '1 evening',
        completed: false,
      },
    ],
  },
  {
    id: 'path-communication-problemsolving',
    title: 'Strengthen Problem-Solving & Written Communication',
    summary:
      'Prepare for hackathons, research tracks, and competitions by practicing structured reasoning and concise pitching.',
    gapNotice:
      'Many competitions evaluate how clearly you define a problem before writing code or submitting an abstract.',
    relatedCategories: ['Competition', 'Hackathon', 'Research', 'Fellowship'],
    steps: [
      {
        id: 'rp-7',
        title: 'Solve 5 structured logic or algorithmic prompts',
        detail:
          'Focus on explaining your reasoning step-by-step in plain language before optimizing.',
        actionType: 'practice',
        estimatedTime: '3 sessions',
        completed: false,
      },
      {
        id: 'rp-8',
        title: 'Practice a 2-minute problem summary',
        detail:
          'Summarize who faces a problem, what exists today, and what your small solution tests.',
        actionType: 'learn',
        estimatedTime: '1 hour',
        completed: false,
      },
    ],
  },
];
