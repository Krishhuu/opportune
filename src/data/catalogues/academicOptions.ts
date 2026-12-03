import type { EducationStage } from '../../types/student.ts';
import type { ContextualSmartOption, SmartOption } from './types.ts';

export const EDUCATION_STAGE_OPTIONS: SmartOption<EducationStage>[] = [
  {
    value: 'Class 9–10',
    label: 'School (Class 9–10)',
    subtitle: 'Secondary school foundation',
    keywords: ['school', 'high school', 'secondary', '9th', '10th', 'cbse', 'icse'],
  },
  {
    value: 'Class 11–12',
    label: 'School (Class 11–12)',
    subtitle: 'Senior secondary / Junior college',
    keywords: ['school', 'senior secondary', '11th', '12th', 'plus two', 'hsc', 'junior college'],
  },
  {
    value: 'Undergraduate',
    label: 'Undergraduate',
    subtitle: 'B.Tech, B.Sc, B.A, B.Com, MBBS, LLB, Diploma, etc.',
    keywords: ['ug', 'bachelor', 'college', 'degree', 'btech', 'bsc', 'bcom', 'ba', 'mbbs', 'llb', 'diploma'],
  },
  {
    value: 'Postgraduate',
    label: 'Postgraduate',
    subtitle: 'M.Tech, M.Sc, MBA, M.A, LLM, MD, PhD, etc.',
    keywords: ['pg', 'master', 'masters', 'mtech', 'msc', 'mba', 'ma', 'llm', 'phd'],
  },
  {
    value: 'Fresh Graduate',
    label: 'Graduate / Fresher',
    subtitle: 'Recent graduate exploring jobs, fellowships, or higher studies',
    keywords: ['fresher', 'graduate', 'alumni', 'passout', 'job seeker', 'gap year'],
  },
];

const SCHOOL_YEAR_OPTIONS: SmartOption[] = [
  { value: 'Class 9', label: 'Class 9', group: 'School', keywords: ['9th', 'ix'] },
  { value: 'Class 10', label: 'Class 10', group: 'School', keywords: ['10th', 'x', 'board'] },
  { value: 'Class 11', label: 'Class 11', group: 'School', keywords: ['11th', 'xi', 'fyjc'] },
  { value: 'Class 12', label: 'Class 12', group: 'School', keywords: ['12th', 'xii', 'syjc', 'hsc'] },
  { value: 'Other', label: 'Other', group: 'Additional' },
];

const UNDERGRAD_YEAR_OPTIONS: SmartOption[] = [
  { value: '1st Year', label: '1st Year', group: 'Undergraduate', keywords: ['first year', 'freshman', 'sem 1', 'sem 2'] },
  { value: '2nd Year', label: '2nd Year', group: 'Undergraduate', keywords: ['second year', 'sophomore', 'sem 3', 'sem 4'] },
  { value: '3rd Year', label: '3rd Year', group: 'Undergraduate', keywords: ['third year', 'junior', 'sem 5', 'sem 6'] },
  { value: '4th Year', label: '4th Year', group: 'Undergraduate', keywords: ['fourth year', 'final year', 'sem 7', 'sem 8'] },
  { value: '5th Year', label: '5th Year', group: 'Undergraduate', keywords: ['fifth year', 'integrated', 'dual degree', 'mbbs', 'ba llb'] },
  { value: 'Diploma', label: 'Diploma', group: 'Diploma / Polytechnic', keywords: ['polytechnic', 'iti', 'vocational'] },
  { value: 'Diploma Year 1', label: 'Diploma Year 1', group: 'Diploma / Polytechnic', keywords: ['polytechnic', '1st year diploma'] },
  { value: 'Diploma Year 2', label: 'Diploma Year 2', group: 'Diploma / Polytechnic', keywords: ['polytechnic', '2nd year diploma'] },
  { value: 'Diploma Year 3', label: 'Diploma Year 3', group: 'Diploma / Polytechnic', keywords: ['polytechnic', '3rd year diploma'] },
  { value: 'Other', label: 'Other', group: 'Additional' },
];

const POSTGRAD_YEAR_OPTIONS: SmartOption[] = [
  { value: 'Postgraduate Year 1', label: 'Postgraduate Year 1', group: 'Postgraduate', keywords: ['pg 1', '1st year', 'mtech', 'mba', 'msc'] },
  { value: 'Postgraduate Year 2', label: 'Postgraduate Year 2', group: 'Postgraduate', keywords: ['pg 2', '2nd year', 'final year'] },
  { value: 'Postgraduate Year 3', label: 'Postgraduate Year 3', group: 'Postgraduate', keywords: ['pg 3', 'md', 'ms', 'mca'] },
  { value: 'PhD / Research Scholar', label: 'PhD / Research Scholar', group: 'Research', keywords: ['doctoral', 'jrf', 'srf'] },
  { value: 'Other', label: 'Other', group: 'Additional' },
];

const GRADUATE_YEAR_OPTIONS: SmartOption[] = [
  { value: 'Recent Graduate', label: 'Recent Graduate', group: 'Graduate / Fresher', keywords: ['fresher', '0-1 year', 'passout'] },
  { value: 'Fresher / Job Seeker', label: 'Fresher / Job Seeker', group: 'Graduate / Fresher', keywords: ['entry level', 'job seeker'] },
  { value: 'Gap Year / Exam Prep', label: 'Gap Year / Exam Prep', group: 'Graduate / Fresher', keywords: ['gate', 'upsc', 'cat', 'neet pg'] },
  { value: 'Working Professional', label: 'Working Professional', group: 'Graduate / Fresher', keywords: ['employed', 'early career'] },
  { value: 'Diploma', label: 'Diploma', group: 'Additional' },
  { value: 'Postgraduate Year 1', label: 'Postgraduate Year 1', group: 'Postgraduate' },
  { value: 'Postgraduate Year 2', label: 'Postgraduate Year 2', group: 'Postgraduate' },
  { value: 'Other', label: 'Other', group: 'Additional' },
];

export function getYearOptionsForStage(stage: EducationStage): SmartOption[] {
  switch (stage) {
    case 'Class 9–10':
    case 'Class 11–12':
      return SCHOOL_YEAR_OPTIONS;
    case 'Undergraduate':
      return UNDERGRAD_YEAR_OPTIONS;
    case 'Postgraduate':
      return POSTGRAD_YEAR_OPTIONS;
    case 'Fresh Graduate':
      return GRADUATE_YEAR_OPTIONS;
    default:
      return UNDERGRAD_YEAR_OPTIONS;
  }
}

export const COURSE_CATALOGUE_OPTIONS: ContextualSmartOption[] = [
  // School
  { value: 'Class 9', label: 'Class 9', group: 'School', stages: ['Class 9–10'], keywords: ['9th', 'cbse', 'icse'] },
  { value: 'Class 10', label: 'Class 10', group: 'School', stages: ['Class 9–10'], keywords: ['10th', 'board', 'matric'] },
  { value: 'Class 11', label: 'Class 11', group: 'School', stages: ['Class 11–12'], keywords: ['11th', 'plus one', 'fyjc'] },
  { value: 'Class 12', label: 'Class 12', group: 'School', stages: ['Class 11–12'], keywords: ['12th', 'plus two', 'hsc', 'intermediate'] },

  // Engineering & Technology (UG)
  { value: 'B.Tech', label: 'B.Tech (Bachelor of Technology)', group: 'Engineering & Tech', stages: ['Undergraduate', 'Fresh Graduate'], domains: ['cs_it', 'engineering_core'], keywords: ['btech', 'engineering'] },
  { value: 'B.E', label: 'B.E (Bachelor of Engineering)', group: 'Engineering & Tech', stages: ['Undergraduate', 'Fresh Graduate'], domains: ['cs_it', 'engineering_core'], keywords: ['be', 'engineering'] },
  { value: 'BCA', label: 'BCA (Bachelor of Computer Applications)', group: 'Engineering & Tech', stages: ['Undergraduate', 'Fresh Graduate'], domains: ['cs_it'], keywords: ['computer applications'] },
  { value: 'B.Sc', label: 'B.Sc (Bachelor of Science)', group: 'Science & Tech', stages: ['Undergraduate', 'Fresh Graduate'], domains: ['cs_it', 'medical_life_sciences', 'general'], keywords: ['bsc', 'science'] },

  // Medical & Healthcare (UG)
  { value: 'MBBS', label: 'MBBS', group: 'Medical & Healthcare', stages: ['Undergraduate', 'Fresh Graduate'], domains: ['medical_life_sciences'], keywords: ['medicine', 'doctor', 'neet'] },
  { value: 'BDS', label: 'BDS (Dental Surgery)', group: 'Medical & Healthcare', stages: ['Undergraduate', 'Fresh Graduate'], domains: ['medical_life_sciences'], keywords: ['dental'] },
  { value: 'B.Pharm', label: 'B.Pharm (Pharmacy)', group: 'Medical & Healthcare', stages: ['Undergraduate', 'Fresh Graduate'], domains: ['medical_life_sciences'], keywords: ['pharmacy', 'pharma'] },
  { value: 'B.Sc Nursing', label: 'B.Sc Nursing', group: 'Medical & Healthcare', stages: ['Undergraduate', 'Fresh Graduate'], domains: ['medical_life_sciences'], keywords: ['nursing', 'healthcare'] },

  // Commerce & Management (UG)
  { value: 'B.Com', label: 'B.Com (Bachelor of Commerce)', group: 'Commerce & Management', stages: ['Undergraduate', 'Fresh Graduate'], domains: ['commerce_management'], keywords: ['bcom', 'commerce', 'accounting'] },
  { value: 'BBA', label: 'BBA (Bachelor of Business Administration)', group: 'Commerce & Management', stages: ['Undergraduate', 'Fresh Graduate'], domains: ['commerce_management'], keywords: ['bba', 'management', 'business'] },
  { value: 'CA / CS / CMA', label: 'CA / CS / CMA', group: 'Commerce & Management', stages: ['Undergraduate', 'Postgraduate', 'Fresh Graduate'], domains: ['commerce_management'], keywords: ['chartered accountant', 'company secretary', 'cost accountant'] },

  // Arts, Law & Design (UG)
  { value: 'B.A', label: 'B.A (Bachelor of Arts)', group: 'Arts & Humanities', stages: ['Undergraduate', 'Fresh Graduate'], domains: ['arts_humanities', 'law_policy'], keywords: ['ba', 'humanities', 'social science'] },
  { value: 'LLB', label: 'LLB / BA LLB (Law)', group: 'Law & Policy', stages: ['Undergraduate', 'Postgraduate', 'Fresh Graduate'], domains: ['law_policy'], keywords: ['law', 'clat', 'legal'] },
  { value: 'B.Des', label: 'B.Des (Bachelor of Design)', group: 'Design & Architecture', stages: ['Undergraduate', 'Fresh Graduate'], domains: ['design_media'], keywords: ['design', 'nid', 'uceed'] },
  { value: 'B.Arch', label: 'B.Arch (Bachelor of Architecture)', group: 'Design & Architecture', stages: ['Undergraduate', 'Fresh Graduate'], domains: ['design_media', 'engineering_core'], keywords: ['architecture', 'nata'] },

  // Diploma & Vocational
  { value: 'Diploma / Polytechnic', label: 'Diploma / Polytechnic', group: 'Diploma & Vocational', stages: ['Class 11–12', 'Undergraduate', 'Fresh Graduate'], domains: ['diploma_vocational', 'engineering_core'], keywords: ['polytechnic', 'iti', 'vocational', 'skill'] },

  // Postgraduate
  { value: 'M.Tech', label: 'M.Tech / M.E', group: 'Postgraduate', stages: ['Postgraduate', 'Fresh Graduate'], domains: ['cs_it', 'engineering_core'], keywords: ['mtech', 'me', 'gate'] },
  { value: 'M.Sc', label: 'M.Sc (Master of Science)', group: 'Postgraduate', stages: ['Postgraduate', 'Fresh Graduate'], domains: ['cs_it', 'medical_life_sciences', 'general'], keywords: ['msc'] },
  { value: 'MCA', label: 'MCA (Master of Computer Applications)', group: 'Postgraduate', stages: ['Postgraduate', 'Fresh Graduate'], domains: ['cs_it'], keywords: ['mca'] },
  { value: 'MBA', label: 'MBA / PGDM', group: 'Postgraduate', stages: ['Postgraduate', 'Fresh Graduate'], domains: ['commerce_management'], keywords: ['mba', 'cat', 'management'] },
  { value: 'M.Com', label: 'M.Com', group: 'Postgraduate', stages: ['Postgraduate', 'Fresh Graduate'], domains: ['commerce_management'], keywords: ['mcom'] },
  { value: 'M.A', label: 'M.A (Master of Arts)', group: 'Postgraduate', stages: ['Postgraduate', 'Fresh Graduate'], domains: ['arts_humanities', 'law_policy'], keywords: ['ma'] },
  { value: 'LLM', label: 'LLM (Master of Laws)', group: 'Postgraduate', stages: ['Postgraduate', 'Fresh Graduate'], domains: ['law_policy'], keywords: ['llm'] },
  { value: 'M.Des', label: 'M.Des (Master of Design)', group: 'Postgraduate', stages: ['Postgraduate', 'Fresh Graduate'], domains: ['design_media'], keywords: ['mdes'] },
  { value: 'MD / MS', label: 'MD / MS (Medical PG)', group: 'Postgraduate', stages: ['Postgraduate', 'Fresh Graduate'], domains: ['medical_life_sciences'], keywords: ['neet pg', 'medical'] },
  { value: 'PhD', label: 'PhD / Doctoral Programme', group: 'Postgraduate', stages: ['Postgraduate', 'Fresh Graduate'], keywords: ['doctorate', 'research'] },
];

export const STREAM_CATALOGUE_OPTIONS: ContextualSmartOption[] = [
  // School streams
  { value: 'Science (PCM)', label: 'Science (PCM)', group: 'School Streams', stages: ['Class 9–10', 'Class 11–12'], domains: ['school_science', 'cs_it', 'engineering_core'], keywords: ['physics', 'chemistry', 'maths', 'jee'] },
  { value: 'Science (PCB)', label: 'Science (PCB)', group: 'School Streams', stages: ['Class 9–10', 'Class 11–12'], domains: ['school_science', 'medical_life_sciences'], keywords: ['physics', 'chemistry', 'biology', 'neet'] },
  { value: 'Science (PCMB)', label: 'Science (PCMB)', group: 'School Streams', stages: ['Class 9–10', 'Class 11–12'], domains: ['school_science'], keywords: ['maths', 'biology'] },
  { value: 'Commerce', label: 'Commerce', group: 'School Streams', stages: ['Class 9–10', 'Class 11–12'], domains: ['school_commerce', 'commerce_management'], keywords: ['accounts', 'business', 'economics'] },
  { value: 'Arts / Humanities', label: 'Arts / Humanities', group: 'School Streams', stages: ['Class 9–10', 'Class 11–12'], domains: ['school_arts', 'arts_humanities', 'law_policy'], keywords: ['history', 'political science', 'sociology', 'psychology'] },
  { value: 'Vocational / Skill Stream', label: 'Vocational / Skill Stream', group: 'School Streams', stages: ['Class 9–10', 'Class 11–12'], domains: ['diploma_vocational'], keywords: ['iti', 'vocational'] },

  // CS & Engineering
  { value: 'Computer Science', label: 'Computer Science & Engineering', group: 'Engineering & Computing', stages: ['Undergraduate', 'Postgraduate', 'Fresh Graduate'], domains: ['cs_it'], keywords: ['cse', 'cs', 'it', 'software'] },
  { value: 'Artificial Intelligence & Data Science', label: 'Artificial Intelligence & Data Science', group: 'Engineering & Computing', stages: ['Undergraduate', 'Postgraduate', 'Fresh Graduate'], domains: ['cs_it'], keywords: ['ai', 'ml', 'data science'] },
  { value: 'Information Technology', label: 'Information Technology', group: 'Engineering & Computing', stages: ['Undergraduate', 'Postgraduate', 'Fresh Graduate'], domains: ['cs_it'], keywords: ['it'] },
  { value: 'Electronics & Communication', label: 'Electronics & Communication (ECE)', group: 'Engineering & Computing', stages: ['Undergraduate', 'Postgraduate', 'Fresh Graduate'], domains: ['engineering_core'], keywords: ['ece', 'vlsi', 'embedded'] },
  { value: 'Electrical Engineering', label: 'Electrical Engineering', group: 'Engineering & Computing', stages: ['Undergraduate', 'Postgraduate', 'Fresh Graduate'], domains: ['engineering_core'], keywords: ['ee', 'eee', 'power'] },
  { value: 'Mechanical Engineering', label: 'Mechanical Engineering', group: 'Engineering & Computing', stages: ['Undergraduate', 'Postgraduate', 'Fresh Graduate'], domains: ['engineering_core'], keywords: ['mech', 'automotive', 'cad'] },
  { value: 'Civil Engineering', label: 'Civil Engineering', group: 'Engineering & Computing', stages: ['Undergraduate', 'Postgraduate', 'Fresh Graduate'], domains: ['engineering_core'], keywords: ['structural', 'construction'] },
  { value: 'Biotechnology', label: 'Biotechnology & Bioengineering', group: 'Engineering & Computing', stages: ['Undergraduate', 'Postgraduate', 'Fresh Graduate'], domains: ['medical_life_sciences', 'engineering_core'], keywords: ['biotech', 'genetics'] },

  // Science & Medical
  { value: 'Physics', label: 'Physics', group: 'Pure Sciences & Medical', stages: ['Undergraduate', 'Postgraduate', 'Fresh Graduate'], domains: ['school_science', 'engineering_core'], keywords: ['astrophysics', 'quantum'] },
  { value: 'Chemistry', label: 'Chemistry', group: 'Pure Sciences & Medical', stages: ['Undergraduate', 'Postgraduate', 'Fresh Graduate'], domains: ['school_science', 'medical_life_sciences'], keywords: ['organic', 'chemical'] },
  { value: 'Mathematics & Statistics', label: 'Mathematics & Statistics', group: 'Pure Sciences & Medical', stages: ['Undergraduate', 'Postgraduate', 'Fresh Graduate'], domains: ['cs_it', 'commerce_management'], keywords: ['math', 'stats', 'actuarial'] },
  { value: 'Medicine & Surgery', label: 'Medicine & Surgery', group: 'Pure Sciences & Medical', stages: ['Undergraduate', 'Postgraduate', 'Fresh Graduate'], domains: ['medical_life_sciences'], keywords: ['mbbs', 'clinical', 'medical'] },
  { value: 'Pharmacy & Pharmacology', label: 'Pharmacy & Pharmacology', group: 'Pure Sciences & Medical', stages: ['Undergraduate', 'Postgraduate', 'Fresh Graduate'], domains: ['medical_life_sciences'], keywords: ['bpharm', 'mpharm'] },
  { value: 'Life Sciences & Microbiology', label: 'Life Sciences & Microbiology', group: 'Pure Sciences & Medical', stages: ['Undergraduate', 'Postgraduate', 'Fresh Graduate'], domains: ['medical_life_sciences'], keywords: ['biology', 'zoology', 'botany'] },

  // Commerce & Management
  { value: 'Finance & Accounting', label: 'Finance & Accounting', group: 'Commerce & Management', stages: ['Undergraduate', 'Postgraduate', 'Fresh Graduate'], domains: ['commerce_management'], keywords: ['ca', 'cfa', 'banking', 'tax'] },
  { value: 'Business Administration & Marketing', label: 'Business Administration & Marketing', group: 'Commerce & Management', stages: ['Undergraduate', 'Postgraduate', 'Fresh Graduate'], domains: ['commerce_management'], keywords: ['bba', 'mba', 'management', 'hr'] },
  { value: 'Economics', label: 'Economics', group: 'Commerce & Management', stages: ['Undergraduate', 'Postgraduate', 'Fresh Graduate'], domains: ['commerce_management', 'arts_humanities'], keywords: ['econometrics', 'macroeconomics'] },

  // Arts, Law & Design
  { value: 'Law & Legal Studies', label: 'Law & Legal Studies', group: 'Arts, Law & Design', stages: ['Undergraduate', 'Postgraduate', 'Fresh Graduate'], domains: ['law_policy'], keywords: ['llb', 'llm', 'corporate law', 'litigation'] },
  { value: 'Public Policy & Governance', label: 'Public Policy & Governance', group: 'Arts, Law & Design', stages: ['Undergraduate', 'Postgraduate', 'Fresh Graduate'], domains: ['law_policy', 'arts_humanities'], keywords: ['upsc', 'civil services', 'policy'] },
  { value: 'Psychology & Behavioral Sciences', label: 'Psychology & Behavioral Sciences', group: 'Arts, Law & Design', stages: ['Undergraduate', 'Postgraduate', 'Fresh Graduate'], domains: ['arts_humanities', 'medical_life_sciences'], keywords: ['counseling', 'cognitive'] },
  { value: 'English, Journalism & Media', label: 'English, Journalism & Media', group: 'Arts, Law & Design', stages: ['Undergraduate', 'Postgraduate', 'Fresh Graduate'], domains: ['arts_humanities', 'design_media'], keywords: ['mass comm', 'literature', 'writing'] },
  { value: 'UI/UX & Product Design', label: 'UI/UX & Product Design', group: 'Arts, Law & Design', stages: ['Undergraduate', 'Postgraduate', 'Fresh Graduate'], domains: ['design_media', 'cs_it'], keywords: ['ux', 'interaction design', 'hci'] },
  { value: 'Visual Communication & Animation', label: 'Visual Communication & Animation', group: 'Arts, Law & Design', stages: ['Undergraduate', 'Postgraduate', 'Fresh Graduate'], domains: ['design_media'], keywords: ['graphic design', 'vfx', 'animation'] },
  { value: 'Architecture & Urban Design', label: 'Architecture & Urban Design', group: 'Arts, Law & Design', stages: ['Undergraduate', 'Postgraduate', 'Fresh Graduate'], domains: ['design_media', 'engineering_core'], keywords: ['barch', 'urban planning'] },
];
