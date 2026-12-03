-- AB Fitness: Trainer Hub v3 PRO — Mensalidades, Metas de Hábitos 360, Chat Direto, Exercícios Próprios e Periodização.
-- Idempotente e seguro com RLS; correr uma única vez no SQL Editor do Supabase.
BEGIN;

-- ============================================================================
-- 1. Controlo de Planos & Mensalidades + Metas de Hábitos em trainer_rosters
-- ============================================================================
ALTER TABLE public.trainer_rosters
    ADD COLUMN IF NOT EXISTS plan_name TEXT,
    ADD COLUMN IF NOT EXISTS monthly_fee_cents INTEGER CHECK (monthly_fee_cents IS NULL OR (monthly_fee_cents >= 0 AND monthly_fee_cents <= 10000000)),
    ADD COLUMN IF NOT EXISTS currency TEXT NOT NULL DEFAULT 'EUR' CHECK (currency IN ('EUR', 'BRL', 'USD')),
    ADD COLUMN IF NOT EXISTS billing_due_day SMALLINT CHECK (billing_due_day IS NULL OR billing_due_day BETWEEN 1 AND 31),
    ADD COLUMN IF NOT EXISTS billing_status TEXT NOT NULL DEFAULT 'paid' CHECK (billing_status IN ('paid', 'due_soon', 'overdue', 'paused')),
    ADD COLUMN IF NOT EXISTS last_paid_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS next_due_date DATE,
    ADD COLUMN IF NOT EXISTS habit_targets JSONB NOT NULL DEFAULT '{}'::jsonb;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'trainer_rosters_habit_targets_obj_chk'
    ) THEN
        ALTER TABLE public.trainer_rosters
            ADD CONSTRAINT trainer_rosters_habit_targets_obj_chk
            CHECK (jsonb_typeof(habit_targets) = 'object');
    END IF;
END $$;

CREATE OR REPLACE FUNCTION public.update_roster_billing(
    p_athlete_id UUID,
    p_plan_name TEXT,
    p_monthly_fee_cents INTEGER,
    p_currency TEXT,
    p_billing_due_day SMALLINT,
    p_billing_status TEXT,
    p_next_due_date DATE DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF NOT public.is_active_trainer_of(p_athlete_id) THEN
        RAISE EXCEPTION 'Sem permissão para gerir a mensalidade deste atleta.' USING ERRCODE = '42501';
    END IF;

    UPDATE public.trainer_rosters
    SET plan_name = NULLIF(left(trim(COALESCE(p_plan_name, '')), 80), ''),
        monthly_fee_cents = p_monthly_fee_cents,
        currency = COALESCE(NULLIF(p_currency, ''), 'EUR'),
        billing_due_day = p_billing_due_day,
        billing_status = COALESCE(NULLIF(p_billing_status, ''), 'paid'),
        next_due_date = p_next_due_date,
        last_paid_at = CASE WHEN p_billing_status = 'paid' AND last_paid_at IS NULL THEN timezone('utc'::text, now()) ELSE last_paid_at END
    WHERE trainer_id = (SELECT auth.uid())
      AND athlete_id = p_athlete_id
      AND status = 'active';
END;
$$;
REVOKE EXECUTE ON FUNCTION public.update_roster_billing(UUID, TEXT, INTEGER, TEXT, SMALLINT, TEXT, DATE) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.update_roster_billing(UUID, TEXT, INTEGER, TEXT, SMALLINT, TEXT, DATE) FROM anon;
GRANT EXECUTE ON FUNCTION public.update_roster_billing(UUID, TEXT, INTEGER, TEXT, SMALLINT, TEXT, DATE) TO authenticated;

CREATE OR REPLACE FUNCTION public.mark_roster_paid(
    p_athlete_id UUID,
    p_next_due_date DATE DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF NOT public.is_active_trainer_of(p_athlete_id) THEN
        RAISE EXCEPTION 'Sem permissão para registar pagamento deste atleta.' USING ERRCODE = '42501';
    END IF;

    UPDATE public.trainer_rosters
    SET billing_status = 'paid',
        last_paid_at = timezone('utc'::text, now()),
        next_due_date = COALESCE(p_next_due_date, next_due_date)
    WHERE trainer_id = (SELECT auth.uid())
      AND athlete_id = p_athlete_id
      AND status = 'active';
END;
$$;
REVOKE EXECUTE ON FUNCTION public.mark_roster_paid(UUID, DATE) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.mark_roster_paid(UUID, DATE) FROM anon;
GRANT EXECUTE ON FUNCTION public.mark_roster_paid(UUID, DATE) TO authenticated;

CREATE OR REPLACE FUNCTION public.set_roster_habit_targets(
    p_athlete_id UUID,
    p_targets JSONB
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF NOT public.is_active_trainer_of(p_athlete_id) THEN
        RAISE EXCEPTION 'Sem permissão para definir metas deste atleta.' USING ERRCODE = '42501';
    END IF;

    UPDATE public.trainer_rosters
    SET habit_targets = COALESCE(p_targets, '{}'::jsonb)
    WHERE trainer_id = (SELECT auth.uid())
      AND athlete_id = p_athlete_id
      AND status = 'active';
END;
$$;
REVOKE EXECUTE ON FUNCTION public.set_roster_habit_targets(UUID, JSONB) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.set_roster_habit_targets(UUID, JSONB) FROM anon;
GRANT EXECUTE ON FUNCTION public.set_roster_habit_targets(UUID, JSONB) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_my_habit_targets()
RETURNS TABLE (trainer_id UUID, habit_targets JSONB)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT r.trainer_id, COALESCE(r.habit_targets, '{}'::jsonb)
    FROM public.trainer_rosters r
    WHERE r.athlete_id = (SELECT auth.uid())
      AND r.status = 'active'
    ORDER BY r.created_at DESC
    LIMIT 1;
$$;
REVOKE EXECUTE ON FUNCTION public.get_my_habit_targets() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_my_habit_targets() FROM anon;
GRANT EXECUTE ON FUNCTION public.get_my_habit_targets() TO authenticated;

-- ============================================================================
-- 2. Chat Direto PT <-> Atleta
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.trainer_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    trainer_id UUID NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
    athlete_id UUID NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
    sender_id UUID NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
    body TEXT NOT NULL CHECK (char_length(trim(body)) BETWEEN 1 AND 2000),
    video_url TEXT CHECK (video_url IS NULL OR char_length(video_url) <= 500),
    read_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);
CREATE INDEX IF NOT EXISTS trainer_messages_thread_idx
    ON public.trainer_messages (trainer_id, athlete_id, created_at DESC);
CREATE INDEX IF NOT EXISTS trainer_messages_unread_idx
    ON public.trainer_messages (athlete_id, read_at) WHERE read_at IS NULL;
ALTER TABLE public.trainer_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS trainer_messages_select ON public.trainer_messages;
CREATE POLICY trainer_messages_select ON public.trainer_messages FOR SELECT TO authenticated
    USING (
        (SELECT auth.uid()) IN (trainer_id, athlete_id)
        AND EXISTS (
            SELECT 1 FROM public.trainer_rosters r
            WHERE r.trainer_id = trainer_messages.trainer_id
              AND r.athlete_id = trainer_messages.athlete_id
              AND r.status = 'active'
        )
    );

DROP POLICY IF EXISTS trainer_messages_insert ON public.trainer_messages;
CREATE POLICY trainer_messages_insert ON public.trainer_messages FOR INSERT TO authenticated
    WITH CHECK (
        (SELECT auth.uid()) = sender_id
        AND sender_id IN (trainer_id, athlete_id)
        AND EXISTS (
            SELECT 1 FROM public.trainer_rosters r
            WHERE r.trainer_id = trainer_messages.trainer_id
              AND r.athlete_id = trainer_messages.athlete_id
              AND r.status = 'active'
        )
    );

DROP POLICY IF EXISTS trainer_messages_update_read ON public.trainer_messages;
CREATE POLICY trainer_messages_update_read ON public.trainer_messages FOR UPDATE TO authenticated
    USING ((SELECT auth.uid()) IN (trainer_id, athlete_id) AND (SELECT auth.uid()) <> sender_id)
    WITH CHECK ((SELECT auth.uid()) IN (trainer_id, athlete_id) AND (SELECT auth.uid()) <> sender_id);

-- ============================================================================
-- 3. Biblioteca de Exercícios Próprios do PT
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.trainer_custom_exercises (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    trainer_id UUID NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
    name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 2 AND 120),
    muscle_group TEXT NOT NULL DEFAULT 'Geral',
    equipment TEXT NOT NULL DEFAULT 'Livre',
    video_url TEXT CHECK (video_url IS NULL OR char_length(video_url) <= 500),
    cues TEXT CHECK (cues IS NULL OR char_length(cues) <= 1000),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);
CREATE INDEX IF NOT EXISTS trainer_custom_exercises_idx
    ON public.trainer_custom_exercises (trainer_id, created_at DESC);
ALTER TABLE public.trainer_custom_exercises ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS trainer_custom_exercises_select ON public.trainer_custom_exercises;
CREATE POLICY trainer_custom_exercises_select ON public.trainer_custom_exercises FOR SELECT TO authenticated
    USING ((SELECT auth.uid()) = trainer_id OR public.is_my_active_trainer(trainer_id));

DROP POLICY IF EXISTS trainer_custom_exercises_write ON public.trainer_custom_exercises;
CREATE POLICY trainer_custom_exercises_write ON public.trainer_custom_exercises FOR ALL TO authenticated
    USING ((SELECT auth.uid()) = trainer_id)
    WITH CHECK ((SELECT auth.uid()) = trainer_id);

-- ============================================================================
-- 4. Periodização em Blocos em assigned_programs
-- ============================================================================
ALTER TABLE public.assigned_programs
    ADD COLUMN IF NOT EXISTS block_name TEXT CHECK (block_name IS NULL OR char_length(block_name) <= 80),
    ADD COLUMN IF NOT EXISTS block_week SMALLINT CHECK (block_week IS NULL OR block_week BETWEEN 1 AND 16),
    ADD COLUMN IF NOT EXISTS block_total_weeks SMALLINT CHECK (block_total_weeks IS NULL OR block_total_weeks BETWEEN 1 AND 16),
    ADD COLUMN IF NOT EXISTS block_phase TEXT CHECK (block_phase IS NULL OR block_phase IN ('base', 'carga', 'pico', 'deload'));

COMMIT;
