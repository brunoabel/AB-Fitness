-- AB Fitness: calcular o dia da quota do AB Coach sempre em UTC (impede manipulação via profiles.timezone).
-- Idempotente. Correr depois de 20261154_blocks_server_side.sql.
BEGIN;

CREATE OR REPLACE FUNCTION public.consume_ab_coach_quota(p_kind TEXT DEFAULT 'chat')
RETURNS TABLE (out_allowed BOOLEAN, out_used INT, out_limit INT, out_is_pro BOOLEAN)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := (SELECT auth.uid());
    v_kind TEXT := CASE WHEN p_kind = 'narrative' THEN 'narrative' ELSE 'chat' END;
    v_pro BOOLEAN;
    v_day DATE := (now() AT TIME ZONE 'UTC')::date;
    v_limit INT;
    v_count INT;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Autenticação necessária.' USING ERRCODE = '42501';
    END IF;

    SELECT
        COALESCE(p.is_pro, false) OR COALESCE(p.is_premium, false)
            OR p.role IN ('ceo', 'admin', 'coach')
            OR (p.trial_ends_at IS NOT NULL AND p.trial_ends_at > now())
    INTO v_pro
    FROM public.profiles p
    WHERE p.id = v_uid;

    v_pro := COALESCE(v_pro, false);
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
        SELECT u.count INTO v_count FROM public.ab_coach_usage u
        WHERE u.user_id = v_uid AND u.day = v_day AND u.kind = v_kind;
        RETURN QUERY SELECT false, v_count, v_limit, v_pro;
        RETURN;
    END IF;

    RETURN QUERY SELECT true, v_count, v_limit, v_pro;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.consume_ab_coach_quota(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.consume_ab_coach_quota(TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.refund_ab_coach_quota(p_user_id UUID, p_kind TEXT DEFAULT 'chat')
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.ab_coach_usage u
  SET count = u.count - 1
  WHERE u.user_id = p_user_id
    AND u.kind = CASE WHEN p_kind = 'narrative' THEN 'narrative' ELSE 'chat' END
    AND u.count > 0
    AND u.day = (now() AT TIME ZONE 'UTC')::date;
$$;

REVOKE ALL ON FUNCTION public.refund_ab_coach_quota(UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.refund_ab_coach_quota(UUID, TEXT) TO service_role;

COMMIT;
