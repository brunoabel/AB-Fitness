-- AB Fitness: Endurecimento pré-lançamento (rate limit partilhado, RPCs SECURITY DEFINER, 15 índices FK, RLS)
-- Idempotente.

BEGIN;

-- ============================================================================
-- 1. Rate limit horário partilhado para o AB Coach (20 req/hora) + quota diária
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.ab_coach_hourly_usage (
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    hour_bucket TIMESTAMPTZ NOT NULL,
    count INT NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, hour_bucket)
);

ALTER TABLE public.ab_coach_hourly_usage ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ab_coach_hourly_usage FROM PUBLIC, anon, authenticated;

DROP FUNCTION IF EXISTS public.consume_ab_coach_quota(TEXT);

CREATE OR REPLACE FUNCTION public.consume_ab_coach_quota(p_kind TEXT DEFAULT 'chat')
RETURNS TABLE (out_allowed BOOLEAN, out_used INT, out_limit INT, out_is_pro BOOLEAN, out_reason TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := (SELECT auth.uid());
    v_kind TEXT := CASE WHEN p_kind = 'narrative' THEN 'narrative' ELSE 'chat' END;
    v_pro BOOLEAN;
    v_day DATE := (now() AT TIME ZONE 'UTC')::date;
    v_hour TIMESTAMPTZ := date_trunc('hour', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC';
    v_hourly_limit INT := 20;
    v_hourly INT;
    v_limit INT;
    v_count INT;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Autenticação necessária.' USING ERRCODE = '42501';
    END IF;

    SELECT
        COALESCE(p.is_pro, false) OR COALESCE(p.is_premium, false)
            OR p.role IN ('ceo', 'admin')
            OR (p.role = 'coach' AND NOT COALESCE(p.trainer_free_tier, false))
            OR (p.trial_ends_at IS NOT NULL AND p.trial_ends_at > now())
    INTO v_pro
    FROM public.profiles p
    WHERE p.id = v_uid;

    v_pro := COALESCE(v_pro, false);

    -- Limpeza oportunista de baldes antigos deste utilizador
    DELETE FROM public.ab_coach_hourly_usage
    WHERE user_id = v_uid AND hour_bucket < v_hour - interval '2 hours';

    -- Rate limit horário (20 req/hora partilhado entre todas as instâncias Deno)
    INSERT INTO public.ab_coach_hourly_usage AS h (user_id, hour_bucket, count)
    VALUES (v_uid, v_hour, 1)
    ON CONFLICT (user_id, hour_bucket) DO UPDATE
        SET count = h.count + 1
        WHERE h.count < v_hourly_limit
    RETURNING h.count INTO v_hourly;

    IF v_hourly IS NULL THEN
        SELECT h.count INTO v_hourly
        FROM public.ab_coach_hourly_usage h
        WHERE h.user_id = v_uid AND h.hour_bucket = v_hour;
        RETURN QUERY SELECT false, COALESCE(v_hourly, v_hourly_limit), v_hourly_limit, v_pro, 'rate_limited'::text;
        RETURN;
    END IF;

    v_limit := CASE
        WHEN v_kind = 'chat' AND v_pro THEN 50
        WHEN v_kind = 'chat' THEN 5
        WHEN v_pro THEN 10
        ELSE 3
    END;

    INSERT INTO public.ab_coach_usage AS u (user_id, day, kind, count)
    VALUES (v_uid, v_day, v_kind, 1)
    ON CONFLICT (user_id, day, kind) DO UPDATE
        SET count = u.count + 1
        WHERE u.count < v_limit
    RETURNING u.count INTO v_count;

    IF v_count IS NULL THEN
        -- Não consome o balde horário quando a quota diária já foi esgotada
        UPDATE public.ab_coach_hourly_usage
        SET count = count - 1
        WHERE user_id = v_uid AND hour_bucket = v_hour AND count > 0;

        SELECT u.count INTO v_count
        FROM public.ab_coach_usage u
        WHERE u.user_id = v_uid AND u.day = v_day AND u.kind = v_kind;

        RETURN QUERY SELECT false, COALESCE(v_count, v_limit), v_limit, v_pro, 'quota_exceeded'::text;
        RETURN;
    END IF;

    RETURN QUERY SELECT true, v_count, v_limit, v_pro, 'ok'::text;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_ab_coach_quota(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.consume_ab_coach_quota(TEXT) TO authenticated;

-- ============================================================================
-- 2. Endurecimento de RPCs SECURITY DEFINER (anon e authenticated)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.public_rpc_rate_limits (
    bucket_key TEXT NOT NULL,
    window_start TIMESTAMPTZ NOT NULL,
    count INT NOT NULL DEFAULT 0,
    PRIMARY KEY (bucket_key, window_start)
);

ALTER TABLE public.public_rpc_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.public_rpc_rate_limits FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public._consume_public_rate_limit(
    p_bucket TEXT,
    p_limit INT,
    p_window_seconds INT DEFAULT 60
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_win TIMESTAMPTZ := to_timestamp(floor(extract(epoch FROM now()) / p_window_seconds) * p_window_seconds);
    v_count INT;
BEGIN
    DELETE FROM public.public_rpc_rate_limits
    WHERE bucket_key = p_bucket AND window_start < v_win - make_interval(secs => p_window_seconds * 5);

    INSERT INTO public.public_rpc_rate_limits AS r (bucket_key, window_start, count)
    VALUES (p_bucket, v_win, 1)
    ON CONFLICT (bucket_key, window_start) DO UPDATE
        SET count = r.count + 1
        WHERE r.count < p_limit
    RETURNING r.count INTO v_count;

    RETURN v_count IS NOT NULL;
END;
$$;

REVOKE ALL ON FUNCTION public._consume_public_rate_limit(TEXT, INT, INT) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_public_athlete_pass(p_username text)
RETURNS TABLE(
    id uuid,
    username text,
    full_name text,
    avatar_url text,
    bio text,
    athlete_tag text,
    home_gym text,
    cover_style text,
    featured_stat text,
    is_verified boolean,
    is_pro boolean,
    is_ceo boolean,
    total_workouts integer,
    streak integer,
    monthly_volume_kg numeric,
    friendship_status text,
    i_requested boolean
)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
    WITH target AS (
        SELECT
            p.*,
            lower(ltrim(trim(COALESCE(p_username, '')), '@')) AS q_user
        FROM public.profiles p
        WHERE p.username IS NOT NULL
          AND p.suspended_at IS NULL
          AND lower(ltrim(trim(COALESCE(p_username, '')), '@')) ~ '^[a-z0-9_.]{3,20}$'
          AND lower(p.username) = lower(ltrim(trim(COALESCE(p_username, '')), '@'))
          AND public.privacy_flag(p.privacy_settings, 'public_profile', true)
        LIMIT 1
    ),
    stats AS (
        SELECT
            t.id,
            CASE
                WHEN public.privacy_flag(t.privacy_settings, 'show_history', true)
                    THEN (SELECT COUNT(*)::int FROM public.workout_sessions s WHERE s.user_id = t.id)
                ELSE 0
            END AS total_workouts,
            CASE
                WHEN public.privacy_flag(t.privacy_settings, 'show_streak', true)
                    THEN public.athlete_streak(t.id)
                ELSE 0
            END AS streak,
            CASE
                WHEN public.privacy_flag(t.privacy_settings, 'show_weights', true)
                    THEN (SELECT w.volume_kg FROM public.athlete_window_stats(t.id, 30) w)
                ELSE 0::numeric
            END AS monthly_volume_kg
        FROM target t
    )
    SELECT
        t.id,
        t.username,
        t.full_name,
        t.avatar_url,
        t.bio,
        t.athlete_tag,
        t.home_gym,
        t.cover_style,
        t.featured_stat,
        COALESCE(t.is_verified, false) AS is_verified,
        (COALESCE(t.is_pro, false) OR COALESCE(t.is_premium, false) OR t.role = 'ceo') AS is_pro,
        (t.role = 'ceo') AS is_ceo,
        st.total_workouts,
        st.streak,
        st.monthly_volume_kg,
        f.status AS friendship_status,
        (f.requester_id = (SELECT auth.uid())) AS i_requested
    FROM target t
    JOIN stats st ON st.id = t.id
    LEFT JOIN public.friendships f
      ON (SELECT auth.uid()) IS NOT NULL
     AND LEAST(f.requester_id, f.addressee_id) = LEAST(t.id, (SELECT auth.uid()))
     AND GREATEST(f.requester_id, f.addressee_id) = GREATEST(t.id, (SELECT auth.uid()))
    WHERE COALESCE(f.status, '') <> 'blocked'
      AND ((SELECT auth.uid()) IS NULL OR NOT public.is_blocked_pair((SELECT auth.uid()), t.id));
$function$;

CREATE OR REPLACE FUNCTION public.join_waitlist(
    p_email text,
    p_name text DEFAULT NULL::text,
    p_goal text DEFAULT NULL::text,
    p_phone text DEFAULT NULL::text,
    p_source text DEFAULT 'marketing_private_launch'::text,
    p_attribution jsonb DEFAULT '{}'::jsonb,
    p_referred_by text DEFAULT NULL::text
)
RETURNS TABLE(out_position integer, out_referral_code text, out_referral_count integer, out_already_joined boolean)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_email TEXT := lower(trim(coalesce(p_email, '')));
    v_ref TEXT := upper(nullif(trim(coalesce(p_referred_by, '')), ''));
    v_attr JSONB := coalesce(p_attribution, '{}'::jsonb);
    v_code TEXT;
    v_existing BOOLEAN := false;
BEGIN
    IF NOT public._consume_public_rate_limit('join_waitlist', 60, 60) THEN
        RAISE EXCEPTION 'Muitos pedidos neste momento. Tenta novamente em instantes.' USING ERRCODE = '54000';
    END IF;

    IF v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' OR length(v_email) > 254 THEN
        RAISE EXCEPTION 'E-mail inválido.' USING ERRCODE = '22023';
    END IF;

    SELECT w.referral_code INTO v_code FROM public.waitlist w WHERE w.email = v_email;
    v_existing := v_code IS NOT NULL;

    IF NOT v_existing THEN
        IF v_ref IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.waitlist w WHERE w.referral_code = v_ref) THEN
            v_ref := NULL;
        END IF;

        INSERT INTO public.waitlist (
            name, email, goal, phone, source,
            utm_source, utm_medium, utm_campaign, utm_content, utm_term,
            referrer, landing_path, referred_by
        )
        VALUES (
            left(nullif(trim(coalesce(p_name, '')), ''), 80),
            v_email,
            left(nullif(trim(coalesce(p_goal, '')), ''), 40),
            left(nullif(trim(coalesce(p_phone, '')), ''), 30),
            left(coalesce(nullif(trim(coalesce(p_source, '')), ''), 'marketing_private_launch'), 60),
            left(v_attr ->> 'utm_source', 100),
            left(v_attr ->> 'utm_medium', 100),
            left(v_attr ->> 'utm_campaign', 100),
            left(v_attr ->> 'utm_content', 100),
            left(v_attr ->> 'utm_term', 100),
            left(v_attr ->> 'referrer', 300),
            left(v_attr ->> 'landing_path', 300),
            v_ref
        )
        ON CONFLICT (email) DO NOTHING
        RETURNING public.waitlist.referral_code INTO v_code;

        IF v_code IS NULL THEN
            SELECT w.referral_code INTO v_code FROM public.waitlist w WHERE w.email = v_email;
            v_existing := true;
        END IF;
    END IF;

    RETURN QUERY
    WITH ref_counts AS (
        SELECT r.referred_by AS code, count(*)::int AS refs
        FROM public.waitlist r
        WHERE r.referred_by IS NOT NULL
        GROUP BY r.referred_by
    ), counts AS (
        SELECT w.referral_code AS code,
               coalesce(rc.refs, 0)::int AS refs,
               w.created_at
        FROM public.waitlist w
        LEFT JOIN ref_counts rc ON rc.code = w.referral_code
    ), ordered AS (
        SELECT c.code, c.refs, (row_number() OVER (ORDER BY c.refs DESC, c.created_at ASC))::int AS pos
        FROM counts c
    )
    SELECT o.pos, o.code, o.refs, v_existing FROM ordered o WHERE o.code = v_code;
END;
$function$;

DROP POLICY IF EXISTS waitlist_insert_public ON public.waitlist;

CREATE OR REPLACE FUNCTION public.preview_vip_pass(p_code text)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_code TEXT := upper(regexp_replace(trim(coalesce(p_code, '')), '[^A-Z0-9-]', '', 'gi'));
    v_pass public.vip_access_passes%ROWTYPE;
BEGIN
    IF NOT public._consume_public_rate_limit('preview_vip_pass', 30, 60) THEN
        RETURN jsonb_build_object('valid', false, 'rate_limited', true);
    END IF;

    IF char_length(v_code) < 4 OR char_length(v_code) > 32 THEN
        RETURN jsonb_build_object('valid', false);
    END IF;

    SELECT * INTO v_pass
    FROM public.vip_access_passes
    WHERE code = v_code
    LIMIT 1;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('valid', false);
    END IF;

    IF v_pass.revoked_at IS NOT NULL THEN
        RETURN jsonb_build_object('valid', false);
    END IF;

    IF v_pass.expires_at IS NOT NULL AND v_pass.expires_at < timezone('utc'::text, now()) THEN
        RETURN jsonb_build_object('valid', false);
    END IF;

    IF v_pass.uses_count >= v_pass.max_uses THEN
        RETURN jsonb_build_object('valid', false);
    END IF;

    RETURN jsonb_build_object(
        'valid', true,
        'grants_pro', v_pass.grants_pro,
        'grants_coach', v_pass.grants_coach,
        'label', v_pass.label
    );
END;
$function$;

CREATE OR REPLACE FUNCTION public.create_vip_pass(
    p_code text DEFAULT NULL::text,
    p_label text DEFAULT NULL::text,
    p_grants_pro boolean DEFAULT true,
    p_grants_coach boolean DEFAULT false,
    p_max_uses integer DEFAULT 1,
    p_expires_days integer DEFAULT NULL::integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_uid UUID := (SELECT auth.uid());
    v_is_admin BOOLEAN;
    v_code TEXT := upper(regexp_replace(trim(coalesce(p_code, '')), '[^A-Z0-9-]', '', 'gi'));
    v_alphabet CONSTANT TEXT := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    v_part1 TEXT := '';
    v_part2 TEXT := '';
    v_i INTEGER;
    v_max_uses INTEGER := greatest(1, least(coalesce(p_max_uses, 1), 500));
    v_expires_at TIMESTAMPTZ := CASE
        WHEN p_expires_days IS NOT NULL AND p_expires_days > 0
            THEN timezone('utc'::text, now()) + make_interval(days => least(p_expires_days, 365))
        ELSE NULL
    END;
    v_row public.vip_access_passes%ROWTYPE;
BEGIN
    SELECT EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = v_uid AND p.role IN ('admin', 'ceo')
    ) INTO v_is_admin;

    IF NOT v_is_admin THEN
        RAISE EXCEPTION 'Sem permissão para criar passes VIP.' USING ERRCODE = '42501';
    END IF;

    IF v_code = '' THEN
        FOR v_i IN 1..4 LOOP
            v_part1 := v_part1 || substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1);
            v_part2 := v_part2 || substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1);
        END LOOP;
        v_code := 'AB-' || v_part1 || '-' || v_part2;
    END IF;

    IF v_code !~ '^[A-Z0-9-]{6,32}$' THEN
        RAISE EXCEPTION 'Código deve ter entre 6 e 32 caracteres (A-Z, 0-9 ou hifen).' USING ERRCODE = '22023';
    END IF;

    INSERT INTO public.vip_access_passes (
        code,
        label,
        grants_pro,
        grants_coach,
        max_uses,
        expires_at,
        created_by
    )
    VALUES (
        v_code,
        NULLIF(left(trim(coalesce(p_label, '')), 80), ''),
        coalesce(p_grants_pro, true),
        coalesce(p_grants_coach, false),
        v_max_uses,
        v_expires_at,
        v_uid
    )
    RETURNING * INTO v_row;

    RETURN to_jsonb(v_row);
EXCEPTION
    WHEN unique_violation THEN
        RAISE EXCEPTION 'Já existe um passe com o código %.', v_code USING ERRCODE = '23505';
END;
$function$;

CREATE OR REPLACE FUNCTION public.is_account_active(p_uid uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
    SELECT (p_uid = (SELECT auth.uid()) OR public.is_staff_admin())
       AND NOT EXISTS (
           SELECT 1 FROM public.profiles p
           WHERE p.id = p_uid AND p.suspended_at IS NOT NULL
       );
$function$;

CREATE OR REPLACE FUNCTION public.reply_to_athlete_session(p_session_id uuid, p_reply text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_uid UUID := (SELECT auth.uid());
    v_athlete_id UUID;
    v_clean TEXT;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Autenticação necessária.' USING ERRCODE = '42501';
    END IF;

    SELECT user_id INTO v_athlete_id
    FROM public.workout_sessions
    WHERE id = p_session_id;

    IF v_athlete_id IS NULL OR NOT public.is_active_trainer_of(v_athlete_id) THEN
        RAISE EXCEPTION 'Sem permissão para responder a esta sessão.' USING ERRCODE = '42501';
    END IF;

    v_clean := left(trim(COALESCE(p_reply, '')), 500);

    PERFORM set_config('ab.coach_reply_rpc', 'on', true);

    IF v_clean = '' THEN
        UPDATE public.workout_sessions
        SET coach_reply = NULL,
            coach_replied_at = NULL
        WHERE id = p_session_id;
    ELSE
        UPDATE public.workout_sessions
        SET coach_reply = v_clean,
            coach_replied_at = timezone('utc'::text, now())
        WHERE id = p_session_id;
    END IF;

    PERFORM set_config('ab.coach_reply_rpc', 'off', true);
END;
$function$;

-- ============================================================================
-- 3. 15 índices de cobertura em Foreign Keys
-- ============================================================================
CREATE INDEX IF NOT EXISTS assigned_programs_template_id_idx ON public.assigned_programs (template_id);
CREATE INDEX IF NOT EXISTS body_assessments_trainer_id_idx ON public.body_assessments (trainer_id);
CREATE INDEX IF NOT EXISTS content_reports_target_user_id_idx ON public.content_reports (target_user_id);
CREATE INDEX IF NOT EXISTS exercise_logs_exercise_id_idx ON public.exercise_logs (exercise_id);
CREATE INDEX IF NOT EXISTS exercise_muscle_targets_muscle_id_idx ON public.exercise_muscle_targets (muscle_id);
CREATE INDEX IF NOT EXISTS exercises_workout_day_id_idx ON public.exercises (workout_day_id);
CREATE INDEX IF NOT EXISTS post_respects_user_id_idx ON public.post_respects (user_id);
CREATE INDEX IF NOT EXISTS trainer_credentials_reviewed_by_idx ON public.trainer_credentials (reviewed_by);
CREATE INDEX IF NOT EXISTS trainer_messages_sender_id_idx ON public.trainer_messages (sender_id);
CREATE INDEX IF NOT EXISTS user_blocks_blocked_id_idx ON public.user_blocks (blocked_id);
CREATE INDEX IF NOT EXISTS vip_access_passes_created_by_idx ON public.vip_access_passes (created_by);
CREATE INDEX IF NOT EXISTS vip_pass_redemptions_user_id_idx ON public.vip_pass_redemptions (user_id);
CREATE INDEX IF NOT EXISTS workout_days_plan_id_idx ON public.workout_days (plan_id);
CREATE INDEX IF NOT EXISTS workout_respects_user_id_idx ON public.workout_respects (user_id);
CREATE INDEX IF NOT EXISTS workout_sessions_workout_day_id_idx ON public.workout_sessions (workout_day_id);

-- ============================================================================
-- 4. Correção auth_rls_initplan (waitlist) + consolidação das 10 tabelas RLS
-- ============================================================================
DROP POLICY IF EXISTS waitlist_select_admin ON public.waitlist;
CREATE POLICY waitlist_select_admin ON public.waitlist
    FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles p
            WHERE p.id = (SELECT auth.uid()) AND p.role IN ('admin', 'ceo')
        )
    );

-- assigned_programs (UPDATE)
DROP POLICY IF EXISTS assigned_programs_archive_athlete ON public.assigned_programs;
DROP POLICY IF EXISTS assigned_programs_update_trainer ON public.assigned_programs;
DROP POLICY IF EXISTS assigned_programs_update_party ON public.assigned_programs;
CREATE POLICY assigned_programs_update_party ON public.assigned_programs
    FOR UPDATE TO authenticated
    USING (
        ((SELECT auth.uid()) = athlete_id)
        OR (((SELECT auth.uid()) = trainer_id) AND public.is_active_trainer_of(athlete_id))
    )
    WITH CHECK (
        (((SELECT auth.uid()) = athlete_id) AND (status = 'archived'))
        OR (((SELECT auth.uid()) = trainer_id) AND public.is_active_trainer_of(athlete_id))
    );

-- athlete_exercise_preferences
DROP POLICY IF EXISTS exercise_prefs_own_all ON public.athlete_exercise_preferences;
DROP POLICY IF EXISTS exercise_prefs_trainer_read ON public.athlete_exercise_preferences;
DROP POLICY IF EXISTS exercise_prefs_select_party ON public.athlete_exercise_preferences;
DROP POLICY IF EXISTS exercise_prefs_insert_own ON public.athlete_exercise_preferences;
DROP POLICY IF EXISTS exercise_prefs_update_own ON public.athlete_exercise_preferences;
DROP POLICY IF EXISTS exercise_prefs_delete_own ON public.athlete_exercise_preferences;
CREATE POLICY exercise_prefs_select_party ON public.athlete_exercise_preferences
    FOR SELECT TO authenticated
    USING (((SELECT auth.uid()) = user_id) OR public.is_active_trainer_of(user_id));
CREATE POLICY exercise_prefs_insert_own ON public.athlete_exercise_preferences
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY exercise_prefs_update_own ON public.athlete_exercise_preferences
    FOR UPDATE TO authenticated
    USING ((SELECT auth.uid()) = user_id)
    WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY exercise_prefs_delete_own ON public.athlete_exercise_preferences
    FOR DELETE TO authenticated
    USING ((SELECT auth.uid()) = user_id);

-- athlete_readiness_checkins
DROP POLICY IF EXISTS readiness_own_all ON public.athlete_readiness_checkins;
DROP POLICY IF EXISTS readiness_trainer_read ON public.athlete_readiness_checkins;
DROP POLICY IF EXISTS readiness_select_party ON public.athlete_readiness_checkins;
DROP POLICY IF EXISTS readiness_insert_own ON public.athlete_readiness_checkins;
DROP POLICY IF EXISTS readiness_update_own ON public.athlete_readiness_checkins;
DROP POLICY IF EXISTS readiness_delete_own ON public.athlete_readiness_checkins;
CREATE POLICY readiness_select_party ON public.athlete_readiness_checkins
    FOR SELECT TO authenticated
    USING (((SELECT auth.uid()) = user_id) OR public.is_active_trainer_of(user_id));
CREATE POLICY readiness_insert_own ON public.athlete_readiness_checkins
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY readiness_update_own ON public.athlete_readiness_checkins
    FOR UPDATE TO authenticated
    USING ((SELECT auth.uid()) = user_id)
    WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY readiness_delete_own ON public.athlete_readiness_checkins
    FOR DELETE TO authenticated
    USING ((SELECT auth.uid()) = user_id);

-- football_sessions
DROP POLICY IF EXISTS football_sessions_own_all ON public.football_sessions;
DROP POLICY IF EXISTS football_sessions_trainer_read ON public.football_sessions;
DROP POLICY IF EXISTS football_sessions_select_party ON public.football_sessions;
DROP POLICY IF EXISTS football_sessions_insert_own ON public.football_sessions;
DROP POLICY IF EXISTS football_sessions_update_own ON public.football_sessions;
DROP POLICY IF EXISTS football_sessions_delete_own ON public.football_sessions;
CREATE POLICY football_sessions_select_party ON public.football_sessions
    FOR SELECT TO authenticated
    USING (((SELECT auth.uid()) = user_id) OR public.is_active_trainer_of(user_id));
CREATE POLICY football_sessions_insert_own ON public.football_sessions
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY football_sessions_update_own ON public.football_sessions
    FOR UPDATE TO authenticated
    USING ((SELECT auth.uid()) = user_id)
    WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY football_sessions_delete_own ON public.football_sessions
    FOR DELETE TO authenticated
    USING ((SELECT auth.uid()) = user_id);

-- exercise_logs
DROP POLICY IF EXISTS exercise_logs_select_own ON public.exercise_logs;
DROP POLICY IF EXISTS exercise_logs_select_trainer ON public.exercise_logs;
DROP POLICY IF EXISTS exercise_logs_select_party ON public.exercise_logs;
CREATE POLICY exercise_logs_select_party ON public.exercise_logs
    FOR SELECT TO authenticated
    USING (((SELECT auth.uid()) = user_id) OR public.is_active_trainer_of(user_id));

-- profiles
DROP POLICY IF EXISTS profiles_select_own ON public.profiles;
DROP POLICY IF EXISTS profiles_select_trainer ON public.profiles;
DROP POLICY IF EXISTS profiles_select_party ON public.profiles;
CREATE POLICY profiles_select_party ON public.profiles
    FOR SELECT TO authenticated
    USING (((SELECT auth.uid()) = id) OR public.is_active_trainer_of(id));

-- user_fitness_profiles
DROP POLICY IF EXISTS fitness_profile_select_own ON public.user_fitness_profiles;
DROP POLICY IF EXISTS fitness_profile_select_trainer ON public.user_fitness_profiles;
DROP POLICY IF EXISTS fitness_profile_select_party ON public.user_fitness_profiles;
CREATE POLICY fitness_profile_select_party ON public.user_fitness_profiles
    FOR SELECT TO authenticated
    USING (((SELECT auth.uid()) = user_id) OR public.is_active_trainer_of(user_id));

-- workout_sessions
DROP POLICY IF EXISTS workout_sessions_select_own ON public.workout_sessions;
DROP POLICY IF EXISTS workout_sessions_select_trainer ON public.workout_sessions;
DROP POLICY IF EXISTS workout_sessions_select_party ON public.workout_sessions;
CREATE POLICY workout_sessions_select_party ON public.workout_sessions
    FOR SELECT TO authenticated
    USING (
        ((SELECT auth.uid()) = user_id)
        OR public.is_active_trainer_of(user_id)
        OR (
            is_shared AND EXISTS (
                SELECT 1 FROM public.friendships f
                WHERE f.status = 'accepted'
                  AND (
                      (f.requester_id = workout_sessions.user_id AND f.addressee_id = (SELECT auth.uid()))
                      OR (f.addressee_id = workout_sessions.user_id AND f.requester_id = (SELECT auth.uid()))
                  )
            )
        )
    );

-- trainer_anamnesis_forms
DROP POLICY IF EXISTS trainer_anamnesis_forms_write ON public.trainer_anamnesis_forms;
DROP POLICY IF EXISTS trainer_anamnesis_forms_insert ON public.trainer_anamnesis_forms;
DROP POLICY IF EXISTS trainer_anamnesis_forms_update ON public.trainer_anamnesis_forms;
DROP POLICY IF EXISTS trainer_anamnesis_forms_delete ON public.trainer_anamnesis_forms;
CREATE POLICY trainer_anamnesis_forms_insert ON public.trainer_anamnesis_forms
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT auth.uid()) = trainer_id);
CREATE POLICY trainer_anamnesis_forms_update ON public.trainer_anamnesis_forms
    FOR UPDATE TO authenticated
    USING ((SELECT auth.uid()) = trainer_id)
    WITH CHECK ((SELECT auth.uid()) = trainer_id);
CREATE POLICY trainer_anamnesis_forms_delete ON public.trainer_anamnesis_forms
    FOR DELETE TO authenticated
    USING ((SELECT auth.uid()) = trainer_id);

-- trainer_custom_exercises
DROP POLICY IF EXISTS trainer_custom_exercises_write ON public.trainer_custom_exercises;
DROP POLICY IF EXISTS trainer_custom_exercises_insert ON public.trainer_custom_exercises;
DROP POLICY IF EXISTS trainer_custom_exercises_update ON public.trainer_custom_exercises;
DROP POLICY IF EXISTS trainer_custom_exercises_delete ON public.trainer_custom_exercises;
CREATE POLICY trainer_custom_exercises_insert ON public.trainer_custom_exercises
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT auth.uid()) = trainer_id);
CREATE POLICY trainer_custom_exercises_update ON public.trainer_custom_exercises
    FOR UPDATE TO authenticated
    USING ((SELECT auth.uid()) = trainer_id)
    WITH CHECK ((SELECT auth.uid()) = trainer_id);
CREATE POLICY trainer_custom_exercises_delete ON public.trainer_custom_exercises
    FOR DELETE TO authenticated
    USING ((SELECT auth.uid()) = trainer_id);

COMMIT;
