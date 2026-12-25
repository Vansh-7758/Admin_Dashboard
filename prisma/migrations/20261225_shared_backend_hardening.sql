-- ============================================================================
-- Shared Client/Trainer Backend DB (28-table Postgres used by gym-saas-src)
-- Run this SQL manually in the Shared Backend Supabase SQL Editor!
-- It is safe, non-destructive, and uses NOT VALID + VALIDATE for FK safety.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- PART A: Pre-flight orphan check (run read-only first; must all return 0)
-- ----------------------------------------------------------------------------
SELECT 'messages.sender_id' AS check_col, COUNT(*) AS orphan_count
  FROM public.messages m LEFT JOIN public.users u ON u.id = m.sender_id
  WHERE m.sender_id IS NOT NULL AND u.id IS NULL
UNION ALL
SELECT 'messages.receiver_id', COUNT(*)
  FROM public.messages m LEFT JOIN public.users u ON u.id = m.receiver_id
  WHERE m.receiver_id IS NOT NULL AND u.id IS NULL
UNION ALL
SELECT 'appointments.trainer_id', COUNT(*)
  FROM public.appointments a LEFT JOIN public.users u ON u.id = a.trainer_id
  WHERE a.trainer_id IS NOT NULL AND u.id IS NULL
UNION ALL
SELECT 'appointments.client_id', COUNT(*)
  FROM public.appointments a LEFT JOIN public.users u ON u.id = a.client_id
  WHERE a.client_id IS NOT NULL AND u.id IS NULL
UNION ALL
SELECT 'diet_plans.client_id', COUNT(*)
  FROM public.diet_plans d LEFT JOIN public.users u ON u.id = d.client_id
  WHERE d.client_id IS NOT NULL AND u.id IS NULL
UNION ALL
SELECT 'diet_plans.trainer_id', COUNT(*)
  FROM public.diet_plans d LEFT JOIN public.users u ON u.id = d.trainer_id
  WHERE d.trainer_id IS NOT NULL AND u.id IS NULL
UNION ALL
SELECT 'membership_plans.gym_id', COUNT(*)
  FROM public.membership_plans mp LEFT JOIN public.gyms g ON g.id = mp.gym_id
  WHERE mp.gym_id IS NOT NULL AND g.id IS NULL;

-- ----------------------------------------------------------------------------
-- PART B: Missing FK constraints (non-destructive, NOT VALID -> VALIDATE)
-- Note: Inspect orphan check above first! If any column has orphans, clean or
-- leave NOT VALID until resolved.
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_messages_sender_id') THEN
    ALTER TABLE public.messages
      ADD CONSTRAINT fk_messages_sender_id
      FOREIGN KEY (sender_id) REFERENCES public.users(id) ON DELETE CASCADE NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_messages_receiver_id') THEN
    ALTER TABLE public.messages
      ADD CONSTRAINT fk_messages_receiver_id
      FOREIGN KEY (receiver_id) REFERENCES public.users(id) ON DELETE CASCADE NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_appointments_trainer_id') THEN
    ALTER TABLE public.appointments
      ADD CONSTRAINT fk_appointments_trainer_id
      FOREIGN KEY (trainer_id) REFERENCES public.users(id) ON DELETE CASCADE NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_appointments_client_id') THEN
    ALTER TABLE public.appointments
      ADD CONSTRAINT fk_appointments_client_id
      FOREIGN KEY (client_id) REFERENCES public.users(id) ON DELETE CASCADE NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_diet_plans_client_id') THEN
    ALTER TABLE public.diet_plans
      ADD CONSTRAINT fk_diet_plans_client_id
      FOREIGN KEY (client_id) REFERENCES public.users(id) ON DELETE CASCADE NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_diet_plans_trainer_id') THEN
    ALTER TABLE public.diet_plans
      ADD CONSTRAINT fk_diet_plans_trainer_id
      FOREIGN KEY (trainer_id) REFERENCES public.users(id) ON DELETE SET NULL NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_membership_plans_gym_id') THEN
    ALTER TABLE public.membership_plans
      ADD CONSTRAINT fk_membership_plans_gym_id
      FOREIGN KEY (gym_id) REFERENCES public.gyms(id) ON DELETE CASCADE NOT VALID;
  END IF;
END $$;

-- Validate after confirming 0 orphans:
ALTER TABLE public.messages VALIDATE CONSTRAINT fk_messages_sender_id;
ALTER TABLE public.messages VALIDATE CONSTRAINT fk_messages_receiver_id;
ALTER TABLE public.appointments VALIDATE CONSTRAINT fk_appointments_trainer_id;
ALTER TABLE public.appointments VALIDATE CONSTRAINT fk_appointments_client_id;
ALTER TABLE public.diet_plans VALIDATE CONSTRAINT fk_diet_plans_client_id;
ALTER TABLE public.diet_plans VALIDATE CONSTRAINT fk_diet_plans_trainer_id;
ALTER TABLE public.membership_plans VALIDATE CONSTRAINT fk_membership_plans_gym_id;

-- Indexes supporting all new foreign keys
CREATE INDEX IF NOT EXISTS idx_messages_sender_id ON public.messages(sender_id);
CREATE INDEX IF NOT EXISTS idx_messages_receiver_id ON public.messages(receiver_id);
CREATE INDEX IF NOT EXISTS idx_appointments_trainer_id ON public.appointments(trainer_id);
CREATE INDEX IF NOT EXISTS idx_appointments_client_id ON public.appointments(client_id);
CREATE INDEX IF NOT EXISTS idx_diet_plans_client_id ON public.diet_plans(client_id);
CREATE INDEX IF NOT EXISTS idx_diet_plans_trainer_id ON public.diet_plans(trainer_id);
CREATE INDEX IF NOT EXISTS idx_membership_plans_gym_id ON public.membership_plans(gym_id);

-- ----------------------------------------------------------------------------
-- PART C: Seed default membership_plans for every active gym that has 0 plans
-- (Verify exact column names on public.membership_plans before executing!)
-- ----------------------------------------------------------------------------
INSERT INTO public.membership_plans (
  id, gym_id, name, tier, duration_months, price, includes_trainer, benefits, is_active
)
SELECT
  'plan_' || g.id || '_' || t.slug,
  g.id,
  t.name,
  t.tier,
  t.duration_months,
  t.price,
  t.includes_trainer,
  t.benefits::jsonb,
  TRUE
FROM public.gyms g
CROSS JOIN (
  VALUES
    ('basic_1m',    'Basic Monthly',             'Basic',    1,  1499.00, FALSE, '["Full gym floor access","Locker room access","AI meal log tracking"]'),
    ('standard_3m', 'Standard Quarterly',        'Standard', 3,  3999.00, FALSE, '["Full gym floor access","Group fitness classes","Health metrics dashboard"]'),
    ('premium_6m',  'Premium Semi-Annual',       'Premium',  6,  6999.00, FALSE, '["Full gym floor access","All group classes","Priority support"]'),
    ('pro_1m_tr',   'Pro Coaching Monthly',      'Premium',  1,  3499.00, TRUE,  '["Dedicated personal trainer","Custom workout plan","Personalized diet plan"]'),
    ('diamond_6m',  'Diamond VIP Coaching Plan', 'Diamond',  6,  8999.00, TRUE,  '["Dedicated senior trainer","Custom workout & diet plans","Weekly progress reviews"]'),
    ('annual_12m',  'Annual Unlimited',          'Annual',   12, 11999.00, FALSE, '["365-day gym floor access","All group classes","2 guest passes per month"]')
) AS t(slug, name, tier, duration_months, price, includes_trainer, benefits)
WHERE NOT EXISTS (
  SELECT 1 FROM public.membership_plans existing WHERE existing.gym_id = g.id
)
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- PART D: Diagnostic queries for API keys & unlinked ADMIN accounts
-- ----------------------------------------------------------------------------
-- Gyms missing active integration_api_keys:
SELECT g.id, g.name, COUNT(k.id) FILTER (WHERE k.is_active = TRUE) AS active_keys
FROM public.gyms g
LEFT JOIN public.integration_api_keys k ON k.gym_id = g.id
GROUP BY g.id, g.name
HAVING COUNT(k.id) FILTER (WHERE k.is_active = TRUE) = 0;

-- ADMIN accounts missing gym_id:
SELECT id, name, email, gym_id
FROM public.users
WHERE role = 'ADMIN' AND gym_id IS NULL;
