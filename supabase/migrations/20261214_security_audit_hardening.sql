-- Auditoria pré-lançamento (P0/P1/P2/P3):
-- 1. Remove acesso direto de amigos em public.runs e public.workout_sessions (força RPCs get_friend_runs com recorte GPS de 200m e get_friend_feed).
-- 2. Revoga execução direta por clientes autenticados em delete_user_account_and_data e admin_remove_reported_post.
-- 3. Bloqueia contas suspensas em consume_ab_coach_quota.
-- 4. Restringe UPDATE em trainer_messages apenas a read_at e protege colunas em trainer_rosters e assigned_programs contra adulteração pelo atleta.
-- 5. Adiciona profiles.revenuecat_last_event_ms para ignorar webhooks RevenueCat fora de ordem e inclui app_store_* em sanitize_profile_insert.
-- 6. Faz set_vip_pass_revoked revogar imediatamente entitlements de contas sem Stripe que resgataram o passe revogado.
-- 7. Particiona _consume_public_rate_limit por hash de IP (evita auto-DoS global no lançamento), elimina full-table scan/vazamento em join_waitlist e protege log_client_error anónimo.

-- 1. Privacidade GPS e notas clínicas: acesso social apenas pelas RPCs SECURITY DEFINER
DROP POLICY IF EXISTS "runs_select_own" ON public.runs;
CREATE POLICY "runs_select_own" ON public.runs
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "workout_sessions_select_party" ON public.workout_sessions;
CREATE POLICY "workout_sessions_select_party" ON public.workout_sessions
  FOR SELECT TO authenticated
  USING (
    (SELECT auth.uid()) = user_id
    OR public.is_active_trainer_of(user_id)
  );

-- 2. Fluxos sensíveis obrigados a passar pelo backend (Stripe + limpeza Storage)
REVOKE EXECUTE ON FUNCTION public.delete_user_account_and_data(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delete_user_account_and_data(text) TO service_role;

REVOKE EXECUTE ON FUNCTION public.admin_remove_reported_post(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_remove_reported_post(uuid) TO service_role;

-- 3. Ordenação monotónica de eventos RevenueCat + hardening de INSERT/UPDATE em profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS revenuecat_last_event_ms BIGINT;

CREATE OR REPLACE FUNCTION public.prevent_profile_role_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_privileged BOOLEAN := coalesce(auth.role(), '') = 'service_role'
        OR EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = (SELECT auth.uid()) AND role IN ('admin', 'ceo')
        );
    v_free_trainer BOOLEAN := coalesce(current_setting('ab.free_trainer', true), '') = 'on'
        AND OLD.id = (SELECT auth.uid())
        AND coalesce(OLD.role, 'athlete') = 'athlete'
        AND NEW.role = 'coach'
        AND NEW.trainer_free_tier IS TRUE;
    v_vip_pass BOOLEAN := coalesce(current_setting('ab.vip_pass', true), '') = 'on'
        AND OLD.id = (SELECT auth.uid());
    v_vip_coach BOOLEAN := v_vip_pass
        AND coalesce(OLD.role, 'athlete') NOT IN ('admin', 'ceo')
        AND NEW.role = 'coach';
BEGIN
    IF v_privileged THEN
        RETURN NEW;
    END IF;

    IF (NEW.role IS DISTINCT FROM OLD.role AND NOT v_free_trainer AND NOT v_vip_coach)
       OR (NEW.trainer_free_tier IS DISTINCT FROM OLD.trainer_free_tier AND NOT v_free_trainer AND NOT (v_vip_coach AND NEW.trainer_free_tier IS FALSE))
       OR (NEW.trainer_subscription_active IS DISTINCT FROM OLD.trainer_subscription_active AND NOT (v_vip_coach AND NEW.trainer_subscription_active IS TRUE))
       OR (NEW.is_pro IS DISTINCT FROM OLD.is_pro AND NOT (v_vip_pass AND NEW.is_pro IS TRUE))
       OR (NEW.is_premium IS DISTINCT FROM OLD.is_premium AND NOT (v_vip_pass AND NEW.is_premium IS TRUE))
       OR NEW.is_verified IS DISTINCT FROM OLD.is_verified
       OR NEW.stripe_customer_id IS DISTINCT FROM OLD.stripe_customer_id
       OR NEW.trainer_role_from_stripe IS DISTINCT FROM OLD.trainer_role_from_stripe
       OR NEW.app_store_pro_active IS DISTINCT FROM OLD.app_store_pro_active
       OR NEW.app_store_trainer_active IS DISTINCT FROM OLD.app_store_trainer_active
       OR NEW.revenuecat_last_event_ms IS DISTINCT FROM OLD.revenuecat_last_event_ms
       OR NEW.suspended_at IS DISTINCT FROM OLD.suspended_at
       OR NEW.suspended_reason IS DISTINCT FROM OLD.suspended_reason
    THEN
        RAISE EXCEPTION 'Não é permitido alterar o papel ou estatuto de verificação/subscrição/suspensão do utilizador.'
            USING ERRCODE = '42501';
    END IF;

    IF NEW.trial_ends_at IS DISTINCT FROM OLD.trial_ends_at
       OR NEW.trial_granted_at IS DISTINCT FROM OLD.trial_granted_at
    THEN
        IF coalesce(current_setting('ab.trial_grant', true), '') <> 'on'
           OR NEW.trial_ends_at > now() + interval '15 days'
        THEN
            RAISE EXCEPTION 'Não é permitido alterar o período de teste.' USING ERRCODE = '42501';
        END IF;
    END IF;

    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.sanitize_profile_insert()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
    IF coalesce(auth.role(), '') IN ('authenticated', 'anon') THEN
        NEW.is_pro := false;
        NEW.is_premium := false;
        NEW.is_verified := false;
        NEW.trial_ends_at := NULL;
        NEW.trial_granted_at := NULL;
        NEW.stripe_customer_id := NULL;
        NEW.trainer_subscription_active := false;
        NEW.trainer_role_from_stripe := false;
        NEW.trainer_free_tier := false;
        NEW.app_store_pro_active := false;
        NEW.app_store_trainer_active := false;
        NEW.revenuecat_last_event_ms := NULL;
        NEW.suspended_at := NULL;
        NEW.suspended_reason := NULL;
    END IF;
    RETURN NEW;
END;
$function$;

-- 4. Bloquear contas suspensas na quota do AB Coach
CREATE OR REPLACE FUNCTION public.consume_ab_coach_quota(p_kind text DEFAULT 'chat'::text)
 RETURNS TABLE(out_allowed boolean, out_used integer, out_limit integer, out_is_pro boolean, out_reason text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_uid UUID := (SELECT auth.uid());
    v_kind TEXT := CASE WHEN p_kind = 'narrative' THEN 'narrative' ELSE 'chat' END;
    v_pro BOOLEAN;
    v_suspended BOOLEAN := false;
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
            OR (p.trial_ends_at IS NOT NULL AND p.trial_ends_at > now()),
        (p.suspended_at IS NOT NULL)
    INTO v_pro, v_suspended
    FROM public.profiles p
    WHERE p.id = v_uid;

    IF COALESCE(v_suspended, false) THEN
        RETURN QUERY SELECT false, 0, 0, false, 'suspended'::text;
        RETURN;
    END IF;

    v_pro := COALESCE(v_pro, false);

    DELETE FROM public.ab_coach_hourly_usage
    WHERE user_id = v_uid AND hour_bucket < v_hour - interval '2 hours';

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
$function$;

-- 5. Proteção de integridade em trainer_messages, trainer_rosters e assigned_programs
REVOKE UPDATE ON public.trainer_messages FROM authenticated;
GRANT UPDATE (read_at) ON public.trainer_messages TO authenticated;

CREATE OR REPLACE FUNCTION public.guard_trainer_roster_athlete_update()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
    IF coalesce(auth.role(), '') = 'authenticated'
       AND OLD.athlete_id = (SELECT auth.uid())
       AND OLD.trainer_id <> (SELECT auth.uid())
    THEN
        IF NEW.status IS DISTINCT FROM 'archived'
           OR NEW.trainer_id IS DISTINCT FROM OLD.trainer_id
           OR NEW.athlete_id IS DISTINCT FROM OLD.athlete_id
           OR NEW.private_notes IS DISTINCT FROM OLD.private_notes
           OR NEW.tags IS DISTINCT FROM OLD.tags
           OR NEW.billing_status IS DISTINCT FROM OLD.billing_status
           OR NEW.monthly_fee_cents IS DISTINCT FROM OLD.monthly_fee_cents
           OR NEW.currency IS DISTINCT FROM OLD.currency
           OR NEW.billing_due_day IS DISTINCT FROM OLD.billing_due_day
           OR NEW.next_due_date IS DISTINCT FROM OLD.next_due_date
           OR NEW.last_paid_at IS DISTINCT FROM OLD.last_paid_at
           OR NEW.plan_name IS DISTINCT FROM OLD.plan_name
           OR NEW.habit_targets IS DISTINCT FROM OLD.habit_targets
           OR NEW.anamnesis_requested_at IS DISTINCT FROM OLD.anamnesis_requested_at
        THEN
            RAISE EXCEPTION 'Atleta só pode arquivar o vínculo com o treinador.' USING ERRCODE = '42501';
        END IF;
    END IF;
    RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_guard_roster_athlete_update ON public.trainer_rosters;
CREATE TRIGGER trg_guard_roster_athlete_update
  BEFORE UPDATE ON public.trainer_rosters
  FOR EACH ROW EXECUTE FUNCTION public.guard_trainer_roster_athlete_update();

CREATE OR REPLACE FUNCTION public.guard_assigned_program_athlete_update()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
    IF coalesce(auth.role(), '') = 'authenticated'
       AND OLD.athlete_id = (SELECT auth.uid())
       AND OLD.trainer_id <> (SELECT auth.uid())
    THEN
        IF NEW.status IS DISTINCT FROM 'archived'
           OR NEW.trainer_id IS DISTINCT FROM OLD.trainer_id
           OR NEW.athlete_id IS DISTINCT FROM OLD.athlete_id
           OR NEW.template_id IS DISTINCT FROM OLD.template_id
           OR NEW.title IS DISTINCT FROM OLD.title
           OR NEW.structure_json IS DISTINCT FROM OLD.structure_json
           OR NEW.target_rpe IS DISTINCT FROM OLD.target_rpe
           OR NEW.rest_timer_seconds IS DISTINCT FROM OLD.rest_timer_seconds
           OR NEW.coach_notes IS DISTINCT FROM OLD.coach_notes
           OR NEW.scheduled_days IS DISTINCT FROM OLD.scheduled_days
           OR NEW.expires_at IS DISTINCT FROM OLD.expires_at
           OR NEW.block_name IS DISTINCT FROM OLD.block_name
           OR NEW.block_phase IS DISTINCT FROM OLD.block_phase
           OR NEW.block_week IS DISTINCT FROM OLD.block_week
           OR NEW.block_total_weeks IS DISTINCT FROM OLD.block_total_weeks
        THEN
            RAISE EXCEPTION 'Atleta só pode arquivar um programa atribuído.' USING ERRCODE = '42501';
        END IF;
    END IF;
    RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_guard_assigned_program_athlete_update ON public.assigned_programs;
CREATE TRIGGER trg_guard_assigned_program_athlete_update
  BEFORE UPDATE ON public.assigned_programs
  FOR EACH ROW EXECUTE FUNCTION public.guard_assigned_program_athlete_update();

-- 6. Revogação efetiva de entitlements quando um passe VIP é revogado
CREATE OR REPLACE FUNCTION public.set_vip_pass_revoked(p_pass_id uuid, p_revoked boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_uid UUID := (SELECT auth.uid());
    v_is_admin BOOLEAN;
    v_row public.vip_access_passes%ROWTYPE;
BEGIN
    SELECT EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = v_uid AND p.role IN ('admin', 'ceo')
    ) INTO v_is_admin;

    IF NOT v_is_admin THEN
        RAISE EXCEPTION 'Sem permissão para atualizar passes VIP.' USING ERRCODE = '42501';
    END IF;

    UPDATE public.vip_access_passes
    SET revoked_at = CASE WHEN coalesce(p_revoked, true) THEN timezone('utc'::text, now()) ELSE NULL END
    WHERE id = p_pass_id
    RETURNING * INTO v_row;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Passe VIP não encontrado.' USING ERRCODE = '22023';
    END IF;

    IF coalesce(p_revoked, true) THEN
        UPDATE public.profiles p
        SET
            is_pro = (
                p.app_store_pro_active
                OR p.role IN ('admin', 'ceo')
                OR EXISTS (
                    SELECT 1 FROM public.vip_pass_redemptions r
                    JOIN public.vip_access_passes vp ON vp.id = r.pass_id
                    WHERE r.user_id = p.id AND vp.revoked_at IS NULL AND vp.grants_pro
                )
            ),
            is_premium = (
                p.app_store_pro_active
                OR p.role IN ('admin', 'ceo')
                OR EXISTS (
                    SELECT 1 FROM public.vip_pass_redemptions r
                    JOIN public.vip_access_passes vp ON vp.id = r.pass_id
                    WHERE r.user_id = p.id AND vp.revoked_at IS NULL AND vp.grants_pro
                )
            ),
            trainer_subscription_active = (
                p.app_store_trainer_active
                OR EXISTS (
                    SELECT 1 FROM public.vip_pass_redemptions r
                    JOIN public.vip_access_passes vp ON vp.id = r.pass_id
                    WHERE r.user_id = p.id AND vp.revoked_at IS NULL AND vp.grants_coach
                )
            ),
            role = CASE
                WHEN p.role = 'coach'
                     AND NOT COALESCE(p.trainer_free_tier, false)
                     AND NOT COALESCE(p.trainer_role_from_stripe, false)
                     AND NOT COALESCE(p.app_store_trainer_active, false)
                     AND NOT EXISTS (
                         SELECT 1 FROM public.vip_pass_redemptions r
                         JOIN public.vip_access_passes vp ON vp.id = r.pass_id
                         WHERE r.user_id = p.id AND vp.revoked_at IS NULL AND vp.grants_coach
                     )
                THEN 'athlete'
                ELSE p.role
            END
        WHERE p.id IN (SELECT r.user_id FROM public.vip_pass_redemptions r WHERE r.pass_id = p_pass_id)
          AND p.stripe_customer_id IS NULL;
    END IF;

    RETURN to_jsonb(v_row);
END;
$function$;

-- 7. Rate limit particionado por IP (sem auto-DoS global) + hardening de join_waitlist, preview_vip_pass e log_client_error
CREATE OR REPLACE FUNCTION public._consume_public_rate_limit(p_bucket text, p_limit integer, p_window_seconds integer DEFAULT 60)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_win TIMESTAMPTZ := to_timestamp(floor(extract(epoch FROM now()) / p_window_seconds) * p_window_seconds);
    v_headers JSONB := NULL;
    v_raw_ip TEXT := NULL;
    v_ip_key TEXT := 'unknown';
    v_bucket_ip TEXT;
    v_bucket_global TEXT;
    v_global_limit INT := GREATEST(p_limit * 20, 600);
    v_count INT;
    v_global_count INT;
BEGIN
    BEGIN
        v_headers := NULLIF(current_setting('request.headers', true), '')::jsonb;
    EXCEPTION WHEN OTHERS THEN
        v_headers := NULL;
    END;

    IF v_headers IS NOT NULL THEN
        v_raw_ip := COALESCE(
            NULLIF(trim(v_headers ->> 'cf-connecting-ip'), ''),
            NULLIF(trim(v_headers ->> 'x-real-ip'), ''),
            NULLIF(trim(split_part(COALESCE(v_headers ->> 'x-forwarded-for', ''), ',', 1)), '')
        );
        IF v_raw_ip IS NOT NULL THEN
            v_ip_key := substr(md5(v_raw_ip), 1, 16);
        END IF;
    END IF;

    v_bucket_ip := p_bucket || ':ip:' || v_ip_key;
    v_bucket_global := p_bucket || ':global';

    DELETE FROM public.public_rpc_rate_limits
    WHERE bucket_key IN (v_bucket_ip, v_bucket_global)
      AND window_start < v_win - make_interval(secs => p_window_seconds * 5);

    INSERT INTO public.public_rpc_rate_limits AS r (bucket_key, window_start, count)
    VALUES (v_bucket_ip, v_win, 1)
    ON CONFLICT (bucket_key, window_start) DO UPDATE
        SET count = r.count + 1
        WHERE r.count < p_limit
    RETURNING r.count INTO v_count;

    IF v_count IS NULL THEN
        RETURN false;
    END IF;

    INSERT INTO public.public_rpc_rate_limits AS g (bucket_key, window_start, count)
    VALUES (v_bucket_global, v_win, 1)
    ON CONFLICT (bucket_key, window_start) DO UPDATE
        SET count = g.count + 1
        WHERE g.count < v_global_limit
    RETURNING g.count INTO v_global_count;

    RETURN v_global_count IS NOT NULL;
END;
$function$;

CREATE OR REPLACE FUNCTION public.preview_vip_pass(p_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_code TEXT := upper(regexp_replace(trim(coalesce(p_code, '')), '[^A-Z0-9-]', '', 'gi'));
    v_pass public.vip_access_passes%ROWTYPE;
BEGIN
    IF NOT public._consume_public_rate_limit('preview_vip_pass', 15, 60) THEN
        RETURN jsonb_build_object('valid', false, 'rate_limited', true);
    END IF;

    IF char_length(v_code) < 4 OR char_length(v_code) > 32 THEN
        RETURN jsonb_build_object('valid', false);
    END IF;

    SELECT * INTO v_pass
    FROM public.vip_access_passes
    WHERE code = v_code
    LIMIT 1;

    IF NOT FOUND
       OR v_pass.revoked_at IS NOT NULL
       OR (v_pass.expires_at IS NOT NULL AND v_pass.expires_at < timezone('utc'::text, now()))
       OR v_pass.uses_count >= v_pass.max_uses
    THEN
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

CREATE OR REPLACE FUNCTION public.join_waitlist(p_email text, p_name text DEFAULT NULL::text, p_goal text DEFAULT NULL::text, p_phone text DEFAULT NULL::text, p_source text DEFAULT 'marketing_private_launch'::text, p_attribution jsonb DEFAULT '{}'::jsonb, p_referred_by text DEFAULT NULL::text)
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
    v_created TIMESTAMPTZ;
    v_pos INT;
BEGIN
    IF NOT public._consume_public_rate_limit('join_waitlist', 15, 60) THEN
        RAISE EXCEPTION 'Muitos pedidos neste momento. Tenta novamente em instantes.' USING ERRCODE = '54000';
    END IF;

    IF v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' OR length(v_email) > 254 THEN
        RAISE EXCEPTION 'E-mail inválido.' USING ERRCODE = '22023';
    END IF;

    IF EXISTS (SELECT 1 FROM public.waitlist w WHERE w.email = v_email) THEN
        -- Não expõe o código de indicação nem contagem de terceiros para e-mails já inscritos
        RETURN QUERY SELECT NULL::int, NULL::text, 0::int, true;
        RETURN;
    END IF;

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
    RETURNING public.waitlist.referral_code, public.waitlist.created_at INTO v_code, v_created;

    IF v_code IS NULL THEN
        RETURN QUERY SELECT NULL::int, NULL::text, 0::int, true;
        RETURN;
    END IF;

    SELECT count(*)::int INTO v_pos FROM public.waitlist w WHERE w.created_at <= v_created;
    RETURN QUERY SELECT v_pos, v_code, 0::int, false;
END;
$function$;

CREATE OR REPLACE FUNCTION public.log_client_error(p_message text, p_stack text DEFAULT NULL::text, p_url text DEFAULT NULL::text, p_platform text DEFAULT NULL::text, p_app_version text DEFAULT NULL::text, p_user_agent text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_uid UUID := (SELECT auth.uid());
    v_recent INT;
BEGIN
    IF coalesce(trim(p_message), '') = '' THEN
        RETURN;
    END IF;

    IF v_uid IS NOT NULL THEN
        SELECT count(*) INTO v_recent FROM public.client_errors
        WHERE user_id = v_uid AND created_at > timezone('utc'::text, now()) - interval '1 hour';
        IF v_recent >= 30 THEN RETURN; END IF;
    ELSE
        IF NOT public._consume_public_rate_limit('log_client_error_anon', 20, 3600) THEN
            RETURN;
        END IF;
    END IF;

    INSERT INTO public.client_errors (user_id, message, stack, url, platform, app_version, user_agent)
    VALUES (
        v_uid,
        left(trim(p_message), 500),
        left(p_stack, 4000),
        left(p_url, 300),
        left(p_platform, 20),
        left(p_app_version, 40),
        left(p_user_agent, 300)
    );
END;
$function$;
