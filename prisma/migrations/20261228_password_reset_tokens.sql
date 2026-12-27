-- ============================================================================
-- Password Reset Tokens Table (Admin Dashboard Supabase DB)
-- Safe, non-destructive, additive SQL with RLS enabled
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.password_reset_tokens (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ(3) NOT NULL,
  used_at    TIMESTAMPTZ(3) NULL,
  created_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'password_reset_tokens_user_id_fkey') THEN
    ALTER TABLE public.password_reset_tokens
      ADD CONSTRAINT password_reset_tokens_user_id_fkey
      FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE NOT VALID;
    ALTER TABLE public.password_reset_tokens VALIDATE CONSTRAINT password_reset_tokens_user_id_fkey;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS password_reset_tokens_user_id_idx ON public.password_reset_tokens(user_id);
CREATE INDEX IF NOT EXISTS password_reset_tokens_expires_at_idx ON public.password_reset_tokens(expires_at);

-- Enable RLS (deny direct Data API access; Prisma server owner role bypasses RLS)
ALTER TABLE public.password_reset_tokens ENABLE ROW LEVEL SECURITY;
