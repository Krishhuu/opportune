# Opportune 2.0 — Phase 2F.3.3A Lifecycle Migration Review Checklist

**Migration File:** `supabase/migrations/20261203154800_add_opportunity_lifecycle_fields.sql`
**Status:** Prepared for **STAGING-ONLY** review — **NOT executed or applied to any database. Never run these checks against production.**

---

## 1. Pre-Migration Checks (STAGING-ONLY)
- [ ] Record existing `COUNT(*)` from `public.opportunities` (expected: `16` seeded real rows).
- [ ] Record existing `verification_status` distribution (`official_source_checked`, `curated_pending`, `expired`, `demo_data`).
- [ ] Snapshot all existing `pg_constraint` names and definitions on `public.opportunities` (including `id`, `title`, `organization`, `category`, `summary`, `mode`, `official_url`, `source_url`, `funding_type` checks) so unrelated constraint preservation can be verified post-migration.
- [ ] Snapshot existing triggers (`opportunities_touch_updated_at`, `opportunities_audit_trail`, `opportunities_preserve_student_history`).
- [ ] Record existing `COUNT(*)` from `public.saved_opportunities` and `public.applications`.

## 2. Schema Drift, Default, Constraint & Index Verification (STAGING-ONLY)
- [ ] Confirm preflight drift block passes (validating core column types/nullability and checking that any pre-existing lifecycle columns match expected types, nullability, and normalized defaults).
- [ ] Verify all 7 new columns exist on `public.opportunities` with expected types and defaults:
  - `cycle_open_date` (`date`, `NULL`)
  - `cycle_label` (`text`, `NOT NULL DEFAULT ''`)
  - `is_recurring` (`boolean`, `NOT NULL DEFAULT false`)
  - `recurrence_pattern` (`text`, `NOT NULL DEFAULT 'none'`)
  - `recurrence_config` (`jsonb`, `NOT NULL DEFAULT '{}'::jsonb`)
  - `deadline_confidence` (`text`, `NOT NULL DEFAULT 'unknown'`)
  - `verification_notes` (`text`, `NOT NULL DEFAULT ''`)
- [ ] Verify complete constraint definitions for `opportunities_recurrence_pattern_check`, `opportunities_recurrence_config_object_check`, and `opportunities_deadline_confidence_check` (confirming malformed pre-existing constraints are rejected).
- [ ] Verify **only** the single-column `verification_status` CHECK constraint was validated (matching either the original 4-value or expanded 6-value normalized definition, aborting on unexpected definitions, and staying idempotent on reruns), replaced with `opportunities_verification_status_check`, and **all unrelated CHECK constraints** from step 1 remain intact and unaltered.
- [ ] Verify `idx_opportunities_lifecycle_active` index definition (`btree (is_archived, is_demo, recurrence_pattern, deadline_confidence, deadline)`) and confirm all existing triggers (`opportunities_touch_updated_at`, `opportunities_audit_trail`, `opportunities_preserve_student_history`) remain active.

## 3. Backfill, Idempotency & Partial-Metadata Preservation Tests (STAGING-ONLY)
- [ ] Total row count in `public.opportunities` is unchanged (`16`).
- [ ] `niti-aayog-internship`: `is_recurring = true`, `recurrence_pattern = 'monthly_window'`, `recurrence_config = {"openDay": 1, "closeDay": 10}`, `deadline_confidence = 'recurring_window'`, `deadline` & `verification_status` unchanged.
- [ ] `iasc-insa-nasi-srfp-2027`: `deadline = '2026-11-30'`, `verification_status = 'official_source_checked'`, `is_recurring = true`, `recurrence_pattern = 'annual'`, `deadline_confidence = 'cycle_closed_awaiting_next'`.
- [ ] `iasc-srfp-2026-closed`: `deadline = '2025-11-30'`, `verification_status = 'expired'`, `deadline_confidence = 'cycle_closed_awaiting_next'`, remains distinct from `iasc-insa-nasi-srfp-2027`.
- [ ] `rbi-summer-placement` and all other 12 records remain `is_recurring = false`, `recurrence_pattern = 'none'`, `deadline_confidence = 'unknown'`.
- [ ] **Partial-metadata preservation test (STAGING-ONLY)**: Set only `cycle_open_date = '2027-01-01'` (or only `recurrence_config = '{"openDay": 2, "closeDay": 12}'::jsonb`) on a target row while leaving other lifecycle columns at defaults, re-run the backfill statements, and confirm the partial manual metadata is preserved without overwriting.

## 4. Security, RLS & Snapshot Integrity Verification (STAGING-ONLY)
- [ ] `anon` `SELECT` on `public.opportunities` (`is_archived = false`) succeeds without permission errors.
- [ ] `authenticated` `SELECT` on `public.opportunities` succeeds; `student` role `INSERT`/`UPDATE`/`DELETE` still fails with RLS violation.
- [ ] Existing `saved_opportunities` and `applications` rows retain intact `opportunity_id`, `opportunity_ref`, `opportunity_title_snapshot`, and `opportunity_org_snapshot`.
- [ ] `admin_audit_logs` records any `UPDATE` events from the backfill trigger cleanly (`actor_source = 'service_or_migration'`).

## 5. Rollback Plan (STAGING-ONLY — Destructive for New Lifecycle Data)
> **WARNING — LOSSY ROLLBACK:** Dropping the 7 lifecycle columns permanently destroys any data stored in `cycle_open_date`, `cycle_label`, `is_recurring`, `recurrence_pattern`, `recurrence_config`, `deadline_confidence`, and `verification_notes`. Rollback is **not lossless**.

```sql
-- Step 1: Abort if any rows use the expanded verification_status values
DO $$
DECLARE
  v_unsupported integer;
BEGIN
  SELECT count(*) INTO v_unsupported
  FROM public.opportunities
  WHERE verification_status IN ('official_source_unverified', 'secondary_source_only');

  IF v_unsupported > 0 THEN
    RAISE EXCEPTION 'Cannot restore original verification_status CHECK: % row(s) use expanded values. Reassign them to curated_pending first.', v_unsupported;
  END IF;
END $$;

-- Step 2: Restore original 4-value verification_status CHECK and drop lifecycle fields
BEGIN;

ALTER TABLE public.opportunities
  DROP CONSTRAINT IF EXISTS opportunities_verification_status_check;

ALTER TABLE public.opportunities
  ADD CONSTRAINT opportunities_verification_status_check
  CHECK (
    verification_status IN (
      'official_source_checked',
      'curated_pending',
      'expired',
      'demo_data'
    )
  );

DROP INDEX IF EXISTS public.idx_opportunities_lifecycle_active;

ALTER TABLE public.opportunities
  DROP CONSTRAINT IF EXISTS opportunities_recurrence_pattern_check,
  DROP CONSTRAINT IF EXISTS opportunities_recurrence_config_object_check,
  DROP CONSTRAINT IF EXISTS opportunities_deadline_confidence_check,
  DROP COLUMN IF EXISTS cycle_open_date,
  DROP COLUMN IF EXISTS cycle_label,
  DROP COLUMN IF EXISTS is_recurring,
  DROP COLUMN IF EXISTS recurrence_pattern,
  DROP COLUMN IF EXISTS recurrence_config,
  DROP COLUMN IF EXISTS deadline_confidence,
  DROP COLUMN IF EXISTS verification_notes;

COMMIT;
```
