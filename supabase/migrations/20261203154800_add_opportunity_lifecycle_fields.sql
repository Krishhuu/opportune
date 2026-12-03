-- ============================================================================
-- Opportune 2.0 — Phase 2F.3.3A: Opportunity Lifecycle & Data Quality Fields
-- ============================================================================
-- REVIEW ONLY — NOT EXECUTED AGAINST ANY DATABASE.
-- Additive, backward-compatible migration for public.opportunities.
-- Preserves all existing IDs, foreign keys, triggers, unrelated constraints,
-- and RLS policies.
-- ============================================================================

BEGIN;

-- 1. Preflight schema drift validation on existing & target columns (type, nullability, default)
DO $$
DECLARE
  v_missing text[];
  v_bad_col text;
BEGIN
  IF to_regclass('public.opportunities') IS NULL THEN
    RAISE EXCEPTION 'Schema drift: table public.opportunities does not exist.';
  END IF;

  SELECT array_agg(req.col)
  INTO v_missing
  FROM (
    VALUES
      ('id', 'text', 'NO'),
      ('deadline', 'date', 'YES'),
      ('deadline_note', 'text', 'NO'),
      ('verification_status', 'text', 'NO'),
      ('last_checked_at', 'date', 'YES'),
      ('is_archived', 'boolean', 'NO')
  ) AS req(col, expected_type, expected_nullable)
  WHERE NOT EXISTS (
    SELECT 1
    FROM information_schema.columns c
    WHERE c.table_schema = 'public'
      AND c.table_name = 'opportunities'
      AND c.column_name = req.col
      AND c.data_type = req.expected_type
      AND c.is_nullable = req.expected_nullable
  );

  IF v_missing IS NOT NULL AND array_length(v_missing, 1) > 0 THEN
    RAISE EXCEPTION 'Schema drift on public.opportunities core columns: %', v_missing;
  END IF;

  -- If any lifecycle column already exists, validate type, nullability, AND normalized default
  SELECT c.column_name
  INTO v_bad_col
  FROM (
    VALUES
      ('cycle_open_date', 'date', 'YES', 'NULL'),
      ('cycle_label', 'text', 'NO', ''''''),
      ('is_recurring', 'boolean', 'NO', 'false'),
      ('recurrence_pattern', 'text', 'NO', '''none'''),
      ('recurrence_config', 'jsonb', 'NO', '''{}'''),
      ('deadline_confidence', 'text', 'NO', '''unknown'''),
      ('verification_notes', 'text', 'NO', '''''')
  ) AS tgt(col, expected_type, expected_nullable, expected_default)
  JOIN information_schema.columns c
    ON c.table_schema = 'public'
   AND c.table_name = 'opportunities'
   AND c.column_name = tgt.col
  WHERE c.data_type <> tgt.expected_type
     OR c.is_nullable <> tgt.expected_nullable
     OR btrim(regexp_replace(COALESCE(c.column_default, 'NULL'), '::[a-z0-9_ ]+$', '', 'i')) <> tgt.expected_default
  LIMIT 1;

  IF v_bad_col IS NOT NULL THEN
    RAISE EXCEPTION 'Schema drift: existing lifecycle column "%" has incompatible type, nullability, or default.', v_bad_col;
  END IF;
END $$;

-- 2. Add lifecycle, recurrence, and data-quality columns safely
ALTER TABLE public.opportunities
  ADD COLUMN IF NOT EXISTS cycle_open_date date NULL,
  ADD COLUMN IF NOT EXISTS cycle_label text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS is_recurring boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS recurrence_pattern text NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS recurrence_config jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS deadline_confidence text NOT NULL DEFAULT 'unknown',
  ADD COLUMN IF NOT EXISTS verification_notes text NOT NULL DEFAULT '';

-- 3. Add named CHECK constraints idempotently, validating complete definitions on existing ones
DO $$
DECLARE
  v_def text;
  v_norm text;
BEGIN
  SELECT pg_get_constraintdef(oid) INTO v_def
  FROM pg_constraint
  WHERE conrelid = 'public.opportunities'::regclass
    AND conname = 'opportunities_recurrence_pattern_check';
  IF v_def IS NULL THEN
    ALTER TABLE public.opportunities
      ADD CONSTRAINT opportunities_recurrence_pattern_check
      CHECK (
        recurrence_pattern IN ('none', 'monthly_window', 'quarterly', 'annual', 'rolling')
      );
  ELSE
    v_norm := regexp_replace(lower(v_def), '\s+', ' ', 'g');
    IF v_norm NOT IN (
      'check ((recurrence_pattern = any (array[''none''::text, ''monthly_window''::text, ''quarterly''::text, ''annual''::text, ''rolling''::text])))',
      'check (recurrence_pattern in (''none'', ''monthly_window'', ''quarterly'', ''annual'', ''rolling''))'
    ) THEN
      RAISE EXCEPTION 'Schema drift: unexpected opportunities_recurrence_pattern_check definition: %', v_def;
    END IF;
  END IF;

  SELECT pg_get_constraintdef(oid) INTO v_def
  FROM pg_constraint
  WHERE conrelid = 'public.opportunities'::regclass
    AND conname = 'opportunities_recurrence_config_object_check';
  IF v_def IS NULL THEN
    ALTER TABLE public.opportunities
      ADD CONSTRAINT opportunities_recurrence_config_object_check
      CHECK (jsonb_typeof(recurrence_config) = 'object');
  ELSE
    v_norm := regexp_replace(lower(v_def), '\s+', ' ', 'g');
    IF v_norm NOT IN (
      'check ((jsonb_typeof(recurrence_config) = ''object''::text))',
      'check (jsonb_typeof(recurrence_config) = ''object'')'
    ) THEN
      RAISE EXCEPTION 'Schema drift: unexpected opportunities_recurrence_config_object_check definition: %', v_def;
    END IF;
  END IF;

  SELECT pg_get_constraintdef(oid) INTO v_def
  FROM pg_constraint
  WHERE conrelid = 'public.opportunities'::regclass
    AND conname = 'opportunities_deadline_confidence_check';
  IF v_def IS NULL THEN
    ALTER TABLE public.opportunities
      ADD CONSTRAINT opportunities_deadline_confidence_check
      CHECK (
        deadline_confidence IN (
          'verified_fixed_date',
          'recurring_window',
          'rolling',
          'cycle_closed_awaiting_next',
          'unknown'
        )
      );
  ELSE
    v_norm := regexp_replace(lower(v_def), '\s+', ' ', 'g');
    IF v_norm NOT IN (
      'check ((deadline_confidence = any (array[''verified_fixed_date''::text, ''recurring_window''::text, ''rolling''::text, ''cycle_closed_awaiting_next''::text, ''unknown''::text])))',
      'check (deadline_confidence in (''verified_fixed_date'', ''recurring_window'', ''rolling'', ''cycle_closed_awaiting_next'', ''unknown''))'
    ) THEN
      RAISE EXCEPTION 'Schema drift: unexpected opportunities_deadline_confidence_check definition: %', v_def;
    END IF;
  END IF;
END $$;

-- 4. Validate and replace ONLY the exact single-column verification_status CHECK constraint
DO $$
DECLARE
  v_conname text;
  v_def text;
  v_norm text;
  v_count integer := 0;
  v_needs_create boolean := true;
BEGIN
  SELECT count(*), min(c.conname), min(pg_get_constraintdef(c.oid))
  INTO v_count, v_conname, v_def
  FROM pg_constraint c
  JOIN pg_attribute a
    ON a.attrelid = c.conrelid
   AND a.attnum = c.conkey[1]
  WHERE c.conrelid = 'public.opportunities'::regclass
    AND c.contype = 'c'
    AND array_length(c.conkey, 1) = 1
    AND a.attname = 'verification_status';

  IF v_count > 1 THEN
    RAISE EXCEPTION 'Schema drift: found % single-column CHECK constraints on verification_status.', v_count;
  END IF;

  IF v_count = 1 AND v_conname IS NOT NULL THEN
    v_norm := regexp_replace(lower(v_def), '\s+', ' ', 'g');

    IF v_norm IN (
      'check ((verification_status = any (array[''official_source_checked''::text, ''official_source_unverified''::text, ''secondary_source_only''::text, ''curated_pending''::text, ''expired''::text, ''demo_data''::text])))',
      'check (verification_status in (''official_source_checked'', ''official_source_unverified'', ''secondary_source_only'', ''curated_pending'', ''expired'', ''demo_data''))'
    ) AND v_conname = 'opportunities_verification_status_check' THEN
      -- Expanded 6-value constraint is already installed; safely idempotent on rerun
      v_needs_create := false;
    ELSIF v_norm IN (
      'check ((verification_status = any (array[''official_source_checked''::text, ''curated_pending''::text, ''expired''::text, ''demo_data''::text])))',
      'check (verification_status in (''official_source_checked'', ''curated_pending'', ''expired'', ''demo_data''))'
    ) OR (
      v_norm IN (
        'check ((verification_status = any (array[''official_source_checked''::text, ''official_source_unverified''::text, ''secondary_source_only''::text, ''curated_pending''::text, ''expired''::text, ''demo_data''::text])))',
        'check (verification_status in (''official_source_checked'', ''official_source_unverified'', ''secondary_source_only'', ''curated_pending'', ''expired'', ''demo_data''))'
      )
    ) THEN
      EXECUTE format('ALTER TABLE public.opportunities DROP CONSTRAINT %I', v_conname);
    ELSE
      RAISE EXCEPTION 'Schema drift: unexpected verification_status CHECK constraint definition (%): %', v_conname, v_def;
    END IF;
  END IF;

  IF v_needs_create THEN
    ALTER TABLE public.opportunities
      ADD CONSTRAINT opportunities_verification_status_check
      CHECK (
        verification_status IN (
          'official_source_checked',
          'official_source_unverified',
          'secondary_source_only',
          'curated_pending',
          'expired',
          'demo_data'
        )
      );
  END IF;
END $$;

-- 5. Validate referenced columns and existing index definition before creating composite index
DO $$
DECLARE
  v_idx_def text;
  v_missing_idx_cols text[];
BEGIN
  SELECT array_agg(req_col)
  INTO v_missing_idx_cols
  FROM unnest(ARRAY['is_archived', 'is_demo', 'recurrence_pattern', 'deadline_confidence', 'deadline']) AS req_col
  WHERE NOT EXISTS (
    SELECT 1
    FROM information_schema.columns c
    WHERE c.table_schema = 'public'
      AND c.table_name = 'opportunities'
      AND c.column_name = req_col
  );

  IF v_missing_idx_cols IS NOT NULL AND array_length(v_missing_idx_cols, 1) > 0 THEN
    RAISE EXCEPTION 'Schema drift: missing index column(s) on public.opportunities: %', v_missing_idx_cols;
  END IF;

  SELECT indexdef INTO v_idx_def
  FROM pg_indexes
  WHERE schemaname = 'public'
    AND indexname = 'idx_opportunities_lifecycle_active';

  IF v_idx_def IS NOT NULL THEN
    IF regexp_replace(lower(v_idx_def), '\s+', ' ', 'g')
       <> 'create index idx_opportunities_lifecycle_active on public.opportunities using btree (is_archived, is_demo, recurrence_pattern, deadline_confidence, deadline)' THEN
      RAISE EXCEPTION 'Schema drift: existing index idx_opportunities_lifecycle_active has incompatible definition: %', v_idx_def;
    END IF;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_opportunities_lifecycle_active
  ON public.opportunities (is_archived, is_demo, recurrence_pattern, deadline_confidence, deadline);

-- 6. Rerun-safe backfill strictly for evidence-backed records
-- Guards every lifecycle column (including recurrence_config & cycle_open_date)
-- so partial or full manual curator edits are never overwritten.
-- Evidence:
--   - niti-aayog-internship: src/data/opportunities.ts & workforindia.niti.gov.in (1st-10th monthly window)
--   - iasc-insa-nasi-srfp-2027 & iasc-srfp-2026-closed: src/data/opportunities.ts & ias.ac.in (annual cycle; 2027 closed 30 Nov 2026, 2026 closed 30 Nov 2025)

-- 6a. NITI Aayog Internship: official 1st-10th monthly window
UPDATE public.opportunities
SET
  is_recurring = true,
  recurrence_pattern = 'monthly_window',
  recurrence_config = '{"openDay": 1, "closeDay": 10}'::jsonb,
  deadline_confidence = 'recurring_window',
  cycle_label = 'Monthly Window (1st–10th)',
  verification_notes = 'Official portal (workforindia.niti.gov.in) accepts applications from 1st to 10th of each month.'
WHERE id = 'niti-aayog-internship'
  AND is_recurring = false
  AND recurrence_pattern = 'none'
  AND recurrence_config = '{}'::jsonb
  AND cycle_open_date IS NULL
  AND deadline_confidence = 'unknown'
  AND cycle_label = ''
  AND verification_notes = '';

-- 6b. IASc SRFP 2027: historical closed cycle; annual programme; preserve official_source_checked & 2026-11-30
UPDATE public.opportunities
SET
  is_recurring = true,
  recurrence_pattern = 'annual',
  deadline_confidence = 'cycle_closed_awaiting_next',
  cycle_label = '2027 Cycle (Closed)',
  verification_notes = '2027 cycle closed on 30 Nov 2026. Programme recurs annually; awaiting next official cycle announcement.'
WHERE id = 'iasc-insa-nasi-srfp-2027'
  AND is_recurring = false
  AND recurrence_pattern = 'none'
  AND recurrence_config = '{}'::jsonb
  AND cycle_open_date IS NULL
  AND deadline_confidence = 'unknown'
  AND cycle_label = ''
  AND verification_notes = '';

-- 6c. IASc SRFP 2026: preserve historical closed identity and expired state
UPDATE public.opportunities
SET
  is_recurring = true,
  recurrence_pattern = 'annual',
  deadline_confidence = 'cycle_closed_awaiting_next',
  cycle_label = '2026 Cycle (Closed)',
  verification_notes = 'Historical 2026 cycle closed on 30 Nov 2025. Retained separately from 2027 cycle.'
WHERE id = 'iasc-srfp-2026-closed'
  AND is_recurring = false
  AND recurrence_pattern = 'none'
  AND recurrence_config = '{}'::jsonb
  AND cycle_open_date IS NULL
  AND deadline_confidence = 'unknown'
  AND cycle_label = ''
  AND verification_notes = '';

COMMIT;
