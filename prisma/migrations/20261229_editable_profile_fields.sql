-- ============================================================================
-- Editable Client & Trainer Profile Fields (Admin Dashboard Supabase DB)
-- Safe, non-destructive, additive SQL
-- ============================================================================

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS goals TEXT NULL,
  ADD COLUMN IF NOT EXISTS dietary_preference TEXT NULL,
  ADD COLUMN IF NOT EXISTS bio TEXT NULL;
