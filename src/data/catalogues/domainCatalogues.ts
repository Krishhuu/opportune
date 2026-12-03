import type { SkillLevel } from '../../types/personalLearning.ts';
import type { ContextualSmartOption, DisciplineDomain, SmartOption } from './types.ts';

interface SkillGroupDef {
  group: string;
  domains: DisciplineDomain[];
  items: Array<{ name: string; keywords?: string[] }>;
}

export const SKILL_CATALOGUE_DOMAIN_GROUPS: SkillGroupDef[] = [
  {
    group: 'Programming',
    domains: ['cs_it', 'school_science', 'diploma_vocational'],
    items: [
      { name: 'Python', keywords: ['py', 'scripting'] },
      { name: 'Java' },
      { name: 'C' },
      { name: 'C++', keywords: ['cpp'] },
      { name: 'JavaScript', keywords: ['js', 'ecmascript'] },
      { name: 'TypeScript', keywords: ['ts'] },
      { name: 'Go', keywords: ['golang'] },
      { name: 'Rust' },
      { name: 'PHP' },
      { name: 'Kotlin', keywords: ['android'] },
      { name: 'Swift', keywords: ['ios'] },
      { name: 'R', keywords: ['statistics', 'bioinformatics'] },
    ],
  },
  {
    group: 'Web',
    domains: ['cs_it', 'design_media'],
    items: [
      { name: 'HTML', keywords: ['html5'] },
      { name: 'CSS', keywords: ['css3'] },
      { name: 'React', keywords: ['reactjs'] },
      { name: 'Node.js', keywords: ['nodejs'] },
      { name: 'Express.js' },
      { name: 'Next.js' },
      { name: 'Tailwind CSS' },
    ],
  },
  {
    group: 'Database',
    domains: ['cs_it', 'commerce_management'],
    items: [
      { name: 'SQL', keywords: ['queries'] },
      { name: 'MySQL' },
      { name: 'PostgreSQL', keywords: ['postgres'] },
      { name: 'MongoDB' },
      { name: 'Firebase' },
      { name: 'Supabase' },
    ],
  },
  {
    group: 'AI, Data & Computing',
    domains: ['cs_it', 'school_science', 'commerce_management'],
    items: [
      { name: 'Git' },
      { name: 'GitHub' },
      { name: 'Data Structures & Algorithms', keywords: ['dsa', 'cp'] },
      { name: 'Machine Learning', keywords: ['ml'] },
      { name: 'Artificial Intelligence', keywords: ['ai', 'llm'] },
      { name: 'Data Analysis', keywords: ['analytics', 'power bi', 'tableau'] },
      { name: 'Cloud Computing', keywords: ['aws', 'gcp', 'azure'] },
    ],
  },
  {
    group: 'Core Engineering',
    domains: ['engineering_core', 'diploma_vocational', 'school_science'],
    items: [
      { name: 'AutoCAD', keywords: ['drafting', 'civil', 'mechanical'] },
      { name: 'SolidWorks', keywords: ['cad', '3d mechanical'] },
      { name: 'MATLAB', keywords: ['simulink', 'signal processing'] },
      { name: 'Embedded Systems', keywords: ['microcontroller', 'arduino', 'stm32'] },
      { name: 'VLSI Design', keywords: ['verilog', 'fpga'] },
      { name: 'Robotics & IoT', keywords: ['sensors', 'automation'] },
      { name: 'Structural Analysis', keywords: ['staad', 'civil'] },
    ],
  },
  {
    group: 'Healthcare & Life Sciences',
    domains: ['medical_life_sciences', 'school_science'],
    items: [
      { name: 'Clinical Research', keywords: ['trials', 'gcp'] },
      { name: 'Lab Diagnostics', keywords: ['pathology', 'assay'] },
      { name: 'Pharmacology', keywords: ['drug safety', 'pharmacy'] },
      { name: 'Biostatistics', keywords: ['epidemiology', 'spss'] },
      { name: 'Molecular Biology', keywords: ['pcr', 'genetics', 'biotech'] },
      { name: 'Public Health', keywords: ['community medicine'] },
      { name: 'First Aid & Patient Care', keywords: ['nursing', 'clinical'] },
    ],
  },
  {
    group: 'Finance, Commerce & Business',
    domains: ['commerce_management', 'school_commerce'],
    items: [
      { name: 'Financial Accounting', keywords: ['balance sheet', 'bookkeeping'] },
      { name: 'Excel & Spreadsheets', keywords: ['vlookup', 'pivot tables'] },
      { name: 'Tally & GST', keywords: ['taxation', 'gst'] },
      { name: 'Financial Modeling', keywords: ['valuation', 'dcf'] },
      { name: 'Auditing & Compliance', keywords: ['ca', 'internal audit'] },
      { name: 'Business Strategy', keywords: ['case study', 'consulting'] },
      { name: 'Digital Marketing', keywords: ['seo', 'social media', 'ads'] },
      { name: 'Market Research', keywords: ['consumer insights'] },
    ],
  },
  {
    group: 'Law, Policy & Humanities',
    domains: ['law_policy', 'arts_humanities', 'school_arts'],
    items: [
      { name: 'Legal Research', keywords: ['scc', 'manupatra', 'case law'] },
      { name: 'Contract Drafting', keywords: ['agreements', 'legal writing'] },
      { name: 'Policy Analysis', keywords: ['governance', 'public policy'] },
      { name: 'Academic & Essay Writing', keywords: ['research paper', 'citations'] },
      { name: 'Journalism & Reporting', keywords: ['editorial', 'media'] },
      { name: 'Qualitative Research', keywords: ['interviews', 'ethnography'] },
      { name: 'Econometrics', keywords: ['economics', 'stata'] },
    ],
  },
  {
    group: 'Design & Creative Media',
    domains: ['design_media', 'cs_it', 'school_arts'],
    items: [
      { name: 'UI/UX Design', keywords: ['wireframing', 'prototyping'] },
      { name: 'Figma' },
      { name: 'Graphic Design', keywords: ['branding', 'typography'] },
      { name: 'Adobe Photoshop & Illustrator', keywords: ['creative cloud'] },
      { name: 'Video Editing', keywords: ['premiere', 'davinci'] },
      { name: 'Unity' },
      { name: 'Unreal Engine' },
      { name: 'Blender', keywords: ['3d'] },
    ],
  },
  {
    group: 'Professional & Soft Skills',
    domains: ['general'],
    items: [
      { name: 'Communication', keywords: ['writing', 'presentation'] },
      { name: 'Leadership', keywords: ['team lead', 'management'] },
      { name: 'Public Speaking', keywords: ['debate', 'mun'] },
      { name: 'Problem Solving', keywords: ['analytical thinking'] },
      { name: 'Project Management', keywords: ['agile', 'planning'] },
      { name: 'Teamwork & Collaboration' },
    ],
  },
];

// Preserved legacy export shape for backward compatibility
export const SKILL_CATALOGUE_GROUPS: Array<{
  group: string;
  items: string[];
}> = SKILL_CATALOGUE_DOMAIN_GROUPS.map(({ group, items }) => ({
  group,
  items: items.map((item) => item.name),
}));

export const SKILL_CATALOGUE_OPTIONS: ContextualSmartOption[] =
  SKILL_CATALOGUE_DOMAIN_GROUPS.flatMap(({ group, domains, items }) =>
    items.map((item) => ({
      value: item.name,
      label: item.name,
      group,
      domains,
      keywords: item.keywords,
    })),
  );

export const SKILL_LEVEL_OPTIONS: SkillLevel[] = [
  'Beginner',
  'Intermediate',
  'Advanced',
];

export const INTEREST_CATALOGUE_OPTIONS: ContextualSmartOption[] = [
  // Tech & Computing (existing entries preserved verbatim)
  { value: 'Artificial Intelligence', label: 'Artificial Intelligence', group: 'Technology', domains: ['cs_it', 'school_science'] },
  { value: 'Machine Learning', label: 'Machine Learning', group: 'Technology', domains: ['cs_it'] },
  { value: 'Web Development', label: 'Web Development', group: 'Technology', domains: ['cs_it', 'design_media'] },
  { value: 'App Development', label: 'App Development', group: 'Technology', domains: ['cs_it'] },
  { value: 'Game Development', label: 'Game Development', group: 'Technology', domains: ['cs_it', 'design_media'] },
  { value: 'Cybersecurity', label: 'Cybersecurity', group: 'Technology', domains: ['cs_it'] },
  { value: 'Cloud Computing', label: 'Cloud Computing', group: 'Technology', domains: ['cs_it'] },
  { value: 'Data Science', label: 'Data Science', group: 'Technology', domains: ['cs_it', 'commerce_management'] },
  { value: 'Robotics', label: 'Robotics', group: 'Engineering & Science', domains: ['engineering_core', 'cs_it', 'school_science'] },
  { value: 'Blockchain', label: 'Blockchain', group: 'Technology', domains: ['cs_it', 'commerce_management'] },
  { value: 'Open Source', label: 'Open Source', group: 'Technology', domains: ['cs_it'] },
  { value: 'Competitive Programming', label: 'Competitive Programming', group: 'Technology', domains: ['cs_it', 'school_science'] },
  { value: 'Technology', label: 'Technology', group: 'Technology', domains: ['cs_it', 'engineering_core', 'general'] },

  // Design & Media
  { value: 'UI/UX Design', label: 'UI/UX Design', group: 'Design & Media', domains: ['design_media', 'cs_it'] },
  { value: 'Graphic Design', label: 'Graphic Design', group: 'Design & Media', domains: ['design_media', 'school_arts'] },
  { value: 'Content Creation', label: 'Content Creation', group: 'Design & Media', domains: ['design_media', 'arts_humanities', 'general'] },
  { value: 'Architecture & Urbanism', label: 'Architecture & Urbanism', group: 'Design & Media', domains: ['design_media', 'engineering_core'] },

  // Science, Healthcare & Core Engineering
  { value: 'Pure Sciences & Olympiads', label: 'Pure Sciences & Olympiads', group: 'Science & Healthcare', domains: ['school_science', 'engineering_core'], keywords: ['kvpy', 'ntse', 'olympiad'] },
  { value: 'Medicine & Public Health', label: 'Medicine & Public Health', group: 'Science & Healthcare', domains: ['medical_life_sciences', 'school_science'], keywords: ['clinical', 'healthcare'] },
  { value: 'Biotechnology & Genetics', label: 'Biotechnology & Genetics', group: 'Science & Healthcare', domains: ['medical_life_sciences', 'engineering_core'] },
  { value: 'Clean Energy & Sustainability', label: 'Clean Energy & Sustainability', group: 'Engineering & Science', domains: ['engineering_core', 'school_science', 'law_policy'] },
  { value: 'Aerospace & Automotive', label: 'Aerospace & Automotive', group: 'Engineering & Science', domains: ['engineering_core'] },

  // Commerce, Law & Humanities
  { value: 'Finance', label: 'Finance', group: 'Commerce & Business', domains: ['commerce_management', 'school_commerce'] },
  { value: 'Accounting & Taxation', label: 'Accounting & Taxation', group: 'Commerce & Business', domains: ['commerce_management', 'school_commerce'] },
  { value: 'Entrepreneurship', label: 'Entrepreneurship', group: 'Commerce & Business', domains: ['commerce_management', 'general'] },
  { value: 'Economics & Markets', label: 'Economics & Markets', group: 'Commerce & Business', domains: ['commerce_management', 'arts_humanities', 'school_commerce'] },
  { value: 'Law & Human Rights', label: 'Law & Human Rights', group: 'Law, Policy & Arts', domains: ['law_policy', 'school_arts'] },
  { value: 'Public Policy & Civil Services', label: 'Public Policy & Civil Services', group: 'Law, Policy & Arts', domains: ['law_policy', 'arts_humanities', 'school_arts'] },
  { value: 'Psychology & Education', label: 'Psychology & Education', group: 'Law, Policy & Arts', domains: ['arts_humanities', 'medical_life_sciences'] },
  { value: 'Literature & Journalism', label: 'Literature & Journalism', group: 'Law, Policy & Arts', domains: ['arts_humanities', 'school_arts'] },
  { value: 'Research', label: 'Research', group: 'Academic & General', domains: ['general'] },
  { value: 'Social Impact & Volunteering', label: 'Social Impact & Volunteering', group: 'Academic & General', domains: ['general'] },
];

export const CAREER_GOAL_CATALOGUE_OPTIONS: ContextualSmartOption[] = [
  // Tech & Product (existing entries preserved verbatim)
  { value: 'Software Engineer', label: 'Software Engineer', group: 'Technology', domains: ['cs_it'] },
  { value: 'Full Stack Developer', label: 'Full Stack Developer', group: 'Technology', domains: ['cs_it'] },
  { value: 'Frontend Developer', label: 'Frontend Developer', group: 'Technology', domains: ['cs_it', 'design_media'] },
  { value: 'Backend Developer', label: 'Backend Developer', group: 'Technology', domains: ['cs_it'] },
  { value: 'Data Scientist', label: 'Data Scientist', group: 'Technology', domains: ['cs_it', 'commerce_management'] },
  { value: 'AI/ML Engineer', label: 'AI/ML Engineer', group: 'Technology', domains: ['cs_it'] },
  { value: 'Cybersecurity Engineer', label: 'Cybersecurity Engineer', group: 'Technology', domains: ['cs_it'] },
  { value: 'Cloud Engineer', label: 'Cloud Engineer', group: 'Technology', domains: ['cs_it'] },
  { value: 'Game Developer', label: 'Game Developer', group: 'Technology', domains: ['cs_it', 'design_media'] },

  // Core Engineering & Technical
  { value: 'Core Mechanical / Electrical Engineer', label: 'Core Mechanical / Electrical Engineer', group: 'Core Engineering', domains: ['engineering_core', 'diploma_vocational'] },
  { value: 'Civil / Infrastructure Engineer', label: 'Civil / Infrastructure Engineer', group: 'Core Engineering', domains: ['engineering_core', 'diploma_vocational'] },
  { value: 'Embedded / VLSI Engineer', label: 'Embedded / VLSI Engineer', group: 'Core Engineering', domains: ['engineering_core', 'cs_it'] },
  { value: 'Technical Specialist / Technician', label: 'Technical Specialist / Technician', group: 'Core Engineering', domains: ['diploma_vocational'] },

  // Medical & Healthcare
  { value: 'Doctor / Clinician', label: 'Doctor / Clinician', group: 'Healthcare & Life Sciences', domains: ['medical_life_sciences', 'school_science'] },
  { value: 'Pharmacist / Clinical Researcher', label: 'Pharmacist / Clinical Researcher', group: 'Healthcare & Life Sciences', domains: ['medical_life_sciences'] },
  { value: 'Biotech / Life Sciences Researcher', label: 'Biotech / Life Sciences Researcher', group: 'Healthcare & Life Sciences', domains: ['medical_life_sciences'] },

  // Commerce, Finance & Management
  { value: 'Chartered Accountant (CA)', label: 'Chartered Accountant (CA)', group: 'Commerce & Business', domains: ['commerce_management', 'school_commerce'] },
  { value: 'Financial Analyst / Investment Banker', label: 'Financial Analyst / Investment Banker', group: 'Commerce & Business', domains: ['commerce_management', 'school_commerce'] },
  { value: 'Business Analyst', label: 'Business Analyst', group: 'Commerce & Business', domains: ['commerce_management', 'cs_it'] },
  { value: 'Management Consultant', label: 'Management Consultant', group: 'Commerce & Business', domains: ['commerce_management'] },
  { value: 'Product Manager', label: 'Product Manager', group: 'Commerce & Business', domains: ['commerce_management', 'cs_it', 'design_media'] },
  { value: 'Entrepreneur', label: 'Entrepreneur', group: 'Commerce & Business', domains: ['general'] },

  // Design, Arts & Law
  { value: 'UI/UX Designer', label: 'UI/UX Designer', group: 'Design & Media', domains: ['design_media', 'cs_it'] },
  { value: 'Architect / Urban Planner', label: 'Architect / Urban Planner', group: 'Design & Media', domains: ['design_media', 'engineering_core'] },
  { value: 'Journalist / Media Producer', label: 'Journalist / Media Producer', group: 'Arts & Media', domains: ['arts_humanities', 'design_media', 'school_arts'] },
  { value: 'Corporate / Litigation Lawyer', label: 'Corporate / Litigation Lawyer', group: 'Law & Public Policy', domains: ['law_policy', 'school_arts'] },
  { value: 'Policy Analyst / Civil Services', label: 'Policy Analyst / Civil Services', group: 'Law & Public Policy', domains: ['law_policy', 'arts_humanities', 'school_arts'] },
  { value: 'Government / Public Sector', label: 'Government / Public Sector', group: 'Law & Public Policy', domains: ['general'] },

  // Academic & General
  { value: 'Researcher', label: 'Researcher', group: 'Academic & General', domains: ['general'] },
  { value: 'Educator / Academic', label: 'Educator / Academic', group: 'Academic & General', domains: ['arts_humanities', 'general'] },
  { value: 'Higher Studies', label: 'Higher Studies', group: 'Academic & General', domains: ['general'] },
  { value: 'Other', label: 'Other', group: 'Academic & General', domains: ['general'] },
];

export const DEFAULT_MAX_PROFILE_LIST_ITEMS = 20;
export type { SmartOption };
