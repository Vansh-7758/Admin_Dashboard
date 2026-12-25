-- ============================================================================
-- Vyayam AI Admin Dashboard DB (Supabase project: lfyftoqgjrjaxibptwqg)
-- Safe, additive, non-destructive migration SQL
-- ============================================================================

-- 1. Canonical gyms table
CREATE TABLE IF NOT EXISTS public.gyms (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL,
  owner_id   TEXT NULL,
  address    TEXT NULL,
  phone      TEXT NULL,
  email      TEXT NULL,
  city       TEXT NULL,
  state      TEXT NULL,
  pincode    TEXT NULL,
  logo_url   TEXT NULL,
  is_active  BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 2. Add gym_id to users (nullable for safe non-destructive rollout)
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS gym_id TEXT NULL;

-- 3. Add gym_id and unallocated_at to trainer_allocations
ALTER TABLE public.trainer_allocations
  ADD COLUMN IF NOT EXISTS gym_id TEXT NULL,
  ADD COLUMN IF NOT EXISTS unallocated_at TIMESTAMPTZ(3) NULL;

-- 4. Gym-configured membership_plans table
CREATE TABLE IF NOT EXISTS public.membership_plans (
  id               TEXT PRIMARY KEY,
  gym_id           TEXT NOT NULL,
  name             TEXT NOT NULL,
  tier             TEXT NOT NULL DEFAULT 'Standard',
  duration_months  INTEGER NOT NULL CHECK (duration_months >= 1),
  price            NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
  includes_trainer BOOLEAN NOT NULL DEFAULT FALSE,
  benefits         JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active        BOOLEAN NOT NULL DEFAULT TRUE,
  created_at       TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT membership_plans_gym_name_duration_trainer_key
    UNIQUE (gym_id, name, duration_months, includes_trainer)
);

-- 5. Immutable admin_audit_logs table (tracks real admin_id)
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id          TEXT PRIMARY KEY,
  admin_id    TEXT NOT NULL,
  gym_id      TEXT NULL,
  action      TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id   TEXT NULL,
  details     JSONB NULL,
  ip_address  TEXT NULL,
  created_at  TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 6. Safe FK constraints (NOT VALID then VALIDATE for zero lock disruption)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'gyms_owner_id_fkey') THEN
    ALTER TABLE public.gyms
      ADD CONSTRAINT gyms_owner_id_fkey
      FOREIGN KEY (owner_id) REFERENCES public.users(id) ON DELETE SET NULL NOT VALID;
    ALTER TABLE public.gyms VALIDATE CONSTRAINT gyms_owner_id_fkey;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_gym_id_fkey') THEN
    ALTER TABLE public.users
      ADD CONSTRAINT users_gym_id_fkey
      FOREIGN KEY (gym_id) REFERENCES public.gyms(id) ON DELETE SET NULL NOT VALID;
    ALTER TABLE public.users VALIDATE CONSTRAINT users_gym_id_fkey;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'trainer_allocations_gym_id_fkey') THEN
    ALTER TABLE public.trainer_allocations
      ADD CONSTRAINT trainer_allocations_gym_id_fkey
      FOREIGN KEY (gym_id) REFERENCES public.gyms(id) ON DELETE SET NULL NOT VALID;
    ALTER TABLE public.trainer_allocations VALIDATE CONSTRAINT trainer_allocations_gym_id_fkey;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'membership_plans_gym_id_fkey') THEN
    ALTER TABLE public.membership_plans
      ADD CONSTRAINT membership_plans_gym_id_fkey
      FOREIGN KEY (gym_id) REFERENCES public.gyms(id) ON DELETE CASCADE NOT VALID;
    ALTER TABLE public.membership_plans VALIDATE CONSTRAINT membership_plans_gym_id_fkey;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'admin_audit_logs_admin_id_fkey') THEN
    ALTER TABLE public.admin_audit_logs
      ADD CONSTRAINT admin_audit_logs_admin_id_fkey
      FOREIGN KEY (admin_id) REFERENCES public.users(id) ON DELETE RESTRICT NOT VALID;
    ALTER TABLE public.admin_audit_logs VALIDATE CONSTRAINT admin_audit_logs_admin_id_fkey;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'admin_audit_logs_gym_id_fkey') THEN
    ALTER TABLE public.admin_audit_logs
      ADD CONSTRAINT admin_audit_logs_gym_id_fkey
      FOREIGN KEY (gym_id) REFERENCES public.gyms(id) ON DELETE SET NULL NOT VALID;
    ALTER TABLE public.admin_audit_logs VALIDATE CONSTRAINT admin_audit_logs_gym_id_fkey;
  END IF;
END $$;

-- 7. Indexes for FK columns and common queries
CREATE INDEX IF NOT EXISTS gyms_owner_id_idx ON public.gyms(owner_id);
CREATE INDEX IF NOT EXISTS gyms_is_active_idx ON public.gyms(is_active);
CREATE INDEX IF NOT EXISTS users_gym_id_idx ON public.users(gym_id);
CREATE INDEX IF NOT EXISTS trainer_allocations_gym_id_idx ON public.trainer_allocations(gym_id);
CREATE INDEX IF NOT EXISTS membership_plans_gym_id_idx ON public.membership_plans(gym_id);
CREATE INDEX IF NOT EXISTS membership_plans_is_active_idx ON public.membership_plans(is_active);
CREATE INDEX IF NOT EXISTS admin_audit_logs_admin_id_idx ON public.admin_audit_logs(admin_id);
CREATE INDEX IF NOT EXISTS admin_audit_logs_gym_id_idx ON public.admin_audit_logs(gym_id);
CREATE INDEX IF NOT EXISTS admin_audit_logs_action_idx ON public.admin_audit_logs(action);
CREATE INDEX IF NOT EXISTS admin_audit_logs_created_at_idx ON public.admin_audit_logs(created_at DESC);

-- 8. Enable Row Level Security on new public tables (deny direct Data API access; Prisma owner role bypasses RLS)
ALTER TABLE public.gyms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.membership_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;
