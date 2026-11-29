import type { StudentProfile } from '../types/student';
import type { ApplicationRecord } from '../types/application';

export const DEMO_PROFILE: StudentProfile = {
  displayName: 'Ananya (Demo Student)',
  email: '',
  educationStage: 'Undergraduate',
  classOrCourse: 'B.Tech',
  specialization: 'Computer Science & Engineering',
  yearOfStudy: '2nd Year',
  fieldOfStudy: 'Computer Science & Engineering',
  institution: 'Pune Institute of Technology (Demo)',
  graduationYear: '2028',
  academicScoreType: 'percentage',
  academicScoreValue: 86,
  skills: ['Python', 'HTML & CSS', 'Git', 'Problem Solving', 'Technical Writing'],
  experienceAndProjects: [
    'Built a responsive HTML/CSS study timetable app',
    'College open-source documentation volunteer',
  ],
  interests: ['Web Development', 'Open Source', 'Civic Tech', 'Research'],
  goals: ['First Technical Internship', 'Research Exposure', 'Financial Aid'],
  preferredCategories: ['Internship', 'Research', 'Hackathon', 'Scholarship'],
  location: 'Maharashtra',
  preferences: {
    mode: 'Remote',
    fundingFocus: 'Any',
    availability: 'Evenings & Weekends / Summer 2027',
  },
  onboarded: true,
};

export const INITIAL_DEMO_APPLICATIONS: ApplicationRecord[] = [
  {
    opportunityId: 'iasc-insa-nasi-srfp-2027',
    status: 'Preparing',
    checklistItems: [
      {
        id: 'chk-srfp-1',
        label: 'Verify 65% core-subject average from Class 10 onward',
        completed: true,
      },
      {
        id: 'chk-srfp-2',
        label: 'Draft 150–250 word write-up on area of research interest',
        completed: false,
      },
      {
        id: 'chk-srfp-3',
        label: 'Submit online form on ias.ac.in before 30 Nov 2026',
        completed: false,
      },
    ],
    personalNotes: 'Check faculty recommender email confirmation before submitting.',
    updatedAt: '2026-11-28',
  },
  {
    opportunityId: 'sih-india-hackathon',
    status: 'Interested',
    checklistItems: [
      {
        id: 'chk-sih-1',
        label: 'Confirm college SPOC registration and internal hackathon dates',
        completed: true,
      },
      {
        id: 'chk-sih-2',
        label: 'Form 6-member same-college team with at least 1 female member',
        completed: false,
      },
    ],
    personalNotes: 'Need 2 more teammates from campus before internal round.',
    updatedAt: '2026-11-27',
  },
];
