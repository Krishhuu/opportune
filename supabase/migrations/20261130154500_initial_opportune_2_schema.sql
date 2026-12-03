-- ============================================================================
-- Opportune 2.0 — Initial Supabase PostgreSQL Schema & Security Migration
-- Target: Fresh Supabase PostgreSQL project using Supabase Auth (auth.users)
-- Status: Revised for security review (NOT executed by coding agent)
--
-- Note on Email Verification:
--   Enforcing verified email before sign-in / JWT issuance is configured in
--   Supabase Auth settings (Confirm email = ON). SQL triggers below provision
--   the initial 'student' role and default profile when auth.users is created.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Helper Trigger Functions
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := pg_catalog.now();
  RETURN NEW;
END;
$$;

-- Prevents client updates from reassigning ownership (account_id / student_profile_id)
-- to bypass RLS or move records across accounts/profiles.
CREATE OR REPLACE FUNCTION public.prevent_ownership_reassignment()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.account_id IS DISTINCT FROM OLD.account_id THEN
    RAISE EXCEPTION 'account_id is immutable after creation'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF TG_TABLE_NAME <> 'student_profiles' THEN
    IF NEW.student_profile_id IS DISTINCT FROM OLD.student_profile_id THEN
      RAISE EXCEPTION 'student_profile_id is immutable after creation'
        USING ERRCODE = 'insufficient_privilege';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. Server-Managed Account Roles (RBAC)
-- ----------------------------------------------------------------------------

CREATE TABLE public.account_roles (
  account_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'curator', 'admin')),
  assigned_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.account_roles ENABLE ROW LEVEL SECURITY;

-- Users may read only their own role; no client INSERT/UPDATE/DELETE policies
-- or table grants exist so privilege escalation via client calls or JWT
-- user_metadata is impossible.
CREATE POLICY "Users can read own account role"
  ON public.account_roles
  FOR SELECT
  TO authenticated
  USING (account_id = auth.uid());

CREATE OR REPLACE FUNCTION public.is_admin_or_curator()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.account_roles AS ar
    WHERE ar.account_id = auth.uid()
      AND ar.role IN ('admin', 'curator')
  );
$$;

-- ----------------------------------------------------------------------------
-- 3. Shared Public Catalogues (Opportunities, Learning Resources, Audit Logs)
-- ----------------------------------------------------------------------------

CREATE TABLE public.opportunities (
  id text PRIMARY KEY CHECK (id ~ '^[a-z0-9-]+$' AND char_length(id) BETWEEN 3 AND 80),
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 3 AND 160),
  organization text NOT NULL CHECK (char_length(trim(organization)) BETWEEN 2 AND 140),
  category text NOT NULL CHECK (
    category IN (
      'Scholarship',
      'Internship',
      'Hackathon',
      'Competition',
      'Fellowship',
      'Research',
      'Learning Program',
      'Mentorship'
    )
  ),
  summary text NOT NULL CHECK (char_length(trim(summary)) >= 10),
  description text NOT NULL,
  education_stages text[] NOT NULL DEFAULT '{}',
  eligibility_criteria jsonb NOT NULL DEFAULT '[]'::jsonb,
  required_skills text[] NOT NULL DEFAULT '{}',
  experience_recommended boolean NOT NULL DEFAULT false,
  benefits text[] NOT NULL DEFAULT '{}',
  deadline date,
  deadline_note text NOT NULL DEFAULT '',
  location text,
  mode text CHECK (mode IS NULL OR mode IN ('Remote', 'In-person', 'Hybrid')),
  official_url text CHECK (official_url IS NULL OR official_url ~ '^https://'),
  source_name text NOT NULL DEFAULT 'Not specified',
  source_url text CHECK (source_url IS NULL OR source_url ~ '^https://'),
  verification_status text NOT NULL DEFAULT 'curated_pending' CHECK (
    verification_status IN (
      'official_source_checked',
      'curated_pending',
      'expired',
      'demo_data'
    )
  ),
  last_checked_at date,
  is_demo boolean NOT NULL DEFAULT false,
  funding_type text NOT NULL DEFAULT 'Not specified' CHECK (
    funding_type IN ('Funded / Stipend', 'Free / Unpaid', 'Not specified')
  ),
  readiness_tags text[] NOT NULL DEFAULT '{}',
  interest_tags text[] NOT NULL DEFAULT '{}',
  is_archived boolean NOT NULL DEFAULT false,
  archived_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.opportunities ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER opportunities_touch_updated_at
  BEFORE UPDATE ON public.opportunities
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_updated_at();

-- Public & anonymous visitors read only non-archived listings without invoking
-- admin helper functions; authenticated users also see archived rows if admin/curator.
CREATE POLICY "Anon can read non-archived opportunities"
  ON public.opportunities
  FOR SELECT
  TO anon
  USING (is_archived = false);

CREATE POLICY "Authenticated can read opportunities"
  ON public.opportunities
  FOR SELECT
  TO authenticated
  USING (is_archived = false OR public.is_admin_or_curator());

CREATE POLICY "Admins and curators can insert opportunities"
  ON public.opportunities
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin_or_curator());

CREATE POLICY "Admins and curators can update opportunities"
  ON public.opportunities
  FOR UPDATE
  TO authenticated
  USING (public.is_admin_or_curator())
  WITH CHECK (public.is_admin_or_curator());

CREATE POLICY "Admins and curators can delete opportunities"
  ON public.opportunities
  FOR DELETE
  TO authenticated
  USING (public.is_admin_or_curator());

CREATE TABLE public.learning_resources (
  id text PRIMARY KEY CHECK (id ~ '^[a-z0-9-]+$' AND char_length(id) BETWEEN 3 AND 80),
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 3 AND 160),
  provider text NOT NULL CHECK (char_length(trim(provider)) BETWEEN 2 AND 120),
  resource_url text NOT NULL CHECK (resource_url ~ '^https://'),
  skill_tags text[] NOT NULL DEFAULT '{}',
  education_stages text[] NOT NULL DEFAULT '{}',
  cost_type text NOT NULL DEFAULT 'Free' CHECK (cost_type IN ('Free', 'Freemium', 'Paid')),
  verification_status text NOT NULL DEFAULT 'curated_pending' CHECK (
    verification_status IN ('official_source_checked', 'curated_pending', 'expired', 'demo_data')
  ),
  is_archived boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.learning_resources ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER learning_resources_touch_updated_at
  BEFORE UPDATE ON public.learning_resources
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_updated_at();

CREATE POLICY "Anon can read non-archived learning resources"
  ON public.learning_resources
  FOR SELECT
  TO anon
  USING (is_archived = false);

CREATE POLICY "Authenticated can read learning resources"
  ON public.learning_resources
  FOR SELECT
  TO authenticated
  USING (is_archived = false OR public.is_admin_or_curator());

CREATE POLICY "Admins and curators can manage learning resources"
  ON public.learning_resources
  FOR ALL
  TO authenticated
  USING (public.is_admin_or_curator())
  WITH CHECK (public.is_admin_or_curator());

-- Audit logs are append-only via trusted database triggers (no client INSERT/UPDATE/DELETE).
CREATE TABLE public.admin_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  opportunity_id text NOT NULL,
  opportunity_title text NOT NULL,
  action text NOT NULL CHECK (
    action IN (
      'created',
      'edited',
      'archived',
      'restored',
      'deleted',
      'verification_changed',
      'deadline_updated'
    )
  ),
  actor_account_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_source text NOT NULL DEFAULT 'authenticated_admin' CHECK (
    actor_source IN ('authenticated_admin', 'service_or_migration')
  ),
  details text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins and curators can read audit logs"
  ON public.admin_audit_logs
  FOR SELECT
  TO authenticated
  USING (public.is_admin_or_curator());

CREATE OR REPLACE FUNCTION public.record_opportunity_audit_log()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_source text;
  v_action text;
  v_details text;
BEGIN
  v_source := CASE WHEN v_actor IS NULL THEN 'service_or_migration' ELSE 'authenticated_admin' END;

  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.admin_audit_logs (
      opportunity_id, opportunity_title, action, actor_account_id, actor_source, details
    ) VALUES (
      NEW.id,
      NEW.title,
      'created',
      v_actor,
      v_source,
      'Created (' || NEW.verification_status || ')'
    );
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    INSERT INTO public.admin_audit_logs (
      opportunity_id, opportunity_title, action, actor_account_id, actor_source, details
    ) VALUES (
      OLD.id,
      OLD.title,
      'deleted',
      v_actor,
      v_source,
      'Hard deleted opportunity record'
    );
    RETURN OLD;
  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.is_archived = false AND NEW.is_archived = true THEN
      v_action := 'archived';
      v_details := 'Archived from public student catalogue';
    ELSIF OLD.is_archived = true AND NEW.is_archived = false THEN
      v_action := 'restored';
      v_details := 'Restored to public student catalogue';
    ELSIF OLD.verification_status IS DISTINCT FROM NEW.verification_status THEN
      v_action := 'verification_changed';
      v_details := OLD.verification_status || ' -> ' || NEW.verification_status;
    ELSIF OLD.deadline IS DISTINCT FROM NEW.deadline THEN
      v_action := 'deadline_updated';
      v_details := COALESCE(OLD.deadline::text, 'none') || ' -> ' || COALESCE(NEW.deadline::text, 'none');
    ELSE
      v_action := 'edited';
      v_details := 'Updated opportunity metadata';
    END IF;

    INSERT INTO public.admin_audit_logs (
      opportunity_id, opportunity_title, action, actor_account_id, actor_source, details
    ) VALUES (
      NEW.id,
      NEW.title,
      v_action,
      v_actor,
      v_source,
      v_details
    );
    RETURN NEW;
  END IF;

  RETURN NULL;
END;
$$;

CREATE TRIGGER opportunities_audit_trail
  AFTER INSERT OR UPDATE OR DELETE ON public.opportunities
  FOR EACH ROW
  EXECUTE FUNCTION public.record_opportunity_audit_log();

-- ----------------------------------------------------------------------------
-- 4. Student Profiles (Max 5 Profiles per Account, Concurrency-Safe)
-- ----------------------------------------------------------------------------

CREATE TABLE public.student_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT '',
  contact_email text NOT NULL DEFAULT '',
  education_stage text NOT NULL DEFAULT 'Undergraduate' CHECK (
    education_stage IN (
      'Class 9–10',
      'Class 11–12',
      'Undergraduate',
      'Postgraduate',
      'Fresh Graduate'
    )
  ),
  class_or_course text NOT NULL DEFAULT '',
  specialization text NOT NULL DEFAULT '',
  institution text NOT NULL DEFAULT '',
  graduation_year text NOT NULL DEFAULT '',
  academic_score_type text NOT NULL DEFAULT 'none' CHECK (
    academic_score_type IN ('none', 'percentage', 'cgpa_10')
  ),
  academic_score_value numeric(5,2) CHECK (
    academic_score_value IS NULL
    OR (academic_score_value >= 0 AND academic_score_value <= 100)
  ),
  experience_projects jsonb NOT NULL DEFAULT '[]'::jsonb,
  preferred_categories text[] NOT NULL DEFAULT '{}',
  location text NOT NULL DEFAULT '',
  preferred_mode text NOT NULL DEFAULT 'Any' CHECK (
    preferred_mode IN ('Remote', 'In-person', 'Hybrid', 'Any')
  ),
  funding_focus text NOT NULL DEFAULT 'Any' CHECK (
    funding_focus IN ('Any', 'Funded / Stipend', 'Free to Apply')
  ),
  availability text NOT NULL DEFAULT '',
  is_default boolean NOT NULL DEFAULT false,
  onboarded boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT student_profiles_id_account_unique UNIQUE (id, account_id)
);

ALTER TABLE public.student_profiles ENABLE ROW LEVEL SECURITY;

-- Enforces maximum 5 profiles per authenticated account safely under concurrent requests.
CREATE OR REPLACE FUNCTION public.enforce_max_student_profiles()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  existing_count integer;
BEGIN
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext('student_profiles:' || NEW.account_id::text)
  );

  SELECT pg_catalog.count(*) INTO existing_count
  FROM public.student_profiles AS sp
  WHERE sp.account_id = NEW.account_id;

  IF existing_count >= 5 THEN
    RAISE EXCEPTION 'Maximum of 5 student profiles per account reached'
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER student_profiles_enforce_max_count
  BEFORE INSERT ON public.student_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_max_student_profiles();

CREATE TRIGGER student_profiles_prevent_owner_change
  BEFORE UPDATE ON public.student_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_ownership_reassignment();

CREATE TRIGGER student_profiles_touch_updated_at
  BEFORE UPDATE ON public.student_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_updated_at();

CREATE POLICY "Accounts can manage own student profiles"
  ON public.student_profiles
  FOR ALL
  TO authenticated
  USING (account_id = auth.uid())
  WITH CHECK (account_id = auth.uid());

-- Server-side signup provisioning: assigns the initial 'student' role, creates
-- the account's first default profile, and initializes unpublished portfolio_settings
-- atomically in the same transaction. Never trusts client user_metadata for roles.
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_profile_id uuid;
BEGIN
  INSERT INTO public.account_roles (account_id, role)
  VALUES (NEW.id, 'student')
  ON CONFLICT (account_id) DO NOTHING;

  INSERT INTO public.student_profiles (account_id, is_default, onboarded)
  VALUES (NEW.id, true, false)
  RETURNING id INTO v_profile_id;

  INSERT INTO public.portfolio_settings (student_profile_id, account_id, is_published)
  VALUES (v_profile_id, NEW.id, false)
  ON CONFLICT (student_profile_id) DO NOTHING;

  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_auth_user();

-- Atomically switches the active/default student profile for the authenticated account.
CREATE OR REPLACE FUNCTION public.switch_default_student_profile(p_profile_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_account_id uuid := auth.uid();
  v_owned boolean;
BEGIN
  IF v_account_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext('student_profiles:' || v_account_id::text)
  );

  SELECT EXISTS (
    SELECT 1
    FROM public.student_profiles AS sp
    WHERE sp.id = p_profile_id
      AND sp.account_id = v_account_id
  ) INTO v_owned;

  IF NOT v_owned THEN
    RAISE EXCEPTION 'Student profile not found for authenticated account'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  UPDATE public.student_profiles
  SET is_default = false
  WHERE account_id = v_account_id
    AND is_default = true
    AND id <> p_profile_id;

  UPDATE public.student_profiles
  SET is_default = true
  WHERE id = p_profile_id
    AND account_id = v_account_id;

  RETURN p_profile_id;
END;
$$;

-- ----------------------------------------------------------------------------
-- 5. Profile-Scoped Private Student Data Tables
-- ----------------------------------------------------------------------------

CREATE TABLE public.student_skills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  student_profile_id uuid NOT NULL,
  skill_name text NOT NULL CHECK (char_length(trim(skill_name)) BETWEEN 1 AND 100),
  normalized_key text NOT NULL CHECK (char_length(trim(normalized_key)) BETWEEN 1 AND 100),
  level text NOT NULL DEFAULT 'Beginner' CHECK (level IN ('Beginner', 'Intermediate', 'Advanced')),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT student_skills_profile_owner_fk
    FOREIGN KEY (student_profile_id, account_id)
    REFERENCES public.student_profiles(id, account_id)
    ON DELETE CASCADE,
  CONSTRAINT student_skills_unique_per_profile UNIQUE (student_profile_id, normalized_key)
);

ALTER TABLE public.student_skills ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER student_skills_prevent_owner_change
  BEFORE UPDATE ON public.student_skills
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_ownership_reassignment();

CREATE TRIGGER student_skills_touch_updated_at
  BEFORE UPDATE ON public.student_skills
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_updated_at();

CREATE POLICY "Accounts can manage own profile skills"
  ON public.student_skills
  FOR ALL
  TO authenticated
  USING (account_id = auth.uid())
  WITH CHECK (account_id = auth.uid());

CREATE TABLE public.student_interests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  student_profile_id uuid NOT NULL,
  interest_label text NOT NULL CHECK (char_length(trim(interest_label)) BETWEEN 1 AND 100),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT student_interests_profile_owner_fk
    FOREIGN KEY (student_profile_id, account_id)
    REFERENCES public.student_profiles(id, account_id)
    ON DELETE CASCADE,
  CONSTRAINT student_interests_unique_per_profile UNIQUE (student_profile_id, interest_label)
);

ALTER TABLE public.student_interests ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER student_interests_prevent_owner_change
  BEFORE UPDATE ON public.student_interests
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_ownership_reassignment();

CREATE POLICY "Accounts can manage own profile interests"
  ON public.student_interests
  FOR ALL
  TO authenticated
  USING (account_id = auth.uid())
  WITH CHECK (account_id = auth.uid());

CREATE TABLE public.student_goals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  student_profile_id uuid NOT NULL,
  goal_type text NOT NULL DEFAULT 'learning' CHECK (goal_type IN ('career', 'learning')),
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 160),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT student_goals_profile_owner_fk
    FOREIGN KEY (student_profile_id, account_id)
    REFERENCES public.student_profiles(id, account_id)
    ON DELETE CASCADE,
  CONSTRAINT student_goals_composite_unique UNIQUE (id, student_profile_id, account_id)
);

ALTER TABLE public.student_goals ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER student_goals_prevent_owner_change
  BEFORE UPDATE ON public.student_goals
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_ownership_reassignment();

CREATE TRIGGER student_goals_touch_updated_at
  BEFORE UPDATE ON public.student_goals
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_updated_at();

CREATE POLICY "Accounts can manage own profile goals"
  ON public.student_goals
  FOR ALL
  TO authenticated
  USING (account_id = auth.uid())
  WITH CHECK (account_id = auth.uid());

-- Preserves student saved/application history even if a catalogue record is hard-deleted
-- (soft-archiving via opportunities.is_archived = true is preferred).
CREATE TABLE public.saved_opportunities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  student_profile_id uuid NOT NULL,
  opportunity_id text REFERENCES public.opportunities(id) ON DELETE SET NULL,
  opportunity_ref text NOT NULL,
  opportunity_title_snapshot text NOT NULL DEFAULT '',
  opportunity_org_snapshot text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT saved_opportunities_profile_owner_fk
    FOREIGN KEY (student_profile_id, account_id)
    REFERENCES public.student_profiles(id, account_id)
    ON DELETE CASCADE,
  CONSTRAINT saved_opportunities_unique_per_profile UNIQUE (student_profile_id, opportunity_ref)
);

ALTER TABLE public.saved_opportunities ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER saved_opportunities_prevent_owner_change
  BEFORE UPDATE ON public.saved_opportunities
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_ownership_reassignment();

CREATE POLICY "Accounts can manage own profile saved opportunities"
  ON public.saved_opportunities
  FOR ALL
  TO authenticated
  USING (account_id = auth.uid())
  WITH CHECK (account_id = auth.uid());

CREATE TABLE public.applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  student_profile_id uuid NOT NULL,
  opportunity_id text REFERENCES public.opportunities(id) ON DELETE SET NULL,
  opportunity_ref text NOT NULL,
  opportunity_title_snapshot text NOT NULL DEFAULT '',
  opportunity_org_snapshot text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'Interested' CHECK (
    status IN ('Interested', 'Preparing', 'Applied', 'Selected', 'Rejected')
  ),
  checklist_items jsonb NOT NULL DEFAULT '[]'::jsonb,
  personal_notes text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT applications_profile_owner_fk
    FOREIGN KEY (student_profile_id, account_id)
    REFERENCES public.student_profiles(id, account_id)
    ON DELETE CASCADE,
  CONSTRAINT applications_unique_per_profile UNIQUE (student_profile_id, opportunity_ref)
);

ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER applications_prevent_owner_change
  BEFORE UPDATE ON public.applications
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_ownership_reassignment();

CREATE TRIGGER applications_touch_updated_at
  BEFORE UPDATE ON public.applications
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_updated_at();

-- Snapshot semantics & tamper protection (no custom GUC):
--   opportunity_title_snapshot and opportunity_org_snapshot are populated strictly
--   from public.opportunities on INSERT (client-supplied snapshot fields are ignored).
--   On UPDATE, direct client calls (pg_trigger_depth() = 1) preserve OLD snapshots
--   when opportunity_id is unchanged; nested trusted trigger calls from
--   opportunities_preserve_student_history (pg_trigger_depth() > 1) or changes to
--   a non-null opportunity_id always re-read title/org directly from
--   public.opportunities rather than trusting NEW.* values.
CREATE OR REPLACE FUNCTION public.sync_opportunity_snapshot()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_title text;
  v_org text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.opportunity_id IS NULL THEN
      RAISE EXCEPTION 'opportunity_id is required when creating a saved or tracked record'
        USING ERRCODE = 'not_null_violation';
    END IF;

    NEW.opportunity_ref := NEW.opportunity_id;
    SELECT o.title, o.organization INTO v_title, v_org
    FROM public.opportunities AS o
    WHERE o.id = NEW.opportunity_id;

    NEW.opportunity_title_snapshot := COALESCE(v_title, '');
    NEW.opportunity_org_snapshot := COALESCE(v_org, '');
    RETURN NEW;
  END IF;

  -- UPDATE path: preserve immutable opportunity_ref unless opportunity_id changed.
  NEW.opportunity_ref := OLD.opportunity_ref;

  IF NEW.opportunity_id IS NOT NULL AND (
    NEW.opportunity_id IS DISTINCT FROM OLD.opportunity_id
    OR pg_catalog.pg_trigger_depth() > 1
  ) THEN
    NEW.opportunity_ref := NEW.opportunity_id;
    SELECT o.title, o.organization INTO v_title, v_org
    FROM public.opportunities AS o
    WHERE o.id = NEW.opportunity_id;
    NEW.opportunity_title_snapshot := COALESCE(v_title, OLD.opportunity_title_snapshot);
    NEW.opportunity_org_snapshot := COALESCE(v_org, OLD.opportunity_org_snapshot);
  ELSE
    NEW.opportunity_title_snapshot := OLD.opportunity_title_snapshot;
    NEW.opportunity_org_snapshot := OLD.opportunity_org_snapshot;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER saved_opportunities_sync_snapshot
  BEFORE INSERT OR UPDATE ON public.saved_opportunities
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_opportunity_snapshot();

CREATE TRIGGER applications_sync_snapshot
  BEFORE INSERT OR UPDATE ON public.applications
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_opportunity_snapshot();

CREATE OR REPLACE FUNCTION public.preserve_opportunity_snapshots_before_delete()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  UPDATE public.saved_opportunities
  SET opportunity_title_snapshot = OLD.title,
      opportunity_org_snapshot = OLD.organization
  WHERE opportunity_id = OLD.id;

  UPDATE public.applications
  SET opportunity_title_snapshot = OLD.title,
      opportunity_org_snapshot = OLD.organization
  WHERE opportunity_id = OLD.id;

  RETURN OLD;
END;
$$;

CREATE TRIGGER opportunities_preserve_student_history
  BEFORE DELETE ON public.opportunities
  FOR EACH ROW
  EXECUTE FUNCTION public.preserve_opportunity_snapshots_before_delete();

CREATE POLICY "Accounts can manage own profile applications"
  ON public.applications
  FOR ALL
  TO authenticated
  USING (account_id = auth.uid())
  WITH CHECK (account_id = auth.uid());

CREATE TABLE public.learning_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  student_profile_id uuid NOT NULL,
  goal_id uuid,
  learning_resource_id text REFERENCES public.learning_resources(id) ON DELETE SET NULL,
  step_key text NOT NULL CHECK (char_length(trim(step_key)) BETWEEN 1 AND 120),
  title text NOT NULL DEFAULT '',
  completed boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT learning_progress_profile_owner_fk
    FOREIGN KEY (student_profile_id, account_id)
    REFERENCES public.student_profiles(id, account_id)
    ON DELETE CASCADE,
  CONSTRAINT learning_progress_goal_owner_fk
    FOREIGN KEY (goal_id, student_profile_id, account_id)
    REFERENCES public.student_goals(id, student_profile_id, account_id)
    ON DELETE CASCADE,
  CONSTRAINT learning_progress_unique_per_profile UNIQUE (student_profile_id, step_key)
);

ALTER TABLE public.learning_progress ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER learning_progress_prevent_owner_change
  BEFORE UPDATE ON public.learning_progress
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_ownership_reassignment();

CREATE TRIGGER learning_progress_touch_updated_at
  BEFORE UPDATE ON public.learning_progress
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_updated_at();

CREATE POLICY "Accounts can manage own profile learning progress"
  ON public.learning_progress
  FOR ALL
  TO authenticated
  USING (account_id = auth.uid())
  WITH CHECK (account_id = auth.uid());

CREATE TABLE public.career_roadmaps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  student_profile_id uuid NOT NULL,
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 160),
  target_category text,
  target_opportunity_id text REFERENCES public.opportunities(id) ON DELETE SET NULL,
  summary text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT career_roadmaps_profile_owner_fk
    FOREIGN KEY (student_profile_id, account_id)
    REFERENCES public.student_profiles(id, account_id)
    ON DELETE CASCADE,
  CONSTRAINT career_roadmaps_composite_unique UNIQUE (id, student_profile_id, account_id)
);

ALTER TABLE public.career_roadmaps ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER career_roadmaps_prevent_owner_change
  BEFORE UPDATE ON public.career_roadmaps
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_ownership_reassignment();

CREATE TRIGGER career_roadmaps_touch_updated_at
  BEFORE UPDATE ON public.career_roadmaps
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_updated_at();

CREATE POLICY "Accounts can manage own profile roadmaps"
  ON public.career_roadmaps
  FOR ALL
  TO authenticated
  USING (account_id = auth.uid())
  WITH CHECK (account_id = auth.uid());

CREATE TABLE public.roadmap_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  student_profile_id uuid NOT NULL,
  roadmap_id uuid NOT NULL,
  learning_resource_id text REFERENCES public.learning_resources(id) ON DELETE SET NULL,
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 200),
  action_type text NOT NULL DEFAULT 'learn' CHECK (
    action_type IN ('learn', 'project', 'document', 'practice')
  ),
  position integer NOT NULL DEFAULT 0 CHECK (position >= 0),
  completed boolean NOT NULL DEFAULT false,
  due_date date,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT roadmap_tasks_profile_owner_fk
    FOREIGN KEY (student_profile_id, account_id)
    REFERENCES public.student_profiles(id, account_id)
    ON DELETE CASCADE,
  CONSTRAINT roadmap_tasks_roadmap_owner_fk
    FOREIGN KEY (roadmap_id, student_profile_id, account_id)
    REFERENCES public.career_roadmaps(id, student_profile_id, account_id)
    ON DELETE CASCADE
);

ALTER TABLE public.roadmap_tasks ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER roadmap_tasks_prevent_owner_change
  BEFORE UPDATE ON public.roadmap_tasks
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_ownership_reassignment();

CREATE TRIGGER roadmap_tasks_touch_updated_at
  BEFORE UPDATE ON public.roadmap_tasks
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_updated_at();

CREATE POLICY "Accounts can manage own profile roadmap tasks"
  ON public.roadmap_tasks
  FOR ALL
  TO authenticated
  USING (account_id = auth.uid())
  WITH CHECK (account_id = auth.uid());

-- ----------------------------------------------------------------------------
-- 6. Portfolio Settings & Privacy-Safe Public Portfolio Projection
-- ----------------------------------------------------------------------------

CREATE TABLE public.portfolio_settings (
  student_profile_id uuid PRIMARY KEY,
  account_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  is_published boolean NOT NULL DEFAULT false,
  public_slug text UNIQUE CHECK (
    public_slug IS NULL
    OR (
      public_slug = pg_catalog.lower(public_slug)
      AND public_slug ~ '^[a-z0-9](?:[a-z0-9-]{1,60}[a-z0-9])?$'
    )
  ),
  headline text NOT NULL DEFAULT '',
  bio text NOT NULL DEFAULT '',
  show_skills boolean NOT NULL DEFAULT true,
  show_projects boolean NOT NULL DEFAULT true,
  show_institution boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT portfolio_settings_profile_owner_fk
    FOREIGN KEY (student_profile_id, account_id)
    REFERENCES public.student_profiles(id, account_id)
    ON DELETE CASCADE
);

ALTER TABLE public.portfolio_settings ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.normalize_portfolio_slug()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.public_slug IS NOT NULL THEN
    NEW.public_slug := NULLIF(
      pg_catalog.lower(pg_catalog.btrim(NEW.public_slug)),
      ''
    );
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER portfolio_settings_normalize_slug
  BEFORE INSERT OR UPDATE ON public.portfolio_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.normalize_portfolio_slug();

CREATE TRIGGER portfolio_settings_prevent_owner_change
  BEFORE UPDATE ON public.portfolio_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_ownership_reassignment();

CREATE TRIGGER portfolio_settings_touch_updated_at
  BEFORE UPDATE ON public.portfolio_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_updated_at();

CREATE POLICY "Accounts can manage own portfolio settings"
  ON public.portfolio_settings
  FOR ALL
  TO authenticated
  USING (account_id = auth.uid())
  WITH CHECK (account_id = auth.uid());

-- Narrow public projection RPC: exposes ONLY explicitly published portfolio fields
-- for a single normalized slug when is_published = true. Never exposes
-- contact_email, academic_score_value, location, applications, or personal_notes.
CREATE OR REPLACE FUNCTION public.get_public_portfolio(p_slug text)
RETURNS TABLE (
  public_slug text,
  display_name text,
  education_stage text,
  headline text,
  bio text,
  institution text,
  experience_projects jsonb,
  skills jsonb,
  updated_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    ps.public_slug,
    sp.display_name,
    sp.education_stage,
    ps.headline,
    ps.bio,
    CASE WHEN ps.show_institution THEN sp.institution ELSE NULL END AS institution,
    CASE
      WHEN ps.show_projects AND pg_catalog.jsonb_typeof(sp.experience_projects) = 'array' THEN COALESCE(
        (
          SELECT pg_catalog.jsonb_agg(
            CASE
              WHEN pg_catalog.jsonb_typeof(proj.elem) = 'string' THEN proj.elem
              WHEN pg_catalog.jsonb_typeof(proj.elem) = 'object' THEN pg_catalog.jsonb_strip_nulls(
                pg_catalog.jsonb_build_object(
                  'title', CASE
                    WHEN pg_catalog.jsonb_typeof(proj.elem -> 'title') = 'string'
                    THEN proj.elem -> 'title'
                    ELSE NULL
                  END,
                  'summary', CASE
                    WHEN pg_catalog.jsonb_typeof(proj.elem -> 'summary') = 'string'
                    THEN proj.elem -> 'summary'
                    ELSE NULL
                  END,
                  'description', CASE
                    WHEN pg_catalog.jsonb_typeof(proj.elem -> 'description') = 'string'
                    THEN proj.elem -> 'description'
                    ELSE NULL
                  END,
                  'url', CASE
                    WHEN pg_catalog.jsonb_typeof(proj.elem -> 'url') = 'string'
                     AND (proj.elem ->> 'url') ~ '^https://'
                    THEN proj.elem -> 'url'
                    ELSE NULL
                  END,
                  'role', CASE
                    WHEN pg_catalog.jsonb_typeof(proj.elem -> 'role') = 'string'
                    THEN proj.elem -> 'role'
                    ELSE NULL
                  END,
                  'tags', CASE
                    WHEN pg_catalog.jsonb_typeof(proj.elem -> 'tags') = 'array'
                    THEN COALESCE(
                      (
                        SELECT pg_catalog.jsonb_agg(t.tag_elem)
                        FROM pg_catalog.jsonb_array_elements(proj.elem -> 'tags') AS t(tag_elem)
                        WHERE pg_catalog.jsonb_typeof(t.tag_elem) = 'string'
                      ),
                      '[]'::jsonb
                    )
                    ELSE NULL
                  END
                )
              )
              ELSE NULL
            END
          )
          FROM pg_catalog.jsonb_array_elements(sp.experience_projects) AS proj(elem)
          WHERE pg_catalog.jsonb_typeof(proj.elem) IN ('string', 'object')
        ),
        '[]'::jsonb
      )
      ELSE '[]'::jsonb
    END AS experience_projects,
    CASE
      WHEN ps.show_skills THEN COALESCE(
        (
          SELECT pg_catalog.jsonb_agg(
            pg_catalog.jsonb_build_object('skill_name', ss.skill_name, 'level', ss.level)
            ORDER BY ss.skill_name
          )
          FROM public.student_skills AS ss
          WHERE ss.student_profile_id = sp.id
            AND ss.account_id = sp.account_id
        ),
        '[]'::jsonb
      )
      ELSE '[]'::jsonb
    END AS skills,
    GREATEST(ps.updated_at, sp.updated_at) AS updated_at
  FROM public.portfolio_settings AS ps
  JOIN public.student_profiles AS sp
    ON sp.id = ps.student_profile_id
   AND sp.account_id = ps.account_id
  WHERE ps.is_published = true
    AND ps.public_slug = pg_catalog.lower(pg_catalog.btrim(p_slug))
  LIMIT 1;
$$;

-- ----------------------------------------------------------------------------
-- 7. Explicit Table & Function Privilege Hardening
-- ----------------------------------------------------------------------------

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;

-- Anonymous visitors may only read non-archived public catalogues via RLS
-- and execute public.get_public_portfolio(text).
GRANT SELECT ON public.opportunities TO anon, authenticated;
GRANT SELECT ON public.learning_resources TO anon, authenticated;

-- Authenticated accounts: admin/curator write gates remain enforced by RLS.
GRANT INSERT, UPDATE, DELETE ON public.opportunities TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.learning_resources TO authenticated;
GRANT SELECT ON public.account_roles TO authenticated;
GRANT SELECT ON public.admin_audit_logs TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.student_profiles,
  public.student_skills,
  public.student_interests,
  public.student_goals,
  public.saved_opportunities,
  public.applications,
  public.learning_progress,
  public.career_roadmaps,
  public.roadmap_tasks,
  public.portfolio_settings
TO authenticated;

-- Lock down function execution; grant only intended public/auth RPCs.
REVOKE ALL ON FUNCTION public.touch_updated_at() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.prevent_ownership_reassignment() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_admin_or_curator() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.record_opportunity_audit_log() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.enforce_max_student_profiles() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.handle_new_auth_user() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.switch_default_student_profile(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.sync_opportunity_snapshot() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.preserve_opportunity_snapshots_before_delete() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.normalize_portfolio_slug() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_public_portfolio(text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.is_admin_or_curator() TO authenticated;
GRANT EXECUTE ON FUNCTION public.switch_default_student_profile(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_portfolio(text) TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- 8. Indexes
-- ----------------------------------------------------------------------------

CREATE INDEX idx_student_profiles_account_id
  ON public.student_profiles (account_id);

-- Ensures at most one active/default profile per authenticated account.
CREATE UNIQUE INDEX idx_student_profiles_one_default_per_account
  ON public.student_profiles (account_id)
  WHERE is_default = true;

CREATE INDEX idx_student_skills_profile_id
  ON public.student_skills (student_profile_id);

CREATE INDEX idx_student_interests_profile_id
  ON public.student_interests (student_profile_id);

CREATE INDEX idx_student_goals_profile_id
  ON public.student_goals (student_profile_id);

CREATE INDEX idx_saved_opportunities_profile_created
  ON public.saved_opportunities (student_profile_id, created_at DESC);

CREATE INDEX idx_applications_profile_status_updated
  ON public.applications (student_profile_id, status, updated_at DESC);

CREATE INDEX idx_learning_progress_profile_goal
  ON public.learning_progress (student_profile_id, goal_id);

CREATE INDEX idx_career_roadmaps_profile_id
  ON public.career_roadmaps (student_profile_id);

CREATE INDEX idx_roadmap_tasks_roadmap_position
  ON public.roadmap_tasks (roadmap_id, position);

CREATE INDEX idx_opportunities_active_status_deadline
  ON public.opportunities (is_archived, verification_status, deadline);

CREATE INDEX idx_opportunities_required_skills_gin
  ON public.opportunities USING GIN (required_skills);

CREATE INDEX idx_opportunities_education_stages_gin
  ON public.opportunities USING GIN (education_stages);

CREATE INDEX idx_learning_resources_skill_tags_gin
  ON public.learning_resources USING GIN (skill_tags);

CREATE INDEX idx_portfolio_settings_published_slug
  ON public.portfolio_settings (public_slug)
  WHERE is_published = true;

CREATE INDEX idx_admin_audit_logs_created_at
  ON public.admin_audit_logs (created_at DESC);
