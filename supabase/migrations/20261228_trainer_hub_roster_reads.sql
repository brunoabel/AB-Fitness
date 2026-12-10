-- AB Fitness: Trainer Hub, leituras do PT sobre o próprio vínculo.
-- A 20261126 tirou o SELECT direto às colunas sensíveis de trainer_rosters (o atleta também lê a linha),
-- e o PT ficou sem forma de ler a nota, as etiquetas, a mensalidade e as metas de um atleta (403).
-- As permissões da tabela não mudam: o PT lê por RPC e só os seus vínculos ativos.
-- Idempotente. Requer 20261126, 20261202 e 20261205. Correr como postgres.
BEGIN;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = current_user AND (rolbypassrls OR rolsuper)) THEN
        RAISE EXCEPTION 'O papel % não tem BYPASSRLS; corre esta migration como postgres.', current_user;
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'trainer_rosters' AND column_name = 'habit_targets'
    ) THEN
        RAISE EXCEPTION 'Falta a 20261205_trainer_hub_v3_pro.sql.';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'assigned_programs' AND column_name = 'expires_at'
    ) THEN
        RAISE EXCEPTION 'Falta a 20261202_trainer_hub_v2_schedule_and_replies.sql.';
    END IF;
END $$;

-- ============================================================================
-- 1. get_roster_member: nota, etiquetas, mensalidade e metas de um atleta do PT com sessão
-- ============================================================================
CREATE OR REPLACE FUNCTION public.get_roster_member(p_athlete_id UUID)
RETURNS TABLE (
    private_notes TEXT,
    tags TEXT[],
    plan_name TEXT,
    monthly_fee_cents INTEGER,
    currency TEXT,
    billing_due_day SMALLINT,
    billing_status TEXT,
    last_paid_at TIMESTAMPTZ,
    next_due_date DATE,
    habit_targets JSONB
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT r.private_notes,
           COALESCE(r.tags, ARRAY[]::TEXT[]),
           r.plan_name, r.monthly_fee_cents, r.currency, r.billing_due_day,
           r.billing_status, r.last_paid_at, r.next_due_date,
           COALESCE(r.habit_targets, '{}'::jsonb)
    FROM public.trainer_rosters r
    WHERE r.trainer_id = (SELECT auth.uid())
      AND r.athlete_id = p_athlete_id
      AND r.status = 'active';
$$;

REVOKE EXECUTE ON FUNCTION public.get_roster_member(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_roster_member(UUID) TO authenticated;

-- ============================================================================
-- 2. get_roster_overview: um só pedido para a lista (mensalidade, metas, dias por semana e validade do treino)
-- ============================================================================
DROP FUNCTION IF EXISTS public.get_roster_overview();

CREATE FUNCTION public.get_roster_overview()
RETURNS TABLE (
    roster_id UUID,
    athlete_id UUID,
    full_name TEXT,
    avatar_url TEXT,
    workouts_7d INT,
    active_days_7d INT,
    volume_7d_kg NUMERIC,
    streak INT,
    last_session_at TIMESTAMPTZ,
    last_actual_rpe NUMERIC,
    last_pain_flag BOOLEAN,
    days_trained_this_week SMALLINT[],
    tags TEXT[],
    private_notes TEXT,
    plan_name TEXT,
    monthly_fee_cents INTEGER,
    currency TEXT,
    billing_due_day SMALLINT,
    billing_status TEXT,
    last_paid_at TIMESTAMPTZ,
    next_due_date DATE,
    habit_targets JSONB,
    days_per_week SMALLINT,
    nearest_program_expires_at TIMESTAMPTZ
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT r.id, p.id, p.full_name, p.avatar_url,
           st.workouts, st.active_days, st.volume_kg, athlete_streak(p.id),
           ls.completed_at, ls.actual_rpe, ls.pain_flag,
           COALESCE(wk.days, ARRAY[]::SMALLINT[]),
           COALESCE(r.tags, ARRAY[]::TEXT[]),
           r.private_notes,
           r.plan_name, r.monthly_fee_cents, r.currency, r.billing_due_day,
           r.billing_status, r.last_paid_at, r.next_due_date,
           COALESCE(r.habit_targets, '{}'::jsonb),
           f.days_per_week,
           pr.expires_at
    FROM trainer_rosters r
    JOIN profiles p ON p.id = r.athlete_id
    LEFT JOIN user_fitness_profiles f ON f.user_id = r.athlete_id
    CROSS JOIN LATERAL athlete_window_stats(p.id, 7) st
    LEFT JOIN LATERAL (
        SELECT s.completed_at, s.actual_rpe, s.pain_flag
        FROM workout_sessions s
        WHERE s.user_id = p.id
        ORDER BY s.completed_at DESC
        LIMIT 1
    ) ls ON true
    LEFT JOIN LATERAL (
        SELECT array_agg(DISTINCT extract(isodow FROM s.completed_at)::smallint ORDER BY extract(isodow FROM s.completed_at)::smallint) AS days
        FROM workout_sessions s
        WHERE s.user_id = p.id AND s.completed_at >= date_trunc('week', now())
    ) wk ON true
    LEFT JOIN LATERAL (
        SELECT min(a.expires_at) AS expires_at
        FROM assigned_programs a
        WHERE a.trainer_id = r.trainer_id AND a.athlete_id = r.athlete_id AND a.status = 'active'
    ) pr ON true
    WHERE r.trainer_id = (SELECT auth.uid()) AND r.status = 'active'
    ORDER BY p.full_name;
$$;

REVOKE EXECUTE ON FUNCTION public.get_roster_overview() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_roster_overview() TO authenticated;

-- Atualiza já a cache de esquema do PostgREST (a função nova fica logo disponível na API)
NOTIFY pgrst, 'reload schema';

COMMIT;
