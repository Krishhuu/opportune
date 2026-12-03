-- Opportune Phase 2 Relational Schema (SQLite / PostgreSQL-compatible)
-- Note: Local single-user prototype database. Do not store passwords,
-- government IDs, bank details, or exact dates of birth.

CREATE TABLE IF NOT EXISTS student_profiles (
  id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  education_stage TEXT NOT NULL,
  class_or_course TEXT NOT NULL DEFAULT '',
  specialization TEXT NOT NULL DEFAULT '',
  institution TEXT NOT NULL DEFAULT '',
  graduation_year TEXT NOT NULL DEFAULT '',
  academic_score_type TEXT NOT NULL DEFAULT 'none', -- 'percentage' | 'cgpa_10' | 'none'
  academic_score_value REAL,
  skills_json TEXT NOT NULL DEFAULT '[]',
  experience_projects_json TEXT NOT NULL DEFAULT '[]',
  interests_json TEXT NOT NULL DEFAULT '[]',
  career_goals_json TEXT NOT NULL DEFAULT '[]',
  preferred_categories_json TEXT NOT NULL DEFAULT '[]',
  location TEXT NOT NULL DEFAULT '',
  preferred_mode TEXT NOT NULL DEFAULT 'Any',
  funding_focus TEXT NOT NULL DEFAULT 'Any',
  availability TEXT NOT NULL DEFAULT '',
  onboarded INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS opportunities (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  organization TEXT NOT NULL,
  category TEXT NOT NULL,
  summary TEXT NOT NULL,
  description TEXT NOT NULL,
  education_stages_json TEXT NOT NULL,
  eligibility_criteria_json TEXT NOT NULL DEFAULT '[]',
  required_skills_json TEXT NOT NULL,
  experience_recommended INTEGER NOT NULL DEFAULT 0,
  benefits_json TEXT NOT NULL,
  deadline TEXT,
  deadline_note TEXT NOT NULL DEFAULT '',
  location TEXT,
  mode TEXT,
  official_url TEXT,
  source_name TEXT NOT NULL,
  source_url TEXT,
  verification_status TEXT NOT NULL,
  last_checked_at TEXT,
  is_demo INTEGER NOT NULL DEFAULT 0,
  funding_type TEXT NOT NULL DEFAULT 'Not specified',
  recommended_for_demo INTEGER NOT NULL DEFAULT 0,
  readiness_tags_json TEXT NOT NULL DEFAULT '[]',
  interest_tags_json TEXT NOT NULL DEFAULT '[]',
  is_archived INTEGER NOT NULL DEFAULT 0,
  archived_at TEXT,
  cycle_open_date TEXT,
  cycle_label TEXT NOT NULL DEFAULT '',
  is_recurring INTEGER NOT NULL DEFAULT 0,
  recurrence_pattern TEXT NOT NULL DEFAULT 'none',
  recurrence_config_json TEXT NOT NULL DEFAULT '{}',
  deadline_confidence TEXT NOT NULL DEFAULT 'unknown',
  verification_notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id TEXT PRIMARY KEY,
  opportunity_id TEXT NOT NULL,
  opportunity_title TEXT NOT NULL,
  action TEXT NOT NULL,
  actor TEXT NOT NULL,
  details TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS saved_opportunities (
  profile_id TEXT NOT NULL,
  opportunity_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (profile_id, opportunity_id)
);

CREATE TABLE IF NOT EXISTS applications (
  profile_id TEXT NOT NULL,
  opportunity_id TEXT NOT NULL,
  status TEXT NOT NULL,
  checklist_items_json TEXT NOT NULL DEFAULT '[]',
  personal_notes TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL,
  PRIMARY KEY (profile_id, opportunity_id)
);

CREATE TABLE IF NOT EXISTS readiness_progress (
  profile_id TEXT NOT NULL,
  step_id TEXT NOT NULL,
  completed INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (profile_id, step_id)
);
