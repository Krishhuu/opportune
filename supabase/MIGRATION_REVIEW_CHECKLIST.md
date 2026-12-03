# Opportune 2.0 — Initial SQL Migration Security Review Checklist

**Migration File:** `supabase/migrations/20261130154500_initial_opportune_2_schema.sql`
**Status:** Revised for security review — **NOT executed or applied to Supabase**.

---

## 1. Schema, Privileges & RLS Coverage
- [ ] All 14 tables created with `ENABLE ROW LEVEL SECURITY`.
- [ ] `REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;` applied before explicit minimal grants.
- [ ] `anon` receives `SELECT` only on `opportunities` and `learning_resources` (separate `TO anon` policy `USING (is_archived = false)` that never invokes `is_admin_or_curator()`) + `EXECUTE` on `public.get_public_portfolio(text)`.
- [ ] `idx_student_profiles_one_default_per_account` partial unique index enforces at most one `is_default = true` profile per account.
- [ ] Both `SECURITY DEFINER` functions (`is_admin_or_curator`, `get_public_portfolio`, plus triggers `handle_new_auth_user`, `record_opportunity_audit_log`, `sync_opportunity_snapshot`, `preserve_opportunity_snapshots_before_delete`) use `SET search_path = ''` and fully qualified `public.*` / `pg_catalog.*` / `auth.uid()` references.
- [ ] `REVOKE ALL ON FUNCTION ... FROM PUBLIC` applied to every trigger and helper function.

## 2. Executable Validation Scenarios (Run in Isolated Test DB / Staging After Applying)

### Scenario A — Signup Provisioning & Email Verification
- **Setup:** Enable `Confirm email = ON` in Supabase Auth settings. Sign up a new user (`userA`) via `supabase.auth.signUp(...)`, optionally attempting to pass `{ data: { role: 'admin' } }` in `user_metadata`.
- **Expected:**
  - `auth.users` row triggers `on_auth_user_created` -> creates `public.account_roles` (`role = 'student'`) and 1 default `public.student_profiles` row (`is_default = true`, `onboarded = false`).
  - `userA` cannot sign in until email is confirmed (enforced by Supabase Auth config).
  - `public.is_admin_or_curator()` returns `false` despite `user_metadata.role = 'admin'`.

### Scenario B — Cross-Account Isolation
- **Setup:** Authenticate as `userA` and `userB`. Insert a profile and application (`personal_notes = 'secret'`) as `userA`.
- **Expected:**
  - Querying `student_profiles`, `applications`, `saved_opportunities`, `student_skills`, or `portfolio_settings` as `userB` returns `0` rows.
  - Attempting `INSERT` as `userB` with `account_id = userB.id` and `student_profile_id = userA_profile.id` fails with foreign key violation (`*_profile_owner_fk`).

### Scenario C — Cross-Profile Isolation (Same Account)
- **Setup:** Create `profile1` and `profile2` under `userA`. Save opportunity `dst-inspire-she` under `profile1` and `sih-india-hackathon` under `profile2`.
- **Expected:**
  - Filtering by `student_profile_id = profile1.id` returns only `dst-inspire-she`; switching active profile to `profile2.id` returns only `sih-india-hackathon`.
  - Attempting to link a `learning_progress` row on `profile2` to a `goal_id` owned by `profile1` fails via `learning_progress_goal_owner_fk`.

### Scenario D — Ownership Reassignment Rejection
- **Setup:** As `userA`, execute `UPDATE public.student_profiles SET account_id = userB.id WHERE id = profile1.id` and `UPDATE public.applications SET student_profile_id = profile2.id WHERE ...`.
- **Expected:** Both fail with `insufficient_privilege` from `prevent_ownership_reassignment()`.

### Scenario E — Admin Privilege Escalation & Audit-Log Integrity
- **Setup:** As `userA` (`role = 'student'`), attempt:
  1. `INSERT INTO public.account_roles (account_id, role) VALUES (auth.uid(), 'admin')`
  2. `UPDATE public.account_roles SET role = 'admin' WHERE account_id = auth.uid()`
  3. `INSERT INTO public.admin_audit_logs (...)`
  4. `INSERT INTO public.opportunities (...)`
- **Expected:** All 4 fail with PostgreSQL permission denied / RLS violation. `admin_audit_logs` rows are created exclusively by `opportunities_audit_trail` trigger when an admin mutates `public.opportunities`.

### Scenario F — Unpublished Portfolio Access & Public Portfolio Field Leakage
- **Setup:** Create `portfolio_settings` for `profile1` with `is_published = false`, `public_slug = 'Aarav-Dev'`, `show_institution = false`, and private `contact_email = 'private@example.com'`, `academic_score_value = 91.5`, `location = 'Delhi'`.
- **Expected:**
  - `normalize_portfolio_slug()` normalizes `public_slug` to `'aarav-dev'`.
  - Calling `SELECT * FROM public.get_public_portfolio('aarav-dev')` as `anon` returns `0` rows while `is_published = false`.
  - Direct `SELECT` on `public.portfolio_settings` or `public.student_profiles` as `anon` fails with permission denied.
  - After setting `is_published = true`, `get_public_portfolio('Aarav-Dev')` returns `1` row with `institution = NULL` and zero private fields (`contact_email`, `academic_score_value`, `location`, `applications`, `personal_notes` absent).

### Scenario G — Concurrent Creation of 5th and 6th Profiles
- **Setup:** `userA` has `4` profiles. Fire two concurrent `INSERT INTO public.student_profiles (account_id)` requests in parallel sessions.
- **Expected:** `pg_advisory_xact_lock` serializes both inserts; one succeeds (5th profile) and the other fails with `check_violation` (`Maximum of 5 student profiles per account reached`).

### Scenario H — Opportunity Deletion & Application History Preservation
- **Setup:** `userA` saves and creates an `applications` row (`status = 'Applied'`, `personal_notes = 'Submitted LOR'`) for `dst-inspire-she`. Then an admin hard-deletes `dst-inspire-she` from `public.opportunities`.
- **Expected:**
  - `opportunities_preserve_student_history` + `ON DELETE SET NULL` set `opportunity_id = NULL` while preserving `opportunity_ref = 'dst-inspire-she'`, `opportunity_title_snapshot`, `opportunity_org_snapshot`, `status = 'Applied'`, `checklist_items`, and `personal_notes`.
  - `admin_audit_logs` records `action = 'deleted'`.

### Scenario I — Anonymous Active Catalogue Reads & Archived Record Isolation
- **Setup:** Seed 1 active (`is_archived = false`) and 1 archived (`is_archived = true`) row in `public.opportunities` and `public.learning_resources`. Query as `anon` (no JWT).
- **Expected:**
  - `SELECT` succeeds with **zero** function-permission errors (because `TO anon` policy does not invoke `is_admin_or_curator()`).
  - Only `is_archived = false` rows are returned; archived rows return `0` rows to `anon`.

### Scenario J — Anonymous Execution Permissions for Portfolio RPC
- **Setup:** Query `SELECT * FROM public.get_public_portfolio('aarav-dev')` as `anon`, and also attempt `SELECT public.is_admin_or_curator()` as `anon`.
- **Expected:**
  - `get_public_portfolio` executes cleanly for `anon` (returning published fields only).
  - `is_admin_or_curator()` rejects `anon` with permission denied.

### Scenario K — At Most One `is_default = true` Profile per Account
- **Setup:** `userA` has `profile1` (`is_default = true`) and `profile2` (`is_default = false`).
- **Expected:**
  - Directly inserting a second default profile (`INSERT INTO public.student_profiles (account_id, is_default) VALUES (userA.id, true)`) fails with unique violation (`idx_student_profiles_one_default_per_account`).
  - Calling `SELECT public.switch_default_student_profile(profile2.id)` as `userA` succeeds.
  - Querying `SELECT count(*) FROM public.student_profiles WHERE account_id = userA.id AND is_default = true` returns exactly `1` (`profile2`).

### Scenario L — Fresh Supabase Project Execution
- **Setup:** Run `20261130154500_initial_opportune_2_schema.sql` against a clean PostgreSQL / Supabase database as `postgres` (via `supabase db reset` or SQL Editor).
- **Expected:** Migration completes cleanly with 0 syntax errors (all `COALESCE`, `NULLIF`, `GREATEST` expressions valid) and 14 RLS-enabled tables.

### Scenario M — Successful Default Profile Switching
- **Setup:** `userA` has `profile1` (`is_default = true`) and `profile2` (`is_default = false`). Call `SELECT public.switch_default_student_profile(profile2.id)` as `userA`.
- **Expected:** Returns `profile2.id`; `profile1.is_default` becomes `false` and `profile2.is_default` becomes `true` atomically without violating `idx_student_profiles_one_default_per_account`.

### Scenario N — Cross-Account Profile-Switch Rejection
- **Setup:** Authenticate as `userB` and call `SELECT public.switch_default_student_profile(userA_profile1.id)`. Also test calling as `anon`.
- **Expected:** `userB` receives `insufficient_privilege` (`Student profile not found for authenticated account`); `anon` receives function permission denied.

### Scenario O — Concurrent Default-Profile Switching
- **Setup:** `userA` fires two parallel RPC calls: `switch_default_student_profile(profile2.id)` and `switch_default_student_profile(profile3.id)`.
- **Expected:** `pg_advisory_xact_lock` serializes both calls; exactly one profile ends with `is_default = true` and zero unique-index errors occur.

### Scenario P — Automatic Portfolio Settings Creation During Signup
- **Setup:** Insert a new `auth.users` account (`userC`).
- **Expected:** `handle_new_auth_user()` atomically creates `account_roles` (`student`), `student_profiles` (`is_default = true`), and `portfolio_settings` (`student_profile_id`, `account_id`, `is_published = false`) in the same transaction.

### Scenario Q — Public Project Field Privacy & Malformed Portfolio Project JSON
- **Setup:** Populate `student_profiles.experience_projects` with mixed/malformed entries: `[{"title":"Study Planner","summary":"Web app","url":"https://example.com","tags":["React",{"leak":"obj"},123],"notes":"Private reflection","phone":"9999999999"},{"title":{"nested":"bad"},"url":"javascript:alert(1)","tags":"not-an-array"},123]` and set `is_published = true`, `show_projects = true`. Query `get_public_portfolio('...')` as `anon`.
- **Expected:**
  - Private keys (`notes`, `phone`) are stripped.
  - Scalar fields with non-string JSON types (`title: {"nested":"bad"}`), unsafe URLs (`javascript:alert(1)`), and non-array `tags` (`"not-an-array"`) are dropped (`NULL` stripped by `jsonb_strip_nulls`).
  - Non-string elements inside `tags` (`{"leak":"obj"}`, `123`) and non-string/object array items (`123`) are excluded, leaving only `"tags": ["React"]`.

### Scenario R — Snapshot Tampering, Bypass Attempts, Legitimate Updates & Pre-Delete Preservation
- **Setup:** `userA` inserts BOTH an `applications` record and a `saved_opportunities` record linked to `dst-inspire-she` (each attempting to pass forged initial values `opportunity_title_snapshot = 'Forged Insert'`, `opportunity_org_snapshot = 'Forged Org'`), confirms both rows receive authoritative initial snapshot values from `public.opportunities`, and then executes:
  1. `UPDATE public.applications SET status = 'Applied', personal_notes = 'Draft ready', opportunity_title_snapshot = 'Forged Update', opportunity_ref = 'forged-ref' WHERE ...` (and an analogous forged `UPDATE` on `public.saved_opportunities`).
  2. `SELECT pg_catalog.set_config('opportune.allow_snapshot_refresh', 'on', true); UPDATE public.applications SET opportunity_title_snapshot = 'GUC Bypass' ...`
  3. `DELETE FROM public.opportunities WHERE id = 'dst-inspire-she'` as `userA` (non-admin).
  4. `DELETE FROM public.opportunities WHERE id = 'dst-inspire-she'` as an admin (`role = 'admin'`).
- **Expected:**
  - On `INSERT`, forged snapshot fields on both `applications` and `saved_opportunities` are ignored and populated with the authoritative title and organization from `public.opportunities`.
  - On legitimate `UPDATE` (1), `status = 'Applied'` and `personal_notes = 'Draft ready'` save normally while `sync_opportunity_snapshot()` forces `opportunity_title_snapshot`, `opportunity_org_snapshot`, and `opportunity_ref` back to `OLD` on both `applications` and `saved_opportunities`.
  - Setting `opportune.allow_snapshot_refresh` (2) has zero effect (no custom GUC is trusted).
  - Non-admin `DELETE` on `public.opportunities` (3) is rejected by RLS.
  - Admin `DELETE` on `public.opportunities` (4) triggers `preserve_opportunity_snapshots_before_delete()` (`pg_trigger_depth() > 1`), refreshing snapshots directly from `public.opportunities` before `ON DELETE SET NULL` sets `opportunity_id = NULL`, preserving `opportunity_ref`, `opportunity_title_snapshot`, and `opportunity_org_snapshot` on BOTH `saved_opportunities` and `applications` (alongside `status`, `checklist_items`, and `personal_notes` on `applications`).


---

## 3. Phase 2F.3.3B — Staging Execution Record (3 December 2026)

- **Status:** **Completed on staging** (`opportune-staging`, project ref `yuonarhgtdjgqqisglvx`, branch `main`). **Production remains completely untouched; no production migration has been executed.**
- **Migration Executed:** `supabase/migrations/20261203154800_add_opportunity_lifecycle_fields.sql`
- **Execution Result:** `Success. No rows returned`

### Verified Staging Evidence
- [x] All 7 lifecycle columns exist with expected types, nullability, and defaults.
- [x] All 4 targeted lifecycle constraints exist and passed allowed-value/object checks.
- [x] `idx_opportunities_lifecycle_active` exists with exact expected normalized definition.
- [x] All 3 intended records backfilled (`niti-aayog-internship`, `iasc-insa-nasi-srfp-2027`, `iasc-srfp-2026-closed`).
- [x] Existing record counts unchanged (`opportunities`: `16`, `saved_opportunities`: `1`, `applications`: `1`).
- [x] RLS remains enabled (`opportunities`: `5` policies, `saved_opportunities`: `1` policy, `applications`: `1` policy).
- [x] All 12 inspected triggers remain present (`opportunities`: `5`, `saved_opportunities`: `3`, `applications`: `4`).

### Notes & Next Steps
- **Evidence boundary:** Verification above reflects staging database schema/backfill checks only; independent live official-source verification is not claimed here.
- **Future Phase 2F.3.4:** Runtime lifecycle engine integration (`computeOpportunityLifecycle`), data-quality UI indicators, and `supabaseCatalogue.ts` mapping updates remain future Phase 2F.3.4 work.
