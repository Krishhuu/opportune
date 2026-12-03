# Opportune 2.0 — Step 3: Supabase Database Architecture Design

**Status:**
- **Baseline & Previously Approved Migrations:** Applied to the **staging** Supabase project (`20261130154500_initial_opportune_2_schema.sql`, `20261201232500_add_year_of_study_to_student_profiles.sql`).
- **Phase 2F.3.3A / 2F.3.3B Opportunity Lifecycle Extension (Section 8):** `20261203154800_add_opportunity_lifecycle_fields.sql` **executed successfully on staging** (`opportune-staging`, ref `yuonarhgtdjgqqisglvx`, branch `main`) on **3 December 2026** (`Success. No rows returned`). Remaining lifecycle engine and UI integration is **future Phase 2F.3.4 work**.
- **Production:** Completely untouched by these staging migrations; no production migration has been executed.
**Target Platform:** Supabase PostgreSQL + Supabase Auth (`auth.users`)
**Product Requirements:**
1. Multiple independent authenticated accounts on the same device.
2. Multiple student profiles under each account (e.g., sibling/class transitions or distinct academic tracks).
3. Strict isolation between accounts.
4. Separate student data for every profile.

---

## 1. Existing Schema Findings

### 1.1 Local SQLite Schema (`db/schema.sql`, `server/sqliteApiPlugin.ts`)
Currently runs **only** in local Vite dev/preview (`vite.config.ts` `command === 'serve'`) with a single hardcoded profile (`LOCAL_PROFILE_ID = 'local-student-default'`):
- `student_profiles` (`id`, `display_name`, `email`, `education_stage`, `class_or_course`, `specialization`, `institution`, `graduation_year`, `academic_score_type`, `academic_score_value`, `skills_json`, `experience_projects_json`, `interests_json`, `career_goals_json`, `preferred_categories_json`, `location`, `preferred_mode`, `funding_focus`, `availability`, `onboarded`, `updated_at`)
- `opportunities` (`id`, `title`, `organization`, `category`, `summary`, `description`, `education_stages_json`, `eligibility_criteria_json`, `required_skills_json`, `experience_recommended`, `benefits_json`, `deadline`, `deadline_note`, `location`, `mode`, `official_url`, `source_name`, `source_url`, `verification_status`, `last_checked_at`, `is_demo`, `funding_type`, `recommended_for_demo`, `readiness_tags_json`, `interest_tags_json`, `is_archived`, `archived_at`, `created_at`, `updated_at`)
- `admin_audit_logs` (`id`, `opportunity_id`, `opportunity_title`, `action`, `actor`, `details`, `created_at`)
- `saved_opportunities` (`profile_id`, `opportunity_id`, `created_at`)
- `applications` (`profile_id`, `opportunity_id`, `status`, `checklist_items_json`, `personal_notes`, `updated_at`)
- `readiness_progress` (`profile_id`, `step_id`, `completed`, `updated_at`)

### 1.2 Browser `localStorage` Keys
- `src/lib/storage/persistence.ts`:
  - `opportune_profile_v2` (`StudentProfile`)
  - `opportune_saved_v2` (`string[]` opportunity IDs)
  - `opportune_applications_v2` (`ApplicationRecord[]`)
  - `opportune_readiness_v2` (`string[]` completed step IDs)
- `src/lib/storage/personalLearning.ts`:
  - `opportune_personal_learning_v1` (`PersonalLearningData`: `skillLevels: Record<string, SkillLevel>`, `goals: PersonalLearningGoal[]`)
- `src/app/ThemeContext.tsx`:
  - `opportune_theme` (`'dark' | 'light' | 'warm'`) — device UI preference, stays local.

### 1.3 Existing Gaps & Observations
- **No `account_id` or `auth.users` link:** All SQLite and `localStorage` records assume 1 anonymous user.
- **No public portfolio table:** `StudentProfile.experienceAndProjects` exists, but there is no `portfolio_settings` / published slug model yet.
- **No `learning_resources`, `career_roadmaps`, or `roadmap_tasks` tables:** Readiness steps are currently static (`src/data/readinessPathways.ts`) or generated in-memory (`src/lib/readiness/readinessEngine.ts`), and personal goals live in `opportune_personal_learning_v1`.
- **Shared vs. Private separation:** `opportunities` and `learning_resources` are shared platform catalogues; `student_profiles` and all student child tables are strictly private per account & profile.

---

## 2. Proposed PostgreSQL Schema

All user-owned tables reference `auth.users(id)` (`account_id`) **and** `student_profiles(id)` (`student_profile_id`) where profile-scoped, enabling fast, unambiguous RLS enforcement without multi-hop joins on every row.

### 2.1 Account & Role Tables (Private / Server-Managed)

#### `account_roles`
*(Never writable by clients; managed only by database migrations / `service_role` admin scripts.)*
| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `account_id` | `uuid` | `PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE` | Authenticated Supabase account |
| `role` | `text` | `NOT NULL CHECK (role IN ('student', 'curator', 'admin')) DEFAULT 'student'` | Authoritative RBAC role |
| `assigned_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |

### 2.2 Shared Public Catalogues

#### `opportunities`
| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `text` | `PRIMARY KEY` | Stable slug ID (matches existing catalogue IDs) |
| `title` | `text` | `NOT NULL` | |
| `organization` | `text` | `NOT NULL` | |
| `category` | `text` | `NOT NULL` | Scholarship, Internship, Hackathon, etc. |
| `summary` | `text` | `NOT NULL` | |
| `description` | `text` | `NOT NULL` | |
| `education_stages` | `text[]` | `NOT NULL DEFAULT '{}'` | |
| `eligibility_criteria` | `jsonb` | `NOT NULL DEFAULT '[]'::jsonb` | Structured `EligibilityCriterion[]` |
| `required_skills` | `text[]` | `NOT NULL DEFAULT '{}'` | |
| `experience_recommended` | `boolean` | `NOT NULL DEFAULT false` | |
| `benefits` | `text[]` | `NOT NULL DEFAULT '{}'` | |
| `deadline` | `date` | `NULL` | |
| `deadline_note` | `text` | `NOT NULL DEFAULT ''` | |
| `location` | `text` | `NULL` | |
| `mode` | `text` | `NULL CHECK (mode IN ('Remote', 'In-person', 'Hybrid'))` | |
| `official_url` | `text` | `NULL` | Validated `https://` |
| `source_name` | `text` | `NOT NULL DEFAULT 'Not specified'` | |
| `source_url` | `text` | `NULL` | Validated `https://` |
| `verification_status` | `text` | `NOT NULL CHECK (verification_status IN ('official_source_checked', 'curated_pending', 'expired', 'demo_data'))` | |
| `last_checked_at` | `date` | `NULL` | |
| `is_demo` | `boolean` | `NOT NULL DEFAULT false` | |
| `funding_type` | `text` | `NOT NULL DEFAULT 'Not specified'` | |
| `readiness_tags` | `text[]` | `NOT NULL DEFAULT '{}'` | |
| `interest_tags` | `text[]` | `NOT NULL DEFAULT '{}'` | |
| `is_archived` | `boolean` | `NOT NULL DEFAULT false` | Hidden from public student queries |
| `archived_at` | `timestamptz` | `NULL` | |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |

#### `learning_resources`
| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `text` | `PRIMARY KEY` | |
| `title` | `text` | `NOT NULL` | |
| `provider` | `text` | `NOT NULL` | e.g., NPTEL / SWAYAM, Khan Academy |
| `resource_url` | `text` | `NOT NULL` | `https://` only |
| `skill_tags` | `text[]` | `NOT NULL DEFAULT '{}'` | Maps to `student_skills` & `opportunities.required_skills` |
| `education_stages` | `text[]` | `NOT NULL DEFAULT '{}'` | |
| `cost_type` | `text` | `NOT NULL CHECK (cost_type IN ('Free', 'Freemium', 'Paid')) DEFAULT 'Free'` | Supports low-cost/inclusive India-first ethos |
| `verification_status` | `text` | `NOT NULL DEFAULT 'curated_pending'` | |
| `is_archived` | `boolean` | `NOT NULL DEFAULT false` | |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |

#### `admin_audit_logs`
| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | |
| `opportunity_id` | `text` | `NOT NULL` | Retained even if opportunity deleted |
| `opportunity_title` | `text` | `NOT NULL` | |
| `action` | `text` | `NOT NULL` | `created`, `edited`, `archived`, `restored`, `deleted`, `verification_changed`, `deadline_updated` |
| `actor_account_id` | `uuid` | `NOT NULL REFERENCES auth.users(id)` | Verified server identity |
| `details` | `text` | `NOT NULL DEFAULT ''` | |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |

### 2.3 Student Profiles & Profile-Scoped Private Tables

#### `student_profiles`
| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Profile ID |
| `account_id` | `uuid` | `NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE` | Owning authenticated account |
| `display_name` | `text` | `NOT NULL DEFAULT ''` | |
| `contact_email` | `text` | `NOT NULL DEFAULT ''` | Optional; minor-safe |
| `education_stage` | `text` | `NOT NULL` | Class 9–10, Class 11–12, Undergraduate, Postgraduate, Fresh Graduate |
| `class_or_course` | `text` | `NOT NULL DEFAULT ''` | |
| `specialization` | `text` | `NOT NULL DEFAULT ''` | |
| `institution` | `text` | `NOT NULL DEFAULT ''` | |
| `graduation_year` | `text` | `NOT NULL DEFAULT ''` | |
| `academic_score_type` | `text` | `NOT NULL DEFAULT 'none' CHECK (academic_score_type IN ('none', 'percentage', 'cgpa_10'))` | |
| `academic_score_value` | `numeric(5,2)` | `NULL` | |
| `experience_projects` | `jsonb` | `NOT NULL DEFAULT '[]'::jsonb` | |
| `preferred_categories` | `text[]` | `NOT NULL DEFAULT '{}'` | |
| `location` | `text` | `NOT NULL DEFAULT ''` | Broad city/state only |
| `preferred_mode` | `text` | `NOT NULL DEFAULT 'Any'` | |
| `funding_focus` | `text` | `NOT NULL DEFAULT 'Any'` | |
| `availability` | `text` | `NOT NULL DEFAULT ''` | |
| `is_default` | `boolean` | `NOT NULL DEFAULT false` | Active/default profile hint per account |
| `onboarded` | `boolean` | `NOT NULL DEFAULT false` | |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |

#### `student_skills`
| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | |
| `account_id` | `uuid` | `NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE` | |
| `student_profile_id` | `uuid` | `NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE` | |
| `skill_name` | `text` | `NOT NULL` | Display name |
| `normalized_key` | `text` | `NOT NULL` | Lowercase trimmed deduplication key |
| `level` | `text` | `NOT NULL DEFAULT 'Beginner' CHECK (level IN ('Beginner', 'Intermediate', 'Advanced'))` | Replaces `opportune_personal_learning_v1.skillLevels` |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |
| *Unique* | | `UNIQUE (student_profile_id, normalized_key)` | Prevents duplicate skills per profile |

#### `student_interests`
| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | |
| `account_id` | `uuid` | `NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE` | |
| `student_profile_id` | `uuid` | `NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE` | |
| `interest_label` | `text` | `NOT NULL` | |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |
| *Unique* | | `UNIQUE (student_profile_id, interest_label)` | |

#### `student_goals`
*(Captures both profile career goals and Personal Learning Space goals.)*
| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | |
| `account_id` | `uuid` | `NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE` | |
| `student_profile_id` | `uuid` | `NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE` | |
| `goal_type` | `text` | `NOT NULL DEFAULT 'learning' CHECK (goal_type IN ('career', 'learning'))` | Distinguishes onboarding career goals vs. Personal Learning goals |
| `title` | `text` | `NOT NULL` | |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |

#### `saved_opportunities`
| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | |
| `account_id` | `uuid` | `NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE` | |
| `student_profile_id` | `uuid` | `NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE` | |
| `opportunity_id` | `text` | `NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE` | |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |
| *Unique* | | `UNIQUE (student_profile_id, opportunity_id)` | |

#### `applications`
| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | |
| `account_id` | `uuid` | `NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE` | |
| `student_profile_id` | `uuid` | `NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE` | |
| `opportunity_id` | `text` | `NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE` | |
| `status` | `text` | `NOT NULL CHECK (status IN ('Interested', 'Preparing', 'Applied', 'Selected', 'Rejected'))` | |
| `checklist_items` | `jsonb` | `NOT NULL DEFAULT '[]'::jsonb` | `ChecklistItemData[]` |
| `personal_notes` | `text` | `NOT NULL DEFAULT ''` | Strictly private |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |
| *Unique* | | `UNIQUE (student_profile_id, opportunity_id)` | |

#### `learning_progress`
*(Tracks readiness step completions, resource completions, and Personal Learning goal tasks.)*
| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | |
| `account_id` | `uuid` | `NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE` | |
| `student_profile_id` | `uuid` | `NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE` | |
| `goal_id` | `uuid` | `NULL REFERENCES student_goals(id) ON DELETE CASCADE` | Set for Personal Learning Space tasks |
| `learning_resource_id` | `text` | `NULL REFERENCES learning_resources(id) ON DELETE SET NULL` | Optional link to shared resource |
| `step_key` | `text` | `NOT NULL` | Readiness step ID (e.g., `rp-1`, `dyn-...`) or task UUID |
| `title` | `text` | `NOT NULL DEFAULT ''` | |
| `completed` | `boolean` | `NOT NULL DEFAULT false` | |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |
| *Unique* | | `UNIQUE (student_profile_id, step_key)` | |

#### `career_roadmaps` & `roadmap_tasks`
| Table | Key Columns | Constraints | Notes |
| --- | --- | --- | --- |
| `career_roadmaps` | `id uuid PK`, `account_id uuid NOT NULL`, `student_profile_id uuid NOT NULL`, `title text NOT NULL`, `target_category text`, `target_opportunity_id text NULL REFERENCES opportunities(id) ON DELETE SET NULL`, `summary text NOT NULL DEFAULT ''`, `created_at`, `updated_at` | `FK (account_id) -> auth.users(id)`, `FK (student_profile_id) -> student_profiles(id) ON DELETE CASCADE` | Structured multi-step preparation roadmaps |
| `roadmap_tasks` | `id uuid PK`, `account_id uuid NOT NULL`, `student_profile_id uuid NOT NULL`, `roadmap_id uuid NOT NULL REFERENCES career_roadmaps(id) ON DELETE CASCADE`, `learning_resource_id text NULL REFERENCES learning_resources(id) ON DELETE SET NULL`, `title text NOT NULL`, `action_type text CHECK (action_type IN ('learn', 'project', 'document', 'practice'))`, `position integer NOT NULL DEFAULT 0`, `completed boolean NOT NULL DEFAULT false`, `due_date date NULL`, `updated_at` | Same `account_id` & `student_profile_id` ownership | Ordered tasks inside a roadmap |

#### `portfolio_settings`
| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `student_profile_id` | `uuid` | `PRIMARY KEY REFERENCES student_profiles(id) ON DELETE CASCADE` | 1:1 with `student_profiles` |
| `account_id` | `uuid` | `NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE` | |
| `is_published` | `boolean` | `NOT NULL DEFAULT false` | Default private (safe for minors) |
| `public_slug` | `text` | `UNIQUE` | Validated lowercase `[a-z0-9-]` |
| `headline` | `text` | `NOT NULL DEFAULT ''` | |
| `bio` | `text` | `NOT NULL DEFAULT ''` | |
| `show_skills` | `boolean` | `NOT NULL DEFAULT true` | |
| `show_projects` | `boolean` | `NOT NULL DEFAULT true` | |
| `show_institution` | `boolean` | `NOT NULL DEFAULT false` | Opt-in only |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |

---

## 3. Relationships, Foreign Keys & Cross-Account Integrity

To prevent **confused-deputy / active-profile-switch bypasses** (where a malicious client supplies their own `account_id` alongside someone else's `student_profile_id`), every profile-owned child table enforces **composite foreign keys** or RLS checks verifying the referenced `student_profile_id` belongs to `account_id`:
- Add `UNIQUE (id, account_id)` on `student_profiles`.
- On every child table (`student_skills`, `student_interests`, `student_goals`, `saved_opportunities`, `applications`, `learning_progress`, `career_roadmaps`, `roadmap_tasks`, `portfolio_settings`), define:
  ```sql
  FOREIGN KEY (student_profile_id, account_id)
    REFERENCES student_profiles (id, account_id)
    ON DELETE CASCADE
  ```
- This guarantees **at the database constraint level** that a row can never link `account A` to `profile B` owned by `account B`.

---

## 4. Account / Profile Entity Relationship Diagram

```mermaid
erDiagram
  AUTH_USERS ||--o{ STUDENT_PROFILES : "owns (account_id)"
  AUTH_USERS ||--o| ACCOUNT_ROLES : "has server role"
  STUDENT_PROFILES ||--o{ STUDENT_SKILLS : "has"
  STUDENT_PROFILES ||--o{ STUDENT_INTERESTS : "has"
  STUDENT_PROFILES ||--o{ STUDENT_GOALS : "has"
  STUDENT_PROFILES ||--o{ SAVED_OPPORTUNITIES : "bookmarks"
  STUDENT_PROFILES ||--o{ APPLICATIONS : "tracks"
  STUDENT_PROFILES ||--o{ LEARNING_PROGRESS : "completes"
  STUDENT_PROFILES ||--o{ CAREER_ROADMAPS : "builds"
  STUDENT_PROFILES ||--o| PORTFOLIO_SETTINGS : "publishes (opt-in)"
  CAREER_ROADMAPS ||--o{ ROADMAP_TASKS : "contains"
  STUDENT_GOALS ||--o{ LEARNING_PROGRESS : "tracks tasks"
  OPPORTUNITIES ||--o{ SAVED_OPPORTUNITIES : "referenced by"
  OPPORTUNITIES ||--o{ APPLICATIONS : "tracked in"
  OPPORTUNITIES ||--o{ ADMIN_AUDIT_LOGS : "audited in"
  LEARNING_RESOURCES ||--o{ ROADMAP_TASKS : "linked to"
  LEARNING_RESOURCES ||--o{ LEARNING_PROGRESS : "linked to"
```

---

## 5. Row Level Security (RLS) Policy Design

Enable RLS on **all** tables (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY;`).

1. **Account-Owned Tables (`student_profiles` & all child tables):**
   - `SELECT / INSERT / UPDATE / DELETE`:
     ```sql
     USING (account_id = auth.uid())
     WITH CHECK (account_id = auth.uid())
     ```
   - Combined with the composite FK `(student_profile_id, account_id) -> student_profiles(id, account_id)`, changing the active profile in React state can **never** expose or mutate another account's profile or records.
   - To enforce per-profile separation inside the same account, all client queries **must** filter by `.eq('student_profile_id', activeProfileId)` in addition to RLS enforcing `account_id = auth.uid()`.
2. **Shared Catalogues (`opportunities`, `learning_resources`):**
   - Public `SELECT`:
     - Non-admins see only `WHERE is_archived = false`.
   - Admin/Curator `INSERT / UPDATE / DELETE`:
     - Checked via `EXISTS (SELECT 1 FROM account_roles WHERE account_id = auth.uid() AND role IN ('admin', 'curator'))`.
     - **Never** check `auth.jwt() -> 'user_metadata'` (which users can edit via `supabase.auth.updateUser`).
3. **`account_roles` & `admin_audit_logs`:**
   - `account_roles`: `SELECT` own row only (`account_id = auth.uid()`); **no** client `INSERT`/`UPDATE`/`DELETE` policies (`service_role` / SQL migrations only).
   - `admin_audit_logs`: `SELECT`/`INSERT` restricted to `account_roles.role IN ('admin', 'curator')`; no `UPDATE`/`DELETE`.
4. **Public Portfolio Access (`portfolio_settings` + public view):**
   - Direct table access on `student_profiles` and `portfolio_settings` remains private (`account_id = auth.uid()`).
   - Expose a narrow, security-invoker or `SECURITY DEFINER` RPC / SQL view `public_portfolios` returning **only** `public_slug`, `headline`, `bio`, conditionally `institution` (if `show_institution = true`), `skills` (if `show_skills = true`), and `experience_projects` (if `show_projects = true`) **only when `is_published = true`**. Never expose `contact_email`, `academic_score_value`, `location`, `applications`, or `personal_notes`.

---

## 6. Index Recommendations

- `student_profiles(account_id)` — fast profile list & switcher load on login.
- `student_skills(student_profile_id)`, `student_interests(student_profile_id)`, `student_goals(student_profile_id)`.
- `saved_opportunities(student_profile_id, created_at DESC)`.
- `applications(student_profile_id, status, updated_at DESC)`.
- `learning_progress(student_profile_id, goal_id)`.
- `roadmap_tasks(roadmap_id, position)`.
- `opportunities(is_archived, verification_status, deadline)` — fast Discover & Dashboard deadline queries.
- `opportunities USING GIN (required_skills)`, `opportunities USING GIN (education_stages)` — fast catalogue filtering.
- `portfolio_settings(public_slug) WHERE is_published = true` — fast public portfolio lookup.

---

## 7. Gradual Migration Strategy

1. **Phase A — Additive Supabase Setup (Zero Prod Impact):**
   - Apply PostgreSQL schema + RLS policies + seed the 17 baseline `opportunities` records in Supabase.
   - Keep current production `localStorage` + `OPPORTUNITIES_CATALOGUE` fallback working if user is not signed in.
2. **Phase B — Dual-Mode Auth & Profile Bootstrap:**
   - Wire `AuthPage.tsx` to Supabase Auth (`signUp`, `signInWithPassword`, `signOut`, `onAuthStateChange`) using `src/lib/supabase.ts`.
   - On first authenticated sign-in, if `student_profiles` has 0 rows for `account_id`, offer a **one-time opt-in import** from `localStorage` (`opportune_*_v2`, `opportune_personal_learning_v1`).
   - **Demo Isolation:** Explicitly skip importing `DEMO_PROFILE` (or records flagged default demo) unless the user edited them, and mark imported/created records with real `account_id` + new UUIDs so demo data never masquerades as an authenticated account.
   - Use `UPSERT ... ON CONFLICT (student_profile_id, opportunity_id) DO NOTHING` / `ON CONFLICT (student_profile_id, normalized_key) DO NOTHING` to prevent duplicates on retries.
3. **Phase C — Switch Reads/Writes & Validate:**
   - Run all payloads through existing `sanitizeAndValidateProfile()` and `sanitizeAndValidateOpportunity()` before Supabase writes.
   - Keep `localStorage` as an optional read-only offline cache (scoped by `account_id:profile_id` key prefix to prevent cross-account leakage on shared devices!).
4. **Backup & Rollback:**
   - Enable Supabase daily automated backups / PITR before cutover.
   - Feature-flag Supabase persistence (`VITE_USE_SUPABASE_BACKEND=true`) during rollout so disabling the flag reverts cleanly to the current stable static + `localStorage` + `/api/assistant` app without data loss.

---

## 8. Security Risks and Mitigations

| Risk | Mitigation |
| --- | --- |
| **Shared-device `localStorage` leakage** between two students logging in on the same browser | Clear cached student state on `signOut()`, and namespace any offline cache keys by `${accountId}:${profileId}`. |
| **Profile-switching IDOR** (passing another user's `student_profile_id`) | Composite FK `(student_profile_id, account_id) -> student_profiles(id, account_id)` + RLS `account_id = auth.uid()`. |
| **Privilege escalation via JWT `user_metadata`** | Store admin/curator roles strictly in `account_roles` table with no client write policies. |
| **Minor PII exposure via public portfolios** | `portfolio_settings.is_published` defaults to `false`; public view omits `contact_email`, `academic_score_value`, `location`, and `personal_notes`. |
| **Unverified client-supplied context to `/api/assistant`** | Once data is in Supabase, pass authenticated JWT + `opportunityId` / `studentProfileId` to `/api/assistant` and fetch verified data server-side. |

---

## 9. Files Needing Modification During Implementation

- **Database & Seed:** New `supabase/migrations/*.sql` (schema, RLS, indexes, `public_portfolios` view, seed script for 17 baseline opportunities).
- **Auth & Context:** `src/pages/AuthPage.tsx`, `src/app/OpportuneContext.tsx`, `src/app/usePersonalLearning.ts`, `src/lib/storage/persistence.ts`, `src/lib/storage/personalLearning.ts`.
- **Profile & Portfolio:** `src/types/student.ts`, `src/pages/ProfilePage.tsx`, `src/components/profile/MySkillsManager.tsx`, `src/components/navigation/Sidebar.tsx` (active profile switcher + sign-out + role-aware Admin link).
- **Catalogue & Admin:** `src/pages/AdminPage.tsx`, `src/pages/DiscoverPage.tsx`, `src/pages/OpportunityDetailPage.tsx`, `src/pages/DashboardPage.tsx`, `src/pages/TrackerPage.tsx`.
- **AI Assistant:** `api/assistant.ts` & `server/assistantHandler.ts` (verify Supabase JWT + rate limit).

---

## 10. Decisions Requiring Confirmation

1. **Maximum profiles per account:** Should we cap student profiles per account (e.g., max `5` profiles via a DB trigger or app check) to prevent abuse?
2. **Email verification policy for minors:** Should Supabase Auth require email confirmation before sign-in, and should `contact_email` on child profiles remain optional for under-18 students?
3. **Public portfolio feature scope:** Should `portfolio_settings` be included in the initial Supabase migration immediately or deferred until the dedicated Portfolio UI phase?
4. **Local SQLite (`server/sqliteApiPlugin.ts`) deprecation:** Once Supabase is wired, should `sqliteApiPlugin.ts` be retired or kept solely as an offline dev fallback?


---

## 8. Phase 2F.3 Opportunity Lifecycle & Data Quality Schema Extension

*(Executed on staging `opportune-staging` on 3 December 2026 via `supabase/migrations/20261203154800_add_opportunity_lifecycle_fields.sql`; production remains untouched.)*

### 8.1 Additive Columns on `public.opportunities`
- `cycle_open_date` (`date NULL`): Explicit application opening date for `upcoming` cycle evaluation.
- `cycle_label` (`text NOT NULL DEFAULT ''`): Human-readable cycle identifier (e.g., `'2027 Cycle (Closed)'`, `'Monthly Window (1st–10th)'`).
- `is_recurring` (`boolean NOT NULL DEFAULT false`): Distinguishes permanent recurring programmes from one-off events.
- `recurrence_pattern` (`text NOT NULL DEFAULT 'none'`): One of `'none'`, `'monthly_window'`, `'quarterly'`, `'annual'`, `'rolling'`.
- `recurrence_config` (`jsonb NOT NULL DEFAULT '{}'::jsonb`): Structured rule parameters (e.g., `{"openDay": 1, "closeDay": 10}` for `monthly_window`).
- `deadline_confidence` (`text NOT NULL DEFAULT 'unknown'`): One of `'verified_fixed_date'`, `'recurring_window'`, `'rolling'`, `'cycle_closed_awaiting_next'`, `'unknown'`.
- `verification_notes` (`text NOT NULL DEFAULT ''`): Curator notes supporting `verification_status` and `last_checked_at`.

### 8.2 Expanded `verification_status`, Backfill Safety & Compatibility
- Validates the exact single-column `verification_status` `CHECK` constraint definition via `pg_get_constraintdef` (recognizing only the original 4-value or expanded 6-value normalized definitions and aborting on unexpected drift) before replacing it with `opportunities_verification_status_check` (`'official_source_checked'`, `'official_source_unverified'`, `'secondary_source_only'`, `'curated_pending'`, `'expired'` retained during transition, and `'demo_data'`), remaining safely idempotent on rerun and leaving all unrelated table constraints untouched.
- Includes a preflight `information_schema` / `pg_constraint` / `pg_indexes` schema-drift guard that validates core columns, normalized defaults, complete constraint definitions, and composite index definition before applying changes.
- Uses rerun-safe backfill guards checking all 7 lifecycle fields (`is_recurring = false AND recurrence_pattern = 'none' AND recurrence_config = '{}'::jsonb AND cycle_open_date IS NULL AND deadline_confidence = 'unknown' AND cycle_label = '' AND verification_notes = ''`) so partial or full manual curator edits are never overwritten.
- Reuses `is_archived` (`active` vs `archived`), `deadline`, `last_checked_at`, `admin_audit_logs`, and all existing RLS policies without duplicating columns or weakening account/profile isolation.
- Note: Rollback drops the 7 additive columns and is **not lossless** for lifecycle metadata written after migration.

### 8.3 Evidence Traceability & Unresolved Gaps
- **`niti-aayog-internship`**: Backfilled as `monthly_window` (`1st–10th`) based on `src/data/opportunities.ts` (`https://workforindia.niti.gov.in/`, `https://www.niti.gov.in`).
- **`iasc-insa-nasi-srfp-2027` & `iasc-srfp-2026-closed`**: Backfilled as `annual` / `cycle_closed_awaiting_next` based on `src/data/opportunities.ts` (`https://webjapps.ias.ac.in/fellowship2027/`, `https://www.ias.ac.in`) documenting consecutive 2026 (`2025-11-30`) and 2027 (`2026-11-30`) annual cycles.
- **Unresolved evidence gap**: The remaining 13 seeded real records do not yet have verified structured recurrence rules recorded in project documentation; they remain `is_recurring = false`, `recurrence_pattern = 'none'`, and `deadline_confidence = 'unknown'` until verified.


### 8.4 Phase 2F.3.3B Staging Execution & Verification Evidence (3 December 2026)
- **Target:** Supabase staging project `opportune-staging` (project ref `yuonarhgtdjgqqisglvx`, branch `main`).
- **Migration:** `supabase/migrations/20261203154800_add_opportunity_lifecycle_fields.sql` — execution result: `Success. No rows returned`.
- **Verified Database Facts:**
  - All 7 lifecycle columns (`cycle_open_date`, `cycle_label`, `is_recurring`, `recurrence_pattern`, `recurrence_config`, `deadline_confidence`, `verification_notes`) exist with expected types, nullability, and defaults.
  - All 4 targeted lifecycle `CHECK` constraints exist and pass allowed-value/object checks.
  - `idx_opportunities_lifecycle_active` exists and its normalized definition matches the expected btree index definition.
  - All 3 intended records were backfilled (`niti-aayog-internship`, `iasc-insa-nasi-srfp-2027`, `iasc-srfp-2026-closed`).
  - Existing record counts remain unchanged: `opportunities` = `16`, `saved_opportunities` = `1`, `applications` = `1`.
  - RLS remains enabled: `opportunities` (`5` policies), `saved_opportunities` (`1` policy), `applications` (`1` policy).
  - All 12 inspected triggers remain present: `opportunities` (`5`), `saved_opportunities` (`3`), `applications` (`4`).
- **Scope & Future Work:**
  - This closeout records staging database verification only; no independent live official-source verification was claimed, **production remains completely untouched**, and wiring the lifecycle engine and data-quality indicators into runtime UI/matching is deferred to **Phase 2F.3.4**.
