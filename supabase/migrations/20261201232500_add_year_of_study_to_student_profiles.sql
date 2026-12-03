-- ============================================================================
-- Opportune 2.0 — Phase 2C Additive Migration
-- Adds year_of_study to public.student_profiles while preserving all existing
-- rows, constraints, RLS policies, and triggers.
-- ============================================================================

ALTER TABLE public.student_profiles
  ADD COLUMN IF NOT EXISTS year_of_study text NOT NULL DEFAULT '';
