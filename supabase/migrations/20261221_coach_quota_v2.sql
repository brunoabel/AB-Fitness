-- Quota do AB Coach v2 (docs/PRO_EXPERIENCE_V1.md, secção 1.2):
-- - Conversas: grátis 3 por semana (semana ISO, UTC); PRO 30 por dia (uso justo).
-- - Análise pós-treino por IA: só PRO (10/dia). O grátis usa a narrativa por regras no cliente.
-- - Treinos extra gerados: grátis 3 por mês; PRO sem limite prático.
-- Mantém o bloqueio de contas suspensas e o rate limit de 20 pedidos/hora (20261214_security_audit_hardening).
BEGIN;

ALTER TABLE public.ab_coach_usage DROP CONSTRAINT IF EXISTS ab_coach_usage_kind_check;
ALTER TABLE public.ab_coach_usage
    ADD CONSTRAINT ab_coach_usage_kind_check CHECK (kind IN ('chat', 'narrative', 'chat_week', 'generate_month'));

-- Balde e limite de cada tipo de pedido, conforme o plano. Interna: não exposta ao cliente.
CREATE OR REPLACE FUNCTION public._ab_coach_bucket(p_kind TEXT, p_pro BOOLEAN)
RETURNS TABLE (bucket_kind TEXT, bucket_day DATE, bucket_limit INT)
LANGUAGE sql
STABLE
SET search_path = public
AS $$
    SELECT
        CASE
            WHEN p_kind = 'generate' THEN 'generate_month'
            WHEN p_kind = 'narrative' THEN 'narrative'
            WHEN p_pro THEN 'chat'
            ELSE 'chat_week'
        END,
        CASE
            WHEN p_kind = 'generate' THEN date_trunc('month', (now() AT TIME ZONE 'UTC'))::date
            WHEN p_kind <> 'narrative' AND NOT p_pro THEN date_trunc('week', (now() AT TIME ZONE 'UTC'))::date
            ELSE (now() AT TIME ZONE 'UTC')::date
        END,
        CASE
            WHEN p_kind = 'generate' AND p_pro THEN 1000
            WHEN p_kind = 'generate' THEN 3
            WHEN p_kind = 'narrative' AND p_pro THEN 10
            WHEN p_kind = 'narrative' THEN 0
            WHEN p_pro THEN 30
            ELSE 3
        END;
$$;
REVOKE ALL ON FUNCTION public._ab_coach_bucket(TEXT, BOOLEAN) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public._ab_coach_is_pro(p_uid UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT COALESCE((
        SELECT COALESCE(p.is_pro, false) OR COALESCE(p.is_premium, false)
            OR p.role IN ('ceo', 'admin')
            OR (p.role = 'coach' AND NOT COALESCE(p.trainer_free_tier, false))
            OR (p.trial_ends_at IS NOT NULL AND p.trial_ends_at > now())
        FROM public.profiles p WHERE p.id = p_uid
    ), false);
$$;
REVOKE ALL ON FUNCTION public._ab_coach_is_pro(UUID) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.consume_ab_coach_quota(p_kind TEXT DEFAULT 'chat')
RETURNS TABLE (out_allowed BOOLEAN, out_used INT, out_limit INT, out_is_pro BOOLEAN, out_reason TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := (SELECT auth.uid());
    v_kind TEXT := CASE WHEN p_kind IN ('narrative', 'generate') THEN p_kind ELSE 'chat' END;
    v_pro BOOLEAN;
    v_suspended BOOLEAN := false;
    v_hour TIMESTAMPTZ := date_trunc('hour', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC';
    v_hourly_limit INT := 20;
    v_hourly INT;
    v_bucket TEXT;
    v_day DATE;
    v_limit INT;
    v_count INT;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Autenticação necessária.' USING ERRCODE = '42501';
    END IF;

    SELECT (p.suspended_at IS NOT NULL) INTO v_suspended FROM public.profiles p WHERE p.id = v_uid;
    IF COALESCE(v_suspended, false) THEN
        RETURN QUERY SELECT false, 0, 0, false, 'suspended'::text;
        RETURN;
    END IF;

    v_pro := public._ab_coach_is_pro(v_uid);
    SELECT b.bucket_kind, b.bucket_day, b.bucket_limit INTO v_bucket, v_day, v_limit FROM public._ab_coach_bucket(v_kind, v_pro) b;

    -- Narrativa por IA é só PRO: recusa sem gastar o balde horário (o cliente usa a narrativa por regras)
    IF v_limit <= 0 THEN
        RETURN QUERY SELECT false, 0, 0, v_pro, 'pro_only'::text;
        RETURN;
    END IF;

    -- Treinos gerados contam depois da conversa, que já passou pelo balde horário
    IF v_kind <> 'generate' THEN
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
    END IF;

    INSERT INTO public.ab_coach_usage AS u (user_id, day, kind, count)
    VALUES (v_uid, v_day, v_bucket, 1)
    ON CONFLICT (user_id, day, kind) DO UPDATE
        SET count = u.count + 1
        WHERE u.count < v_limit
    RETURNING u.count INTO v_count;

    IF v_count IS NULL THEN
        IF v_kind <> 'generate' THEN
            UPDATE public.ab_coach_hourly_usage
            SET count = count - 1
            WHERE user_id = v_uid AND hour_bucket = v_hour AND count > 0;
        END IF;

        SELECT u.count INTO v_count
        FROM public.ab_coach_usage u
        WHERE u.user_id = v_uid AND u.day = v_day AND u.kind = v_bucket;

        RETURN QUERY SELECT false, COALESCE(v_count, v_limit), v_limit, v_pro, 'quota_exceeded'::text;
        RETURN;
    END IF;

    RETURN QUERY SELECT true, v_count, v_limit, v_pro, 'ok'::text;
END;
$$;
REVOKE ALL ON FUNCTION public.consume_ab_coach_quota(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.consume_ab_coach_quota(TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.refund_ab_coach_quota(p_user_id UUID, p_kind TEXT DEFAULT 'chat')
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_kind TEXT := CASE WHEN p_kind IN ('narrative', 'generate') THEN p_kind ELSE 'chat' END;
    v_bucket TEXT;
    v_day DATE;
BEGIN
    SELECT b.bucket_kind, b.bucket_day INTO v_bucket, v_day
    FROM public._ab_coach_bucket(v_kind, public._ab_coach_is_pro(p_user_id)) b;
    UPDATE public.ab_coach_usage u
    SET count = u.count - 1
    WHERE u.user_id = p_user_id AND u.kind = v_bucket AND u.day = v_day AND u.count > 0;
END;
$$;
REVOKE ALL ON FUNCTION public.refund_ab_coach_quota(UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.refund_ab_coach_quota(UUID, TEXT) TO service_role;

-- Leitura do uso atual (contadores na UI: "2 de 3 conversas esta semana")
CREATE OR REPLACE FUNCTION public.get_ab_coach_usage()
RETURNS TABLE (chat_used INT, chat_limit INT, chat_period TEXT, generate_used INT, generate_limit INT, is_pro BOOLEAN)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := (SELECT auth.uid());
    v_pro BOOLEAN;
    c RECORD;
    g RECORD;
BEGIN
    IF v_uid IS NULL THEN
        RETURN;
    END IF;
    v_pro := public._ab_coach_is_pro(v_uid);
    SELECT * INTO c FROM public._ab_coach_bucket('chat', v_pro);
    SELECT * INTO g FROM public._ab_coach_bucket('generate', v_pro);
    RETURN QUERY SELECT
        COALESCE((SELECT u.count FROM public.ab_coach_usage u WHERE u.user_id = v_uid AND u.kind = c.bucket_kind AND u.day = c.bucket_day), 0),
        c.bucket_limit,
        CASE WHEN v_pro THEN 'day' ELSE 'week' END,
        COALESCE((SELECT u.count FROM public.ab_coach_usage u WHERE u.user_id = v_uid AND u.kind = g.bucket_kind AND u.day = g.bucket_day), 0),
        CASE WHEN v_pro THEN NULL ELSE g.bucket_limit END,
        v_pro;
END;
$$;
REVOKE ALL ON FUNCTION public.get_ab_coach_usage() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_ab_coach_usage() TO authenticated;

COMMIT;
