-- ============================================================================
-- Multi-Tenant Account-Wise Isolation & Full Supabase RLS Migration
-- Database: Admin Dashboard Supabase Postgres (lfyftoqgjrjaxibptwqg)
-- Safe, non-destructive, additive SQL
-- ============================================================================

-- 1. Move per-gym integration credentials & preferences onto public.gyms
ALTER TABLE public.gyms
  ADD COLUMN IF NOT EXISTS integration_api_key TEXT NULL,
  ADD COLUMN IF NOT EXISTS gym_registered_at TIMESTAMPTZ(3) NULL,
  ADD COLUMN IF NOT EXISTS notification_alerts BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS billing_currency TEXT NOT NULL DEFAULT 'INR';

-- 2. Add gym_id to notifications for direct indexed tenant isolation
ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS gym_id TEXT NULL;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'notifications_gym_id_fkey') THEN
    ALTER TABLE public.notifications
      ADD CONSTRAINT notifications_gym_id_fkey
      FOREIGN KEY (gym_id) REFERENCES public.gyms(id) ON DELETE SET NULL NOT VALID;
    ALTER TABLE public.notifications VALIDATE CONSTRAINT notifications_gym_id_fkey;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS notifications_gym_id_idx ON public.notifications(gym_id);

-- 3. Non-destructive backfill: migrate existing Vyayam AI Studio credentials
--    from legacy global gym_settings into its own public.gyms row
UPDATE public.gyms g
SET
  integration_api_key = COALESCE(g.integration_api_key, (SELECT value FROM public.gym_settings WHERE key = 'integration_api_key')),
  gym_registered_at   = COALESCE(g.gym_registered_at, NULLIF((SELECT value FROM public.gym_settings WHERE key = 'gym_registered_at'), '')::timestamptz),
  notification_alerts = COALESCE(NULLIF((SELECT value FROM public.gym_settings WHERE key = 'notificationAlerts'), '')::boolean, g.notification_alerts),
  billing_currency    = COALESCE(NULLIF((SELECT value FROM public.gym_settings WHERE key = 'billingCurrency'), ''), g.billing_currency),
  updated_at          = CURRENT_TIMESTAMP
WHERE g.id = (SELECT value FROM public.gym_settings WHERE key = 'gym_id');

-- Backfill notifications.gym_id from the sender's gym_id (preserving existing records)
UPDATE public.notifications n
SET gym_id = u.gym_id
FROM public.users u
WHERE n.sent_by_id = u.id
  AND n.gym_id IS NULL
  AND u.gym_id IS NOT NULL;

-- 4. Enable Row Level Security (RLS) on ALL public tables (defense-in-depth;
--    blocks unauthorized PostgREST Data API access via anon/authenticated roles)
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gyms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.membership_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trainer_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_health_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_nutrition ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_recipients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gym_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gym_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.member_documents ENABLE ROW LEVEL SECURITY;

-- 5. Least-privilege RLS helper (kept simple and SECURITY INVOKER safe)
--    Restricts direct Supabase authenticated Data API access to the user's own
--    row and their own gym's rows. Zero policies granted to anon.
DO $$
BEGIN
  -- users: own row only
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'users' AND policyname = 'users_select_own_or_same_gym') THEN
    CREATE POLICY users_select_own_or_same_gym ON public.users
      FOR SELECT TO authenticated
      USING (
        id = (SELECT auth.uid())::text
        OR (
          gym_id IS NOT NULL
          AND gym_id IN (SELECT u.gym_id FROM public.users u WHERE u.id = (SELECT auth.uid())::text AND u.role = 'ADMIN')
        )
      );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'users' AND policyname = 'users_update_own') THEN
    CREATE POLICY users_update_own ON public.users
      FOR UPDATE TO authenticated
      USING (id = (SELECT auth.uid())::text)
      WITH CHECK (id = (SELECT auth.uid())::text);
  END IF;

  -- gyms: owner or member admin of that gym
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'gyms' AND policyname = 'gyms_select_member') THEN
    CREATE POLICY gyms_select_member ON public.gyms
      FOR SELECT TO authenticated
      USING (
        owner_id = (SELECT auth.uid())::text
        OR id IN (SELECT u.gym_id FROM public.users u WHERE u.id = (SELECT auth.uid())::text)
      );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'gyms' AND policyname = 'gyms_update_owner') THEN
    CREATE POLICY gyms_update_owner ON public.gyms
      FOR UPDATE TO authenticated
      USING (owner_id = (SELECT auth.uid())::text)
      WITH CHECK (owner_id = (SELECT auth.uid())::text);
  END IF;

  -- membership_plans: scoped to user's gym_id
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'membership_plans' AND policyname = 'membership_plans_select_own_gym') THEN
    CREATE POLICY membership_plans_select_own_gym ON public.membership_plans
      FOR SELECT TO authenticated
      USING (gym_id IN (SELECT u.gym_id FROM public.users u WHERE u.id = (SELECT auth.uid())::text));
  END IF;

  -- memberships: client own or admin of client's gym
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'memberships' AND policyname = 'memberships_select_own_or_gym_admin') THEN
    CREATE POLICY memberships_select_own_or_gym_admin ON public.memberships
      FOR SELECT TO authenticated
      USING (
        client_id = (SELECT auth.uid())::text
        OR client_id IN (
          SELECT c.id FROM public.users c
          WHERE c.gym_id IN (SELECT a.gym_id FROM public.users a WHERE a.id = (SELECT auth.uid())::text AND a.role = 'ADMIN')
        )
      );
  END IF;

  -- trainer_allocations: participant or admin of that gym
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'trainer_allocations' AND policyname = 'allocations_select_own_or_gym_admin') THEN
    CREATE POLICY allocations_select_own_or_gym_admin ON public.trainer_allocations
      FOR SELECT TO authenticated
      USING (
        trainer_id = (SELECT auth.uid())::text
        OR client_id = (SELECT auth.uid())::text
        OR (
          gym_id IS NOT NULL
          AND gym_id IN (SELECT a.gym_id FROM public.users a WHERE a.id = (SELECT auth.uid())::text AND a.role = 'ADMIN')
        )
      );
  END IF;

  -- client_health_metrics: client own or gym admin
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'client_health_metrics' AND policyname = 'health_metrics_select_own_or_gym_admin') THEN
    CREATE POLICY health_metrics_select_own_or_gym_admin ON public.client_health_metrics
      FOR SELECT TO authenticated
      USING (
        client_id = (SELECT auth.uid())::text
        OR client_id IN (
          SELECT c.id FROM public.users c
          WHERE c.gym_id IN (SELECT a.gym_id FROM public.users a WHERE a.id = (SELECT auth.uid())::text AND a.role = 'ADMIN')
        )
      );
  END IF;

  -- daily_nutrition: client own or gym admin
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'daily_nutrition' AND policyname = 'daily_nutrition_select_own_or_gym_admin') THEN
    CREATE POLICY daily_nutrition_select_own_or_gym_admin ON public.daily_nutrition
      FOR SELECT TO authenticated
      USING (
        client_id = (SELECT auth.uid())::text
        OR client_id IN (
          SELECT c.id FROM public.users c
          WHERE c.gym_id IN (SELECT a.gym_id FROM public.users a WHERE a.id = (SELECT auth.uid())::text AND a.role = 'ADMIN')
        )
      );
  END IF;

  -- notifications: sender or same gym
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'notifications' AND policyname = 'notifications_select_own_or_gym') THEN
    CREATE POLICY notifications_select_own_or_gym ON public.notifications
      FOR SELECT TO authenticated
      USING (
        sent_by_id = (SELECT auth.uid())::text
        OR (
          gym_id IS NOT NULL
          AND gym_id IN (SELECT u.gym_id FROM public.users u WHERE u.id = (SELECT auth.uid())::text)
        )
      );
  END IF;

  -- notification_recipients: own recipient row
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'notification_recipients' AND policyname = 'notification_recipients_select_own') THEN
    CREATE POLICY notification_recipients_select_own ON public.notification_recipients
      FOR SELECT TO authenticated
      USING (user_id = (SELECT auth.uid())::text);
  END IF;

  -- attendances: own row or gym admin
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'attendances' AND policyname = 'attendances_select_own_or_gym_admin') THEN
    CREATE POLICY attendances_select_own_or_gym_admin ON public.attendances
      FOR SELECT TO authenticated
      USING (
        user_id = (SELECT auth.uid())::text
        OR user_id IN (
          SELECT c.id FROM public.users c
          WHERE c.gym_id IN (SELECT a.gym_id FROM public.users a WHERE a.id = (SELECT auth.uid())::text AND a.role = 'ADMIN')
        )
      );
  END IF;

  -- admin_audit_logs: admin sees only own logs or own gym logs
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'admin_audit_logs' AND policyname = 'audit_logs_select_own_or_gym') THEN
    CREATE POLICY audit_logs_select_own_or_gym ON public.admin_audit_logs
      FOR SELECT TO authenticated
      USING (
        admin_id = (SELECT auth.uid())::text
        OR (
          gym_id IS NOT NULL
          AND gym_id IN (SELECT a.gym_id FROM public.users a WHERE a.id = (SELECT auth.uid())::text AND a.role = 'ADMIN')
        )
      );
  END IF;
END $$;
